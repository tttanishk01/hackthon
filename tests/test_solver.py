"""Comprehensive unit tests for The Crisis Manager solver, constraints, and demo cases."""

from __future__ import annotations

import unittest

from engine import (
    DisruptionUpdate,
    Event,
    FestivalProblem,
    FestivalSolver,
    TimeSlot,
    Venue,
    Volunteer,
    build_demo_case_problem,
    build_full_festival_problem,
    parse_events_csv,
    parse_problem_from_json,
    snapshot_rows_to_csv,
    snapshots_to_json,
    snapshots_to_markdown,
)


class TestCrisisManagerSolver(unittest.TestCase):
    def test_full_festival_scale_and_sequential_updates(self) -> None:
        problem = build_full_festival_problem()
        self.assertEqual(len(problem.events), 30)
        self.assertEqual(len(problem.venues), 10)
        self.assertEqual(len(problem.volunteers), 50)
        self.assertEqual(sum(e.expected_attendees for e in problem.events), 5000)
        self.assertEqual(problem.initial_budget, 500000)

        snapshots = FestivalSolver(problem).solve_all()
        self.assertEqual(len(snapshots), 4)

        # Step 0: all 30 scheduled within INR 5,00,000, zero violations
        s0 = snapshots[0]
        self.assertEqual(s0.active_events_count, 30)
        self.assertLessEqual(s0.total_spend, 500000)
        self.assertEqual(s0.score.infeasible_count, 0)
        self.assertEqual(s0.score.audit_violations, [])
        self.assertEqual(s0.score.consistency_score, 10.0)

        # Step 1: Speaker Vikram Mehta cancels EVT-06; D1-S1 events become completed
        s1 = snapshots[1]
        self.assertEqual(s1.score.infeasible_count, 0)
        evt06 = next(r for r in s1.rows if r.event_id == "EVT-06")
        self.assertEqual(evt06.status, "cancelled")
        self.assertGreater(s1.completed_events_count, 0)

        # Step 2: Two venues (V04, V05) close; no upcoming event uses them; completed ones stay fixed
        s2 = snapshots[2]
        self.assertEqual(s2.score.infeasible_count, 0)
        for r in s2.rows:
            if r.status == "scheduled":
                self.assertNotIn(r.venue_id, ("V04", "V05"))

        # Step 3: Sponsor withdraws (30% drop) -> budget INR 3,50,000
        s3 = snapshots[3]
        self.assertEqual(s3.budget_limit, 350000)
        self.assertLessEqual(s3.total_spend, 350000)
        self.assertEqual(s3.score.infeasible_count, 0)
        self.assertEqual(s3.score.audit_violations, [])

        # Completed events from s2 must be identical in s3
        s2_completed = {r.event_id: (r.slot_id, r.venue_id, r.assigned_volunteers) for r in s2.rows if r.status == "completed"}
        s3_rows = {r.event_id: r for r in s3.rows}
        for eid, expected in s2_completed.items():
            r3 = s3_rows[eid]
            self.assertEqual(r3.status, "completed")
            self.assertEqual((r3.slot_id, r3.venue_id, r3.assigned_volunteers), expected)

    def test_demo_case_uses_220_seat_room_never_120(self) -> None:
        problem = build_demo_case_problem()
        snapshots = FestivalSolver(problem).solve_all()
        self.assertEqual(len(snapshots), 2)

        s1 = snapshots[1]
        self.assertEqual(s1.budget_limit, 350000)
        self.assertLessEqual(s1.total_spend, 350000)
        self.assertEqual(s1.score.infeasible_count, 0)

        ws200 = next(r for r in s1.rows if r.event_id == "EVT-03")
        self.assertEqual(ws200.status, "scheduled")
        self.assertEqual(ws200.venue_id, "V-220")
        self.assertGreaterEqual(ws200.venue_capacity or 0, 200)

    def test_demo_case_never_crams_200_into_120_when_220_unavailable(self) -> None:
        # If V-220 is also closed, 200-attendee workshop must NEVER go into V-120;
        # it moves to V-AUD (another feasible slot/venue) or cancels if none is affordable/available.
        slots = [TimeSlot(id="S1", label="Slot 1", day=1, order=1, time_range="10:00 - 12:00")]
        venues = [
            Venue(id="V-OLD", name="Old Room", capacity=250, operating_cost=10000),
            Venue(id="V-120", name="Small Room", capacity=120, operating_cost=5000),
            Venue(id="V-220", name="Med Room", capacity=220, operating_cost=8000),
        ]
        vols = [Volunteer(id=f"VOL-{i}", name=f"V{i}", role="Tech", available_slots=["S1"]) for i in range(10)]
        events = [
            Event(
                id="WS-200",
                name="Workshop 200",
                category="Workshop",
                priority=90,
                expected_attendees=200,
                min_volunteers=4,
                operating_cost=20000,
                preferred_slot="S1",
                preferred_venue="V-OLD",
            )
        ]
        updates = [
            DisruptionUpdate(
                id="u1",
                title="Both 250 and 220 unavailable",
                kind="venues_close",
                description="Only 120-seat room remains open.",
                closed_venue_ids=["V-OLD", "V-220"],
            )
        ]
        problem = FestivalProblem("Tight Room Check", "Test", 200, 100000, slots, venues, vols, events, updates)
        snaps = FestivalSolver(problem).solve_all()
        self.assertEqual(snaps[0].rows[0].venue_id, "V-OLD")
        self.assertEqual(snaps[1].rows[0].status, "cancelled")
        self.assertEqual(snaps[1].score.infeasible_count, 0)

    def test_chain_relocation_moves_occupant_to_120_so_200_takes_220(self) -> None:
        slots = [TimeSlot(id="S1", label="Slot 1", day=1, order=1, time_range="10:00 - 12:00")]
        venues = [
            Venue(id="V-OLD", name="Old Room", capacity=240, operating_cost=10000),
            Venue(id="V-220", name="220 Room", capacity=220, operating_cost=9000),
            Venue(id="V-120", name="120 Room", capacity=120, operating_cost=5000),
        ]
        vols = [Volunteer(id=f"VOL-{i}", name=f"V{i}", role="Tech", available_slots=["S1"]) for i in range(10)]
        events = [
            Event(
                id="WS-200",
                name="Workshop 200",
                category="Workshop",
                priority=95,
                expected_attendees=200,
                min_volunteers=4,
                operating_cost=10000,
                preferred_slot="S1",
                preferred_venue="V-OLD",
            ),
            Event(
                id="TALK-90",
                name="Small Talk 90",
                category="Tech Talk",
                priority=60,
                expected_attendees=90,
                min_volunteers=2,
                operating_cost=5000,
                preferred_slot="S1",
                preferred_venue="V-220",
            ),
        ]
        updates = [
            DisruptionUpdate(
                id="u1",
                title="V-OLD closes",
                kind="venues_close",
                description="V-OLD closes; V-220 is held by TALK-90 which fits in V-120.",
                closed_venue_ids=["V-OLD"],
            )
        ]
        problem = FestivalProblem("Chain Swap", "Test", 290, 100000, slots, venues, vols, events, updates)
        snaps = FestivalSolver(problem).solve_all()
        s1_map = {r.event_id: r for r in snaps[1].rows}
        self.assertEqual(s1_map["WS-200"].status, "scheduled")
        self.assertEqual(s1_map["WS-200"].venue_id, "V-220")
        self.assertEqual(s1_map["TALK-90"].status, "scheduled")
        self.assertEqual(s1_map["TALK-90"].venue_id, "V-120")
        self.assertEqual(snaps[1].score.infeasible_count, 0)

    def test_parsers_and_exporters_roundtrip(self) -> None:
        base = build_demo_case_problem()
        csv_text = (
            "id,name,category,priority,expected_attendees,min_volunteers,operating_cost,preferred_slot,preferred_venue,speaker\n"
            "C-1,Custom Workshop,Workshop,90,180,4,15000,S2,V-220,Dr. Test\n"
        )
        from_csv = parse_events_csv(csv_text, base)
        self.assertEqual(len(from_csv.events), 1)
        snaps = FestivalSolver(from_csv).solve_all()
        self.assertEqual(snaps[0].active_events_count, 1)

        import json
        from_json = parse_problem_from_json(json.dumps(base.to_dict()))
        self.assertEqual(len(from_json.events), len(base.events))

        md = snapshots_to_markdown(base.name, snaps)
        csv_out = snapshot_rows_to_csv(snaps[-1])
        json_out = snapshots_to_json(snaps)
        self.assertIn("Custom Workshop", md)
        self.assertIn("C-1", csv_out)
        self.assertIn("step_index", json_out)


if __name__ == "__main__":
    unittest.main(verbosity=2)
