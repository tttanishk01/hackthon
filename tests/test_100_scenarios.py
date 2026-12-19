"""100+ randomized fuzz, adversarial, and invariant tests for The Crisis Manager."""

from __future__ import annotations

import json
import random
import unittest
from typing import Dict, List, Set, Tuple

from engine import (
    DisruptionUpdate,
    Event,
    FestivalProblem,
    FestivalSolver,
    ScheduleSnapshot,
    TimeSlot,
    Venue,
    Volunteer,
    build_demo_case_problem,
    build_full_festival_problem,
    parse_events_csv,
    parse_problem_from_json,
)


def _generate_random_problem(seed: int) -> FestivalProblem:
    rng = random.Random(seed)
    n_slots = rng.randint(3, 8)
    slots = [
        TimeSlot(
            id=f"S{i}",
            label=f"Slot {i}",
            day=1 if i <= (n_slots + 1) // 2 else 2,
            order=i,
            time_range=f"{8 + i}:00 - {9 + i}:00",
        )
        for i in range(1, n_slots + 1)
    ]

    n_venues = rng.randint(4, 10)
    venues: List[Venue] = []
    for i in range(1, n_venues + 1):
        cap = rng.choice([80, 120, 180, 220, 280, 400, 600])
        venues.append(
            Venue(
                id=f"V{i:02d}",
                name=f"Venue {i}",
                capacity=cap,
                operating_cost=cap * rng.randint(35, 65),
            )
        )

    n_vols = rng.randint(14, 48)
    volunteers: List[Volunteer] = []
    slot_ids = [s.id for s in slots]
    for i in range(1, n_vols + 1):
        k = rng.randint(max(2, n_slots // 2), n_slots)
        avail = sorted(rng.sample(slot_ids, k), key=lambda sid: int(sid[1:]))
        stipend = rng.choice([0, 0, 200, 500, 1000])
        volunteers.append(
            Volunteer(
                id=f"VOL-{i:02d}",
                name=f"Vol {i}",
                role=rng.choice(["Tech", "Logistics", "Hospitality", "Security"]),
                available_slots=avail,
                stipend_per_event=stipend,
            )
        )

    n_events = rng.randint(6, 28)
    events: List[Event] = []
    speakers = ["Dr. Rao", "Prof. Iyer", "Ms. Nair", "Mr. Verma", None, None]
    for i in range(1, n_events + 1):
        att = rng.choice([45, 70, 100, 120, 160, 200, 250, 350])
        pref_slot = rng.choice(slot_ids)
        pref_venue = rng.choice(venues).id if rng.random() < 0.7 else None
        allowed = None
        if rng.random() < 0.25:
            allowed = sorted(
                set([pref_slot] + rng.sample(slot_ids, rng.randint(1, min(3, n_slots)))),
                key=lambda sid: int(sid[1:]),
            )
        events.append(
            Event(
                id=f"E{i:02d}",
                name=f"Event {i}",
                category=rng.choice(["Keynote", "Workshop", "Competition", "Cultural", "Panel"]),
                priority=rng.randint(20, 100),
                expected_attendees=att,
                min_volunteers=rng.randint(1, 5),
                operating_cost=rng.randint(2000, 25000),
                preferred_slot=pref_slot,
                preferred_venue=pref_venue,
                speaker=rng.choice(speakers),
                allowed_slots=allowed,
            )
        )

    avg_event_cost = sum(e.operating_cost for e in events) + len(events) * 10000
    initial_budget = int(avg_event_cost * rng.uniform(0.65, 1.25))

    n_updates = rng.randint(1, 4)
    updates: List[DisruptionUpdate] = []
    clock = 0
    for u in range(1, n_updates + 1):
        clock = min(n_slots - 1, clock + rng.randint(0, 2))
        closed_vs = [v.id for v in rng.sample(venues, k=rng.randint(0, min(2, len(venues) - 1)))]
        rem_vols = [v.id for v in rng.sample(volunteers, k=rng.randint(0, min(4, len(volunteers) // 4)))]
        spk = [rng.choice(["Dr. Rao", "Prof. Iyer", "Ms. Nair", "Mr. Verma"])] if rng.random() < 0.4 else []
        updates.append(
            DisruptionUpdate(
                id=f"U{u}",
                title=f"Random Disruption {u}",
                kind="random",
                description=f"Fuzz disruption step {u}",
                complete_through_slot_order=clock,
                cancelled_speakers=spk,
                closed_venue_ids=closed_vs,
                budget_drop_percent=rng.choice([0.0, 10.0, 20.0, 30.0]),
                budget_drop_amount=rng.choice([0, 0, 15000, 40000]),
                removed_volunteer_ids=rem_vols,
            )
        )

    return FestivalProblem(
        name=f"Fuzz Scenario #{seed}",
        description="Randomized stress test problem",
        total_attendees=sum(e.expected_attendees for e in events),
        initial_budget=initial_budget,
        slots=slots,
        venues=venues,
        volunteers=volunteers,
        events=events,
        updates=updates,
    )


class Test100Scenarios(unittest.TestCase):
    def _assert_snapshot_invariants(
        self,
        problem: FestivalProblem,
        snap: ScheduleSnapshot,
        prev_snap: ScheduleSnapshot | None,
        closed_venues: Set[str],
        removed_vols: Set[str],
        min_upcoming_order: int,
    ) -> None:
        venues_by_id = {v.id: v for v in problem.venues}
        vols_by_id = {v.id: v for v in problem.volunteers}
        slots_by_id = {s.id: s for s in problem.slots}
        events_by_id = {e.id: e for e in problem.events}

        # 1. Exact accounting consistency
        self.assertEqual(sum(r.total_cost for r in snap.rows), snap.total_spend)
        self.assertEqual(snap.remaining_funds, snap.budget_limit - snap.total_spend)
        self.assertEqual(len(snap.rows), len(problem.events))
        self.assertEqual(len(snap.change_log), len(problem.events))
        self.assertEqual(
            snap.active_events_count,
            snap.completed_events_count + snap.scheduled_events_count,
        )
        self.assertEqual(
            snap.active_events_count + snap.cancelled_events_count,
            len(problem.events),
        )
        self.assertGreaterEqual(snap.score.total_score, 0.0)
        self.assertLessEqual(snap.score.total_score, 100.0)

        # Check if fixed completed spend alone already exceeded a drastic budget drop
        fixed_completed_cost = sum(r.total_cost for r in snap.rows if r.status == "completed")
        if fixed_completed_cost <= snap.budget_limit:
            self.assertLessEqual(snap.total_spend, snap.budget_limit)
            self.assertEqual(snap.score.infeasible_count, 0, f"Violations: {snap.score.audit_violations}")
            self.assertEqual(snap.score.audit_violations, [])
            self.assertEqual(snap.score.consistency_score, 10.0)

        # 2. Hard scheduling constraints per row
        seen_room: Dict[Tuple[str, str], str] = {}
        seen_vol: Dict[Tuple[str, str], str] = {}
        prev_rows = {r.event_id: r for r in prev_snap.rows} if prev_snap else {}

        for r in snap.rows:
            ev = events_by_id[r.event_id]
            if r.status == "cancelled":
                self.assertIsNone(r.slot_id)
                self.assertIsNone(r.venue_id)
                self.assertEqual(r.assigned_volunteers, [])
                self.assertEqual(r.total_cost, 0)
                continue

            self.assertIsNotNone(r.slot_id)
            self.assertIsNotNone(r.venue_id)
            venue = venues_by_id[r.venue_id]
            self.assertGreaterEqual(venue.capacity, ev.expected_attendees)
            self.assertGreaterEqual(len(r.assigned_volunteers), ev.min_volunteers)

            rk = (r.slot_id, r.venue_id)
            self.assertNotIn(rk, seen_room)
            seen_room[rk] = r.event_id

            for vid in r.assigned_volunteers:
                vk = (r.slot_id, vid)
                self.assertNotIn(vk, seen_vol)
                seen_vol[vk] = r.event_id
                if r.status == "scheduled":
                    self.assertNotIn(vid, removed_vols)
                    self.assertIn(r.slot_id, vols_by_id[vid].available_slots)

            if r.status == "scheduled":
                self.assertNotIn(r.venue_id, closed_venues)
                self.assertGreater(slots_by_id[r.slot_id].order, min_upcoming_order)
                if ev.allowed_slots is not None:
                    self.assertIn(r.slot_id, ev.allowed_slots)

            # Completed events from previous step must never mutate
            if r.event_id in prev_rows and prev_rows[r.event_id].status == "completed":
                pr = prev_rows[r.event_id]
                self.assertEqual(r.status, "completed")
                self.assertEqual(r.slot_id, pr.slot_id)
                self.assertEqual(r.venue_id, pr.venue_id)
                self.assertEqual(r.assigned_volunteers, pr.assigned_volunteers)

        # 3. Change log consistency with rows
        log_by_id = {c.event_id: c for c in snap.change_log}
        for r in snap.rows:
            c = log_by_id[r.event_id]
            self.assertEqual(c.new_slot, r.slot_id)
            self.assertEqual(c.new_venue, r.venue_id)
            self.assertEqual(c.new_cost, r.total_cost)
            self.assertEqual(c.new_staffing, len(r.assigned_volunteers))
            if prev_rows:
                pr = prev_rows[r.event_id]
                self.assertEqual(c.old_slot, pr.slot_id)
                self.assertEqual(c.old_venue, pr.venue_id)
                self.assertEqual(c.old_cost, pr.total_cost)
                self.assertEqual(c.old_staffing, len(pr.assigned_volunteers))

    def test_100_randomized_festival_crisis_scenarios(self) -> None:
        total_steps = 0
        for seed in range(100):
            with self.subTest(seed=seed):
                problem = _generate_random_problem(seed)
                snaps = FestivalSolver(problem).solve_all()
                self.assertEqual(len(snaps), 1 + len(problem.updates))
                closed: Set[str] = set()
                removed: Set[str] = set()
                clock = 0
                prev_snap = None
                for idx, snap in enumerate(snaps):
                    if idx > 0:
                        upd = problem.updates[idx - 1]
                        closed.update(upd.closed_venue_ids)
                        removed.update(upd.removed_volunteer_ids)
                        clock = max(clock, upd.complete_through_slot_order)
                    self._assert_snapshot_invariants(problem, snap, prev_snap, closed, removed, clock)
                    prev_snap = snap
                    total_steps += 1
        self.assertGreater(total_steps, 300)

    def test_stipend_retention_never_exceeds_budget(self) -> None:
        slots = [TimeSlot(id="S1", label="Slot 1", day=1, order=1, time_range="10:00 - 12:00")]
        venues = [
            Venue(id="V1", name="Hall 1", capacity=100, operating_cost=5000),
            Venue(id="V2", name="Hall 2", capacity=100, operating_cost=5000),
        ]
        # VOL-1 is cheap (1000), VOL-2 is expensive (5000)
        vols = [
            Volunteer(id="VOL-1", name="Cheap", role="Tech", available_slots=["S1"], stipend_per_event=1000),
            Volunteer(id="VOL-2", name="Expensive", role="Tech", available_slots=["S1"], stipend_per_event=5000),
        ]
        events = [
            Event(id="E1", name="First", category="Talk", priority=95, expected_attendees=50, min_volunteers=1, operating_cost=1000, preferred_slot="S1", preferred_venue="V1", speaker="SpkA"),
            Event(id="E2", name="Second", category="Talk", priority=80, expected_attendees=50, min_volunteers=1, operating_cost=1000, preferred_slot="S1", preferred_venue="V2"),
        ]
        # Step 0: budget 20000 -> both scheduled, E1 gets VOL-1 (1000), E2 gets VOL-2 (5000)
        # Step 1: SpkA cancels E1, budget drops to 7000 -> E2 needs 1000+5000+VOL = 7000 max!
        # E2 MUST drop VOL-2 (5000) and switch to newly freed VOL-1 (1000) to stay within 7000!
        updates = [
            DisruptionUpdate(
                id="u1",
                title="Speaker cancels + tight budget",
                kind="combined",
                description="Speaker SpkA cancels and budget drops to 7000.",
                cancelled_speakers=["SpkA"],
                budget_drop_amount=13000,
            )
        ]
        problem = FestivalProblem("Stipend Trap", "Test", 100, 20000, slots, venues, vols, events, updates)
        snaps = FestivalSolver(problem).solve_all()
        s1 = snaps[1]
        self.assertEqual(s1.budget_limit, 7000)
        self.assertEqual(s1.total_spend, 7000)
        self.assertEqual(s1.score.infeasible_count, 0)
        e2_row = next(r for r in s1.rows if r.event_id == "E2")
        self.assertEqual(e2_row.assigned_volunteers, ["VOL-1"])

    def test_slot_volunteer_one_hop_relocation_saves_restricted_event(self) -> None:
        slots = [
            TimeSlot(id="S1", label="Slot 1", day=1, order=1, time_range="09:00 - 11:00"),
            TimeSlot(id="S2", label="Slot 2", day=1, order=2, time_range="11:30 - 13:30"),
        ]
        venues = [
            Venue(id="V1", name="Room 1", capacity=100, operating_cost=5000),
            Venue(id="V2", name="Room 2", capacity=80, operating_cost=5000),
            Venue(id="V3", name="Closed Room", capacity=100, operating_cost=5000),
            Venue(id="V4", name="Spare Room", capacity=100, operating_cost=5000),
        ]
        vols = [
            Volunteer(id=f"VOL-{i}", name=f"V{i}", role="Tech", available_slots=["S1", "S2"])
            for i in range(1, 5)
        ]  # 4 vols total per slot
        events = [
            Event(id="E1", name="Pinned S1", category="Talk", priority=90, expected_attendees=80, min_volunteers=2, operating_cost=2000, preferred_slot="S1", preferred_venue="V1", allowed_slots=["S1"]),
            Event(id="E2", name="Flexible", category="Talk", priority=70, expected_attendees=80, min_volunteers=2, operating_cost=2000, preferred_slot="S1", preferred_venue="V2", allowed_slots=["S1", "S2"]),
        ]
        vols.extend([
            Volunteer(id="VOL-5", name="V5", role="Tech", available_slots=["S1"]),
            Volunteer(id="VOL-6", name="V6", role="Tech", available_slots=["S1"]),
        ])
        events.append(
            Event(id="E3", name="Needs S1 Spare Room", category="Workshop", priority=95, expected_attendees=100, min_volunteers=2, operating_cost=2000, preferred_slot="S1", preferred_venue="V3", allowed_slots=["S1"])
        )
        updates = [
            DisruptionUpdate(
                id="u1",
                title="V3 closes + 2 vols leave",
                kind="combined",
                description="V3 closes and VOL-5, VOL-6 leave; E2 must slide to S2 so E3 gets volunteers in S1@V4.",
                closed_venue_ids=["V3"],
                removed_volunteer_ids=["VOL-5", "VOL-6"],
            )
        ]
        problem = FestivalProblem("Vol Shift Rescue", "Test", 240, 100000, slots, venues, vols, events, updates)
        snaps = FestivalSolver(problem).solve_all()
        s1 = snaps[1]
        self.assertEqual(s1.active_events_count, 3)
        self.assertEqual(s1.score.infeasible_count, 0)
        by_id = {r.event_id: r for r in s1.rows}
        self.assertEqual(by_id["E3"].slot_id, "S1")
        self.assertEqual(by_id["E3"].venue_id, "V4")
        self.assertEqual(by_id["E2"].slot_id, "S2")

    def test_conditional_venue_downgrade_rescues_high_priority_event(self) -> None:
        slots = [TimeSlot(id="S1", label="Slot 1", day=1, order=1, time_range="10:00 - 12:00")]
        venues = [
            Venue(id="V-LUX", name="Luxury Hall", capacity=300, operating_cost=40000),
            Venue(id="V-STD", name="Standard Hall", capacity=220, operating_cost=15000),
            Venue(id="V-SMALL", name="Small Room", capacity=100, operating_cost=5000),
            Venue(id="V-OLD", name="Old Room", capacity=220, operating_cost=15000),
        ]
        vols = [Volunteer(id=f"VOL-{i}", name=f"V{i}", role="Tech", available_slots=["S1"]) for i in range(1, 12)]
        events = [
            # E1 fits in V-SMALL (5k), but preferred V-LUX (40k)
            Event(id="E1", name="Small Talk", category="Talk", priority=95, expected_attendees=80, min_volunteers=3, operating_cost=5000, preferred_slot="S1", preferred_venue="V-LUX"),
            # E2 needs 200 seats -> was in V-OLD (15k)
            Event(id="E2", name="Workshop 200", category="Workshop", priority=90, expected_attendees=200, min_volunteers=4, operating_cost=10000, preferred_slot="S1", preferred_venue="V-OLD"),
        ]
        # Budget drops to 35,000 and V-OLD closes!
        # E1 (5k) + V-SMALL (5k) + E2 (10k) + V-STD (15k) = 35,000!
        # Without downgrading E1 from V-LUX (40k), E2 can't fit!
        updates = [
            DisruptionUpdate(
                id="u1",
                title="Budget drops + V-OLD closes",
                kind="combined",
                description="E1 must downgrade from V-LUX to V-SMALL so E2 fits in V-STD under 35k.",
                closed_venue_ids=["V-OLD"],
                budget_drop_amount=65000,
            )
        ]
        problem = FestivalProblem("Downgrade Rescue", "Test", 280, 100000, slots, venues, vols, events, updates)
        snaps = FestivalSolver(problem).solve_all()
        s1 = snaps[1]
        self.assertEqual(s1.active_events_count, 2)
        self.assertLessEqual(s1.total_spend, 35000)
        self.assertEqual(s1.score.infeasible_count, 0)

    def test_empty_allowed_slots_and_all_cancelled_edge_cases(self) -> None:
        slots = [TimeSlot(id="S1", label="Slot 1", day=1, order=1, time_range="10:00 - 12:00")]
        venues = [Venue(id="V1", name="Hall 1", capacity=100, operating_cost=5000)]
        vols = [Volunteer(id="VOL-1", name="V1", role="Tech", available_slots=["S1"])]
        events = [
            Event(id="E1", name="Blocked Slot", category="Talk", priority=90, expected_attendees=50, min_volunteers=1, operating_cost=1000, preferred_slot="S1", allowed_slots=[]),
            Event(id="E2", name="Speaker Event", category="Talk", priority=80, expected_attendees=50, min_volunteers=1, operating_cost=1000, preferred_slot="S1", speaker="Gone Speaker"),
        ]
        updates = [
            DisruptionUpdate(id="u1", title="Speaker leaves", kind="speaker_cancels", description="Gone", cancelled_speakers=["Gone Speaker"]),
        ]
        problem = FestivalProblem("Empty Edge", "Test", 100, 50000, slots, venues, vols, events, updates)
        snaps = FestivalSolver(problem).solve_all()
        # E1 has allowed_slots=[] so it MUST NOT be scheduled in Step 0 or Step 1
        self.assertEqual(next(r for r in snaps[0].rows if r.event_id == "E1").status, "cancelled")
        self.assertEqual(snaps[1].active_events_count, 0)
        self.assertEqual(snaps[1].score.infeasible_count, 0)
        self.assertEqual(snaps[1].score.consistency_score, 10.0)

    def test_non_monotonic_clock_and_extra_json_fields_and_quoted_csv(self) -> None:
        p = build_demo_case_problem()
        # Add an update whose complete_through_slot_order goes backwards (0 after 1)
        p.updates.append(
            DisruptionUpdate(
                id="u2",
                title="Late update",
                kind="venues_close",
                description="Clock stays at 1 even if 0 passed.",
                complete_through_slot_order=0,
                closed_venue_ids=["V-120"],
            )
        )
        snaps = FestivalSolver(p).solve_all()
        for r in snaps[2].rows:
            if r.status == "scheduled":
                self.assertGreater(next(s.order for s in p.slots if s.id == r.slot_id), 1)
        self.assertEqual(snaps[2].score.infeasible_count, 0)

        # Extra fields in JSON
        raw_dict = p.to_dict()
        raw_dict["events"][0]["extra_metadata"] = "ignore_me"
        parsed = parse_problem_from_json(json.dumps(raw_dict))
        self.assertEqual(len(parsed.events), len(p.events))

        # Quoted CSV
        csv_txt = (
            'id,name,category,priority,expected_attendees,min_volunteers,operating_cost,preferred_slot,preferred_venue,speaker\n'
            'Q1,"AI, Robotics & Cloud Workshop",Workshop,92,150,3,12000,S2,V-220,"Dr. A. Sen"\n'
        )
        parsed_csv = parse_events_csv(csv_txt, build_demo_case_problem())
        self.assertEqual(parsed_csv.events[0].name, "AI, Robotics & Cloud Workshop")

    def test_full_and_demo_presets_perfect_integrity(self) -> None:
        for builder in (build_full_festival_problem, build_demo_case_problem):
            p = builder()
            snaps = FestivalSolver(p).solve_all()
            closed: Set[str] = set()
            removed: Set[str] = set()
            clock = 0
            prev = None
            for idx, snap in enumerate(snaps):
                if idx > 0:
                    u = p.updates[idx - 1]
                    closed.update(u.closed_venue_ids)
                    removed.update(u.removed_volunteer_ids)
                    clock = max(clock, u.complete_through_slot_order)
                self._assert_snapshot_invariants(p, snap, prev, closed, removed, clock)
                prev = snap


if __name__ == "__main__":
    unittest.main(verbosity=2)
