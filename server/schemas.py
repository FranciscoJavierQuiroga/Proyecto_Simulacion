from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class SimulateRequest(BaseModel):
    config: dict[str, Any] | None = None
    overrides: dict[str, Any] | None = None
    frame_interval: float | None = Field(default=None, gt=0.0, le=5.0)
    include_frames: bool = True


class SensitivitySpec(BaseModel):
    parameter: str = "interceptor.count"
    values: list[float] = Field(default_factory=lambda: [8.0, 12.0, 16.0, 20.0, 24.0])
    n_attackers: int = Field(default=20, ge=1, le=200)
    runs: int = Field(default=40, ge=1, le=1000)


class JobRequest(BaseModel):
    type: Literal["montecarlo", "sensitivity"]
    config: dict[str, Any] | None = None
    runs: int | None = Field(default=None, ge=1, le=1000)
    levels: list[int] = Field(default_factory=lambda: [5, 10, 20])
    sensitivity: SensitivitySpec | None = None
    parameter: str | None = None
    values: list[float] | None = None
    n_attackers: int = Field(default=20, ge=1, le=200)


class JobView(BaseModel):
    id: str
    kind: str
    status: str
    progress: float
    message: str = ""
    result: dict[str, Any] | None = None
    error: str | None = None
