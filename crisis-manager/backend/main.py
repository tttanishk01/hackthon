"""FastAPI REST API for The Crisis Manager festival planner and disruption simulator."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from engine import (
    DisruptionUpdate,
    FestivalProblem,
    FestivalSolver,
    build_demo_case_problem,
    build_full_festival_problem,
    parse_events_csv,
    parse_problem_from_json,
    snapshot_rows_to_csv,
    snapshots_to_markdown,
)

app = FastAPI(
    title="The Crisis Manager API",
    description="Sequential festival crisis planner, constraint auditor, and 100-point case scorer.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class CustomDisruptionRequest(BaseModel):
    dataset: str = "full"
    custom_problem: Optional[Dict[str, Any]] = None
    extra_updates: List[Dict[str, Any]] = []


@app.get("/api/health")
def health() -> Dict[str, str]:
    return {"status": "ok", "engine": "pure-python-constraint-solver"}


@app.get("/api/datasets/{name}")
def get_dataset_and_solve(name: str) -> Dict[str, Any]:
    if name == "full":
        problem = build_full_festival_problem()
    elif name == "demo":
        problem = build_demo_case_problem()
    else:
        raise HTTPException(status_code=404, detail=f"Unknown dataset '{name}'. Use 'full' or 'demo'.")

    snapshots = FestivalSolver(problem).solve_all()
    return {
        "problem": problem.to_dict(),
        "snapshots": [s.to_dict() for s in snapshots],
    }


@app.post("/api/solve")
def solve_custom(req: CustomDisruptionRequest) -> Dict[str, Any]:
    if req.custom_problem:
        import json

        problem = parse_problem_from_json(json.dumps(req.custom_problem))
    elif req.dataset == "demo":
        problem = build_demo_case_problem()
    else:
        problem = build_full_festival_problem()

    for idx, upd in enumerate(req.extra_updates, start=1):
        problem.updates.append(
            DisruptionUpdate(
                id=upd.get("id") or f"custom-upd-{idx}",
                title=upd.get("title") or f"Custom Update {idx}",
                kind=upd.get("kind") or "custom",
                description=upd.get("description") or "User-triggered disruption update.",
                complete_through_slot_order=int(upd.get("complete_through_slot_order", 0)),
                cancelled_speakers=list(upd.get("cancelled_speakers", [])),
                cancelled_event_ids=list(upd.get("cancelled_event_ids", [])),
                closed_venue_ids=list(upd.get("closed_venue_ids", [])),
                budget_drop_amount=int(upd.get("budget_drop_amount", 0)),
                budget_drop_percent=float(upd.get("budget_drop_percent", 0.0)),
                removed_volunteer_ids=list(upd.get("removed_volunteer_ids", [])),
            )
        )

    snapshots = FestivalSolver(problem).solve_all()
    return {
        "problem": problem.to_dict(),
        "snapshots": [s.to_dict() for s in snapshots],
    }


@app.post("/api/upload-csv")
async def upload_events_csv(base_dataset: str = "full", file: UploadFile = File(...)) -> Dict[str, Any]:
    content = (await file.read()).decode("utf-8")
    base = build_demo_case_problem() if base_dataset == "demo" else build_full_festival_problem()
    problem = parse_events_csv(content, base)
    snapshots = FestivalSolver(problem).solve_all()
    return {
        "problem": problem.to_dict(),
        "snapshots": [s.to_dict() for s in snapshots],
    }


@app.get("/api/export/{name}/{fmt}")
def export_report(name: str, fmt: str, step: int = -1) -> PlainTextResponse:
    problem = build_demo_case_problem() if name == "demo" else build_full_festival_problem()
    snapshots = FestivalSolver(problem).solve_all()
    if fmt == "md":
        return PlainTextResponse(snapshots_to_markdown(problem.name, snapshots), media_type="text/markdown")
    if fmt == "csv":
        snap = snapshots[step] if -len(snapshots) <= step < len(snapshots) else snapshots[-1]
        return PlainTextResponse(snapshot_rows_to_csv(snap), media_type="text/csv")
    raise HTTPException(status_code=400, detail="Supported formats: md, csv")


dashboard_dir = Path(__file__).resolve().parent.parent / "dashboard"
if dashboard_dir.exists():
    app.mount("/", StaticFiles(directory=str(dashboard_dir), html=True), name="dashboard")
