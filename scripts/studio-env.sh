# Shared settings for the portable, single-user deployment.
: "${OH_DATA_HOME:=${XDG_DATA_HOME:-$HOME/.local/share}/openhands-studio}"
: "${OH_IMAGE:=ghcr.io/openhands/runtime@sha256:be044585280a14d60fab68a25ec1882b228792ac06585b1b016983ac7003847c}"
: "${OH_PORT:=3000}"
: "${OH_LANG:=ru}"
if [[ "$OH_DATA_HOME" != /* ]]; then
    echo "OH_DATA_HOME must be an absolute path outside the application." >&2
    exit 2
fi
if [[ -z "$OH_IMAGE" || "$OH_IMAGE" == -* || "$OH_IMAGE" =~ [[:space:]] ]]; then
    echo "Invalid Docker image reference." >&2
    exit 2
fi
