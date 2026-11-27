from __future__ import annotations

from enum import Enum


class ThreatState(str, Enum):
    UNDETECTED = "No detectada"
    TRACKED = "Rastreada"
    EVALUATED_INNOCUOUS = "Evaluada (inocua)"
    EVALUATED_LETHAL = "Evaluada (letal)"
    ENGAGED = "Enganchada"
    NEUTRALIZED = "Neutralizada"
    IMPACT = "Impacto"
    PASSED = "Pasada"


TERMINAL_STATES = {
    ThreatState.NEUTRALIZED,
    ThreatState.IMPACT,
    ThreatState.PASSED,
}

ALLOWED_TRANSITIONS: dict[ThreatState, set[ThreatState]] = {
    ThreatState.UNDETECTED: {ThreatState.TRACKED, ThreatState.IMPACT},
    ThreatState.TRACKED: {
        ThreatState.EVALUATED_INNOCUOUS,
        ThreatState.EVALUATED_LETHAL,
        ThreatState.IMPACT,
        ThreatState.PASSED,
    },
    ThreatState.EVALUATED_INNOCUOUS: {ThreatState.PASSED},
    ThreatState.EVALUATED_LETHAL: {
        ThreatState.ENGAGED,
        ThreatState.IMPACT,
        ThreatState.PASSED,
        ThreatState.NEUTRALIZED,
    },
    ThreatState.ENGAGED: {
        ThreatState.NEUTRALIZED,
        ThreatState.EVALUATED_LETHAL,
        ThreatState.IMPACT,
        ThreatState.PASSED,
    },
    ThreatState.NEUTRALIZED: set(),
    ThreatState.IMPACT: set(),
    ThreatState.PASSED: set(),
}


class InvalidTransition(ValueError):
    pass


def transition(threat, new_state: ThreatState) -> None:
    current = threat.state
    if new_state == current:
        return
    if new_state not in ALLOWED_TRANSITIONS[current]:
        raise InvalidTransition(
            f"Transicion invalida para amenaza {getattr(threat, 'id', '?')}: "
            f"{current.value} -> {new_state.value}"
        )
    threat.state = new_state
