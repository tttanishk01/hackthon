"""CLI runner for The Crisis Manager."""

from __future__ import annotations

import argparse
from pathlib import Path

from .datasets import build_demo_case_problem, build_full_festival_problem, parse_problem_from_json
from .exporter import snapshot_rows_to_csv, snapshots_to_json, snapshots_to_markdown
from .solver import FestivalSolver


def main() -> None:
    parser = argparse.ArgumentParser(description="Run The Crisis Manager festival planner.")
    parser.add_argument(
        "--dataset",
        choices=["full", "demo"],
        default="full",
        help="Preset dataset to run (full=30 events/10 venues/50 volunteers, demo=Demo Case).",
    )
    parser.add_argument("--input-json", type=str, default=None, help="Optional path to custom JSON dataset.")
    parser.add_argument("--out-dir", type=str, default=None, help="Optional directory to write JSON/CSV/MD outputs.")
    args = parser.parse_args()

    if args.input_json:
        problem = parse_problem_from_json(Path(args.input_json).read_text(encoding="utf-8"))
    elif args.dataset == "demo":
        problem = build_demo_case_problem()
    else:
        problem = build_full_festival_problem()

    solver = FestivalSolver(problem)
    snapshots = solver.solve_all()

    for snap in snapshots:
        print("=" * 72)
        print(f"STEP {snap.step_index}: {snap.step_title}")
        print(f"  {snap.impact_summary['headline']}")
        print(
            f"  Spend: INR {snap.total_spend:,} / INR {snap.budget_limit:,} "
            f"(Remaining: INR {snap.remaining_funds:,})"
        )
        print(
            f"  Score: {snap.score.total_score}/100 | "
            f"Completed/Active: {snap.score.completed_events_score}/30, "
            f"Budget: {snap.score.budget_efficiency_score}/20, "
            f"Resources: {snap.score.resource_allocation_score}/20, "
            f"Adaptation: {snap.score.disruption_adaptation_score}/20, "
            f"Consistency: {snap.score.consistency_score}/10 | "
            f"Infeasible: {snap.score.infeasible_count}"
        )
        if snap.score.audit_violations:
            print(f"  VIOLATIONS: {snap.score.audit_violations}")
        interesting_changes = [
            c for c in snap.change_log
            if c.action not in ("UNCHANGED", "UNCHANGED_CANCELLED", "INITIAL_SCHEDULED", "FIXED_COMPLETED")
        ]
        if interesting_changes:
            print("  Key Changes:")
            for c in interesting_changes:
                print(
                    f"    - {c.event_id} [{c.action}]: "
                    f"{c.old_slot or '-'}@{c.old_venue or '-'} -> {c.new_slot or '-'}@{c.new_venue or '-'} "
                    f"({c.reason})"
                )

    if args.out_dir:
        out = Path(args.out_dir)
        out.mkdir(parents=True, exist_ok=True)
        (out / "schedule_all_steps.json").write_text(snapshots_to_json(snapshots), encoding="utf-8")
        (out / "report.md").write_text(snapshots_to_markdown(problem.name, snapshots), encoding="utf-8")
        (out / "final_schedule.csv").write_text(snapshot_rows_to_csv(snapshots[-1]), encoding="utf-8")
        print(f"\nExported JSON, CSV, and Markdown report to {out}")


if __name__ == "__main__":
    main()
