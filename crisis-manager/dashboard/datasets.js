// Auto-generated from engine/datasets.py
window.CRISIS_DATASETS = {
  "full": {
    "name": "Apex Tech & Cultural Fest (Full 30-Event Case)",
    "description": "5,000 attendees across 30 events, 10 venues, 50 volunteers, and INR 5,00,000 budget facing sequential speaker cancellation, dual venue closure, and sponsor withdrawal.",
    "total_attendees": 5000,
    "initial_budget": 500000,
    "slots": [
      {
        "id": "D1-S1",
        "label": "Day 1 Morning",
        "day": 1,
        "order": 1,
        "time_range": "09:30 - 11:30"
      },
      {
        "id": "D1-S2",
        "label": "Day 1 Midday",
        "day": 1,
        "order": 2,
        "time_range": "12:00 - 14:00"
      },
      {
        "id": "D1-S3",
        "label": "Day 1 Afternoon",
        "day": 1,
        "order": 3,
        "time_range": "14:30 - 16:30"
      },
      {
        "id": "D1-S4",
        "label": "Day 1 Evening",
        "day": 1,
        "order": 4,
        "time_range": "17:00 - 19:00"
      },
      {
        "id": "D2-S1",
        "label": "Day 2 Morning",
        "day": 2,
        "order": 5,
        "time_range": "09:30 - 11:30"
      },
      {
        "id": "D2-S2",
        "label": "Day 2 Midday",
        "day": 2,
        "order": 6,
        "time_range": "12:00 - 14:00"
      },
      {
        "id": "D2-S3",
        "label": "Day 2 Afternoon",
        "day": 2,
        "order": 7,
        "time_range": "14:30 - 16:30"
      },
      {
        "id": "D2-S4",
        "label": "Day 2 Evening",
        "day": 2,
        "order": 8,
        "time_range": "17:00 - 19:00"
      }
    ],
    "venues": [
      {
        "id": "V01",
        "name": "Main Amphitheatre",
        "capacity": 750,
        "operating_cost": 18000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Amphitheatre"
      },
      {
        "id": "V02",
        "name": "Central Auditorium",
        "capacity": 420,
        "operating_cost": 14000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Auditorium"
      },
      {
        "id": "V03",
        "name": "Convocation Hall",
        "capacity": 320,
        "operating_cost": 11000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Hall"
      },
      {
        "id": "V04",
        "name": "Engineering Seminar Hall",
        "capacity": 260,
        "operating_cost": 9000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Seminar"
      },
      {
        "id": "V05",
        "name": "Innovation Hub",
        "capacity": 220,
        "operating_cost": 8000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Studio"
      },
      {
        "id": "V06",
        "name": "Design & Maker Lab",
        "capacity": 160,
        "operating_cost": 6500,
        "available": true,
        "closed_reason": null,
        "venue_type": "Lab"
      },
      {
        "id": "V07",
        "name": "Robotics Arena",
        "capacity": 140,
        "operating_cost": 6000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Arena"
      },
      {
        "id": "V08",
        "name": "Lecture Theatre A",
        "capacity": 120,
        "operating_cost": 5000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Theatre"
      },
      {
        "id": "V09",
        "name": "Media Studio B",
        "capacity": 95,
        "operating_cost": 4200,
        "available": true,
        "closed_reason": null,
        "venue_type": "Studio"
      },
      {
        "id": "V10",
        "name": "Founders Pod",
        "capacity": 65,
        "operating_cost": 3200,
        "available": true,
        "closed_reason": null,
        "venue_type": "Pod"
      }
    ],
    "volunteers": [
      {
        "id": "VOL-01",
        "name": "Volunteer 01 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-02",
        "name": "Volunteer 02 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-03",
        "name": "Volunteer 03 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-04",
        "name": "Volunteer 04 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-05",
        "name": "Volunteer 05 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-06",
        "name": "Volunteer 06 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-07",
        "name": "Volunteer 07 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-08",
        "name": "Volunteer 08 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-09",
        "name": "Volunteer 09 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-10",
        "name": "Volunteer 10 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-11",
        "name": "Volunteer 11 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-12",
        "name": "Volunteer 12 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-13",
        "name": "Volunteer 13 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-14",
        "name": "Volunteer 14 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-15",
        "name": "Volunteer 15 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-16",
        "name": "Volunteer 16 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-17",
        "name": "Volunteer 17 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-18",
        "name": "Volunteer 18 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-19",
        "name": "Volunteer 19 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-20",
        "name": "Volunteer 20 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-21",
        "name": "Volunteer 21 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-22",
        "name": "Volunteer 22 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-23",
        "name": "Volunteer 23 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-24",
        "name": "Volunteer 24 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-25",
        "name": "Volunteer 25 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-26",
        "name": "Volunteer 26 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D2-S1",
          "D2-S2",
          "D1-S3"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-27",
        "name": "Volunteer 27 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-28",
        "name": "Volunteer 28 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-29",
        "name": "Volunteer 29 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-30",
        "name": "Volunteer 30 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-31",
        "name": "Volunteer 31 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-32",
        "name": "Volunteer 32 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-33",
        "name": "Volunteer 33 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-34",
        "name": "Volunteer 34 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-35",
        "name": "Volunteer 35 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-36",
        "name": "Volunteer 36 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-37",
        "name": "Volunteer 37 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-38",
        "name": "Volunteer 38 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S3",
          "D1-S4",
          "D2-S3",
          "D2-S4",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-39",
        "name": "Volunteer 39 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-40",
        "name": "Volunteer 40 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-41",
        "name": "Volunteer 41 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-42",
        "name": "Volunteer 42 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-43",
        "name": "Volunteer 43 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-44",
        "name": "Volunteer 44 (Secu)",
        "role": "Security",
        "available_slots": [
          "D1-S1",
          "D1-S2",
          "D1-S3",
          "D1-S4",
          "D2-S1",
          "D2-S2"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-45",
        "name": "Volunteer 45 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4",
          "D1-S3",
          "D1-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-46",
        "name": "Volunteer 46 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4",
          "D1-S3",
          "D1-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-47",
        "name": "Volunteer 47 (Hosp)",
        "role": "Hospitality",
        "available_slots": [
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4",
          "D1-S3",
          "D1-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-48",
        "name": "Volunteer 48 (Secu)",
        "role": "Security",
        "available_slots": [
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4",
          "D1-S3",
          "D1-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-49",
        "name": "Volunteer 49 (Tech)",
        "role": "Technical",
        "available_slots": [
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4",
          "D1-S3",
          "D1-S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-50",
        "name": "Volunteer 50 (Logi)",
        "role": "Logistics",
        "available_slots": [
          "D2-S1",
          "D2-S2",
          "D2-S3",
          "D2-S4",
          "D1-S3",
          "D1-S4"
        ],
        "stipend_per_event": 0
      }
    ],
    "events": [
      {
        "id": "EVT-01",
        "name": "Opening Tech Keynote",
        "category": "Keynote",
        "priority": 98,
        "expected_attendees": 500,
        "min_volunteers": 6,
        "operating_cost": 15000,
        "preferred_slot": "D1-S1",
        "preferred_venue": "V01",
        "speaker": "Dr. Ananya Rao",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-02",
        "name": "AI Systems Bootcamp",
        "category": "Workshop",
        "priority": 90,
        "expected_attendees": 200,
        "min_volunteers": 5,
        "operating_cost": 9500,
        "preferred_slot": "D1-S1",
        "preferred_venue": "V04",
        "speaker": "Prof. K. Iyer",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-03",
        "name": "UI/UX Sprint Studio",
        "category": "Workshop",
        "priority": 72,
        "expected_attendees": 110,
        "min_volunteers": 3,
        "operating_cost": 5500,
        "preferred_slot": "D1-S1",
        "preferred_venue": "V08",
        "speaker": "Meera Nair",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-04",
        "name": "Campus Radio Live",
        "category": "Cultural",
        "priority": 58,
        "expected_attendees": 70,
        "min_volunteers": 2,
        "operating_cost": 3500,
        "preferred_slot": "D1-S1",
        "preferred_venue": "V09",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-05",
        "name": "Robotics RoboWars Qualifiers",
        "category": "Competition",
        "priority": 92,
        "expected_attendees": 240,
        "min_volunteers": 5,
        "operating_cost": 11000,
        "preferred_slot": "D1-S2",
        "preferred_venue": "V03",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-06",
        "name": "Future of Cloud Keynote",
        "category": "Keynote",
        "priority": 88,
        "expected_attendees": 300,
        "min_volunteers": 4,
        "operating_cost": 14000,
        "preferred_slot": "D1-S2",
        "preferred_venue": "V02",
        "speaker": "Vikram Mehta",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-07",
        "name": "Blockchain Security Lab",
        "category": "Workshop",
        "priority": 76,
        "expected_attendees": 130,
        "min_volunteers": 3,
        "operating_cost": 6000,
        "preferred_slot": "D1-S2",
        "preferred_venue": "V07",
        "speaker": "Rohan Kulkarni",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-08",
        "name": "Indie Film Screening",
        "category": "Cultural",
        "priority": 52,
        "expected_attendees": 80,
        "min_volunteers": 2,
        "operating_cost": 3800,
        "preferred_slot": "D1-S2",
        "preferred_venue": "V09",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-09",
        "name": "Startup Pitch Finals",
        "category": "Competition",
        "priority": 94,
        "expected_attendees": 250,
        "min_volunteers": 5,
        "operating_cost": 12000,
        "preferred_slot": "D1-S3",
        "preferred_venue": "V03",
        "speaker": "Neha Bansal",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-10",
        "name": "Full-Stack Cloud Workshop",
        "category": "Workshop",
        "priority": 86,
        "expected_attendees": 200,
        "min_volunteers": 4,
        "operating_cost": 8500,
        "preferred_slot": "D1-S3",
        "preferred_venue": "V04",
        "speaker": "Arjun Verma",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-11",
        "name": "Hardware IoT Clinic",
        "category": "Workshop",
        "priority": 78,
        "expected_attendees": 180,
        "min_volunteers": 4,
        "operating_cost": 7500,
        "preferred_slot": "D1-S3",
        "preferred_venue": "V05",
        "speaker": "Siddharth Sen",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-12",
        "name": "Photography Critique",
        "category": "Panel",
        "priority": 55,
        "expected_attendees": 55,
        "min_volunteers": 2,
        "operating_cost": 3000,
        "preferred_slot": "D1-S3",
        "preferred_venue": "V10",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-13",
        "name": "Battle of Bands",
        "category": "Cultural",
        "priority": 96,
        "expected_attendees": 450,
        "min_volunteers": 6,
        "operating_cost": 16000,
        "preferred_slot": "D1-S4",
        "preferred_venue": "V01",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-14",
        "name": "Competitive Coding Sprint",
        "category": "Competition",
        "priority": 84,
        "expected_attendees": 190,
        "min_volunteers": 4,
        "operating_cost": 8000,
        "preferred_slot": "D1-S4",
        "preferred_venue": "V05",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-15",
        "name": "Product Teardown Panel",
        "category": "Panel",
        "priority": 68,
        "expected_attendees": 120,
        "min_volunteers": 3,
        "operating_cost": 5000,
        "preferred_slot": "D1-S4",
        "preferred_venue": "V08",
        "speaker": "Kavya Joshi",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-16",
        "name": "Open Mic Comedy Hour",
        "category": "Cultural",
        "priority": 60,
        "expected_attendees": 140,
        "min_volunteers": 3,
        "operating_cost": 4500,
        "preferred_slot": "D1-S4",
        "preferred_venue": "V06",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-17",
        "name": "Quantum Computing Talk",
        "category": "Tech Talk",
        "priority": 89,
        "expected_attendees": 220,
        "min_volunteers": 4,
        "operating_cost": 10500,
        "preferred_slot": "D2-S1",
        "preferred_venue": "V04",
        "speaker": "Dr. P. Subramanian",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-18",
        "name": "Cyber Defense CTF",
        "category": "Competition",
        "priority": 85,
        "expected_attendees": 140,
        "min_volunteers": 4,
        "operating_cost": 7500,
        "preferred_slot": "D2-S1",
        "preferred_venue": "V06",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-19",
        "name": "Design Thinking Jam",
        "category": "Workshop",
        "priority": 70,
        "expected_attendees": 100,
        "min_volunteers": 3,
        "operating_cost": 4800,
        "preferred_slot": "D2-S1",
        "preferred_venue": "V08",
        "speaker": "Tara Kapoor",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-20",
        "name": "Alumni Founders Fireside",
        "category": "Panel",
        "priority": 64,
        "expected_attendees": 75,
        "min_volunteers": 2,
        "operating_cost": 3600,
        "preferred_slot": "D2-S1",
        "preferred_venue": "V09",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-21",
        "name": "Drone Racing Exhibition",
        "category": "Competition",
        "priority": 91,
        "expected_attendees": 200,
        "min_volunteers": 5,
        "operating_cost": 9000,
        "preferred_slot": "D2-S2",
        "preferred_venue": "V05",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-22",
        "name": "Data Science Case Arena",
        "category": "Competition",
        "priority": 82,
        "expected_attendees": 150,
        "min_volunteers": 4,
        "operating_cost": 6800,
        "preferred_slot": "D2-S2",
        "preferred_venue": "V06",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-23",
        "name": "Game Dev Jam Showcase",
        "category": "Tech Talk",
        "priority": 74,
        "expected_attendees": 120,
        "min_volunteers": 3,
        "operating_cost": 5200,
        "preferred_slot": "D2-S2",
        "preferred_venue": "V08",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-24",
        "name": "Esports Qualifier Round",
        "category": "Competition",
        "priority": 66,
        "expected_attendees": 90,
        "min_volunteers": 3,
        "operating_cost": 4200,
        "preferred_slot": "D2-S2",
        "preferred_venue": "V09",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-25",
        "name": "Hackathon Grand Demo",
        "category": "Competition",
        "priority": 95,
        "expected_attendees": 220,
        "min_volunteers": 5,
        "operating_cost": 11000,
        "preferred_slot": "D2-S3",
        "preferred_venue": "V02",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-26",
        "name": "Generative AI Studio",
        "category": "Workshop",
        "priority": 80,
        "expected_attendees": 100,
        "min_volunteers": 3,
        "operating_cost": 5500,
        "preferred_slot": "D2-S3",
        "preferred_venue": "V08",
        "speaker": "Devika Sharma",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-27",
        "name": "CleanTech Innovation Panel",
        "category": "Panel",
        "priority": 62,
        "expected_attendees": 65,
        "min_volunteers": 2,
        "operating_cost": 3200,
        "preferred_slot": "D2-S3",
        "preferred_venue": "V09",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-28",
        "name": "Valedictory & Awards Gala",
        "category": "Cultural",
        "priority": 97,
        "expected_attendees": 220,
        "min_volunteers": 5,
        "operating_cost": 12500,
        "preferred_slot": "D2-S4",
        "preferred_venue": "V02",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-29",
        "name": "Sustainability Roundtable",
        "category": "Panel",
        "priority": 50,
        "expected_attendees": 45,
        "min_volunteers": 2,
        "operating_cost": 2600,
        "preferred_slot": "D2-S4",
        "preferred_venue": "V10",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-30",
        "name": "Closing Networking Mixer",
        "category": "Cultural",
        "priority": 46,
        "expected_attendees": 40,
        "min_volunteers": 2,
        "operating_cost": 2400,
        "preferred_slot": "D2-S4",
        "preferred_venue": "V10",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      }
    ],
    "updates": [
      {
        "id": "upd-1-speaker",
        "title": "Update 1: Speaker Cancels",
        "kind": "speaker_cancels",
        "description": "Day 1 Morning (D1-S1) has completed and is locked. Keynote speaker Vikram Mehta cancels ahead of D1-S2, forcing cancellation of 'Future of Cloud Keynote' (EVT-06) and freeing budget and auditorium capacity.",
        "complete_through_slot_order": 1,
        "cancelled_speakers": [
          "Vikram Mehta"
        ],
        "cancelled_event_ids": [],
        "closed_venue_ids": [],
        "budget_drop_amount": 0,
        "budget_drop_percent": 0.0,
        "removed_volunteer_ids": []
      },
      {
        "id": "upd-2-venues",
        "title": "Update 2: Two Venues Close",
        "kind": "venues_close",
        "description": "Day 1 Midday (D1-S2) has completed and is locked. Engineering Seminar Hall (V04, 260 seats) and Innovation Hub (V05, 220 seats) close due to electrical maintenance, displacing upcoming workshops and competitions.",
        "complete_through_slot_order": 2,
        "cancelled_speakers": [],
        "cancelled_event_ids": [],
        "closed_venue_ids": [
          "V04",
          "V05"
        ],
        "budget_drop_amount": 0,
        "budget_drop_percent": 0.0,
        "removed_volunteer_ids": []
      },
      {
        "id": "upd-3-sponsor",
        "title": "Update 3: Sponsor Withdraws (30% Budget Drop)",
        "kind": "sponsor_withdraws",
        "description": "Day 1 Afternoon (D1-S3) has completed and is locked. A major sponsor withdraws, cutting the budget by 30% from INR 5,00,000 to INR 3,50,000. Remaining upcoming events must stay within INR 3.5 lakh while keeping completed events fixed.",
        "complete_through_slot_order": 3,
        "cancelled_speakers": [],
        "cancelled_event_ids": [],
        "closed_venue_ids": [],
        "budget_drop_amount": 0,
        "budget_drop_percent": 30.0,
        "removed_volunteer_ids": []
      }
    ]
  },
  "demo": {
    "name": "Problem 3 Demo Case (30% Drop + 200-Seat Workshop)",
    "description": "Exact Problem 3 Demo Case: budget drops 30% to INR 3.5 lakh and a 200-attendee workshop loses its room, leaving 120-seat and 220-seat alternatives.",
    "total_attendees": 2140,
    "initial_budget": 500000,
    "slots": [
      {
        "id": "S1",
        "label": "Morning Keynote",
        "day": 1,
        "order": 1,
        "time_range": "09:00 - 11:00"
      },
      {
        "id": "S2",
        "label": "Midday Session",
        "day": 1,
        "order": 2,
        "time_range": "11:30 - 13:30"
      },
      {
        "id": "S3",
        "label": "Afternoon Block",
        "day": 1,
        "order": 3,
        "time_range": "14:00 - 16:00"
      },
      {
        "id": "S4",
        "label": "Evening Finale",
        "day": 1,
        "order": 4,
        "time_range": "16:30 - 18:30"
      }
    ],
    "venues": [
      {
        "id": "V-AUD",
        "name": "Grand Auditorium",
        "capacity": 500,
        "operating_cost": 45000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Auditorium"
      },
      {
        "id": "V-240",
        "name": "Workshop Hall Alpha",
        "capacity": 240,
        "operating_cost": 26000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Hall"
      },
      {
        "id": "V-220",
        "name": "Seminar Hall (220-seat)",
        "capacity": 220,
        "operating_cost": 24000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Seminar"
      },
      {
        "id": "V-120",
        "name": "Studio Room (120-seat)",
        "capacity": 120,
        "operating_cost": 12000,
        "available": true,
        "closed_reason": null,
        "venue_type": "Studio"
      }
    ],
    "volunteers": [
      {
        "id": "VOL-01",
        "name": "Volunteer 01",
        "role": "Technical",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-02",
        "name": "Volunteer 02",
        "role": "Logistics",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-03",
        "name": "Volunteer 03",
        "role": "Hospitality",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-04",
        "name": "Volunteer 04",
        "role": "Security",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-05",
        "name": "Volunteer 05",
        "role": "Technical",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-06",
        "name": "Volunteer 06",
        "role": "Logistics",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-07",
        "name": "Volunteer 07",
        "role": "Hospitality",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-08",
        "name": "Volunteer 08",
        "role": "Security",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-09",
        "name": "Volunteer 09",
        "role": "Technical",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-10",
        "name": "Volunteer 10",
        "role": "Logistics",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-11",
        "name": "Volunteer 11",
        "role": "Hospitality",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-12",
        "name": "Volunteer 12",
        "role": "Security",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-13",
        "name": "Volunteer 13",
        "role": "Technical",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-14",
        "name": "Volunteer 14",
        "role": "Logistics",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-15",
        "name": "Volunteer 15",
        "role": "Hospitality",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-16",
        "name": "Volunteer 16",
        "role": "Security",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-17",
        "name": "Volunteer 17",
        "role": "Technical",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-18",
        "name": "Volunteer 18",
        "role": "Logistics",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-19",
        "name": "Volunteer 19",
        "role": "Hospitality",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-20",
        "name": "Volunteer 20",
        "role": "Security",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-21",
        "name": "Volunteer 21",
        "role": "Technical",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-22",
        "name": "Volunteer 22",
        "role": "Logistics",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-23",
        "name": "Volunteer 23",
        "role": "Hospitality",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      },
      {
        "id": "VOL-24",
        "name": "Volunteer 24",
        "role": "Security",
        "available_slots": [
          "S1",
          "S2",
          "S3",
          "S4"
        ],
        "stipend_per_event": 0
      }
    ],
    "events": [
      {
        "id": "EVT-01",
        "name": "Opening Plenary",
        "category": "Keynote",
        "priority": 98,
        "expected_attendees": 450,
        "min_volunteers": 6,
        "operating_cost": 55000,
        "preferred_slot": "S1",
        "preferred_venue": "V-AUD",
        "speaker": "Dr. Meera Krishnan",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-02",
        "name": "Design Systems Talk",
        "category": "Tech Talk",
        "priority": 70,
        "expected_attendees": 110,
        "min_volunteers": 3,
        "operating_cost": 18000,
        "preferred_slot": "S1",
        "preferred_venue": "V-120",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-03",
        "name": "Applied AI Workshop (200)",
        "category": "Workshop",
        "priority": 95,
        "expected_attendees": 200,
        "min_volunteers": 5,
        "operating_cost": 30000,
        "preferred_slot": "S2",
        "preferred_venue": "V-240",
        "speaker": "Prof. Arjun Nair",
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-04",
        "name": "Cloud Architecture Clinic",
        "category": "Workshop",
        "priority": 65,
        "expected_attendees": 105,
        "min_volunteers": 3,
        "operating_cost": 20000,
        "preferred_slot": "S2",
        "preferred_venue": "V-220",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-05",
        "name": "Robotics Showcase",
        "category": "Competition",
        "priority": 88,
        "expected_attendees": 380,
        "min_volunteers": 6,
        "operating_cost": 52000,
        "preferred_slot": "S3",
        "preferred_venue": "V-AUD",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-06",
        "name": "Product Management Panel",
        "category": "Panel",
        "priority": 75,
        "expected_attendees": 180,
        "min_volunteers": 4,
        "operating_cost": 22000,
        "preferred_slot": "S3",
        "preferred_venue": "V-220",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-07",
        "name": "Low-Priority Mixer",
        "category": "Cultural",
        "priority": 35,
        "expected_attendees": 95,
        "min_volunteers": 3,
        "operating_cost": 48000,
        "preferred_slot": "S4",
        "preferred_venue": "V-120",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      },
      {
        "id": "EVT-08",
        "name": "Closing Awards Gala",
        "category": "Cultural",
        "priority": 92,
        "expected_attendees": 420,
        "min_volunteers": 6,
        "operating_cost": 45000,
        "preferred_slot": "S4",
        "preferred_venue": "V-AUD",
        "speaker": null,
        "allowed_slots": null,
        "status": "scheduled",
        "assigned_slot": null,
        "assigned_venue": null,
        "assigned_volunteers": [],
        "cancellation_reason": null
      }
    ],
    "updates": [
      {
        "id": "demo-update-1",
        "title": "Demo Crisis: 30% Budget Cut + Workshop Room Closes",
        "kind": "combined_demo",
        "description": "Morning Keynote (S1) completed and locked. Budget drops by 30% from INR 5,00,000 to INR 3,50,000, and Workshop Hall Alpha (V-240) closes. Applied AI Workshop (200 seats) must evaluate the 220-seat vs 120-seat replacements.",
        "complete_through_slot_order": 1,
        "cancelled_speakers": [],
        "cancelled_event_ids": [],
        "closed_venue_ids": [
          "V-240"
        ],
        "budget_drop_amount": 0,
        "budget_drop_percent": 30.0,
        "removed_volunteer_ids": []
      }
    ]
  }
};
