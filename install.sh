#!/usr/bin/env bash
# Reproducible OSS server install. No root privileges or background jobs.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
source scripts/studio-env.sh

case "${1:-}" in
    '') local_model=false ;;
    --local-model) local_model=true ;;
    *) echo 'Usage: bash install.sh [--local-model]' >&2; exit 2 ;;
esac
[[ $# -le 1 ]] || exit 2
[[ "$(uname -s)" == Linux ]] || { echo "Use Linux with a local Docker daemon." >&2; exit 1; }
if [[ "$(uname -m)" != x86_64 && ( "$OH_IMAGE" == ghcr.io/openhands/runtime@sha256:be04* || "$local_model" == true ) ]]; then
    echo "This image and the optional bundled model installer require Linux x86-64." >&2
    exit 1
fi
for tool in python3.12 docker git sha256sum; do
    command -v "$tool" >/dev/null || { echo "Install $tool first. See DEPLOY.ru.md." >&2; exit 1; }
done
if [[ -f SHA256SUMS ]]; then
    sha256sum --check --quiet --strict SHA256SUMS
fi
docker info --format 'Docker {{.ServerVersion}}'
if ! docker image inspect "$OH_IMAGE" >/dev/null 2>&1; then
    docker pull "$OH_IMAGE"
fi
if [[ ! -s frontend/build/index.html ]]; then
    echo "Building from the Git checkout with Node.js 22..."
    (cd frontend && HUSKY=0 npm ci --no-fund --no-audit && npm run build && npm run build:studio)
fi
# Keep the installer and the server in separate Python environments.
unset VIRTUAL_ENV CONDA_PREFIX
export POETRY_VIRTUALENVS_IN_PROJECT=true POETRY_NO_INTERACTION=1
export SKIP_VSCODE_BUILD=true INSTALL_PLAYWRIGHT=0
if command -v poetry >/dev/null && [[ "$(poetry --version)" == 'Poetry (version 2.1.3)' ]]; then
    poetry_bin="$(command -v poetry)"
else
    python3.12 -m venv .installer-venv
    .installer-venv/bin/python -m pip install --disable-pip-version-check 'poetry==2.1.3'
    poetry_bin="$PWD/.installer-venv/bin/poetry"
fi
"$poetry_bin" env use "$(command -v python3.12)"
"$poetry_bin" install --only main --no-ansi
if [[ "$local_model" == true ]]; then
    .venv/bin/python scripts/studio_model.py "$OH_DATA_HOME/model"
fi
echo "OpenHands Studio installed. Start it with: bash start.sh"
echo "Application data: $OH_DATA_HOME/state"
