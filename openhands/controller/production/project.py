"""Receive source ZIPs in bounded chunks and emit a new tree of regular files."""

import hashlib
import stat
import struct
import tarfile
import time
import unicodedata
import zipfile
import zlib
from collections.abc import Callable
from pathlib import PurePosixPath
from tempfile import TemporaryFile
from typing import BinaryIO
from uuid import uuid4

from openhands.controller.production.models import Project
from openhands.controller.production.policy import restricted_path
from openhands.controller.production.run import Conflict

MIB = 1024 * 1024
CHUNK = 4 * MIB
MAX_UPLOAD_MB = 256
MAX_CONTENT = 512 * MIB
MAX_ENTRIES = 30000
SKIP = {'.hg', '.svn', 'node_modules', '__pycache__', '.venv', '__macosx', '.ds_store'}


class InvalidArchive(ValueError):
    """A public, non-sensitive reason why source import was rejected."""


def _check_directory(source: BinaryIO) -> None:
    # Check the central directory size *before* ZipFile allocates ZipInfo
    # objects. Project limits are well below ZIP64 and multi-disk thresholds.
    end = source.seek(0, 2)
    source.seek(max(0, end - 65535 - 22 - 20))
    tail = source.read()
    pos = tail.rfind(b'PK\x05\x06')
    if pos < 0 or pos + 22 > len(tail):
        raise InvalidArchive('Incomplete or damaged ZIP archive.')
    disk, start, local, count, size, offset, comment = struct.unpack_from(
        '<4H2LH', tail, pos + 4
    )
    if (
        disk
        or start
        or local != count
        or count > MAX_ENTRIES
        or size > 8 * MIB
        or pos + 22 + comment != len(tail)
        or size + offset > end
        or (pos >= 20 and tail[pos - 20 : pos - 16] == b'PK\x06\x07')
    ):
        raise InvalidArchive('Oversized project index or unsupported ZIP layout.')


def _entries(archive: zipfile.ZipFile) -> tuple[list[zipfile.ZipInfo], int]:
    if len(archive.filelist) > MAX_ENTRIES:
        raise InvalidArchive('Project ZIP contains too many entries.')
    total = skipped = 0
    files: set[str] = set()
    directories: set[str] = set()
    keep = []
    for item in archive.infolist():
        name = item.orig_filename.removesuffix('/')
        parts = name.split('/')
        if (
            not name
            or '\\' in name
            or ':' in name
            or len(parts) > 48
            or len(name.encode()) > 2048
            or any(ord(c) < 32 or ord(c) == 127 for c in name)
            or any(
                part in ('', '.', '..') or len(part.encode()) > 255 for part in parts
            )
        ):
            raise InvalidArchive('Unsafe or invalid project path in ZIP.')
        key = unicodedata.normalize('NFC', name).casefold()
        parents = {str(p) for p in PurePosixPath(key).parents}
        if (
            key in files
            or (not item.is_dir() and key in directories)
            or parents & files
        ):
            raise InvalidArchive('Conflicting paths in project ZIP.')
        directories.update(parents)
        if item.is_dir():
            directories.add(key)
            continue
        files.add(key)
        if item.flag_bits & 1 or item.compress_type not in (
            zipfile.ZIP_DEFLATED,
            zipfile.ZIP_STORED,
        ):
            raise InvalidArchive(
                'Use an unencrypted ZIP with stored or deflated files.'
            )
        mode = stat.S_IFMT(item.external_attr >> 16)
        if (
            mode not in (0, stat.S_IFREG)
            or restricted_path(parts)
            or any(part.casefold() in SKIP for part in parts)
        ):
            skipped += 1
            continue
        total += item.file_size
        if total > MAX_CONTENT:
            raise InvalidArchive('Expanded files exceed the 512 MiB limit.')
        keep.append(item)
    if not keep:
        raise InvalidArchive('No importable project files found.')
    return keep, skipped


def _package(
    source: BinaryIO, target: BinaryIO, folder: str, uid: int
) -> tuple[int, int]:
    # The uploaded archive is never extracted on the host or sent to Docker.
    # Construct headers ourselves, including all parents, and drop owners,
    # links, set-id bits, device types and other attacker-supplied metadata.
    _check_directory(source)
    with (
        zipfile.ZipFile(source, 'r') as archive,
        tarfile.open(fileobj=target, mode='w') as output,
    ):
        entries, skipped = _entries(archive)
        wrapper = entries[0].filename.split('/')[0] + '/'
        strip = (
            len(wrapper) if all(f.filename.startswith(wrapper) for f in entries) else 0
        )
        made: set[str] = set()
        timestamp = int(time.time())
        for item in entries:
            path = PurePosixPath(folder, item.filename[strip:])
            for parent in reversed(path.parents):
                directory = str(parent)
                if directory == '.' or directory in made:
                    continue
                entry = tarfile.TarInfo(directory)
                entry.type = tarfile.DIRTYPE
                entry.uid = entry.gid = uid
                entry.mode = 0o755
                entry.mtime = timestamp
                output.addfile(entry)
                made.add(directory)
            entry = tarfile.TarInfo(str(path))
            entry.uid = entry.gid = uid
            entry.size = item.file_size
            entry.mode = 0o755 if (item.external_attr >> 16) & 0o111 else 0o644
            entry.mtime = timestamp
            with archive.open(item) as stream:
                output.addfile(entry, stream)
                # Also force CRC validation on zero-length entries.
                if stream.read(1):
                    raise InvalidArchive('Incorrect file length in project ZIP.')
        return len(entries), skipped


class ProjectImport:
    """One private temporary file per conversation, discarded on close or restart."""

    def __init__(self, write: Callable[[BinaryIO], None], uid: int, max_mb: int):
        self.limit = min(max_mb, MAX_UPLOAD_MB) if max_mb > 0 else MAX_UPLOAD_MB
        self.write = write
        self.uid = uid
        self._file: BinaryIO | None = None
        self._token = ''
        self._size = 0
        self._digest = hashlib.sha256()

    def discard(self) -> None:
        if self._file is not None:
            self._file.close()
            self._file = None

    def receive(
        self, token: str, offset: int, total: int, chunk: bytes
    ) -> Project | None:
        if (
            not 0 < len(chunk) <= CHUNK
            or not 0 <= offset < offset + len(chunk) <= total <= self.limit * MIB
        ):
            raise InvalidArchive('Invalid upload size.')
        if offset == 0:
            self.discard()
            if not chunk.startswith(b'PK\x03\x04'):
                raise InvalidArchive('Choose a nonempty ZIP archive.')
            self._file = TemporaryFile(mode='w+b')
            self._token = token
            self._size = total
            self._digest = hashlib.sha256()
        source = self._file
        if (
            source is None
            or token != self._token
            or total != self._size
            or source.tell() != offset
        ):
            raise Conflict('The upload changed or expired. Select the file again.')
        try:
            source.write(chunk)
            self._digest.update(chunk)
            if source.tell() < total:
                return None
            folder = 'project-' + uuid4().hex[:12]
            with TemporaryFile(mode='w+b') as target:
                try:
                    files, excluded = _package(source, target, folder, self.uid)
                except (
                    zipfile.BadZipFile,
                    NotImplementedError,
                    UnicodeError,
                    EOFError,
                    zlib.error,
                    struct.error,
                ) as exc:
                    raise InvalidArchive(
                        'Invalid, damaged or unsupported ZIP archive.'
                    ) from exc
                target.seek(0)
                self.write(target)
            return Project(
                folder=folder,
                sha256=self._digest.hexdigest(),
                files=files,
                excluded=excluded,
            )
        finally:
            if offset + len(chunk) == total:
                self.discard()
