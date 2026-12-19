"""Data models for The Crisis Manager festival planner."""

from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Any, Dict, List, Optional


@dataclass
class TimeSlot:
    id: str
    label: str
    day: int
    order: int
    time_range: str

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class Venue:
    id: str
    name: str
    capacity: int
    operating_cost: int
    available: bool = True
    closed_reason: Optional[str] = None
    venue_type: str = "Hall"

    def clone(self) -> "Venue":
        return Venue(**asdict(self))

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class Volunteer:
    id: str
    name: str
    role: str
    available_slots: List[str]
    stipend_per_event: int = 0

    def clone(self) -> "Volunteer":
        return Volunteer(
            id=self.id,
            name=self.name,
            role=self.role,
            available_slots=list(self.available_slots),
            stipend_per_event=self.stipend_per_event,
        )

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class Event:
    id: str
    name: str
    category: str
    priority: int  # 1-100
    expected_attendees: int
    min_volunteers: int
    operating_cost: int
    preferred_slot: str
    preferred_venue: Optional[str] = None
    speaker: Optional[str] = None
    allowed_slots: Optional[List[str]] = None
    # Dynamic assignment fields
    status: str = "scheduled"  # scheduled | completed | cancelled
    assigned_slot: Optional[str] = None
    assigned_venue: Optional[str] = None
    assigned_volunteers: List[str] = field(default_factory=list)
    cancellation_reason: Optional[str] = None

    def clone(self) -> "Event":
        return Event(
            id=self.id,
            name=self.name,
            category=self.category,
            priority=self.priority,
            expected_attendees=self.expected_attendees,
            min_volunteers=self.min_volunteers,
            operating_cost=self.operating_cost,
            preferred_slot=self.preferred_slot,
            preferred_venue=self.preferred_venue,
            speaker=self.speaker,
            allowed_slots=list(self.allowed_slots) if self.allowed_slots is not None else None,
            status=self.status,
            assigned_slot=self.assigned_slot,
            assigned_venue=self.assigned_venue,
            assigned_volunteers=list(self.assigned_volunteers),
            cancellation_reason=self.cancellation_reason,
        )

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class DisruptionUpdate:
    id: str
    title: str
    kind: str  # speaker_cancels | venues_close | sponsor_withdraws | budget_drop | custom
    description: str
    complete_through_slot_order: int = 0
    cancelled_speakers: List[str] = field(default_factory=list)
    cancelled_event_ids: List[str] = field(default_factory=list)
    closed_venue_ids: List[str] = field(default_factory=list)
    budget_drop_amount: int = 0
    budget_drop_percent: float = 0.0
    removed_volunteer_ids: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class ChangeLogEntry:
    event_id: str
    event_name: str
    action: str  # INITIAL_SCHEDULED | INITIAL_UNSCHEDULED | FIXED_COMPLETED | UNCHANGED | MOVED_VENUE | MOVED_SLOT | RELOCATED | CANCELLED | RESCUED
    old_slot: Optional[str]
    new_slot: Optional[str]
    old_venue: Optional[str]
    new_venue: Optional[str]
    old_cost: int
    new_cost: int
    old_staffing: int
    new_staffing: int
    reason: str

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class ScoreBreakdown:
    completed_events_score: float  # /30
    budget_efficiency_score: float  # /20
    resource_allocation_score: float  # /20
    disruption_adaptation_score: float  # /20
    consistency_score: float  # /10
    total_score: float  # /100
    infeasible_count: int
    audit_violations: List[str]

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class ScheduleRow:
    event_id: str
    event_name: str
    category: str
    priority: int
    expected_attendees: int
    slot_id: Optional[str]
    slot_label: Optional[str]
    venue_id: Optional[str]
    venue_name: Optional[str]
    venue_capacity: Optional[int]
    assigned_volunteers: List[str]
    min_volunteers: int
    status: str  # completed | scheduled | cancelled
    event_cost: int
    venue_cost: int
    volunteer_cost: int
    total_cost: int
    notes: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass
class ScheduleSnapshot:
    step_index: int
    step_id: str
    step_title: str
    step_description: str
    budget_limit: int
    total_spend: int
    remaining_funds: int
    active_events_count: int
    completed_events_count: int
    scheduled_events_count: int
    cancelled_events_count: int
    total_attendees_served: int
    assigned_volunteer_slots: int
    unassigned_volunteers_by_slot: Dict[str, List[str]]
    unique_unassigned_volunteers: List[str]
    rows: List[ScheduleRow]
    change_log: List[ChangeLogEntry]
    score: ScoreBreakdown
    impact_summary: Dict[str, Any]

    def to_dict(self) -> Dict[str, Any]:
        return {
            "step_index": self.step_index,
            "step_id": self.step_id,
            "step_title": self.step_title,
            "step_description": self.step_description,
            "budget_limit": self.budget_limit,
            "total_spend": self.total_spend,
            "remaining_funds": self.remaining_funds,
            "active_events_count": self.active_events_count,
            "completed_events_count": self.completed_events_count,
            "scheduled_events_count": self.scheduled_events_count,
            "cancelled_events_count": self.cancelled_events_count,
            "total_attendees_served": self.total_attendees_served,
            "assigned_volunteer_slots": self.assigned_volunteer_slots,
            "unassigned_volunteers_by_slot": self.unassigned_volunteers_by_slot,
            "unique_unassigned_volunteers": self.unique_unassigned_volunteers,
            "rows": [r.to_dict() for r in self.rows],
            "change_log": [c.to_dict() for c in self.change_log],
            "score": self.score.to_dict(),
            "impact_summary": self.impact_summary,
        }


@dataclass
class FestivalProblem:
    name: str
    description: str
    total_attendees: int
    initial_budget: int
    slots: List[TimeSlot]
    venues: List[Venue]
    volunteers: List[Volunteer]
    events: List[Event]
    updates: List[DisruptionUpdate] = field(default_factory=list)

    def clone(self) -> "FestivalProblem":
        return FestivalProblem(
            name=self.name,
            description=self.description,
            total_attendees=self.total_attendees,
            initial_budget=self.initial_budget,
            slots=[TimeSlot(**asdict(s)) for s in self.slots],
            venues=[v.clone() for v in self.venues],
            volunteers=[vol.clone() for vol in self.volunteers],
            events=[e.clone() for e in self.events],
            updates=[DisruptionUpdate(**asdict(u)) for u in self.updates],
        )

    def to_dict(self) -> Dict[str, Any]:
        return {
            "name": self.name,
            "description": self.description,
            "total_attendees": self.total_attendees,
            "initial_budget": self.initial_budget,
            "slots": [s.to_dict() for s in self.slots],
            "venues": [v.to_dict() for v in self.venues],
            "volunteers": [vol.to_dict() for vol in self.volunteers],
            "events": [e.to_dict() for e in self.events],
            "updates": [u.to_dict() for u in self.updates],
        }
