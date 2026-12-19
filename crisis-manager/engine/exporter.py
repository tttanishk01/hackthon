"""Exporters for revised schedules, change logs, and hackathon reports."""

from __future__ import annotations

import csv
import io
import json
from typing import List

from .models import ScheduleSnapshot


def snapshots_to_json(snapshots: List[ScheduleSnapshot]) -> str:
    return json.dumps([s.to_dict() for s in snapshots], indent=2)


def snapshot_rows_to_csv(snapshot: ScheduleSnapshot) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "step_index",
        "step_title",
        "event_id",
        "event_name",
        "category",
        "priority",
        "expected_attendees",
        "slot_id",
        "slot_label",
        "venue_id",
        "venue_name",
        "venue_capacity",
        "staffing_count",
        "min_volunteers",
        "assigned_volunteers",
        "status",
        "event_cost",
        "venue_cost",
        "volunteer_cost",
        "total_cost",
        "notes",
    ])
    for r in snapshot.rows:
        writer.writerow([
            snapshot.step_index,
            snapshot.step_title,
            r.event_id,
            r.event_name,
            r.category,
            r.priority,
            r.expected_attendees,
            r.slot_id or "-",
            r.slot_label or "-",
            r.venue_id or "-",
            r.venue_name or "-",
            r.venue_capacity if r.venue_capacity is not None else "-",
            len(r.assigned_volunteers),
            r.min_volunteers,
            ";".join(r.assigned_volunteers),
            r.status,
            r.event_cost,
            r.venue_cost,
            r.volunteer_cost,
            r.total_cost,
            r.notes,
        ])
    return buf.getvalue()


def snapshots_to_markdown(title: str, snapshots: List[ScheduleSnapshot]) -> str:
    lines: List[str] = [f"# {title} — Crisis Manager Report", ""]
    for s in snapshots:
        lines.append(f"## Step {s.step_index}: {s.step_title}")
        lines.append(s.step_description)
        lines.append("")
        lines.append(
            f"- **Budget Limit:** INR {s.budget_limit:,} | **Total Spend:** INR {s.total_spend:,} | "
            f"**Remaining Funds:** INR {s.remaining_funds:,}"
        )
        lines.append(
            f"- **Events:** {s.active_events_count} active ({s.completed_events_count} completed, "
            f"{s.scheduled_events_count} scheduled), {s.cancelled_events_count} cancelled"
        )
        lines.append(
            f"- **Case Score:** {s.score.total_score}/100 "
            f"(Completed {s.score.completed_events_score}/30, Budget {s.score.budget_efficiency_score}/20, "
            f"Resources {s.score.resource_allocation_score}/20, Adaptation {s.score.disruption_adaptation_score}/20, "
            f"Consistency {s.score.consistency_score}/10) | **Infeasible:** {s.score.infeasible_count}"
        )
        lines.append("")
        lines.append("### Revised Schedule")
        lines.append("| Event ID | Name | Slot | Room | Staffing | Status | Cost (INR) |")
        lines.append("|---|---|---|---|---|---|---|")
        for r in s.rows:
            room = f"{r.venue_id} ({r.venue_capacity})" if r.venue_id else "-"
            slot = r.slot_id or "-"
            staff = f"{len(r.assigned_volunteers)}/{r.min_volunteers}"
            lines.append(
                f"| {r.event_id} | {r.event_name} | {slot} | {room} | {staff} | {r.status} | {r.total_cost:,} |"
            )
        lines.append("")
        lines.append("### Change Log")
        for c in s.change_log:
            if c.action in ("UNCHANGED", "UNCHANGED_CANCELLED", "INITIAL_SCHEDULED"):
                continue
            lines.append(
                f"- **{c.event_id} ({c.event_name})** [{c.action}]: "
                f"{c.old_slot or '-'}@{c.old_venue or '-'} -> {c.new_slot or '-'}@{c.new_venue or '-'} "
                f"| Cost INR {c.old_cost:,} -> INR {c.new_cost:,} | {c.reason}"
            )
        lines.append("")
    return "\n".join(lines)
