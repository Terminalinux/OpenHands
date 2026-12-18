#!/usr/bin/env bash
# API and per-project sandboxes stay on loopback. Publish only via an authenticated proxy.
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"
source scripts/studio-env.sh
[[ -x .venv/bin/python && -f frontend/build/index.html ]] || {
    echo "Run bash install.sh first." >&2; exit 1;
}
docker image inspect "$OH_IMAGE" >/dev/null || {
    echo "Start your local Docker daemon and run bash install.sh with the same OH_IMAGE." >&2
    exit 1
}
args=(--state-dir "$OH_DATA_HOME/state" --image "$OH_IMAGE" --port "$OH_PORT" --language "$OH_LANG" --loopback)
if [[ -n "${OH_PUBLIC_ORIGIN:-}" ]]; then
    args+=(--private-origin "$OH_PUBLIC_ORIGIN")
fi
if [[ -n "${OH_STUDIO_ORIGIN:-}" ]]; then
    args+=(--studio-origin "$OH_STUDIO_ORIGIN")
fi
if [[ -f "$OH_DATA_HOME/model/ready" ]]; then
    args+=(--model "$OH_DATA_HOME/model/qwen.gguf" --llama-server "$OH_DATA_HOME/model/llama-b12903/llama-server" --model-port "${OH_MODEL_PORT:-11435}")
else
    args+=(--settings-provider)
fi
printf 'Starting OpenHands Studio at http://127.0.0.1:%s/\n' "$OH_PORT"
exec .venv/bin/python scripts/serve_production.py "${args[@]}"
