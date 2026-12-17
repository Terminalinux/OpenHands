"""Deterministic state transitions. No model, shell, network or filesystem calls."""

from openhands.controller.production.models import (
    Draft,
    Entry,
    Note,
    Operation,
    Plan,
    Progress,
    Record,
    WorkItem,
    now,
)
from openhands.events.action import Action, FileEditAction, FileReadAction
from openhands.events.observation import (
    FileEditObservation,
    FileReadObservation,
    Observation,
)


class Conflict(Exception):
    """A valid command no longer applies to the current state."""


class Run:
    def __init__(self, record: Record):
        self.record = record

    @property
    def active(self) -> bool:
        return self.record.status in ('planning', 'running', 'paused', 'blocked')

    @property
    def plan(self) -> Plan:
        plan = self.record.plan
        if not isinstance(plan, Plan):
            raise Conflict('Review the plan before starting.')
        return plan

    def log(
        self,
        kind: str,
        detail: str = '',
        event_id: int | None = None,
        exit_code: int | None = None,
    ) -> None:
        record = self.record
        record.journal.append(
            Entry(
                kind=kind,
                task_id=record.current_id,
                detail=detail,
                event_id=event_id,
                exit_code=exit_code,
            )
        )
        del record.journal[:-500]

    def begin(self, plan: Draft | Plan) -> None:
        planning = isinstance(plan, Draft)
        self.record = Record(
            revision=self.record.revision,
            project=self.record.project,
            notes=self.record.notes,
            started_at=now(),
            plan=plan,
            status='planning' if planning else 'running',
            phase='planning' if planning else 'work',
            progress={item.id: Progress() for item in plan.tasks},
        )
        self.log(self.record.status)

    def draft(self, tasks: list[WorkItem], reason: str = '') -> None:
        record = self.record
        assert isinstance(record.plan, Draft)
        record.plan.tasks = tasks
        record.status = 'draft'
        record.reason = reason
        record.ended_at = now()
        self.log('draft', reason)

    def assign(self) -> None:
        record = self.record
        if record.phase == 'repair':
            self.log('repair', record.repair_reason)
            return
        if record.current_id is None:
            for task in self.plan.tasks:
                if record.progress[task.id].status == 'queued' and all(
                    record.progress[dep].status == 'done' for dep in task.depends_on
                ):
                    record.current_id = task.id
                    break
        current = record.current
        if not current:
            raise Conflict('No task is ready. Inspect the approved graph.')
        progress = record.progress[current.id]
        progress.status = 'running'
        progress.attempts += 1
        self.log('work', current.role)

    def block(self, reason: str, event_id: int | None = None) -> None:
        record = self.record
        if record.phase == 'planning':
            self.draft([], reason)
            return
        record.reason = reason
        record.status = 'blocked'
        if record.current_id is not None:
            record.progress[record.current_id].status = 'blocked'
        self.log('blocked', reason, event_id)

    def interrupt(self, reason: str, error: bool = False) -> None:
        record = self.record
        if not self.active:
            return
        if record.release_uncertain:
            self.block(
                'Release outcome unknown. Check the target before starting another plan.'
            )
        elif record.phase == 'planning' or error:
            self.block(reason)
        elif record.status == 'running':
            record.status = 'paused'
            record.reason = reason
            self.log('paused', reason)

    def cancel(self) -> None:
        record = self.record
        record.status = 'cancelled'
        record.ended_at = now()
        record.reason = 'Already dispatched tools may finish. Check the workspace before restarting.'
        if record.release_uncertain:
            record.reason = (
                'Release outcome unknown. Inspect the target before another release.'
            )
        for progress in record.progress.values():
            if progress.status != 'done':
                progress.status = 'cancelled'
        self.log('cancelled', record.reason)

    def resume(self, operation: Operation, role: str | None = None) -> None:
        record = self.record
        if record.release_uncertain:
            raise Conflict(
                'Release outcome unknown. Inspect the target before another release.'
            )
        if role:
            if not record.current or record.phase != 'work':
                raise Conflict('Only an assigned work item can be reassigned.')
            record.current.role = role
        if operation == 'retry' and record.phase == 'deploy':
            # An explicit retry must pass verification and obtain fresh approval.
            record.phase = 'verify'
        record.status = 'running'
        record.reason = ''
        self.log(operation, role or '')

    def remember(self, text: str, event_id: int | None) -> None:
        record = self.record
        if event_id is not None and not any(
            e.event_id == event_id for e in record.journal
        ):
            raise Conflict('Select an event from this run.')
        if len(record.notes) >= 12:
            raise Conflict('Remove a note before adding another.')
        record.notes.append(Note(text=text, event_id=event_id))
        self.log('remember', event_id=event_id)

    def forget(self, note_id: str) -> None:
        for note in self.record.notes:
            if note.id == note_id:
                self.record.notes.remove(note)
                self.log('forget')
                return
        raise Conflict('This note no longer exists.')

    @property
    def evidence(self) -> list[int]:
        record = self.record
        if record.phase == 'repair':
            return record.repair_evidence
        assert record.current_id is not None
        return record.progress[record.current_id].evidence

    def editor_result(self, action: Action, result: Observation, path: str) -> None:
        item = self.record.current
        reviewing = (
            self.record.phase == 'work' and item is not None and item.mode == 'review'
        )
        read = (
            isinstance(action, FileReadAction)
            and isinstance(result, FileReadObservation)
            and action.path == result.path
        )
        edit = (
            isinstance(action, FileEditAction)
            and isinstance(result, FileEditObservation)
            and action.path == result.path
            and bool(result.diff)
        )
        success = bool(result.content.strip()) and not result.content.startswith(
            'ERROR:'
        )
        if not success or not (read or edit):
            self.log('failed', 'Editor returned no usable result.', result.id)
            return
        self.log('edit' if edit else 'read', path, event_id=result.id)
        if (edit and not reviewing) or (
            read
            and reviewing
            and not result.content.startswith("Here's the files and directories")
        ):
            self.evidence.append(result.id)

    def repair(self, reason: str, source: int | None = None) -> None:
        record = self.record
        if record.repairs >= self.plan.max_repairs:
            self.block(f'Automatic repair limit reached. {reason}', source)
            return
        record.repairs += 1
        record.repair_reason = reason
        record.repair_source = source
        record.repair_evidence = []
        record.phase = 'repair'

    def handoff(self, summary: str, changes_requested: bool = False) -> None:
        record = self.record
        if not self.evidence:
            raise Conflict('No editor evidence for this assignment.')
        if record.phase == 'repair':
            self.log('done', summary)
            # Review findings require a new read-only review of the corrected work.
            record.phase = 'work' if record.current_id is not None else 'verify'
            return
        item = record.current
        assert item
        progress = record.progress[item.id]
        progress.summary = summary
        if changes_requested:
            progress.evidence = []
            self.repair(summary)
            return
        progress.status = 'done'
        self.log('done', summary)
        record.current_id = None
        if self.all_done():
            record.phase = 'verify'

    def all_done(self) -> bool:
        return all(
            self.record.progress[item.id].status == 'done'
            and self.record.progress[item.id].evidence
            for item in self.plan.tasks
        )

    def result(self, exit_code: int, event_id: int) -> None:
        record = self.record
        phase = record.phase
        self.log(phase, event_id=event_id, exit_code=exit_code)
        if phase == 'deploy':
            if exit_code in (124, 137):
                self.block(
                    'Deployment timed out. Inspect the target before any further release.',
                    event_id,
                )
                return
            record.release_uncertain = False
        if exit_code != 0:
            reason = f'{phase} exited with code {exit_code}. See event #{event_id}.'
            if (
                phase == 'verify'
                and exit_code > 0
                and exit_code not in (124, 125, 126, 127, 137)
            ):
                self.repair(reason, event_id)
            else:
                self.block(reason, event_id)
            return
        if phase == 'verify' and self.plan.deploy:
            record.phase = 'deploy'
        elif phase == 'deploy':
            record.phase = 'smoke'
        elif phase in ('verify', 'smoke'):
            record.phase = 'complete'
        else:
            raise Conflict('Unexpected command result.')

    def finish(self) -> str:
        record = self.record
        required = ['verify', 'deploy', 'smoke'] if self.plan.deploy else ['verify']
        # A retry of smoke or deploy must preserve evidence for the preceding
        # successful stages. Take the latest result of each stage in journal order.
        latest: dict[str, Entry] = {}
        for row in record.journal:
            if row.kind in required and row.exit_code is not None:
                latest.pop(row.kind, None)
                latest[row.kind] = row
        last = list(latest.values())
        if (
            record.phase != 'complete'
            or not self.all_done()
            or record.release_uncertain
            or [row.kind for row in last] != required
            or any(row.exit_code != 0 or row.event_id is None for row in last)
        ):
            raise Conflict('Missing final command evidence.')
        record.status = 'deployed' if self.plan.deploy else 'verified'
        record.ended_at = now()
        self.log(record.status)
        checks = ', '.join(f'{row.kind} #{row.event_id} (exit 0)' for row in last)
        return (
            f'Plan {record.status}. Completed {len(record.progress)} tasks. {checks}.'
        )
