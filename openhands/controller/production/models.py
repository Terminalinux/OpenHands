"""Typed contract and validated graph for a single conversation's production run."""

import os
from datetime import datetime, timezone
from graphlib import CycleError, TopologicalSorter
from typing import Annotated, Literal, Self
from uuid import uuid4

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    TypeAdapter,
    field_validator,
    model_validator,
)

from openhands.core.schema import AgentState


def enabled(runtime: str) -> bool:
    return (
        runtime == 'docker'
        and os.environ.get('APP_MODE', 'oss').lower() == 'oss'
        and os.environ.get('ENABLE_PRODUCTION_PLANS', 'true').lower() in ('1', 'true')
    )


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


class Input(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True, strict=True)

    @field_validator('*', mode='after')
    @classmethod
    def clean_strings(cls, value: object) -> object:
        if isinstance(value, str) and any(
            (ord(c) < 32 and c not in '\n\t\r') or ord(c) == 127 for c in value
        ):
            raise ValueError('Invalid control character.')
        return value


TaskID = Annotated[int, Field(ge=1, le=9999)]
Goal = Annotated[str, Field(min_length=1, max_length=4000)]
Role = Annotated[str, Field(min_length=1, max_length=64)]
Command = Annotated[str, Field(max_length=1024)]
Status = Literal[
    'idle',
    'planning',
    'draft',
    'running',
    'paused',
    'blocked',
    'cancelled',
    'verified',
    'deployed',
]
Phase = Literal['planning', 'work', 'repair', 'verify', 'deploy', 'smoke', 'complete']
Operation = Literal[
    'plan', 'start', 'pause', 'resume', 'cancel', 'retry', 'remember', 'forget'
]


class WorkItem(Input):
    id: TaskID
    role: Role
    title: str = Field(min_length=1, max_length=600)
    mode: Literal['edit', 'review']
    depends_on: list[TaskID] = Field(default_factory=list, max_length=15)


class Graph(Input):
    tasks: list[WorkItem] = Field(min_length=1, max_length=16)

    @model_validator(mode='after')
    def validate_graph(self) -> Self:
        edges = {task.id: task.depends_on for task in self.tasks}
        if len(edges) != len(self.tasks):
            raise ValueError('Every task must have a unique ID.')
        if not any(task.mode == 'edit' for task in self.tasks):
            raise ValueError('Assign at least one implementation task.')
        for deps in edges.values():
            if len(deps) != len(set(deps)) or set(deps).difference(edges):
                raise ValueError('Dependencies must be distinct IDs in this plan.')
        try:
            TopologicalSorter(edges).prepare()
        except CycleError as exc:
            raise ValueError('Remove circular dependencies.') from exc
        return self


class Plan(Graph):
    goal: Goal
    verify: Command = Field(min_length=1)
    deploy: Command = ''
    smoke: Command = ''
    max_repairs: int = Field(default=1, ge=0, le=3)
    timeout: int = Field(default=600, ge=10, le=1800)

    @model_validator(mode='after')
    def validate_commands(self) -> Self:
        if bool(self.deploy) != bool(self.smoke):
            raise ValueError('Provide both release and post-release commands.')
        for command in (self.verify, self.deploy, self.smoke):
            if (
                '\n' in command
                or '\r' in command
                or (command and command.startswith('#'))
            ):
                raise ValueError('Provide a single command line per stage.')
        return self


class Draft(Input):
    """The model can suggest tasks only. The operator supplies every command."""

    goal: Goal
    tasks: list[WorkItem] = Field(default_factory=list, max_length=16)
    verify: Literal[''] = ''
    deploy: Literal[''] = ''
    smoke: Literal[''] = ''
    max_repairs: int = 1
    timeout: int = 600


class Revision(Input):
    revision: int = Field(ge=0)


class Generate(Revision):
    action: Literal['plan']
    goal: Goal


class Start(Revision):
    action: Literal['start']
    plan: Plan


class Control(Revision):
    action: Literal['pause', 'resume', 'cancel']


class Retry(Revision):
    action: Literal['retry']
    role: Role | None = None


class Remember(Revision):
    action: Literal['remember']
    text: str = Field(min_length=1, max_length=800)
    event_id: int | None = Field(default=None, ge=0)


class Forget(Revision):
    action: Literal['forget']
    note_id: str = Field(pattern='^[0-9a-f]{32}$')


Request = Annotated[
    Generate | Start | Control | Retry | Remember | Forget,
    Field(discriminator='action'),
]
parse_request: TypeAdapter[Request] = TypeAdapter(Request)


class Progress(BaseModel):
    status: Literal['queued', 'running', 'done', 'blocked', 'cancelled'] = 'queued'
    attempts: int = 0
    summary: str = ''
    evidence: list[int] = Field(default_factory=list)


class Entry(BaseModel):
    at: str = Field(default_factory=now)
    kind: str
    task_id: int | None = None
    detail: str = ''
    event_id: int | None = None
    exit_code: int | None = None


class Note(BaseModel):
    id: str = Field(default_factory=lambda: uuid4().hex)
    text: str
    at: str = Field(default_factory=now)
    event_id: int | None = None


class Project(BaseModel):
    folder: str = Field(pattern='^project-[0-9a-f]{12}$')
    sha256: str = Field(pattern='^[0-9a-f]{64}$')
    files: int = Field(ge=1)
    excluded: int = Field(ge=0)


class Record(BaseModel):
    project: Project | None = None
    revision: int = 0
    status: Status = 'idle'
    phase: Phase = 'work'
    plan: Plan | Draft | None = None
    current_id: int | None = None
    progress: dict[int, Progress] = Field(default_factory=dict)
    repairs: int = 0
    reason: str = ''
    journal: list[Entry] = Field(default_factory=list)
    notes: list[Note] = Field(default_factory=list)
    started_at: str | None = None
    ended_at: str | None = None
    repair_source: int | None = None
    repair_reason: str = ''
    repair_evidence: list[int] = Field(default_factory=list)
    release_uncertain: bool = False

    @property
    def current(self) -> WorkItem | None:
        if self.current_id is not None and self.plan:
            return next(item for item in self.plan.tasks if item.id == self.current_id)
        return None


class Snapshot(BaseModel):
    record: Record
    agent_state: AgentState
    model: str
    workspace: str
    iteration: int
    limit: int
    tokens: int | None
    cost: float | None
    actions: list[Operation]
    import_limit_mb: int | None = None


class Overview(BaseModel):
    conversation_id: str
    goal: str
    status: Status
    agent_state: AgentState
    role: str
    task: str
    done: int
    total: int
    phase: Phase = 'work'
    tokens: int | None = None
    cost: float | None = None
    reason: str = ''
