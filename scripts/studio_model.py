"""Install an optional CPU inference server and GGUF, verified before use."""

import argparse
import hashlib
import os
import subprocess
import tarfile
import tempfile
from pathlib import Path

LLAMA = 'llama-b12903'
LLAMA_URL = (
    'https://github.com/ggml-org/llama.cpp/releases/download/b12903/'
    'llama-b12903-bin-ubuntu-x64.tar.gz'
)
LLAMA_HASH = 'b7d22f80b3aa57901bc7bb2937c7eb46545b2e80d8d843300ac3549b5b31671f'
MODEL_URL = (
    'https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/'
    'a06e946bb6b655725eafa393f4a9745d460374c9/'
    'Qwen3-4B-Instruct-2507-Q4_K_M.gguf'
)
MODEL_HASH = '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'


def verified(path: Path, expected: str) -> bool:
    if not path.is_file() or path.is_symlink():
        return False
    with path.open('rb') as source:
        return hashlib.file_digest(source, 'sha256').hexdigest() == expected


def fetch(url: str, target: Path, digest: str) -> None:
    if verified(target, digest):
        return
    if target.exists() or target.is_symlink():
        raise ValueError(f'Move the unrecognized file out of the way: {target}')
    with tempfile.TemporaryDirectory(dir=target.parent) as staging:
        new = Path(staging) / target.name
        subprocess.run(
            [
                'curl',
                '--proto',
                '=https',
                '--proto-redir',
                '=https',
                '--fail',
                '--location',
                '--show-error',
                '--retry',
                '4',
                '--connect-timeout',
                '30',
                '--progress-bar',
                '--output',
                str(new),
                url,
            ],
            check=True,
        )
        if not verified(new, digest):
            raise ValueError(f'SHA-256 mismatch for {target.name}')
        new.replace(target)


def install(directory: Path) -> None:
    os.umask(0o077)
    root = directory.resolve()
    if root.is_relative_to(Path.cwd()) or Path.cwd().is_relative_to(root):
        raise ValueError('Keep the local provider outside the source tree.')
    root.mkdir(mode=0o700, exist_ok=True, parents=True)
    release = root / f'{LLAMA}.tar.gz'
    fetch(LLAMA_URL, release, LLAMA_HASH)
    if not (root / LLAMA).exists():
        with tempfile.TemporaryDirectory(dir=root) as staging:
            with tarfile.open(release, 'r:gz') as bundle:
                bundle.extractall(staging, filter='data')
            (Path(staging) / LLAMA).rename(root / LLAMA)
    subprocess.run([str(root / LLAMA / 'llama-server'), '--version'], check=True)
    fetch(MODEL_URL, root / 'qwen.gguf', MODEL_HASH)
    (root / 'ready').write_text(LLAMA_HASH + '\n' + MODEL_HASH + '\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    install(parser.parse_args().directory)
