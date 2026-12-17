"""Run one private OpenHands OSS server with a local llama.cpp provider.

Start from the repository root after building the frontend. Use the project's
Python environment. Only bind externally behind an authenticated private proxy.
No tokens are accepted as arguments or embedded in the launch command.
"""

import argparse
import asyncio
import json
import os
import secrets
import signal
import sys
from pathlib import Path
from urllib.parse import urlsplit


def arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--state-dir', required=True, type=Path)
    parser.add_argument('--llama-server', type=Path, required=True)
    parser.add_argument('--model', type=Path, required=True)
    parser.add_argument('--alias', default='qwen3-4b-instruct')
    parser.add_argument('--image', required=True)
    parser.add_argument('--volumes-file', type=Path)
    parser.add_argument('--ca-bundle', type=Path)
    parser.add_argument('--private-origin')
    parser.add_argument('--port', type=int, default=3000)
    parser.add_argument('--model-port', type=int, default=11435)
    args = parser.parse_args()
    if args.private_origin:
        url = urlsplit(args.private_origin)
        if (
            url.scheme != 'https'
            or not url.hostname
            or url.username
            or url.password
            or url.path not in ('', '/')
            or url.query
            or url.fragment
        ):
            parser.error(
                'Supply the exact HTTPS origin of an authenticated private proxy.'
            )
    if not Path('frontend/build/index.html').is_file():
        parser.error('Build frontend/ and launch from the OpenHands repository root.')
    return args


def environment(args: argparse.Namespace) -> tuple[dict[str, str], Path]:
    root = args.state_dir.resolve()
    root.mkdir(exist_ok=True, parents=True, mode=0o700)
    if root.is_relative_to(Path.cwd().resolve()):
        raise ValueError('Keep private state outside the repository.')
    root.chmod(0o700)
    (root / 'home').mkdir(exist_ok=True, mode=0o700)
    key_file = root / 'provider.key'
    if not key_file.exists():
        with key_file.open('x') as key:
            key.write(secrets.token_urlsafe(32) + '\n')
    key_file.chmod(0o600)
    settings = root / 'settings.json'
    model = 'openai/' + args.alias
    base_url = f'http://127.0.0.1:{args.model_port}/v1'
    if not settings.exists():
        with settings.open('x') as file:
            json.dump(
                {
                    'llm_model': model,
                    'llm_base_url': base_url,
                    'llm_api_key': key_file.read_text().strip(),
                    'agent': 'CodeActAgent',
                    'language': 'en',
                    'max_iterations': 100,
                    'confirmation_mode': True,
                    'security_analyzer': 'llm',
                    'enable_proactive_conversation_starters': False,
                    'enable_solvability_analysis': False,
                    'user_consents_to_analytics': False,
                },
                file,
            )
    settings.chmod(0o600)
    origins = [f'http://{host}:{args.port}' for host in ('127.0.0.1', 'localhost')]
    if args.private_origin:
        origins.append(args.private_origin.rstrip('/'))
    volumes = []
    if args.volumes_file:
        volumes = args.volumes_file.read_text().strip().split(',')
        if any(not spec.endswith(':ro') for spec in volumes):
            raise ValueError('Dependency mounts must be read-only.')
    startup = {'PYTHONDONTWRITEBYTECODE': '1'}
    if args.ca_bundle:
        bundle = '/run/openhands-ca.pem'
        volumes.append(f'{args.ca_bundle.resolve(strict=True)}:{bundle}:ro')
        for key in (
            'REQUESTS_CA_BUNDLE',
            'PIP_CERT',
            'NODE_EXTRA_CA_CERTS',
            'SSL_CERT_FILE',
            'GIT_SSL_CAINFO',
            'CURL_CA_BUNDLE',
        ):
            startup[key] = bundle
    env = os.environ.copy()
    # Let the saved model endpoint change when the operator switches providers.
    env.pop('LLM_BASE_URL', None)
    env.update(
        {
            # The Docker SDK reads managed network and registry settings
            # from this directory. Keep it separate from application state.
            'DOCKER_CONFIG': os.environ.get('DOCKER_CONFIG')
            or str(Path.home() / '.docker'),
            'HOME': str(root / 'home'),
            'MCP_HOST': f'127.0.0.1:{args.port}',
            'OH_PERSISTENCE_DIR': str(root / 'services'),
            'FILE_STORE': 'local',
            'FILE_STORE_PATH': str(root),
            'CACHE_DIR': str(root / 'cache'),
            'APP_MODE': 'oss',
            'ENABLE_V1': '0',
            'RUNTIME': 'docker',
            'SANDBOX_RUNTIME_CONTAINER_IMAGE': args.image,
            # A private single-port proxy cannot expose per-container IDE ports.
            'SANDBOX_ENABLE_VSCODE': 'false'
            if args.private_origin or args.volumes_file
            else 'true',
            'SANDBOX_RUNTIME_BINDING_ADDRESS': '127.0.0.1',
            'SANDBOX_LOCAL_RUNTIME_URL': 'http://127.0.0.1',
            'SANDBOX_PERSIST_CONVERSATION_WORKSPACE': 'true',
            'SANDBOX_FORWARD_MCP_NETWORK_ENV': 'true',
            'SANDBOX_DOCKER_RUNTIME_KWARGS': repr(
                {'auto_remove': True, 'shm_size': '512m'}
            ),
            'SANDBOX_RUNTIME_STARTUP_ENV_VARS': repr(startup),
            'SANDBOX_VOLUMES': ','.join(volumes),
            'INIT_GIT_IN_EMPTY_WORKSPACE': 'true',
            'MAX_CONCURRENT_CONVERSATIONS': '2',
            'ENABLE_PRODUCTION_PLANS': 'true',
            'SERVE_FRONTEND': 'true',
            'SECURITY_CONFIRMATION_MODE': 'true',
            'SECURITY_SECURITY_ANALYZER': 'llm',
            'PERMITTED_CORS_ORIGINS': ','.join(origins),
            'LLM_MODEL': model,
            'LLM_NATIVE_TOOL_CALLING': 'true',
            'LLM_MAX_INPUT_TOKENS': '20480',
            'LLM_MAX_OUTPUT_TOKENS': '4096',
            'LLM_MAX_MESSAGE_CHARS': '8000',
            'LLM_CACHING_PROMPT': 'false',
            'LLM_TIMEOUT': '900',
            'LLM_NUM_RETRIES': '2',
            'LLM_TEMPERATURE': '0.1',
            'LLM_DISABLE_VISION': 'true',
            'LITELLM_LOCAL_MODEL_COST_MAP': 'True',
            'TOKENIZERS_PARALLELISM': 'false',
            'POSTHOG_CLIENT_KEY': '',
            'DISABLE_ANALYTICS': 'true',
            'LOG_LEVEL': 'WARNING',
            'LOG_TO_FILE': 'false',
        }
    )
    return env, key_file


async def serve(args: argparse.Namespace) -> int:
    os.umask(0o077)
    env, key_file = environment(args)
    stop = asyncio.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        asyncio.get_running_loop().add_signal_handler(sig, stop.set)
    processes = []
    try:
        model = await asyncio.create_subprocess_exec(
            str(args.llama_server.resolve(strict=True)),
            '--model',
            str(args.model.resolve(strict=True)),
            '--api-key-file',
            str(key_file),
            '--alias',
            args.alias,
            '--host',
            '127.0.0.1',
            '--port',
            str(args.model_port),
            '--parallel',
            '1',
            '--threads',
            str(min(os.cpu_count() or 1, 4)),
            '--ctx-size',
            '24576',
            '--cache-type-k',
            'q8_0',
            '--cache-type-v',
            'q8_0',
            '--flash-attn',
            'on',
            '--batch-size',
            '512',
            '--ubatch-size',
            '256',
            '--cache-ram',
            '256',
            '--jinja',
            '--no-webui',
            '--no-slots',
            '--log-disable',
        )
        processes.append(model)
        api = await asyncio.create_subprocess_exec(
            sys.executable,
            '-m',
            'uvicorn',
            'openhands.server.listen:app',
            '--host',
            '0.0.0.0' if args.private_origin else '127.0.0.1',
            '--port',
            str(args.port),
            '--no-access-log',
            '--log-level',
            'warning',
            '--timeout-graceful-shutdown',
            '45',
            env=env,
        )
        processes.append(api)
        await asyncio.wait(
            [asyncio.create_task(p.wait()) for p in processes]
            + [asyncio.create_task(stop.wait())],
            return_when=asyncio.FIRST_COMPLETED,
        )
        if not stop.is_set():
            return next((p.returncode for p in processes if p.returncode), 1)
        return 0
    finally:
        for process in reversed(processes):
            if process.returncode is None:
                process.terminate()
                try:
                    await asyncio.wait_for(process.wait(), 60)
                except TimeoutError:
                    process.kill()
                    await process.wait()


if __name__ == '__main__':
    raise SystemExit(asyncio.run(serve(arguments())))
