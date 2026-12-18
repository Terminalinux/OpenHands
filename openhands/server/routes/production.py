"""OSS V0 plan API. No arbitrary tool dispatch or agent-generated shell commands."""

from typing import Any

from docker.errors import DockerException
from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import ValidationError

from openhands.controller.production.coordinator import ProductionCoordinator
from openhands.controller.production.models import (
    Overview,
    Snapshot,
    enabled,
    parse_request,
)
from openhands.controller.production.policy import SensitiveText
from openhands.controller.production.project import CHUNK, MIB, InvalidArchive
from openhands.controller.production.run import Conflict
from openhands.server.dependencies import get_dependencies
from openhands.server.shared import config, conversation_manager
from openhands.server.user_auth import get_user_id
from openhands.server.utils import get_conversation_store, validate_conversation_id
from openhands.storage.conversation.conversation_store import ConversationStore
from openhands.utils.async_utils import call_sync_from_async

app = APIRouter(prefix='/api', dependencies=get_dependencies())


def _require_enabled() -> None:
    if not enabled(config.runtime):
        raise HTTPException(404, 'Production plans are disabled.')


async def _coordinator(
    conversation_id: str,
    user_id: str | None = Depends(get_user_id),
    store: ConversationStore = Depends(get_conversation_store),
) -> ProductionCoordinator:
    _require_enabled()
    validate_conversation_id(conversation_id)
    try:
        metadata = await store.get_metadata(conversation_id)
    except FileNotFoundError:
        raise HTTPException(404, 'Conversation not found.') from None
    session = conversation_manager.get_agent_session(conversation_id)
    if metadata.user_id != user_id or (session and session.user_id != user_id):
        raise HTTPException(404, 'Conversation not found.')
    if not session or session.is_closed() or not session.controller:
        raise HTTPException(409, 'Waiting for the conversation sandbox to connect.')
    coordinator = session.controller.production
    if not coordinator:
        raise HTTPException(
            409,
            'A live Docker CodeAct session with the standard editor, finish and shell tools enabled is required.',
        )
    return coordinator


@app.get('/production')
async def overview(
    user_id: str | None = Depends(get_user_id),
    store: ConversationStore = Depends(get_conversation_store),
) -> list[Overview]:
    """Only live sessions owned by the caller. Never start a runtime for a listing."""
    _require_enabled()
    running = await conversation_manager.get_running_agent_loops(user_id)
    results = []
    if running:
        for metadata in await store.get_all_metadata(running):
            if metadata.user_id != user_id or metadata.conversation_id not in running:
                continue
            session = conversation_manager.get_agent_session(metadata.conversation_id)
            if (
                not session
                or session.is_closed()
                or session.user_id != user_id
                or not session.controller
            ):
                continue
            coordinator = session.controller.production
            if coordinator and (entry := coordinator.overview()):
                results.append(entry)
    return results


@app.get('/conversations/{conversation_id}/production')
def read(coordinator: ProductionCoordinator = Depends(_coordinator)) -> Snapshot:
    return coordinator.snapshot()


@app.post('/conversations/{conversation_id}/production')
def update(
    payload: dict[str, Any], coordinator: ProductionCoordinator = Depends(_coordinator)
) -> Snapshot:
    # Validate the discriminated union here to omit possibly sensitive input
    # from FastAPI's default validation error body.
    try:
        request = parse_request.validate_python(payload)
        return coordinator.command(request)
    except ValidationError as exc:
        message = exc.errors(include_input=False, include_context=False)[0]
        detail = (
            message['msg']
            if message['type'] == 'value_error'
            else 'Check the plan fields, commands and limits.'
        )
        raise HTTPException(422, detail) from None
    except SensitiveText as exc:
        raise HTTPException(422, str(exc)) from None
    except Conflict as exc:
        raise HTTPException(409, str(exc)) from None


@app.post('/conversations/{conversation_id}/production/project')
async def import_project(
    request: Request,
    revision: int = Query(ge=0),
    token: str = Query(pattern='^[a-f0-9]{32}$'),
    offset: int = Query(ge=0),
    total: int = Query(gt=0),
    coordinator: ProductionCoordinator = Depends(_coordinator),
) -> Snapshot | None:
    """Upload in order. A snapshot is returned only after installing the complete tree."""
    if request.headers.get('content-type') != 'application/zip':
        raise HTTPException(415, 'A ZIP file is required.')
    limit = coordinator.import_limit_mb
    if not limit:
        raise HTTPException(409, 'Project import is unavailable in this session.')
    if total > limit * MIB:
        raise HTTPException(413, f'ZIP exceeds the limit of {limit} MiB.')
    chunk = bytearray()
    async for part in request.stream():
        if len(chunk) + len(part) > CHUNK:
            raise HTTPException(413, 'Upload in chunks of at most 4 MiB.')
        chunk.extend(part)
    try:
        return await call_sync_from_async(
            coordinator.import_chunk, revision, token, offset, total, bytes(chunk)
        )
    except InvalidArchive as exc:
        raise HTTPException(422, str(exc)) from None
    except Conflict as exc:
        raise HTTPException(409, str(exc)) from None
    except (DockerException, OSError):
        raise HTTPException(
            503, 'Project import failed. Check storage and sandbox availability.'
        ) from None
