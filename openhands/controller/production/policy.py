"""Trust boundaries for operator text, handoffs and final commands."""

import re
from collections.abc import Iterable
from shlex import quote
from typing import TYPE_CHECKING

from openhands.controller.production.models import Phase, Plan
from openhands.events.action import (
    ActionConfirmationStatus,
    ActionSecurityRisk,
    CmdRunAction,
)

if TYPE_CHECKING:
    from openhands.controller.agent_controller import AgentController

# Defense in depth, in addition to EventStream's configured secret substitution.
_CREDENTIAL = re.compile(
    r'-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:https?|ssh)://[^/\s@]+:[^/\s@]+@'
    r'|\b(?:bearer|basic)\s+[a-z0-9._~+/=-]{8,}'
    r'|\b(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|xox[bp]-|AKIA)[a-z0-9_-]{12,}'
    r'|(?:password|passwd|api[_-]?key|access[_-]?key|secret|token|authorization)'
    r"""["']?\s*[:=]\s*["']?(?!\$)[^\s"']{4,}""",
    re.IGNORECASE,
)


def restricted_path(parts: Iterable[str]) -> bool:
    """Keep credentials and repository metadata outside specialist and ZIP access."""
    return any(
        part.lower()
        in {
            '.git',
            '.ssh',
            '.aws',
            '.npmrc',
            '.netrc',
            '.gnupg',
            '.pypirc',
            'id_rsa',
            'id_ed25519',
            'id_ecdsa',
            'id_dsa',
        }
        or re.search(r'(?i)^\.env(?:\.|$)|\.(?:pem|p12|pfx|key)$', part)
        for part in parts
    )


class SensitiveText(ValueError):
    """The plan would persist a probable credential."""


class TextPolicy:
    def __init__(self, controller: 'AgentController'):
        self.controller = controller

    def sensitive(self, text: str) -> bool:
        if _CREDENTIAL.search(text):
            return True
        key = self.controller.agent.llm.config.api_key
        if key and key.get_secret_value() and key.get_secret_value() in text:
            return True
        return any(
            value and value in text
            for value in list(self.controller.event_stream.secrets.values())
        )

    def check(self, value: object) -> None:
        if isinstance(value, str) and self.sensitive(value):
            raise SensitiveText(
                'Remove credentials. Configure secrets in OpenHands and reference environment variables.'
            )
        if isinstance(value, dict):
            for child in value.values():
                self.check(child)
        if isinstance(value, list):
            for child in value:
                self.check(child)

    def excerpt(self, text: str, limit: int = 600) -> str:
        if self.sensitive(text):
            return '[Sensitive content withheld]'
        return ' '.join(text.split())[:limit]


def gate_action(plan: Plan, phase: Phase, workspace: str) -> CmdRunAction:
    """Use an isolated, bounded shell inside the conversation's existing Docker runtime."""
    command = {'verify': plan.verify, 'deploy': plan.deploy, 'smoke': plan.smoke}[phase]
    if not command:
        raise ValueError('Missing operator command.')
    release = phase == 'deploy'
    action = CmdRunAction(
        command=f'timeout --kill-after=5s {plan.timeout}s bash -e -o pipefail -c {quote(command)}',
        cwd=workspace,
        is_static=True,
        thought=f'Production plan · {phase}',
        security_risk=ActionSecurityRisk.HIGH if release else ActionSecurityRisk.MEDIUM,
        confirmation_state=ActionConfirmationStatus.AWAITING_CONFIRMATION
        if release
        else ActionConfirmationStatus.CONFIRMED,
    )
    # Keep a little time to collect the exit code of timeout(1).
    action.set_hard_timeout(plan.timeout + 10, blocking=True)
    return action
