import hashlib
import io
import stat
import tarfile
import zipfile
from unittest.mock import Mock

import pytest

from openhands.controller.production import project
from openhands.controller.production.project import InvalidArchive, ProjectImport
from openhands.controller.production.run import Conflict


def source(files):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, 'w', zipfile.ZIP_DEFLATED) as archive:
        for name, data in files:
            archive.writestr(name, data)
    return stream.getvalue()


def test_archive_preserves_bytes_and_executable_files_without_running_code():
    link = zipfile.ZipInfo('root/link')
    link.external_attr = (stat.S_IFLNK | 0o777) << 16
    executable = zipfile.ZipInfo('root/bin/task')
    executable.external_attr = (stat.S_IFREG | 0o4755) << 16
    data = source(
        [
            ('root/', b''),
            (executable, b'echo hi'),
            ('root/src/binary', b'\xff\x00\x82'),
            ('root/.git/config', b'ignored'),
            ('root/.env', b'ignored'),
            ('root/.ssh/config', b'ignored'),
            ('root/node_modules/pkg/source', b'ignored'),
            (link, b'../outside'),
        ]
    )
    copied = []

    def write(file):
        copied.append(file.read())

    importer = ProjectImport(write, 1000, 0)
    assert importer.receive('a', 0, len(data), data[:30]) is None
    assert not copied
    with pytest.raises(Conflict):
        importer.receive('b', 30, len(data), data[30:])
    with pytest.raises(Conflict):
        importer.receive('a', 29, len(data), data[29:])
    result = importer.receive('a', 30, len(data), data[30:])
    assert result.files == 2 and result.excluded == 5
    assert result.sha256 == hashlib.sha256(data).hexdigest()
    assert importer._file is None and len(copied) == 1
    with tarfile.open(fileobj=io.BytesIO(copied[0])) as archive:
        names = {i.name for i in archive.getmembers() if i.isfile()}
        assert names == {f'{result.folder}/bin/task', f'{result.folder}/src/binary'}
        assert all(
            i.uid == 1000 and (i.isfile() or i.isdir()) for i in archive.getmembers()
        )
        assert archive.getmember(f'{result.folder}/bin/task').mode == 0o755
        assert (
            archive.extractfile(f'{result.folder}/src/binary').read() == b'\xff\x00\x82'
        )


@pytest.mark.parametrize(
    'names',
    [
        ['../example'],
        ['/example'],
        ['root/../example'],
        [r'folder\example'],
        ['C:/example'],
        ['dir//example'],
        ['bad\nfile'],
        ['.env', 'test.pem'],
        ['name', 'NAME'],
        ['name/file', 'name'],
        ['name', 'name/file'],
        ['file', 'dir/./test'],
    ],
)
def test_invalid_archive_never_reaches_docker(names):
    writer = Mock()
    transfer = ProjectImport(writer, 1000, 2)
    raw = source([(n, b'hello') for n in names])
    with pytest.raises(InvalidArchive):
        transfer.receive('a', 0, len(raw), raw)
    assert transfer._file is None
    writer.assert_not_called()


def test_invalid_sizes_damaged_archives_and_expansion_limits(monkeypatch):
    writer = Mock()
    transfer = ProjectImport(writer, 1000, 1)
    data = source([('file', b'x' * 40000)])
    for payload in [b'', b'not a zip', data[:-1], b'PK\x03\x04' + bytes(50)]:
        with pytest.raises(InvalidArchive):
            transfer.receive('a', 0, len(payload), payload)
    with pytest.raises(InvalidArchive):
        transfer.receive('a', 0, 1024 * 1024 + 1, data)
    monkeypatch.setattr(project, 'MAX_CONTENT', 100)
    with pytest.raises(InvalidArchive):
        transfer.receive('a', 0, len(data), data)
    assert transfer._file is None
    writer.assert_not_called()


def test_fresh_upload_replaces_partial_one_and_disposes_on_docker_failure():
    raw = source([('file', b'hello')])
    writer = Mock(side_effect=OSError('unavailable'))
    transfer = ProjectImport(writer, 1000, 999)
    assert transfer.limit == project.MAX_UPLOAD_MB
    transfer.receive('a', 0, len(raw), raw[:12])
    partial = transfer._file
    with pytest.raises(OSError):
        transfer.receive('b', 0, len(raw), raw)
    assert partial.closed and transfer._file is None
