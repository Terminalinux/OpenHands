"""Bridge a reviewed plan into the existing event-driven AgentController."""

from pathlib import PurePosixPath
from threading import RLock
from typing import TYPE_CHECKING

from openhands.controller.production.models import (
    Draft,
    Forget,
    Generate,
    Operation,
    Overview,
    Record,
    Remember,
    Request,
    Retry,
    Snapshot,
    Start,
)
from openhands.controller.production.policy import TextPolicy, gate_action
from openhands.controller.production.project import ProjectImport
from openhands.controller.production.run import Conflict, Run
from openhands.controller.production.specialist import Specialist, generate
from openhands.core.exceptions import (
    FunctionCallNotExistsError,
    FunctionCallValidationError,
    LLMMalformedActionError,
    LLMNoActionError,
    LLMResponseError,
)
from openhands.core.schema import AgentState
from openhands.events.action import (
    Action,
    ActionConfirmationStatus,
    AgentFinishAction,
    ChangeAgentStateAction,
    CmdRunAction,
    FileEditAction,
    FileReadAction,
    MessageAction,
    NullAction,
    RecallAction,
)
from openhands.events.event import Event, EventSource
from openhands.events.observation import (
    CmdOutputObservation,
    Observation,
    UserRejectObservation,
)

if TYPE_CHECKING:
    from openhands.controller.agent_controller import AgentController


class ProductionCoordinator:
    """One coordinator per V0 session. The session's controller owns every tool dispatch."""

    KEY = 'production_plan_v1'

    def __init__(
        self,
        controller: 'AgentController',
        workspace: str,
        importer: ProjectImport | None = None,
    ):
        self.controller = controller
        self.root = workspace
        self.importer = importer
        self.importing = False
        self.policy = TextPolicy(controller)
        # API and controller callbacks run on different threads. Never hold
        # this lock while waiting for the provider or the sandbox.
        self.lock = RLock()
        self.worker: Specialist | None = None
        self.busy = False
        self.draining = False
        self.trigger: int | None = None
        self.proposal: Action | None = None
        self.in_flight: Action | None = None
        saved = controller.state.extra_data.get(self.KEY)
        self.run = Run(Record.model_validate(saved) if saved else Record())
        if self.run.active:
            self.run.interrupt(
                'The session restarted. Inspect the workspace before resuming.'
            )
            self._save()

    @property
    def workspace(self) -> str:
        project = self.run.record.project
        return str(PurePosixPath(self.root) / project.folder) if project else self.root

    @property
    def import_limit_mb(self) -> int | None:
        record = self.run.record
        if self.importer and not record.project and record.status == 'idle':
            return self.importer.limit
        return None

    def import_chunk(
        self, revision: int, token: str, offset: int, total: int, chunk: bytes
    ) -> Snapshot | None:
        with self.lock:
            if (
                not self.importer
                or not self.import_limit_mb
                or revision != self.run.record.revision
                or 'start' not in self._actions()
            ):
                raise Conflict(
                    'Import requires a new idle conversation without a repository.'
                )
            importer = self.importer
            self.importing = True
        try:
            project = importer.receive(token, offset, total, chunk)
            if not project:
                return None
            with self.lock:
                self.run.record.project = project
                self.run.log('project_zip', project.folder)
                self._save()
        finally:
            with self.lock:
                self.importing = False
        return self.snapshot()

    @property
    def active(self) -> bool:
        return self.run.active or self.draining

    def _save(self) -> None:
        record = self.run.record
        record.revision += 1
        self.controller.state.extra_data[self.KEY] = record.model_dump(mode='json')
        self.controller.save_state()

    def _actions(self) -> list[Operation]:
        record = self.run.record
        state = self.controller.get_agent_state()
        if self.importing:
            return []
        actions: list[Operation] = []
        if len(record.notes) < 12:
            actions.append('remember')
        if record.notes:
            actions.append('forget')
        if self.run.active:
            actions.append('cancel')
        if (
            record.status == 'running'
            and state == AgentState.RUNNING
            and not record.release_uncertain
        ):
            actions.append('pause')
        if (
            self.busy
            or self.draining
            or self.controller._pending_action is not None
            or self.controller.delegate
            or self.trigger is not None
            or state
            not in (
                AgentState.AWAITING_USER_INPUT,
                AgentState.FINISHED,
                AgentState.STOPPED,
                AgentState.PAUSED,
                AgentState.ERROR,
                AgentState.REJECTED,
                AgentState.RATE_LIMITED,
            )
        ):
            return actions
        if not self.active and state != AgentState.PAUSED:
            actions.extend(['plan', 'start'])
        if record.status == 'paused':
            actions.append('resume')
        if record.status == 'blocked' and not record.release_uncertain:
            actions.append('retry')
        return actions

    def snapshot(self) -> Snapshot:
        with self.lock:
            controller = self.controller
            metrics = controller.conversation_stats.get_combined_metrics()
            usage = metrics.accumulated_token_usage
            flag = controller.state.iteration_flag
            return Snapshot(
                record=self.run.record.model_copy(deep=True),
                agent_state=controller.get_agent_state(),
                model=controller.agent.llm.config.model,
                workspace=self.workspace,
                import_limit_mb=self.import_limit_mb,
                iteration=flag.current_value,
                limit=flag.max_value,
                tokens=(usage.prompt_tokens + usage.completion_tokens) or None,
                cost=metrics.accumulated_cost or None,
                actions=self._actions(),
            )

    def overview(self) -> Overview | None:
        with self.lock:
            record = self.run.record
            if not record.plan:
                return None
            item = record.current
            metrics = self.controller.conversation_stats.get_combined_metrics()
            usage = metrics.accumulated_token_usage
            return Overview(
                conversation_id=self.controller.id,
                goal=record.plan.goal,
                status=record.status,
                agent_state=self.controller.get_agent_state(),
                role=item.role if item else '',
                task=item.title if item else '',
                phase=record.phase,
                reason=record.reason,
                tokens=(usage.prompt_tokens + usage.completion_tokens) or None,
                cost=metrics.accumulated_cost or None,
                done=sum(p.status == 'done' for p in record.progress.values()),
                total=len(record.plan.tasks),
            )

    def command(self, request: Request) -> Snapshot:
        with self.lock:
            if request.revision != self.run.record.revision:
                raise Conflict(
                    'The plan changed. Review the latest state before retrying.'
                )
            if request.action not in self._actions():
                raise Conflict('This operation is unavailable in the current state.')
            self.policy.check(request.model_dump())
            if isinstance(request, Remember):
                self.run.remember(request.text, request.event_id)
            elif isinstance(request, Forget):
                self.run.forget(request.note_id)
            elif request.action in ('pause', 'cancel'):
                self._stop(cancel=request.action == 'cancel')
                return self.snapshot()
            else:
                if isinstance(request, (Generate, Start)):
                    plan = (
                        Draft(goal=request.goal)
                        if isinstance(request, Generate)
                        else request.plan
                    )
                    if self.importer:
                        self.importer.discard()
                    self.run.begin(plan)
                    content = plan.goal
                else:
                    self.run.resume(
                        request.action,
                        request.role if isinstance(request, Retry) else None,
                    )
                    content = f'Production plan · {request.action}'
                self.worker = None
                self.proposal = None
                self._save()
                # Use the normal user-message/recall path. A new session does
                # not consume iterations or contact the model until this point.
                message = MessageAction(content=content)
                self.controller.event_stream.add_event(message, EventSource.USER)
                self.trigger = message.id
                return self.snapshot()
            self._save()
            return self.snapshot()

    def _stop(self, cancel: bool) -> None:
        self.proposal = None
        self.trigger = None
        if cancel:
            self.run.cancel()
            self.draining = True
            self.worker = None
        else:
            self.run.interrupt('Paused by operator. An in-flight tool may finish.')
        self._save()
        self.controller.event_stream.add_event(
            ChangeAgentStateAction(AgentState.STOPPED if cancel else AgentState.PAUSED),
            EventSource.ENVIRONMENT,
        )

    def allow_client(self, event: Event) -> bool:
        """Do not accept forged observations, tool calls or stale decisions from the socket."""
        with self.lock:
            if self.importing:
                return False
            if not self.active:
                return True
            if not isinstance(event, ChangeAgentStateAction):
                return False
            if event.agent_state in (AgentState.STOPPED, AgentState.PAUSED):
                return (
                    event.agent_state == AgentState.STOPPED
                    or 'pause' in self._actions()
                )
            pending = self.controller._pending_action
            return (
                event.agent_state
                in (AgentState.USER_CONFIRMED, AgentState.USER_REJECTED)
                and self.run.record.status == 'running'
                and self.controller.get_agent_state()
                == AgentState.AWAITING_USER_CONFIRMATION
                and pending is not None
                and pending is self.in_flight
                and pending.id >= 0
                and event.cause == pending.id
            )

    def allow_event(self, event: Event) -> bool:
        """Check again on the controller thread after asynchronous event delivery."""
        with self.lock:
            if self.importing and event.source == EventSource.USER:
                return False
            if not self.active or event.source != EventSource.USER:
                return True
            if isinstance(event, MessageAction) and self.trigger == event.id:
                self.trigger = None
                return True
            if isinstance(event, RecallAction):
                return True
            if isinstance(event, Observation) and isinstance(
                self.controller._pending_action, RecallAction
            ):
                return event.cause == self.controller._pending_action.id
            return self.allow_client(event)

    def on_state(self, state: AgentState) -> None:
        with self.lock:
            if state in (
                AgentState.STOPPED,
                AgentState.ERROR,
                AgentState.RATE_LIMITED,
                AgentState.PAUSED,
            ):
                if state != AgentState.PAUSED:
                    self.draining = False
                    self.in_flight = None
                if self.active:
                    self.trigger = None
                    self.proposal = None
                    self.run.interrupt(
                        'Controller paused or stopped. Inspect the conversation before continuing.',
                        state in (AgentState.ERROR, AgentState.RATE_LIMITED),
                    )
                    self._save()
            elif self.active and state in (
                AgentState.USER_CONFIRMED,
                AgentState.USER_REJECTED,
            ):
                pending = self.in_flight
                if pending:
                    approved = state == AgentState.USER_CONFIRMED
                    if self.run.record.phase == 'deploy' and approved:
                        # Record before reissuing the authorized action. Losing
                        # the process from here on must never auto-republish.
                        self.run.record.release_uncertain = True
                    self.run.log(
                        'approved' if approved else 'rejected', event_id=pending.id
                    )
                    self._save()

    def step(self) -> Action:
        """Called under ordinary control limits and the existing stuck detector."""
        with self.lock:
            record = self.run.record
            if (
                self.busy
                or self.draining
                or self.trigger is not None
                or record.status == 'paused'
            ):
                return NullAction()
            if record.status == 'blocked':
                return self._propose(
                    MessageAction(record.reason, wait_for_response=True)
                )
            if record.status not in ('running', 'planning'):
                return NullAction()
            if record.phase in ('verify', 'deploy', 'smoke'):
                if not self.run.all_done() or record.release_uncertain:
                    return self._blocked(
                        'Final checks require complete evidence and a known release state.'
                    )
                return self._propose(
                    gate_action(self.run.plan, record.phase, self.workspace)
                )
            if record.phase == 'complete':
                summary = self.run.finish()
                return self._propose(
                    AgentFinishAction(thought=summary, final_thought=summary)
                )
            planning = record.phase == 'planning'
            if not planning and self.worker is None:
                self.run.assign()
                self.worker = Specialist(
                    self.controller, record, self.workspace, self._failure()
                )
                self._save()
            worker = self.worker
            context = record.model_copy(deep=True)
            self.busy = True
        try:
            graph = None
            candidate: Action | None = None
            try:
                if planning:
                    graph = generate(self.controller, context)
                    self.policy.check(graph.model_dump())
                else:
                    assert worker
                    candidate = worker.step(self.controller.state)
            except (
                FunctionCallValidationError,
                FunctionCallNotExistsError,
                LLMMalformedActionError,
                LLMResponseError,
                LLMNoActionError,
                ValueError,
            ):
                graph = None
                candidate = None
            with self.lock:
                if record is not self.run.record or record.status not in (
                    'running',
                    'planning',
                ):
                    return NullAction()
                if planning:
                    reason = (
                        ''
                        if graph
                        else 'The model returned an invalid graph. Edit the tasks manually or regenerate.'
                    )
                    self.run.draft(graph.tasks if graph else [], reason)
                    return self._propose(
                        MessageAction(
                            reason
                            or 'Draft ready. Review the assignments and enter the final checks before starting.',
                            wait_for_response=True,
                        )
                    )
                assert worker
                return self._handle_worker(worker, candidate)
        finally:
            with self.lock:
                self.busy = False

    def _failure(self) -> str:
        record = self.run.record
        if record.phase == 'repair' and record.repair_source is not None:
            event = self.controller.event_stream.get_event(record.repair_source)
            if (
                isinstance(event, CmdOutputObservation)
                and event.source == EventSource.AGENT
            ):
                return self.policy.excerpt(event.content[-3000:], 3000)
        return ''

    def _handle_worker(self, worker: Specialist, candidate: Action | None) -> Action:
        if candidate and worker.permits(candidate):
            worker.feedback = ''
            return self._propose(candidate)
        if isinstance(candidate, AgentFinishAction) and isinstance(
            candidate.final_thought, str
        ):
            outcome = candidate.outputs.get('outcome')
            summary = self.policy.excerpt(candidate.final_thought)
            if outcome == 'blocked':
                return self._blocked(summary or 'Specialist reported a blocker.')
            changes = worker.review and outcome == 'changes_requested'
            if summary and (outcome == 'done' or changes) and self.run.evidence:
                self.run.handoff(summary, changes)
                self.worker = None
                if self.run.record.status == 'blocked':
                    return self._propose(
                        MessageAction(self.run.record.reason, wait_for_response=True)
                    )
                return self._propose(MessageAction(summary))
        worker.pending_actions.clear()
        worker.corrections += 1
        if self.run.evidence:
            reason = 'Work recorded. The specialist returned an invalid tool call or handoff.'
            hint = (
                'Use finish as a separate tool call when complete. '
                'The outcome must be exactly "done" or "blocked"'
                + (' or "changes_requested"' if worker.review else '')
                + '. Put the explanation in message.'
            )
        else:
            reason = (
                'Read an implementation file before reporting review findings.'
                if worker.review
                else 'A successful file change is required before reporting completion.'
            )
            hint = 'Use str_replace_editor inside the workspace or report a blocker with finish.'
        worker.feedback = f'Correction {worker.corrections}. {reason} {hint}'
        if worker.corrections >= 3:
            return self._blocked(reason)
        self.run.log('retry', reason)
        return self._propose(MessageAction(reason))

    def _blocked(self, reason: str) -> Action:
        self.run.block(reason)
        self.worker = None
        return self._propose(MessageAction(reason, wait_for_response=True))

    def _propose(self, action: Action) -> Action:
        self.proposal = action
        self._save()
        return action

    def dispatch(self, action: Action) -> bool:
        """Called with lock held after the security analyzer, just before publication."""
        if action is not self.proposal:
            return False
        self.proposal = None
        if action.runnable:
            self.in_flight = action
        return True

    def published(self, action: Action) -> None:
        if (
            getattr(action, 'confirmation_state', None)
            == ActionConfirmationStatus.AWAITING_CONFIRMATION
        ):
            self.run.log('requested', event_id=action.id)
            self._save()

    def observe(self, action: Action, result: Observation) -> None:
        """The controller invokes this only on a response matched to the pending action."""
        with self.lock:
            if (
                not self.active
                or self.in_flight is not action
                or action.id != result.cause
            ):
                return
            self.in_flight = None
            if self.draining:
                return
            record = self.run.record
            if result.source != EventSource.AGENT or result.id < 0:
                self.run.block('No trusted runtime result was received.')
            elif (
                isinstance(result, UserRejectObservation)
                or getattr(action, 'confirmation_state', None)
                == ActionConfirmationStatus.REJECTED
            ):
                self.run.block('The operator rejected the requested action.', result.id)
            elif isinstance(action, CmdRunAction):
                if (
                    not isinstance(result, CmdOutputObservation)
                    or result.command != action.command
                    or result.exit_code < 0
                    or record.phase not in ('verify', 'deploy', 'smoke')
                    or (record.phase == 'deploy' and not record.release_uncertain)
                ):
                    self.run.block(
                        'Missing or mismatched command result. Check the runtime.',
                        result.id,
                    )
                else:
                    self.run.result(result.exit_code, result.id)
            elif isinstance(action, (FileEditAction, FileReadAction)) and self.worker:
                self.worker.history.extend([action, result])
                self.run.editor_result(action, result, self.policy.excerpt(action.path))
            else:
                self.run.block('Unexpected tool result.', result.id)
            self._save()
