"""Package OSS from a Git commit plus clean production builds, never runtime data."""

import argparse
import hashlib
import io
import json
import re
import subprocess
import tarfile
import time
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
INCLUDE = (
    'LICENSE',
    'CREDITS.md',
    'README.md',
    'DEPLOY.ru.md',
    'pyproject.toml',
    'poetry.lock',
    'build_vscode.py',
    'MANIFEST.in',
    'install.sh',
    'start.sh',
    'scripts',
    'docs/integrations',
    'microagents',
    'openhands',
    'third_party',
    'frontend',
    'deploy/studio',
)
SKIP = (
    'frontend/__mocks__/',
    'frontend/__tests__/',
    'frontend/tests/',
    'frontend/.husky/',
    'frontend/.env.sample',
)
Files = dict[str, tuple[bytes, bool]]


def git(*args: str) -> bytes:
    return subprocess.check_output(['git', *args], cwd=ROOT)


def source_files(commit: str) -> Files:
    result: Files = {}
    archive = git('archive', '--format=tar', commit, '--', *INCLUDE)
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:') as tf:
        for item in tf:
            if item.isdir() or item.name.startswith(SKIP):
                continue
            if not item.isfile():
                raise ValueError(f'Unexpected non-file: {item.name}')
            data = tf.extractfile(item)
            if data is None:
                raise ValueError(item.name)
            result[item.name] = (data.read(), bool(item.mode & 0o111))
    return result


def static_files(directory: Path) -> Files:
    result = {}
    for path in sorted(directory.rglob('*')):
        if path.is_symlink():
            raise ValueError(f'Unexpected link in production build: {path}')
        if path.is_file():
            name = path.relative_to(directory).as_posix()
            if path.suffix in {'.zip', '.map'} or name == 'studio-host.json':
                raise ValueError(f'Use a clean, unconfigured build: {name}')
            result[name] = (path.read_bytes(), False)
    for required in [
        'index.html',
        'mark.svg',
        'halo.webp',
        'locales/ru/translation.json',
        'locales/en/translation.json',
    ]:
        if required not in result:
            raise ValueError(f'Missing {required} in {directory}')
    for asset in re.findall(
        rb'(?:src|href)="/(assets/[^"]+)"', result['index.html'][0]
    ):
        if asset.decode() not in result:
            raise ValueError(f'Broken asset reference: {asset!r}')
    return result


def pack(files: Files, stamp: int, prefix: str = '') -> bytes:
    buf = io.BytesIO()
    date = time.gmtime(stamp)[:6]
    with zipfile.ZipFile(buf, mode='w') as zf:
        for name, (data, exe) in sorted(files.items()):
            path = PurePosixPath(name)
            if (
                (
                    path.name == 'settings.json'
                    and name != 'openhands/runtime/plugins/vscode/settings.json'
                )
                or path.is_absolute()
                or '..' in path.parts
                or '\\' in name
                or '\n' in name
                or any(
                    p
                    in {
                        '.git',
                        '.venv',
                        'node_modules',
                        '.env',
                        'provider.key',
                    }
                    for p in path.parts
                )
            ):
                raise ValueError(f'Unsafe release file: {name}')
            zi = zipfile.ZipInfo(prefix + name, date)
            zi.create_system = 3
            zi.external_attr = (0o100755 if exe else 0o100644) << 16
            zf.writestr(zi, data, zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(buf) as check:
        if broken := check.testzip():
            raise ValueError(f'Corrupt entry: {broken}')
    return buf.getvalue()


def checksums(files: Files) -> bytes:
    return ''.join(
        f'{hashlib.sha256(data).hexdigest()}  {name}\n'
        for name, (data, _) in sorted(files.items())
    ).encode()


def release(frontend: Path, output: Path) -> None:
    commit = git('rev-parse', 'HEAD').decode().strip()
    if git('status', '--porcelain', '--', *INCLUDE):
        raise ValueError('Commit changes before building a distributable release.')
    stamp = int(git('show', '-s', '--format=%ct', commit))
    files = source_files(commit)
    native = static_files(frontend / 'build')
    static = static_files(frontend / 'studio-build')
    config = json.loads(static['studio.json'][0])
    if config.get('origin') != '' or config.get('download'):
        raise ValueError('Rebuild Studio without a server origin or installer.')
    config['docs'] = (
        f'https://github.com/Terminalinux/OpenHands/blob/{commit}/DEPLOY.ru.md'
    )
    static['studio.json'] = ((json.dumps(config, indent=2) + '\n').encode(), False)
    static['_headers'] = files['deploy/studio/cloudflare-headers.txt']
    static['licenses/OpenHands.txt'] = files['LICENSE']
    standalone = pack(static, stamp)
    files.update({f'frontend/build/{k}': v for k, v in native.items()})
    files['deploy/OpenHands-Cloudflare.zip'] = (standalone, False)
    files['SOURCE_COMMIT'] = ((commit + '\n').encode(), False)
    files['SHA256SUMS'] = (checksums(files), False)
    artifacts = {
        'OpenHands-Studio.zip': (pack(files, stamp, 'OpenHands-Studio/'), False),
        'OpenHands-Cloudflare.zip': (standalone, False),
    }
    output.mkdir(parents=True, exist_ok=True)
    for name, (data, _) in artifacts.items():
        (output / name).write_bytes(data)
    (output / 'SHA256SUMS.txt').write_bytes(checksums(artifacts))
    print(checksums(artifacts).decode(), end='')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--frontend', type=Path, default=ROOT / 'frontend')
    parser.add_argument('--output', type=Path, required=True)
    opts = parser.parse_args()
    release(opts.frontend, opts.output)
