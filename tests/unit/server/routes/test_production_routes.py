from unittest.mock import AsyncMock, MagicMock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from openhands.controller.production.models import Overview, Record, Snapshot
from openhands.controller.production.policy import SensitiveText
from openhands.controller.production.run import Conflict
from openhands.core.schema import AgentState
from openhands.server.routes import production
from openhands.storage.data_models.conversation_metadata import ConversationMetadata

URL = '/api/conversations/demo/production'


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setenv('ENABLE_PRODUCTION_PLANS', 'true')
    monkeypatch.setenv('APP_MODE', 'oss')
    monkeypatch.setattr(production.config, 'runtime', 'docker')
    app = FastAPI()
    app.include_router(production.app)
    store = AsyncMock()
    metadata = ConversationMetadata('demo', None, user_id='owner')
    store.get_metadata.return_value = metadata
    store.get_all_metadata.return_value = [
        metadata,
        ConversationMetadata('other', None, user_id='another'),
    ]
    manager = MagicMock()
    manager.get_running_agent_loops = AsyncMock(return_value={'demo', 'other'})
    session = manager.get_agent_session.return_value
    session.user_id = 'owner'
    session.is_closed.return_value = False
    coordinator = session.controller.production
    coordinator.snapshot.return_value = Snapshot(
        record=Record(),
        agent_state=AgentState.AWAITING_USER_INPUT,
        model='model',
        workspace='/workspace',
        iteration=0,
        limit=100,
        tokens=None,
        cost=None,
        actions=['start'],
    )
    coordinator.overview.return_value = Overview(
        conversation_id='demo',
        goal='demo',
        status='running',
        agent_state=AgentState.RUNNING,
        role='Writer',
        task='Write',
        done=0,
        total=1,
    )
    monkeypatch.setattr(production, 'conversation_manager', manager)
    app.dependency_overrides[production.get_user_id] = lambda: 'owner'
    app.dependency_overrides[production.get_conversation_store] = lambda: store
    with TestClient(app) as client:
        yield client, store, manager, session, coordinator


def test_ownership_and_visibility(api):
    client, store, manager, session, coordinator = api
    assert client.get(URL).json()['actions'] == ['start']
    assert [r['conversation_id'] for r in client.get('/api/production').json()] == [
        'demo'
    ]
    session.user_id = 'different'
    assert client.get(URL).status_code == 404
    assert client.get('/api/production').json() == []
    session.user_id = 'owner'
    store.get_metadata.return_value.user_id = None
    assert client.post(URL, json={'action': 'pause', 'revision': 3}).status_code == 404
    coordinator.command.assert_not_called()


def test_offline_and_disabled_sessions_do_not_start_sandboxes(api, monkeypatch):
    client, store, manager, session, coordinator = api
    session.is_closed.return_value = True
    assert client.get(URL).status_code == 409
    monkeypatch.setenv('ENABLE_PRODUCTION_PLANS', 'false')
    assert client.get(URL).status_code == 404
    assert client.get('/api/production').status_code == 404
    manager.maybe_start_agent_loop.assert_not_called()


def test_request_validation_avoids_echoing_secrets_and_reports_conflicts(api):
    client, store, manager, session, coordinator = api
    data = {'action': 'remember', 'revision': 2, 'text': 'not-a-public-value'}
    result = client.post(URL, json=data | {'extra': 'not-a-public-value'})
    assert result.status_code == 422
    assert 'not-a-public-value' not in result.text
    coordinator.command.side_effect = SensitiveText('Remove credentials.')
    result = client.post(URL, json=data)
    assert result.status_code == 422 and 'not-a-public-value' not in result.text
    coordinator.command.side_effect = Conflict('Review latest.')
    assert client.post(URL, json=data).status_code == 409


@pytest.mark.parametrize('v1', ['0', '1'])
def test_v0_only_install_does_not_pull_v1_images(monkeypatch, tmp_path, v1):
    from openhands.app_server.config import config_from_env
    from openhands.app_server.sandbox.docker_sandbox_spec_service import (
        DockerSandboxSpecServiceInjector,
    )

    monkeypatch.setenv('ENABLE_V1', v1)
    monkeypatch.setenv('OH_PERSISTENCE_DIR', str(tmp_path))
    monkeypatch.setenv('RUNTIME', 'docker')
    injector = config_from_env().sandbox_spec
    assert isinstance(injector, DockerSandboxSpecServiceInjector)
    assert injector.pull_if_missing == (v1 == '1')


def test_project_chunks_require_ownership_and_bounded_zip_payload(api):
    client, store, manager, session, coordinator = api
    params = {'token': 'a' * 32, 'revision': 1, 'offset': 0, 'total': 10}
    coordinator.import_limit_mb = 1
    coordinator.import_chunk.return_value = None

    def send(kind='application/zip'):
        return client.post(
            URL + '/project',
            params=params,
            headers={'content-type': kind},
            content=b'PK\x03\x04',
        )

    assert send('text/plain').status_code == 415
    session.user_id = 'another'
    assert send().status_code == 404
    session.user_id = 'owner'
    params['total'] = 1048577
    assert send().status_code == 413
    params['total'] = 10
    coordinator.import_chunk.assert_not_called()
    result = send()
    assert result.status_code == 200 and result.json() is None
    coordinator.import_chunk.assert_called_once_with(1, 'a' * 32, 0, 10, b'PK\x03\x04')
    coordinator.import_chunk.side_effect = Conflict('Upload changed')
    assert send().status_code == 409
    coordinator.import_chunk.side_effect = OSError('sensitive details')
    failed = send()
    assert failed.status_code == 503 and 'sensitive details' not in failed.text
    coordinator.import_limit_mb = None
    assert send().status_code == 409
