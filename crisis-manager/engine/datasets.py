"""Preset datasets and JSON/CSV loaders for The Crisis Manager."""

from __future__ import annotations

import csv
import io
import json
from typing import Any, Dict, List

from .models import (
    DisruptionUpdate,
    Event,
    FestivalProblem,
    TimeSlot,
    Venue,
    Volunteer,
)


def build_full_festival_problem() -> FestivalProblem:
    """30 events, 10 venues, 50 volunteers, 5,000 attendees, INR 5 lakh budget, 3 sequential crises."""
    slots = [
        TimeSlot(id="D1-S1", label="Day 1 Morning", day=1, order=1, time_range="09:30 - 11:30"),
        TimeSlot(id="D1-S2", label="Day 1 Midday", day=1, order=2, time_range="12:00 - 14:00"),
        TimeSlot(id="D1-S3", label="Day 1 Afternoon", day=1, order=3, time_range="14:30 - 16:30"),
        TimeSlot(id="D1-S4", label="Day 1 Evening", day=1, order=4, time_range="17:00 - 19:00"),
        TimeSlot(id="D2-S1", label="Day 2 Morning", day=2, order=5, time_range="09:30 - 11:30"),
        TimeSlot(id="D2-S2", label="Day 2 Midday", day=2, order=6, time_range="12:00 - 14:00"),
        TimeSlot(id="D2-S3", label="Day 2 Afternoon", day=2, order=7, time_range="14:30 - 16:30"),
        TimeSlot(id="D2-S4", label="Day 2 Evening", day=2, order=8, time_range="17:00 - 19:00"),
    ]

    venues = [
        Venue(id="V01", name="Main Amphitheatre", capacity=750, operating_cost=18000, venue_type="Amphitheatre"),
        Venue(id="V02", name="Central Auditorium", capacity=420, operating_cost=14000, venue_type="Auditorium"),
        Venue(id="V03", name="Convocation Hall", capacity=320, operating_cost=11000, venue_type="Hall"),
        Venue(id="V04", name="Engineering Seminar Hall", capacity=260, operating_cost=9000, venue_type="Seminar"),
        Venue(id="V05", name="Innovation Hub", capacity=220, operating_cost=8000, venue_type="Studio"),
        Venue(id="V06", name="Design & Maker Lab", capacity=160, operating_cost=6500, venue_type="Lab"),
        Venue(id="V07", name="Robotics Arena", capacity=140, operating_cost=6000, venue_type="Arena"),
        Venue(id="V08", name="Lecture Theatre A", capacity=120, operating_cost=5000, venue_type="Theatre"),
        Venue(id="V09", name="Media Studio B", capacity=95, operating_cost=4200, venue_type="Studio"),
        Venue(id="V10", name="Founders Pod", capacity=65, operating_cost=3200, venue_type="Pod"),
    ]

    # 50 volunteers with realistic shift availability
    roles = ["Technical", "Logistics", "Hospitality", "Security"]
    d1_slots = ["D1-S1", "D1-S2", "D1-S3", "D1-S4"]
    d2_slots = ["D2-S1", "D2-S2", "D2-S3", "D2-S4"]
    morning_slots = ["D1-S1", "D1-S2", "D2-S1", "D2-S2"]
    afternoon_slots = ["D1-S3", "D1-S4", "D2-S3", "D2-S4"]
    all_slots = d1_slots + d2_slots

    volunteers: List[Volunteer] = []
    for i in range(1, 51):
        vid = f"VOL-{i:02d}"
        role = roles[(i - 1) % len(roles)]
        if i <= 14:
            avail = all_slots
        elif i <= 26:
            avail = morning_slots + ["D1-S3"]
        elif i <= 38:
            avail = afternoon_slots + ["D2-S2"]
        elif i <= 44:
            avail = d1_slots + ["D2-S1", "D2-S2"]
        else:
            avail = d2_slots + ["D1-S3", "D1-S4"]
        volunteers.append(
            Volunteer(
                id=vid,
                name=f"Volunteer {i:02d} ({role[:4]})",
                role=role,
                available_slots=avail,
                stipend_per_event=0,
            )
        )

    # 30 events summing to exactly 5,000 attendees
    raw_events = [
        # (id, name, category, priority, attendees, min_vols, op_cost, pref_slot, pref_venue, speaker)
        ("EVT-01", "Opening Tech Keynote", "Keynote", 98, 500, 6, 15000, "D1-S1", "V01", "Dr. Ananya Rao"),
        ("EVT-02", "AI Systems Bootcamp", "Workshop", 90, 200, 5, 9500, "D1-S1", "V04", "Prof. K. Iyer"),
        ("EVT-03", "UI/UX Sprint Studio", "Workshop", 72, 110, 3, 5500, "D1-S1", "V08", "Meera Nair"),
        ("EVT-04", "Campus Radio Live", "Cultural", 58, 70, 2, 3500, "D1-S1", "V09", None),

        ("EVT-05", "Robotics RoboWars Qualifiers", "Competition", 92, 240, 5, 11000, "D1-S2", "V03", None),
        ("EVT-06", "Future of Cloud Keynote", "Keynote", 88, 300, 4, 14000, "D1-S2", "V02", "Vikram Mehta"),
        ("EVT-07", "Blockchain Security Lab", "Workshop", 76, 130, 3, 6000, "D1-S2", "V07", "Rohan Kulkarni"),
        ("EVT-08", "Indie Film Screening", "Cultural", 52, 80, 2, 3800, "D1-S2", "V09", None),

        ("EVT-09", "Startup Pitch Finals", "Competition", 94, 250, 5, 12000, "D1-S3", "V03", "Neha Bansal"),
        ("EVT-10", "Full-Stack Cloud Workshop", "Workshop", 86, 200, 4, 8500, "D1-S3", "V04", "Arjun Verma"),
        ("EVT-11", "Hardware IoT Clinic", "Workshop", 78, 180, 4, 7500, "D1-S3", "V05", "Siddharth Sen"),
        ("EVT-12", "Photography Critique", "Panel", 55, 55, 2, 3000, "D1-S3", "V10", None),

        ("EVT-13", "Battle of Bands", "Cultural", 96, 450, 6, 16000, "D1-S4", "V01", None),
        ("EVT-14", "Competitive Coding Sprint", "Competition", 84, 190, 4, 8000, "D1-S4", "V05", None),
        ("EVT-15", "Product Teardown Panel", "Panel", 68, 120, 3, 5000, "D1-S4", "V08", "Kavya Joshi"),
        ("EVT-16", "Open Mic Comedy Hour", "Cultural", 60, 140, 3, 4500, "D1-S4", "V06", None),

        ("EVT-17", "Quantum Computing Talk", "Tech Talk", 89, 220, 4, 10500, "D2-S1", "V04", "Dr. P. Subramanian"),
        ("EVT-18", "Cyber Defense CTF", "Competition", 85, 140, 4, 7500, "D2-S1", "V06", None),
        ("EVT-19", "Design Thinking Jam", "Workshop", 70, 100, 3, 4800, "D2-S1", "V08", "Tara Kapoor"),
        ("EVT-20", "Alumni Founders Fireside", "Panel", 64, 75, 2, 3600, "D2-S1", "V09", None),

        ("EVT-21", "Drone Racing Exhibition", "Competition", 91, 200, 5, 9000, "D2-S2", "V05", None),
        ("EVT-22", "Data Science Case Arena", "Competition", 82, 150, 4, 6800, "D2-S2", "V06", None),
        ("EVT-23", "Game Dev Jam Showcase", "Tech Talk", 74, 120, 3, 5200, "D2-S2", "V08", None),
        ("EVT-24", "Esports Qualifier Round", "Competition", 66, 90, 3, 4200, "D2-S2", "V09", None),

        ("EVT-25", "Hackathon Grand Demo", "Competition", 95, 220, 5, 11000, "D2-S3", "V02", None),
        ("EVT-26", "Generative AI Studio", "Workshop", 80, 100, 3, 5500, "D2-S3", "V08", "Devika Sharma"),
        ("EVT-27", "CleanTech Innovation Panel", "Panel", 62, 65, 2, 3200, "D2-S3", "V09", None),

        ("EVT-28", "Valedictory & Awards Gala", "Cultural", 97, 220, 5, 12500, "D2-S4", "V02", None),
        ("EVT-29", "Sustainability Roundtable", "Panel", 50, 45, 2, 2600, "D2-S4", "V10", None),
        ("EVT-30", "Closing Networking Mixer", "Cultural", 46, 40, 2, 2400, "D2-S4", "V10", None),
    ]

    events = [
        Event(
            id=e[0],
            name=e[1],
            category=e[2],
            priority=e[3],
            expected_attendees=e[4],
            min_volunteers=e[5],
            operating_cost=e[6],
            preferred_slot=e[7],
            preferred_venue=e[8],
            speaker=e[9],
        )
        for e in raw_events
    ]

    # Verify sum == 5000:
    # 650+200+110+70 + 280+350+130+80 + 300+200+180+55 + 550+220+120+140 + 250+160+100+75 + 200+150+120+90 + 250+100+65 + 250+45+40 = 5000

    updates = [
        DisruptionUpdate(
            id="upd-1-speaker",
            title="Update 1: Speaker Cancels",
            kind="speaker_cancels",
            description=(
                "Day 1 Morning (D1-S1) has completed and is locked. Keynote speaker Vikram Mehta "
                "cancels ahead of D1-S2, forcing cancellation of 'Future of Cloud Keynote' (EVT-06) "
                "and freeing budget and auditorium capacity."
            ),
            complete_through_slot_order=1,
            cancelled_speakers=["Vikram Mehta"],
        ),
        DisruptionUpdate(
            id="upd-2-venues",
            title="Update 2: Two Venues Close",
            kind="venues_close",
            description=(
                "Day 1 Midday (D1-S2) has completed and is locked. Engineering Seminar Hall (V04, 260 seats) "
                "and Innovation Hub (V05, 220 seats) close due to electrical maintenance, displacing "
                "upcoming workshops and competitions."
            ),
            complete_through_slot_order=2,
            closed_venue_ids=["V04", "V05"],
        ),
        DisruptionUpdate(
            id="upd-3-sponsor",
            title="Update 3: Sponsor Withdraws (30% Budget Drop)",
            kind="sponsor_withdraws",
            description=(
                "Day 1 Afternoon (D1-S3) has completed and is locked. A major sponsor withdraws, "
                "cutting the budget by 30% from INR 5,00,000 to INR 3,50,000. Remaining upcoming events "
                "must stay within INR 3.5 lakh while keeping completed events fixed."
            ),
            complete_through_slot_order=3,
            budget_drop_percent=30.0,
        ),
    ]

    return FestivalProblem(
        name="Apex Tech & Cultural Fest (Full 30-Event Case)",
        description=(
            "5,000 attendees across 30 events, 10 venues, 50 volunteers, and INR 5,00,000 budget "
            "facing sequential speaker cancellation, dual venue closure, and sponsor withdrawal."
        ),
        total_attendees=5000,
        initial_budget=500000,
        slots=slots,
        venues=venues,
        volunteers=volunteers,
        events=events,
        updates=updates,
    )


def build_demo_case_problem() -> FestivalProblem:
    """Exact Demo Case from Problem 3: 30% budget drop to INR 3.5L, 200-seat workshop loses room, 120 vs 220 replacements."""
    slots = [
        TimeSlot(id="S1", label="Morning Keynote", day=1, order=1, time_range="09:00 - 11:00"),
        TimeSlot(id="S2", label="Midday Session", day=1, order=2, time_range="11:30 - 13:30"),
        TimeSlot(id="S3", label="Afternoon Block", day=1, order=3, time_range="14:00 - 16:00"),
        TimeSlot(id="S4", label="Evening Finale", day=1, order=4, time_range="16:30 - 18:30"),
    ]

    venues = [
        Venue(id="V-AUD", name="Grand Auditorium", capacity=500, operating_cost=45000, venue_type="Auditorium"),
        Venue(id="V-240", name="Workshop Hall Alpha", capacity=240, operating_cost=26000, venue_type="Hall"),
        Venue(id="V-220", name="Seminar Hall (220-seat)", capacity=220, operating_cost=24000, venue_type="Seminar"),
        Venue(id="V-120", name="Studio Room (120-seat)", capacity=120, operating_cost=12000, venue_type="Studio"),
    ]

    volunteers = [
        Volunteer(
            id=f"VOL-{i:02d}",
            name=f"Volunteer {i:02d}",
            role=["Technical", "Logistics", "Hospitality", "Security"][(i - 1) % 4],
            available_slots=["S1", "S2", "S3", "S4"],
            stipend_per_event=0,
        )
        for i in range(1, 25)
    ]

    events = [
        Event(
            id="EVT-01",
            name="Opening Plenary",
            category="Keynote",
            priority=98,
            expected_attendees=450,
            min_volunteers=6,
            operating_cost=55000,
            preferred_slot="S1",
            preferred_venue="V-AUD",
            speaker="Dr. Meera Krishnan",
        ),
        Event(
            id="EVT-02",
            name="Design Systems Talk",
            category="Tech Talk",
            priority=70,
            expected_attendees=110,
            min_volunteers=3,
            operating_cost=18000,
            preferred_slot="S1",
            preferred_venue="V-120",
        ),
        Event(
            id="EVT-03",
            name="Applied AI Workshop (200)",
            category="Workshop",
            priority=95,
            expected_attendees=200,
            min_volunteers=5,
            operating_cost=30000,
            preferred_slot="S2",
            preferred_venue="V-240",
            speaker="Prof. Arjun Nair",
        ),
        Event(
            id="EVT-04",
            name="Cloud Architecture Clinic",
            category="Workshop",
            priority=65,
            expected_attendees=105,
            min_volunteers=3,
            operating_cost=20000,
            preferred_slot="S2",
            preferred_venue="V-220",
        ),
        Event(
            id="EVT-05",
            name="Robotics Showcase",
            category="Competition",
            priority=88,
            expected_attendees=380,
            min_volunteers=6,
            operating_cost=52000,
            preferred_slot="S3",
            preferred_venue="V-AUD",
        ),
        Event(
            id="EVT-06",
            name="Product Management Panel",
            category="Panel",
            priority=75,
            expected_attendees=180,
            min_volunteers=4,
            operating_cost=22000,
            preferred_slot="S3",
            preferred_venue="V-220",
        ),
        Event(
            id="EVT-07",
            name="Low-Priority Mixer",
            category="Cultural",
            priority=35,
            expected_attendees=95,
            min_volunteers=3,
            operating_cost=48000,
            preferred_slot="S4",
            preferred_venue="V-120",
        ),
        Event(
            id="EVT-08",
            name="Closing Awards Gala",
            category="Cultural",
            priority=92,
            expected_attendees=420,
            min_volunteers=6,
            operating_cost=45000,
            preferred_slot="S4",
            preferred_venue="V-AUD",
        ),
    ]

    updates = [
        DisruptionUpdate(
            id="demo-update-1",
            title="Demo Crisis: 30% Budget Cut + Workshop Room Closes",
            kind="combined_demo",
            description=(
                "Morning Keynote (S1) completed and locked. Budget drops by 30% from INR 5,00,000 "
                "to INR 3,50,000, and Workshop Hall Alpha (V-240) closes. Applied AI Workshop (200 seats) "
                "must evaluate the 220-seat vs 120-seat replacements."
            ),
            complete_through_slot_order=1,
            closed_venue_ids=["V-240"],
            budget_drop_percent=30.0,
        ),
    ]

    return FestivalProblem(
        name="Problem 3 Demo Case (30% Drop + 200-Seat Workshop)",
        description=(
            "Exact Problem 3 Demo Case: budget drops 30% to INR 3.5 lakh and a 200-attendee workshop "
            "loses its room, leaving 120-seat and 220-seat alternatives."
        ),
        total_attendees=2140,
        initial_budget=500000,
        slots=slots,
        venues=venues,
        volunteers=volunteers,
        events=events,
        updates=updates,
    )


def _filter_fields(cls: Any, obj: Dict[str, Any]) -> Dict[str, Any]:
    from dataclasses import fields

    valid = {f.name for f in fields(cls)}
    return {k: v for k, v in obj.items() if k in valid}


def parse_problem_from_json(raw_text: str) -> FestivalProblem:
    """Parse a FestivalProblem from a JSON string."""
    data: Dict[str, Any] = json.loads(raw_text)
    slots = [TimeSlot(**_filter_fields(TimeSlot, s)) for s in data["slots"]]
    venues = [Venue(**_filter_fields(Venue, v)) for v in data["venues"]]
    volunteers = [Volunteer(**_filter_fields(Volunteer, vol)) for vol in data["volunteers"]]
    events = [Event(**_filter_fields(Event, ev)) for ev in data["events"]]
    updates = [DisruptionUpdate(**_filter_fields(DisruptionUpdate, u)) for u in data.get("updates", [])]
    return FestivalProblem(
        name=data.get("name", "Custom Festival Dataset"),
        description=data.get("description", "Uploaded custom festival configuration."),
        total_attendees=int(data.get("total_attendees", sum(e.expected_attendees for e in events))),
        initial_budget=int(data.get("initial_budget", 500000)),
        slots=slots,
        venues=venues,
        volunteers=volunteers,
        events=events,
        updates=updates,
    )


def parse_events_csv(csv_text: str, base_problem: FestivalProblem) -> FestivalProblem:
    """Replace events in a base problem from a CSV upload (columns: id,name,category,priority,expected_attendees,min_volunteers,operating_cost,preferred_slot,preferred_venue,speaker)."""
    reader = csv.DictReader(io.StringIO(csv_text.strip()))
    new_events: List[Event] = []
    for idx, row in enumerate(reader, start=1):
        new_events.append(
            Event(
                id=(row.get("id") or f"EVT-{idx:02d}").strip(),
                name=(row.get("name") or f"Event {idx}").strip(),
                category=(row.get("category") or "Workshop").strip(),
                priority=int(row.get("priority") or 50),
                expected_attendees=int(row.get("expected_attendees") or 100),
                min_volunteers=int(row.get("min_volunteers") or 2),
                operating_cost=int(row.get("operating_cost") or 5000),
                preferred_slot=(row.get("preferred_slot") or base_problem.slots[0].id).strip(),
                preferred_venue=(row.get("preferred_venue") or "").strip() or None,
                speaker=(row.get("speaker") or "").strip() or None,
            )
        )
    cloned = base_problem.clone()
    cloned.name = f"{base_problem.name} (Custom Events CSV)"
    cloned.events = new_events
    cloned.total_attendees = sum(e.expected_attendees for e in new_events)
    return cloned
