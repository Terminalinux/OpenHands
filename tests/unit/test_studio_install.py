"""Portable OSS deployment settings, privacy and release integrity."""

import argparse
import io
import json
import os
import sys
import zipfile
from pathlib import Path

import pytest

from scripts.package_studio import checksums, pack
from scripts.serve_production import arguments, environment, https_origin
from scripts.studio_model import verified


def launch(tmp_path: Path, monkeypatch: pytest.MonkeyPatch, *options: str):
    source = tmp_path / 'app'
    build = source / 'frontend/build'
    build.mkdir(parents=True, exist_ok=True)
    (build / 'index.html').write_text('test')
    monkeypatch.chdir(source)
    monkeypatch.setattr(
        sys,
        'argv',
        [
            'serve_production',
            '--state-dir',
            str(tmp_path / 'data'),
            '--image',
            'runtime:0.62',
            *options,
        ],
    )
    return environment(arguments())


def test_portable_provider_and_proxy(tmp_path, monkeypatch):
    monkeypatch.setenv('LLM_API_KEY', 'not-for-child')
    env, key = launch(
        tmp_path,
        monkeypatch,
        '--settings-provider',
        '--language',
        'ru',
        '--private-origin',
        'https://code.example.org/',
        '--studio-origin',
        'https://studio.example.org',
        '--loopback',
    )
    assert env['PERMITTED_CORS_ORIGINS'].split(',') == [
        'http://127.0.0.1:3000',
        'http://localhost:3000',
        'https://code.example.org',
    ]
    assert env['SANDBOX_RUNTIME_BINDING_ADDRESS'] == '127.0.0.1'
    assert env['SANDBOX_ENABLE_VSCODE'] == 'false'
    assert env['ENABLE_PRODUCTION_PLANS'] == 'true'
    assert env['APP_MODE'] == 'oss'
    assert env['ENABLE_V1'] == '0'
    assert 'LLM_API_KEY' not in env and not key.exists()
    settings = tmp_path / 'data/settings.json'
    profile = json.loads(settings.read_text())
    assert profile['confirmation_mode'] is True
    assert profile['language'] == 'ru'
    assert 'llm_api_key' not in profile
    assert os.stat(settings).st_mode & 0o077 == 0
    bridge = Path('frontend/build/studio-host.json')
    assert json.loads(bridge.read_text()) == {'origin': 'https://studio.example.org'}
    profile['language'] = 'en'
    settings.write_text(json.dumps(profile))
    launch(tmp_path, monkeypatch, '--loopback', '--settings-provider')
    assert json.loads(bridge.read_text()) == {'origin': ''}
    assert json.loads(settings.read_text()) == profile


def test_loopback_provider_credentials_stay_local(tmp_path, monkeypatch):
    env, key = launch(
        tmp_path, monkeypatch, '--model', 'model.gguf', '--llama-server', 'llama-server'
    )
    settings = json.loads((tmp_path / 'data/settings.json').read_text())
    token = key.read_text().strip()
    assert len(token) >= 32 and token == settings['llm_api_key']
    assert settings['llm_base_url'] == 'http://127.0.0.1:11435/v1'
    assert key.stat().st_mode & 0o077 == 0
    assert token not in json.dumps(env)
    assert not Path('frontend/build/studio-host.json').exists()


@pytest.mark.parametrize(
    'value',
    [
        'http://server.example.org',
        'https://user:password@server.example.org',
        'https://one.example.org,https://two.example.org',
        'https://*.example.org',
        'https://server.example.org/app',
        'https://server.example.org?token=x',
        'https://server.example.org#user',
        'https://server.example.org:99999',
    ],
)
def test_proxy_rejects_ambiguous_or_insecure_origins(value):
    with pytest.raises(argparse.ArgumentTypeError):
        https_origin(value)


def test_requires_exact_provider_mode(tmp_path, monkeypatch):
    with pytest.raises(SystemExit):
        launch(tmp_path, monkeypatch, '--model', 'model.gguf')
    with pytest.raises(SystemExit):
        launch(tmp_path, monkeypatch, '--settings-provider', '--model', 'model.gguf')


def test_reproducible_archive_checksums_and_paths(tmp_path):
    files = {'start.sh': (b'launch', True), 'assets/logo.svg': (b'logo', False)}
    stamp = 1735700000
    data = pack(files, stamp)
    assert data == pack(dict(reversed(files.items())), stamp)
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        assert zf.testzip() is None
        assert zf.getinfo('start.sh').external_attr >> 16 & 0o111
        assert zf.read('assets/logo.svg') == b'logo'
    local = tmp_path / 'logo'
    local.write_bytes(b'logo')
    digest = checksums(files).decode().split()[0]
    assert verified(local, digest)
    local.write_bytes(b'tampered')
    assert not verified(local, digest)
    for path in (
        '.env',
        'data/settings.json',
        'data/provider.key',
        '../secret',
        '/absolute',
        'a/.git/config',
    ):
        with pytest.raises(ValueError):
            pack({path: (b'data', False)}, stamp)
