"""Integration tests through CodeAct, event serialization and AgentController.

Only the provider and the sandbox are simulated. Pump the stored events in order
instead of racing a second controller thread.
"""

import json
from unittest.mock import Mock, patch
from uuid import uuid4

import pytest
from litellm import ModelResponse
from pydantic import SecretStr, ValidationError

from openhands.agenthub.codeact_agent.codeact_agent import CodeActAgent
from openhands.controller.agent_controller import AgentController
from openhands.controller.production.coordinator import ProductionCoordinator
from openhands.controller.production.models import Plan, Record, enabled, parse_request
from openhands.controller.production.policy import SensitiveText
from openhands.controller.production.run import Conflict, Run
from openhands.controller.state.state import State
from openhands.core.config import AgentConfig, OpenHandsConfig
from openhands.core.schema import AgentState
from openhands.events import EventSource, EventStream
from openhands.events.action import (
    ActionConfirmationStatus,
    AgentFinishAction,
    ChangeAgentStateAction,
    CmdRunAction,
    FileEditAction,
    FileReadAction,
    MessageAction,
    RecallAction,
)
from openhands.events.event import FileEditSource, FileReadSource
from openhands.events.observation import (
    CmdOutputObservation,
    FileEditObservation,
    FileReadObservation,
    NullObservation,
    UserRejectObservation,
)
from openhands.events.serialization import event_from_dict, event_to_dict
from openhands.llm.llm_registry import LLMRegistry
from openhands.server.services.conversation_stats import ConversationStats
from openhands.storage.memory import InMemoryFileStore

IMPLEMENT = dict(
    id=2, role='Engineer', title='Implement parser', mode='edit', depends_on=[]
)
REVIEW = dict(
    id=1, role='Reviewer', title='Inspect parser', mode='review', depends_on=[2]
)
PLAN = dict(
    goal='Parse logs', tasks=[IMPLEMENT], verify='pytest && python -m build', timeout=30
)
PATH = '/workspace/src/parse.py'


def call(name, **arguments):
    return ModelResponse(
        id=str(uuid4()),
        choices=[
            {
                'index': 0,
                'finish_reason': 'tool_calls',
                'message': {
                    'role': 'assistant',
                    'content': None,
                    'tool_calls': [
                        {
                            'function': {
                                'name': name,
                                'arguments': json.dumps(arguments),
                            },
                            'id': str(uuid4()),
                            'type': 'function',
                        }
                    ],
                },
            }
        ],
    )


def editor(command='create', path=PATH, **extra):
    if command == 'create':
        extra['file_text'] = 'def parse(line): return line'
    return call(
        'str_replace_editor', command=command, path=path, security_risk='LOW', **extra
    )


def finish(outcome='done', message='Implemented parser'):
    return call('finish', outcome=outcome, message=message)


def draft(value):
    return ModelResponse(
        choices=[{'message': {'role': 'assistant', 'content': json.dumps(value)}}]
    )


class Harness:
    def __init__(self):
        self.store = InMemoryFileStore()
        self.sid = uuid4().hex
        self.stream = EventStream(self.sid, self.store)
        config = OpenHandsConfig()
        config.get_llm_config().model = 'gpt-4o'
        config.get_llm_config().api_key = SecretStr('provider-private-fixture')
        registry = LLMRegistry(config)
        stats = ConversationStats(self.store, self.sid, None)
        registry.subscribe(stats.register_llm)
        agent = CodeActAgent(AgentConfig(runtime='docker'), registry)
        self.llm = Mock(side_effect=AssertionError('Unexpected model request'))
        agent.llm._completion = self.llm
        with patch.object(self.stream, 'subscribe'):
            self.controller = AgentController(
                agent=agent,
                event_stream=self.stream,
                conversation_stats=stats,
                iteration_delta=80,
                sid=self.sid,
                file_store=self.store,
                headless_mode=False,
            )
        self.controller.state.agent_state = AgentState.AWAITING_USER_INPUT
        self.coordinator = ProductionCoordinator(self.controller, '/workspace')
        self.controller.production = self.coordinator
        self.cursor = 0

    @property
    def record(self):
        return self.coordinator.run.record

    @property
    def pending(self):
        return self.controller._pending_action

    def command(self, action, **kwargs):
        return self.coordinator.command(
            parse_request.validate_python(
                dict(action=action, revision=self.record.revision, **kwargs)
            )
        )

    async def pump(self):
        for _ in range(120):
            if self.cursor > self.stream.get_latest_event_id():
                return
            event = self.stream.get_event(self.cursor)
            self.cursor += 1
            await self.controller._on_event(event)
            if isinstance(event, RecallAction):
                result = NullObservation('')
                result._cause = event.id
                self.stream.add_event(result, EventSource.ENVIRONMENT)
        pytest.fail('Unbounded controller loop')

    async def start(self, *responses, **options):
        self.llm.side_effect = responses
        self.command('start', plan=PLAN | options)
        await self.pump()

    async def respond(self, obs):
        assert self.pending is not None
        obs._cause = self.pending.id
        obs.tool_call_metadata = self.pending.tool_call_metadata
        self.stream.add_event(obs, EventSource.AGENT)
        await self.pump()
        return obs.id

    async def edited(self, diff='+ added'):
        assert isinstance(self.pending, FileEditAction)
        return await self.respond(
            FileEditObservation(
                content='Editor result',
                path=PATH,
                diff=diff,
                impl_source=FileEditSource.OH_ACI,
            )
        )

    async def read(self, content='parser contents'):
        assert isinstance(self.pending, FileReadAction)
        return await self.respond(
            FileReadObservation(
                content=content, path=PATH, impl_source=FileReadSource.OH_ACI
            )
        )

    async def result(self, exit_code=0, content='', command=None):
        assert isinstance(self.pending, CmdRunAction)
        return await self.respond(
            CmdOutputObservation(
                content=content,
                command=command or self.pending.command,
                exit_code=exit_code,
            )
        )

    async def decide(self, approve=True):
        action = ChangeAgentStateAction(
            AgentState.USER_CONFIRMED if approve else AgentState.USER_REJECTED
        )
        action._cause = self.pending.id
        assert self.coordinator.allow_client(action)
        self.stream.add_event(action, EventSource.USER)
        await self.pump()
        return action

    def commands(self):
        return [e for e in self.stream.search_events() if isinstance(e, CmdRunAction)]


@pytest.fixture
def session(monkeypatch):
    monkeypatch.setattr(
        'openhands.controller.agent_controller.track_agent_task_completed', Mock()
    )
    harness = Harness()
    try:
        yield harness
    finally:
        harness.stream.close()


@pytest.mark.parametrize(
    'patch_plan',
    [
        {'tasks': []},
        {'tasks': [IMPLEMENT, IMPLEMENT]},
        {'tasks': [REVIEW]},
        {'tasks': [IMPLEMENT | dict(depends_on=[22])]},
        {'tasks': [IMPLEMENT | dict(depends_on=[1]), REVIEW]},
        {'tasks': [IMPLEMENT | dict(id=True)]},
        {'tasks': [IMPLEMENT, REVIEW | dict(depends_on=[2, 2])]},
        {'tasks': [IMPLEMENT | dict(role='  ')]},
        {'tasks': [IMPLEMENT | dict(id=i) for i in range(1, 18)]},
        {'goal': ' '},
        {'verify': ' '},
        {'verify': 'echo ok\nexit 1'},
        {'smoke': 'curl -f https://example.org'},
        {'deploy': 'publish'},
        {'timeout': 3},
        {'max_repairs': 4},
        {'approved': True},
    ],
)
def test_untrusted_plan_validation(patch_plan):
    with pytest.raises(ValidationError):
        Plan.model_validate(PLAN | patch_plan)


def test_runtime_capability(monkeypatch):
    monkeypatch.setenv('APP_MODE', 'oss')
    monkeypatch.setenv('ENABLE_PRODUCTION_PLANS', 'true')
    assert enabled('docker')
    assert not enabled('remote') and not enabled('local')
    monkeypatch.setenv('APP_MODE', 'saas')
    assert not enabled('docker')
    monkeypatch.setenv('APP_MODE', 'oss')
    monkeypatch.setenv('ENABLE_PRODUCTION_PLANS', 'false')
    assert not enabled('docker')


@pytest.mark.asyncio
async def test_plan_needs_review_and_cannot_provide_commands(session):
    session.llm.side_effect = [
        draft({'tasks': [IMPLEMENT, REVIEW]}),
        draft({'tasks': [IMPLEMENT], 'deploy': 'publish'}),
    ]
    session.command('plan', goal='Build a parser')
    await session.pump()
    assert session.record.status == 'draft'
    assert session.record.plan.verify == '' and len(session.record.plan.tasks) == 2
    assert session.controller.get_agent_state() == AgentState.AWAITING_USER_INPUT
    session.command('plan', goal='Build another parser')
    await session.pump()
    assert session.record.status == 'draft' and session.record.reason
    assert not session.record.plan.tasks and not session.commands()
    assert session.llm.call_count == 2


@pytest.mark.asyncio
async def test_real_controller_handoffs_and_final_check(session):
    session.command('remember', text='Use the project style')
    await session.start(
        editor(),
        finish(),
        editor('view'),
        finish(message='Parser reviewed'),
        tasks=[REVIEW, IMPLEMENT],
    )
    assert not session.commands()
    assert session.record.current_id == 2
    assert not session.coordinator.allow_client(MessageAction('Interrupt the job'))
    evidence = await session.edited()
    assert session.record.current_id == 1
    assert session.record.progress[2].evidence == [evidence]
    assert not session.commands()
    params = session.llm.call_args.kwargs
    assert params['tools'][0]['function']['parameters']['properties']['command'][
        'enum'
    ] == ['view']
    prompt = str(params['messages'])
    assert 'Implemented parser' in prompt and 'Use the project style' in prompt
    assert 'def parse(line)' not in prompt
    await session.read()
    assert len(session.commands()) == 1 and session.pending.is_static
    assert session.pending.timeout == 40
    assert session.pending.cwd == '/workspace'
    assert session.record.status == 'running'
    result = await session.result()
    assert session.record.status == 'verified'
    assert session.controller.get_agent_state() == AgentState.FINISHED
    assert session.record.journal[-2].event_id == result
    assert session.llm.call_count == 4
    # Native history must remain usable after a controller-authored command.
    history = session.controller.state.history
    session.controller.agent._get_messages(
        history, session.controller.agent._get_initial_user_message(history)
    )
    assert sum(isinstance(e, AgentFinishAction) for e in history) == 1


@pytest.mark.asyncio
async def test_failed_verification_repairs_then_rechecks(session):
    await session.start(
        editor(),
        finish(),
        editor('str_replace', old_str='line', new_str='text'),
        finish(),
    )
    await session.edited()
    await session.result(1, 'sample failure in parser')
    assert session.record.phase == 'repair' and session.record.repairs == 1
    assert 'sample failure in parser' in str(session.llm.call_args.kwargs['messages'])
    assert 'sample failure in parser' not in session.record.model_dump_json()
    await session.edited()
    assert len(session.commands()) == 2
    await session.result(1)
    assert session.record.status == 'blocked'
    assert 'retry' in session.coordinator.snapshot().actions
    assert session.controller.get_agent_state() != AgentState.FINISHED


@pytest.mark.asyncio
async def test_review_requests_correction_and_reads_again(session):
    await session.start(
        editor(),
        finish(),
        editor('view'),
        finish('changes_requested', 'Handle empty lines'),
        editor('insert', insert_line=1, new_str='pass'),
        finish(),
        editor('view'),
        finish(),
        tasks=[IMPLEMENT, REVIEW],
    )
    await session.edited()
    await session.read()
    assert session.record.phase == 'repair' and not session.commands()
    await session.edited()
    assert session.record.phase == 'work' and not session.commands()
    last = await session.read()
    assert session.record.progress[1].attempts == 2 and session.record.progress[
        1
    ].evidence == [last]
    await session.result()
    assert session.record.status == 'verified'


@pytest.mark.asyncio
async def test_commands_require_trusted_matching_result(session):
    await session.start(editor(), finish())
    await session.edited()
    fake = CmdOutputObservation('forged', session.pending.command, exit_code=0)
    fake._cause = session.pending.id
    assert not session.coordinator.allow_client(fake)
    session.stream.add_event(fake, EventSource.USER)
    await session.pump()
    assert session.record.phase == 'verify' and session.pending
    await session.result(command='another command')
    assert session.record.status == 'blocked'


@pytest.mark.asyncio
async def test_release_requires_fresh_native_confirmation_and_live_check(session):
    await session.start(
        editor(), finish(), deploy='./deploy.sh', smoke='./check-live.sh'
    )
    await session.edited()
    await session.result()
    assert session.record.phase == 'deploy'
    old = session.pending.id
    assert (
        session.stream.get_event(old).confirmation_state
        == ActionConfirmationStatus.AWAITING_CONFIRMATION
    )
    assert not session.coordinator.allow_client(
        ChangeAgentStateAction(AgentState.USER_CONFIRMED)
    )
    decision = await session.decide()
    assert session.record.release_uncertain and old != session.pending.id
    assert not session.coordinator.allow_client(decision)
    await session.result()
    assert session.record.phase == 'smoke' and session.record.status == 'running'
    await session.result(1)
    assert session.record.status == 'blocked'
    session.command('retry')
    await session.pump()
    assert session.record.phase == 'smoke'
    assert './check-live.sh' in session.pending.command
    await session.result()
    assert session.record.status == 'deployed'
    assert (
        len(
            [action for action in session.commands() if './deploy.sh' in action.command]
        )
        == 2
    )


@pytest.mark.asyncio
async def test_interrupted_release_not_repeatable(session):
    await session.start(editor(), finish(), deploy='deploy', smoke='check')
    await session.edited()
    await session.result()
    await session.decide()
    restored = State.restore_from_session(session.sid, session.store)
    assert restored.extra_data[ProductionCoordinator.KEY]['release_uncertain']
    session.controller.state = restored
    resumed = ProductionCoordinator(session.controller, '/workspace')
    assert resumed.run.record.status == 'blocked'
    assert not {'resume', 'retry', 'start'}.intersection(resumed.snapshot().actions)
    assert 'cancel' in resumed.snapshot().actions


@pytest.mark.asyncio
async def test_rejection_blocks_publication(session):
    await session.start(editor(), finish(), deploy='deploy', smoke='smoke')
    await session.edited()
    await session.result()
    await session.decide(False)
    await session.respond(UserRejectObservation('Rejected'))
    assert session.record.status == 'blocked'
    assert not any('smoke' in cmd.command for cmd in session.commands())
    session.command('retry')
    await session.pump()
    assert session.record.phase == 'verify'
    await session.result()
    assert (
        session.pending.confirmation_state
        == ActionConfirmationStatus.AWAITING_CONFIRMATION
    )


@pytest.mark.asyncio
async def test_operator_pause_resume_cancel_and_reassign(session):
    await session.start(editor(), finish('blocked', 'Need more information'))
    session.command('pause')
    await session.pump()
    assert (
        session.record.status == 'paused'
        and 'resume' not in session.coordinator.snapshot().actions
    )
    await session.edited()
    assert 'resume' in session.coordinator.snapshot().actions
    session.command('resume')
    await session.pump()
    assert session.record.status == 'blocked'
    session.llm.side_effect = [editor('view')]
    session.command('retry', role='Maintainer')
    await session.pump()
    assert session.record.current.role == 'Maintainer'
    session.command('cancel')
    await session.pump()
    assert session.record.status == 'cancelled'
    assert not session.commands()


@pytest.mark.asyncio
async def test_cancel_at_provider_boundary_discards_late_edit(session):
    def cancel(**kwargs):
        session.command('cancel')
        return editor()

    session.llm.side_effect = cancel
    session.command('start', plan=PLAN)
    await session.pump()
    assert session.record.status == 'cancelled'
    assert not any(
        isinstance(e, FileEditAction) for e in session.stream.search_events()
    )


@pytest.mark.asyncio
async def test_specialists_cannot_expand_permissions_or_fake_completion(session):
    await session.start(
        call('execute_bash', command='pytest'),
        editor(path='/workspace/../etc/hosts'),
        finish(),
    )
    assert session.record.status == 'blocked' and not session.commands()
    assert not any(
        isinstance(e, FileEditAction) for e in session.stream.search_events()
    )


@pytest.mark.asyncio
async def test_resumed_handoff_corrects_missing_outcome_without_rewriting(session):
    await session.start(
        editor(),
        editor('view'),
        call('finish', message='Implemented parser'),
        finish('invalid'),
        finish(),
    )
    session.command('pause')
    await session.pump()
    change = await session.edited()
    session.command('resume')
    await session.pump()
    prompt = str(session.llm.call_args.kwargs['messages'])
    assert 'already recorded changes' in prompt and PATH in prompt
    await session.read()
    for attempt in (1, 2):
        params = session.llm.call_args_list[attempt + 2].kwargs
        hint = params['messages'][-1]
        assert hint.role == 'user' and f'Correction {attempt}' in str(hint)
        assert 'outcome' in str(hint) and 'message' in str(hint)
    assert session.record.progress[2].evidence == [change]
    assert len(session.commands()) == 1
    await session.result()
    assert session.record.status == 'verified'


@pytest.mark.asyncio
async def test_noop_editor_does_not_prove_completion(session):
    await session.start(editor(), finish(), finish(), finish())
    await session.edited(diff='')
    assert session.record.status == 'blocked' and not session.commands()


@pytest.mark.asyncio
async def test_read_only_role_denies_edits_and_failed_read(session):
    await session.start(
        editor(),
        finish(),
        editor(),
        editor('view'),
        finish(),
        finish(),
        tasks=[IMPLEMENT, REVIEW],
    )
    await session.edited()
    await session.read(content='ERROR:\nFile does not exist')
    assert session.record.status == 'blocked' and not session.commands()
    assert (
        sum(isinstance(e, FileEditAction) for e in session.stream.search_events()) == 1
    )


def test_note_scope_secrets_revision_and_removal(session):
    stale = parse_request.validate_python(
        dict(action='remember', revision=0, text='first')
    )
    session.coordinator.command(stale)
    with pytest.raises(Conflict):
        session.coordinator.command(stale)
    with pytest.raises(Conflict):
        session.command('remember', text='unrelated', event_id=100)
    session.stream.set_secrets({'secret': 'known-sensitive-value'})
    for text in [
        'token=do-not-persist',
        'known-sensitive-value',
        'provider-private-fixture',
        '-----BEGIN RSA PRIVATE KEY-----',
    ]:
        with pytest.raises(SensitiveText):
            session.command('remember', text=text)
    assert 'known-sensitive-value' not in session.record.model_dump_json()
    session.command('forget', note_id=session.record.notes[0].id)
    assert not session.record.notes
    assert 'first' not in session.record.model_dump_json()
    assert not Run(Record()).record.notes


@pytest.mark.parametrize(
    'action', [FileReadAction(PATH), FileEditAction(PATH, command='create')]
)
def test_file_approval_survives_event_stream_without_breaking_legacy_sandbox(action):
    assert 'confirmation_state' not in event_to_dict(action)['args']
    for decision in (
        ActionConfirmationStatus.AWAITING_CONFIRMATION,
        ActionConfirmationStatus.REJECTED,
    ):
        action.confirmation_state = decision
        assert event_from_dict(event_to_dict(action)).confirmation_state == decision


@pytest.mark.asyncio
async def test_regular_chat_stays_on_original_codeact_path(session):
    session.llm.side_effect = [finish()]
    session.stream.add_event(MessageAction('Normal task'), EventSource.USER)
    await session.pump()
    assert session.controller.get_agent_state() == AgentState.FINISHED
    assert session.record.status == 'idle'


@pytest.mark.asyncio
async def test_cancel_before_queued_approval_prevents_release(session):
    await session.start(editor(), finish(), deploy='publish', smoke='probe')
    await session.edited()
    await session.result()
    decision = ChangeAgentStateAction(AgentState.USER_CONFIRMED)
    decision._cause = session.pending.id
    assert session.coordinator.allow_client(decision)
    session.stream.add_event(decision, EventSource.USER)
    session.command('cancel')
    await session.pump()
    assert session.record.status == 'cancelled'
    assert all(
        'publish' not in cmd.command
        or cmd.confirmation_state == ActionConfirmationStatus.AWAITING_CONFIRMATION
        for cmd in session.commands()
    )


@pytest.mark.asyncio
async def test_retry_deploy_needs_new_verify_and_approval(session):
    await session.start(editor(), finish(), deploy='publish', smoke='probe')
    await session.edited()
    await session.result()
    old = await session.decide()
    await session.result(2)
    assert session.record.status == 'blocked'
    session.command('retry')
    await session.pump()
    assert session.record.phase == 'verify'
    await session.result()
    assert not session.coordinator.allow_client(old)
    await session.decide()
    await session.result()
    await session.result()
    assert session.record.status == 'deployed'
    completed = [
        (e.kind, e.exit_code) for e in session.record.journal if e.exit_code is not None
    ]
    assert completed == [
        ('verify', 0),
        ('deploy', 2),
        ('verify', 0),
        ('deploy', 0),
        ('smoke', 0),
    ]


@pytest.mark.asyncio
async def test_context_window_keeps_assignment_and_latest_complete_tool_group(session):
    await session.start(editor('view'), editor('view'), editor(), finish())
    await session.read('older context')
    worker = session.coordinator.worker
    with patch.object(
        worker.llm,
        'get_token_count',
        side_effect=lambda messages: 100000 if len(messages) > 4 else 200,
    ):
        await session.read('latest context')
    messages = session.llm.call_args.kwargs['messages']
    assert 'Parse logs' in str(messages)
    assert 'older context' not in str(messages)
    assert 'latest context' in str(messages)
    assert [m.role for m in messages[-2:]] == ['assistant', 'tool']
    assert messages[-1].tool_call_id == messages[-2].tool_calls[0].id


@pytest.mark.asyncio
async def test_import_scopes_the_worker_and_the_whole_plan_check(session):
    import io
    import zipfile

    from openhands.controller.production.project import ProjectImport

    data = io.BytesIO()
    with zipfile.ZipFile(data, 'w') as archive:
        archive.writestr('src/parse.py', b'return None')
    raw = data.getvalue()
    coordinator = session.coordinator

    def write(tree):
        assert 'start' not in coordinator.snapshot().actions
        assert not coordinator.allow_client(MessageAction('not now'))
        assert tree.read(20).startswith(b'project-')

    coordinator.importer = ProjectImport(write, 1000, 0)
    with pytest.raises(Conflict):
        coordinator.import_chunk(1, 'a', 0, len(raw), raw)
    snapshot = coordinator.import_chunk(0, 'a', 0, len(raw), raw)
    assert snapshot.workspace.startswith('/workspace/project-')
    assert snapshot.import_limit_mb is None
    assert snapshot.record.status == 'idle' and not session.commands()
    with pytest.raises(Conflict):
        coordinator.import_chunk(snapshot.record.revision, 'a', 0, len(raw), raw)
    path = snapshot.workspace + '/parse.py'
    await session.start(editor(path='/workspace/other'), editor(path=path), finish())
    assert session.pending.path == path
    await session.respond(
        FileEditObservation(
            content='Updated',
            path=path,
            diff='+ code',
            impl_source=FileEditSource.OH_ACI,
        )
    )
    assert session.pending.cwd == snapshot.workspace
    await session.result()
    assert session.record.status == 'verified'
    assert session.record.project == snapshot.record.project
    restored = ProductionCoordinator(session.controller, '/workspace')
    assert restored.workspace == snapshot.workspace
