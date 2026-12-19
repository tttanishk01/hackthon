"""Optimization, disruption handling, auditing, and scoring engine for The Crisis Manager."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Set, Tuple

from .models import (
    ChangeLogEntry,
    DisruptionUpdate,
    Event,
    FestivalProblem,
    ScheduleRow,
    ScheduleSnapshot,
    ScoreBreakdown,
    TimeSlot,
    Venue,
    Volunteer,
)


def _volunteer_cost(volunteers: List[Volunteer], vol_ids: List[str]) -> int:
    vmap = {v.id: v for v in volunteers}
    return sum(vmap[vid].stipend_per_event for vid in vol_ids if vid in vmap)


def _slot_order_map(slots: List[TimeSlot]) -> Dict[str, int]:
    return {s.id: s.order for s in slots}


def _slot_label_map(slots: List[TimeSlot]) -> Dict[str, str]:
    return {s.id: f"{s.label} ({s.time_range})" for s in slots}


class FestivalSolver:
    """Constraint-aware sequential crisis planner and optimizer."""

    def __init__(self, problem: FestivalProblem) -> None:
        self.base_problem = problem.clone()

    def solve_all(self) -> List[ScheduleSnapshot]:
        """Produce starting plan and sequentially process every disruption update."""
        problem = self.base_problem.clone()
        snapshots: List[ScheduleSnapshot] = []

        # Step 0: Starting Plan
        prev_events_map: Dict[str, Event] = {}
        current_budget = problem.initial_budget
        removed_vols: Set[str] = set()
        forced_reasons: Dict[str, str] = {}
        completed_through_order = 0

        self._optimize_upcoming(
            problem=problem,
            budget_limit=current_budget,
            removed_vols=removed_vols,
            forced_reasons=forced_reasons,
            previous_assignments={},
            is_initial=True,
            min_upcoming_slot_order=0,
        )

        snap0 = self._build_snapshot(
            step_index=0,
            step_id="step-0-initial",
            step_title="Starting Plan",
            step_description="Initial feasible schedule optimized across timetable, venue capacities, volunteer shifts, priorities, and budget.",
            problem=problem,
            budget_limit=current_budget,
            prev_events_map=prev_events_map,
            forced_reasons=forced_reasons,
            removed_vols=removed_vols,
            prev_snapshot=None,
            update=None,
        )
        snapshots.append(snap0)
        prev_events_map = {e.id: e.clone() for e in problem.events}

        # Sequential Updates
        for idx, update in enumerate(problem.updates, start=1):
            completed_through_order = max(completed_through_order, update.complete_through_slot_order)
            current_budget, newly_forced = self._apply_update(
                problem=problem,
                update=update,
                current_budget=current_budget,
                removed_vols=removed_vols,
                completed_through_order=completed_through_order,
            )
            forced_reasons.update(newly_forced)

            self._optimize_upcoming(
                problem=problem,
                budget_limit=current_budget,
                removed_vols=removed_vols,
                forced_reasons=forced_reasons,
                previous_assignments=prev_events_map,
                is_initial=False,
                min_upcoming_slot_order=completed_through_order,
            )

            snap = self._build_snapshot(
                step_index=idx,
                step_id=update.id,
                step_title=update.title,
                step_description=update.description,
                problem=problem,
                budget_limit=current_budget,
                prev_events_map=prev_events_map,
                forced_reasons=forced_reasons,
                removed_vols=removed_vols,
                prev_snapshot=snapshots[-1],
                update=update,
                min_upcoming_slot_order=completed_through_order,
            )
            snapshots.append(snap)
            prev_events_map = {e.id: e.clone() for e in problem.events}

        return snapshots

    def _apply_update(
        self,
        problem: FestivalProblem,
        update: DisruptionUpdate,
        current_budget: int,
        removed_vols: Set[str],
        completed_through_order: Optional[int] = None,
    ) -> Tuple[int, Dict[str, str]]:
        """Advance festival clock, freeze completed events, and apply disruption rules."""
        slot_orders = _slot_order_map(problem.slots)
        newly_forced: Dict[str, str] = {}
        cutoff = update.complete_through_slot_order if completed_through_order is None else completed_through_order

        # 1. Freeze completed events whose slot order <= cutoff
        for ev in problem.events:
            if ev.status == "scheduled" and ev.assigned_slot:
                if slot_orders.get(ev.assigned_slot, 999) <= cutoff:
                    ev.status = "completed"

        # 2. Close venues
        closed_set = set(update.closed_venue_ids)
        for v in problem.venues:
            if v.id in closed_set:
                v.available = False
                v.closed_reason = update.title

        # 3. Remove unavailable volunteers
        for vid in update.removed_volunteer_ids:
            removed_vols.add(vid)

        # 4. Cancel events due to speaker cancellation or explicit cancellation
        cancelled_speakers = {s.strip().lower() for s in update.cancelled_speakers}
        cancelled_ids = set(update.cancelled_event_ids)
        for ev in problem.events:
            if ev.status == "completed":
                continue
            speaker_match = ev.speaker and ev.speaker.strip().lower() in cancelled_speakers
            if ev.id in cancelled_ids or speaker_match:
                ev.status = "cancelled"
                ev.assigned_slot = None
                ev.assigned_venue = None
                ev.assigned_volunteers = []
                if speaker_match:
                    reason = f"Speaker {ev.speaker} cancelled ({update.title})."
                else:
                    reason = f"Event cancelled directly by update ({update.title})."
                ev.cancellation_reason = reason
                newly_forced[ev.id] = reason

        # 5. Update budget
        new_budget = current_budget
        if update.budget_drop_percent > 0:
            new_budget = round(new_budget * (1.0 - update.budget_drop_percent / 100.0))
        if update.budget_drop_amount > 0:
            new_budget = max(0, new_budget - update.budget_drop_amount)

        return new_budget, newly_forced

    def _optimize_upcoming(
        self,
        problem: FestivalProblem,
        budget_limit: int,
        removed_vols: Set[str],
        forced_reasons: Dict[str, str],
        previous_assignments: Dict[str, Event],
        is_initial: bool,
        min_upcoming_slot_order: int = 0,
    ) -> None:
        """Optimize all non-completed, non-forced-cancelled events respecting hard constraints."""
        venues_by_id = {v.id: v for v in problem.venues}
        slots_by_id = {s.id: s for s in problem.slots}
        slot_orders = _slot_order_map(problem.slots)

        active_vols = [v for v in problem.volunteers if v.id not in removed_vols]
        vols_by_slot: Dict[str, List[Volunteer]] = {
            s.id: sorted(
                [v for v in active_vols if s.id in v.available_slots],
                key=lambda v: (v.stipend_per_event, v.id),
            )
            for s in problem.slots
        }

        # Identify completed (frozen) vs forced-cancelled vs adjustable upcoming events
        completed_events: List[Event] = []
        adjustable_events: List[Event] = []
        for ev in problem.events:
            if ev.status == "completed":
                completed_events.append(ev)
            elif ev.id in forced_reasons:
                ev.status = "cancelled"
                ev.assigned_slot = None
                ev.assigned_venue = None
                ev.assigned_volunteers = []
                ev.cancellation_reason = forced_reasons[ev.id]
            else:
                adjustable_events.append(ev)

        # Locked resources from completed events
        occupied: Dict[Tuple[str, str], Event] = {}  # (slot_id, venue_id) -> Event
        locked_vols_in_slot: Dict[str, Set[str]] = {s.id: set() for s in problem.slots}
        fixed_spend = 0
        for ev in completed_events:
            if ev.assigned_slot and ev.assigned_venue:
                occupied[(ev.assigned_slot, ev.assigned_venue)] = ev
                locked_vols_in_slot[ev.assigned_slot].update(ev.assigned_volunteers)
                venue = venues_by_id[ev.assigned_venue]
                fixed_spend += ev.operating_cost + venue.operating_cost + _volunteer_cost(
                    problem.volunteers, ev.assigned_volunteers
                )

        # Helper functions on current tentative placement
        # Map: ev.id -> (slot_id, venue_id)
        placements: Dict[str, Tuple[str, str]] = {}

        def allowed_slot_ids(ev: Event) -> List[str]:
            if ev.allowed_slots is not None:
                base = [sid for sid in ev.allowed_slots if sid in slots_by_id]
            else:
                base = [s.id for s in problem.slots]
            # Cannot place an upcoming event into a past slot if completed events or clock have moved past it
            max_completed_order = max(
                [min_upcoming_slot_order]
                + [slot_orders[e.assigned_slot] for e in completed_events if e.assigned_slot in slot_orders]
            )
            return [sid for sid in base if slot_orders[sid] > max_completed_order]

        def min_vol_cost_in_slot(slot_id: str, count: int) -> Optional[int]:
            avail = [v for v in vols_by_slot[slot_id] if v.id not in locked_vols_in_slot[slot_id]]
            used_upcoming = sum(
                e.min_volunteers
                for eid, (sid, _) in placements.items()
                if sid == slot_id
                for e in [next(x for x in adjustable_events if x.id == eid)]
            )
            if used_upcoming + count > len(avail):
                return None
            # Approximate incremental volunteer stipend cost
            chosen = avail[used_upcoming : used_upcoming + count]
            return sum(v.stipend_per_event for v in chosen)

        def current_total_spend() -> int:
            spend = fixed_spend
            # Exact per-slot volunteer cost
            slot_events: Dict[str, List[Event]] = {s.id: [] for s in problem.slots}
            for eid, (sid, vid) in placements.items():
                ev = next(x for x in adjustable_events if x.id == eid)
                spend += ev.operating_cost + venues_by_id[vid].operating_cost
                slot_events[sid].append(ev)
            for sid, evs in slot_events.items():
                if not evs:
                    continue
                needed = sum(e.min_volunteers for e in evs)
                avail = [v for v in vols_by_slot[sid] if v.id not in locked_vols_in_slot[sid]]
                spend += sum(v.stipend_per_event for v in avail[:needed])
            return spend

        def can_place(
            ev: Event,
            slot_id: str,
            venue_id: str,
            ignore_event_ids: Optional[Set[str]] = None,
        ) -> bool:
            ignore_event_ids = ignore_event_ids or set()
            if slot_id not in allowed_slot_ids(ev):
                return False
            venue = venues_by_id.get(venue_id)
            if not venue or not venue.available:
                return False
            if venue.capacity < ev.expected_attendees:
                return False
            # Check slot-venue conflict with completed
            if (slot_id, venue_id) in occupied:
                return False
            # Check slot-venue conflict with placements
            for other_id, (osid, ovid) in placements.items():
                if other_id not in ignore_event_ids and osid == slot_id and ovid == venue_id:
                    return False
            # Check volunteer pool in slot_id
            avail = [v for v in vols_by_slot[slot_id] if v.id not in locked_vols_in_slot[slot_id]]
            used_vols = 0
            for other_id, (osid, _) in placements.items():
                if other_id not in ignore_event_ids and osid == slot_id:
                    other_ev = next(x for x in adjustable_events if x.id == other_id)
                    used_vols += other_ev.min_volunteers
            if used_vols + ev.min_volunteers > len(avail):
                return False
            # Check budget
            # Compute spend excluding ignore_event_ids
            spend_without = fixed_spend
            slot_need: Dict[str, int] = {s.id: 0 for s in problem.slots}
            for other_id, (osid, ovid) in placements.items():
                if other_id in ignore_event_ids:
                    continue
                other_ev = next(x for x in adjustable_events if x.id == other_id)
                spend_without += other_ev.operating_cost + venues_by_id[ovid].operating_cost
                slot_need[osid] += other_ev.min_volunteers
            # Compute vol cost difference in slot_id
            avail_slot = [v for v in vols_by_slot[slot_id] if v.id not in locked_vols_in_slot[slot_id]]
            for sid, need in slot_need.items():
                if need > 0:
                    av = [v for v in vols_by_slot[sid] if v.id not in locked_vols_in_slot[sid]]
                    spend_without += sum(v.stipend_per_event for v in av[:need])
            before_slot_vol_cost = sum(v.stipend_per_event for v in avail_slot[: slot_need[slot_id]])
            after_slot_vol_cost = sum(
                v.stipend_per_event for v in avail_slot[: slot_need[slot_id] + ev.min_volunteers]
            )
            incremental_cost = ev.operating_cost + venue.operating_cost + (after_slot_vol_cost - before_slot_vol_cost)
            return spend_without + incremental_cost <= budget_limit

        def candidate_score(ev: Event, slot_id: str, venue_id: str) -> Tuple[int, int, int, int, int, str]:
            """Lower tuple is better when ranking candidate (slot, venue) pairs."""
            venue = venues_by_id[venue_id]
            prev = previous_assignments.get(ev.id)
            if not is_initial and prev and prev.status == "scheduled":
                same_slot = 0 if prev.assigned_slot == slot_id else 1
                same_venue = 0 if prev.assigned_venue == venue_id else 1
            else:
                same_slot = 0 if ev.preferred_slot == slot_id else 1
                same_venue = 0 if ev.preferred_venue == venue_id else 1

            pref_slot_dist = abs(slot_orders[slot_id] - slot_orders.get(ev.preferred_slot, slot_orders[slot_id]))
            wasted_seats = venue.capacity - ev.expected_attendees
            total_cost = ev.operating_cost + venue.operating_cost
            return (same_slot, same_venue, pref_slot_dist, total_cost, wasted_seats, venue_id)

        def best_candidate(ev: Event, ignore_event_ids: Optional[Set[str]] = None) -> Optional[Tuple[str, str]]:
            options: List[Tuple[Tuple[int, int, int, int, int, str], str, str]] = []
            for sid in allowed_slot_ids(ev):
                for v in problem.venues:
                    if can_place(ev, sid, v.id, ignore_event_ids=ignore_event_ids):
                        options.append((candidate_score(ev, sid, v.id), sid, v.id))
            if not options:
                return None
            options.sort(key=lambda x: x[0])
            _, best_s, best_v = options[0]
            return (best_s, best_v)

        # Phase 1: Preserve still-valid previous assignments first (if not initial)
        displaced: List[Event] = []
        if not is_initial:
            # Sort by priority descending so high-priority events keep their spots first
            ordered_adj = sorted(adjustable_events, key=lambda e: (-e.priority, e.operating_cost, e.id))
            for ev in ordered_adj:
                prev = previous_assignments.get(ev.id)
                if prev and prev.status == "scheduled" and prev.assigned_slot and prev.assigned_venue:
                    if can_place(ev, prev.assigned_slot, prev.assigned_venue):
                        placements[ev.id] = (prev.assigned_slot, prev.assigned_venue)
                    else:
                        displaced.append(ev)
                else:
                    displaced.append(ev)

            # If budget dropped and preserved events alone exceed or crowd out higher-priority displaced events,
            # first downgrade oversized/expensive venues on preserved events, then release lowest-priority
            # preserved events whose priority is lower than the max displaced priority until budget fits.
            if current_total_spend() > budget_limit:
                for pid in sorted(
                    list(placements.keys()),
                    key=lambda k: -venues_by_id[placements[k][1]].operating_cost,
                ):
                    if current_total_spend() <= budget_limit:
                        break
                    ev = next(x for x in adjustable_events if x.id == pid)
                    cur_s, cur_v = placements[pid]
                    cur_cost = venues_by_id[cur_v].operating_cost
                    cheaper = []
                    for sid in allowed_slot_ids(ev):
                        for v in problem.venues:
                            if v.operating_cost < cur_cost and can_place(ev, sid, v.id, ignore_event_ids={pid}):
                                cheaper.append((0 if sid == cur_s else 1, v.operating_cost, sid, v.id))
                    if cheaper:
                        cheaper.sort()
                        placements[pid] = (cheaper[0][2], cheaper[0][3])

                while current_total_spend() > budget_limit and placements:
                    worst_pid = min(
                        placements.keys(),
                        key=lambda pid: (
                            next(x for x in adjustable_events if x.id == pid).priority
                            / max(
                                1,
                                next(x for x in adjustable_events if x.id == pid).operating_cost
                                + venues_by_id[placements[pid][1]].operating_cost,
                            ),
                            next(x for x in adjustable_events if x.id == pid).priority,
                            pid,
                        ),
                    )
                    placements.pop(worst_pid)
                    displaced.append(next(x for x in adjustable_events if x.id == worst_pid))
        else:
            # Initial plan: process by priority descending, tighter/harder events first on tie
            displaced = sorted(
                adjustable_events,
                key=lambda e: (-e.priority, -e.expected_attendees, -e.min_volunteers, e.operating_cost, e.id),
            )

        # Phase 2 & 3 helper: place an event directly or via 1-hop chain relocation
        def try_place_with_chain(ev: Event, allow_volunteer_shift: bool = True) -> bool:
            choice = best_candidate(ev)
            if choice is not None:
                placements[ev.id] = choice
                return True

            candidate_slots = sorted(
                allowed_slot_ids(ev),
                key=lambda sid: (
                    0 if (previous_assignments.get(ev.id) and previous_assignments[ev.id].assigned_slot == sid) else 1,
                    abs(slot_orders[sid] - slot_orders.get(ev.preferred_slot, slot_orders[sid])),
                ),
            )
            sorted_venues = sorted(problem.venues, key=lambda x: (x.operating_cost, x.capacity, x.id))

            # 2a. Room-occupant 1-hop swap: displace occupant of (sid, v.id) to another candidate
            for sid in candidate_slots:
                for v in sorted_venues:
                    if not v.available or v.capacity < ev.expected_attendees:
                        continue
                    if (sid, v.id) in occupied:
                        continue
                    occ_id = next((oid for oid, (osid, ovid) in placements.items() if osid == sid and ovid == v.id), None)
                    if occ_id is None:
                        continue
                    occ_ev = next(x for x in adjustable_events if x.id == occ_id)
                    if not can_place(ev, sid, v.id, ignore_event_ids={occ_id}):
                        continue
                    saved_occ_pos = placements.pop(occ_id)
                    placements[ev.id] = (sid, v.id)
                    alt_for_occ = best_candidate(occ_ev)
                    if alt_for_occ is not None:
                        placements[occ_id] = alt_for_occ
                        return True
                    placements.pop(ev.id)
                    placements[occ_id] = saved_occ_pos

            # 2b. Slot-volunteer / budget-freeing 1-hop swap: (sid, v.id) is free physically,
            # move another event out of `sid` (frees volunteers) or to a cheaper venue (frees budget)
            if allow_volunteer_shift:
                for sid in candidate_slots:
                    for v in sorted_venues:
                        if not v.available or v.capacity < ev.expected_attendees:
                            continue
                        if (sid, v.id) in occupied:
                            continue
                        if any(osid == sid and ovid == v.id for osid, ovid in placements.values()):
                            continue
                        # Try relocating an event currently in `sid` (or any placed event with higher venue cost)
                        slot_peers = [oid for oid, (osid, _) in placements.items() if osid == sid]
                        for peer_id in slot_peers:
                            peer_ev = next(x for x in adjustable_events if x.id == peer_id)
                            if not can_place(ev, sid, v.id, ignore_event_ids={peer_id}):
                                continue
                            saved_peer_pos = placements.pop(peer_id)
                            placements[ev.id] = (sid, v.id)
                            alt_for_peer = best_candidate(peer_ev)
                            if alt_for_peer is not None:
                                placements[peer_id] = alt_for_peer
                                return True
                            placements.pop(ev.id)
                            placements[peer_id] = saved_peer_pos

            return False

        # Phase 2: Place displaced / unscheduled events (with 1-hop chain relocation)
        displaced.sort(key=lambda e: (-e.priority, -e.expected_attendees, e.operating_cost, e.id))
        still_unplaced: List[Event] = []
        for ev in displaced:
            if not try_place_with_chain(ev):
                still_unplaced.append(ev)

        # Conditional cost-saving venue downgrade BEFORE sacrificing events in Phase 3:
        # Only commit downgrades if doing so rescues at least one still-unplaced event.
        if still_unplaced and placements:
            saved_placements = dict(placements)
            for pid in sorted(
                list(placements.keys()),
                key=lambda k: -venues_by_id[placements[k][1]].operating_cost,
            ):
                ev_p = next(x for x in adjustable_events if x.id == pid)
                cur_s, cur_v = placements[pid]
                cur_cost = venues_by_id[cur_v].operating_cost
                cheaper_same_slot = [
                    (v.operating_cost, v.capacity, v.id)
                    for v in problem.venues
                    if v.operating_cost < cur_cost and can_place(ev_p, cur_s, v.id, ignore_event_ids={pid})
                ]
                if cheaper_same_slot:
                    cheaper_same_slot.sort()
                    placements[pid] = (cur_s, cheaper_same_slot[0][2])

            rescued_any = False
            remaining_unplaced: List[Event] = []
            for ev in still_unplaced:
                if try_place_with_chain(ev):
                    rescued_any = True
                else:
                    remaining_unplaced.append(ev)
            if rescued_any:
                still_unplaced = remaining_unplaced
            else:
                placements.clear()
                placements.update(saved_placements)

        # Phase 3: Priority displacement / Budget-aware rescue
        for ev in sorted(still_unplaced, key=lambda e: (-e.priority, e.operating_cost)):
            if ev.id in placements:
                continue
            if try_place_with_chain(ev, allow_volunteer_shift=False):
                continue

            placed_low = sorted(
                [next(x for x in adjustable_events if x.id == pid) for pid in placements.keys()],
                key=lambda e: (e.priority, -e.operating_cost),
            )

            # First try displacing a single strictly lower-priority event (e.g., an expensive event freeing big budget)
            placed_ev = False
            for victim in sorted(
                [v for v in placed_low if v.priority < ev.priority],
                key=lambda v: (-venues_by_id[placements[v.id][1]].operating_cost - v.operating_cost, v.priority),
            ):
                saved_pos = placements.pop(victim.id)
                cand = best_candidate(ev)
                if cand is not None:
                    placements[ev.id] = cand
                    vic_alt = best_candidate(victim)
                    if vic_alt is not None:
                        placements[victim.id] = vic_alt
                    placed_ev = True
                    break
                placements[victim.id] = saved_pos

            if placed_ev:
                continue

            # Otherwise try displacing multiple lowest-priority events while net priority strictly increases
            removed_victims: List[Tuple[Event, Tuple[str, str]]] = []
            for victim in placed_low:
                if victim.priority >= ev.priority:
                    break
                if sum(v.priority for v, _ in removed_victims) + victim.priority >= ev.priority:
                    break
                saved_pos = placements.pop(victim.id)
                removed_victims.append((victim, saved_pos))
                cand = best_candidate(ev)
                if cand is not None:
                    placements[ev.id] = cand
                    for vic, _ in sorted(removed_victims, key=lambda x: -x[0].priority):
                        vic_alt = best_candidate(vic)
                        if vic_alt is not None:
                            placements[vic.id] = vic_alt
                    placed_ev = True
                    break

            if not placed_ev:
                for vic, pos in removed_victims:
                    placements[vic.id] = pos

        # Phase 4: Budget Repair (in case preserved events exceed a newly reduced budget)
        if current_total_spend() > budget_limit:
            # Step 4a: Venue downgrades (move placed upcoming events to cheaper feasible venues)
            for pid in sorted(
                list(placements.keys()),
                key=lambda k: -venues_by_id[placements[k][1]].operating_cost,
            ):
                if current_total_spend() <= budget_limit:
                    break
                ev = next(x for x in adjustable_events if x.id == pid)
                cur_s, cur_v = placements[pid]
                cur_cost = venues_by_id[cur_v].operating_cost
                # Try cheaper venues in same slot first, then other slots
                cheaper_options: List[Tuple[int, int, str, str]] = []
                for sid in allowed_slot_ids(ev):
                    for v in problem.venues:
                        if v.operating_cost < cur_cost and can_place(ev, sid, v.id, ignore_event_ids={pid}):
                            cheaper_options.append((0 if sid == cur_s else 1, v.operating_cost, sid, v.id))
                if cheaper_options:
                    cheaper_options.sort()
                    _, _, new_s, new_v = cheaper_options[0]
                    placements[pid] = (new_s, new_v)

            # Step 4b: If still over budget, drop lowest value-per-rupee upcoming events
            while current_total_spend() > budget_limit and placements:
                def drop_score(pid: str) -> Tuple[float, int, str]:
                    ev = next(x for x in adjustable_events if x.id == pid)
                    _, vid = placements[pid]
                    cost = max(1, ev.operating_cost + venues_by_id[vid].operating_cost)
                    return (ev.priority / cost, ev.priority, pid)

                worst_pid = min(placements.keys(), key=drop_score)
                placements.pop(worst_pid)

            # Step 4c: Fill-back pass — see if any unplaced events fit into remaining budget & rooms!
            unplaced_now = [e for e in adjustable_events if e.id not in placements]
            unplaced_now.sort(key=lambda e: (-e.priority, e.operating_cost, e.id))
            for ev in unplaced_now:
                cand = best_candidate(ev)
                if cand is not None:
                    placements[ev.id] = cand

        # Phase 5: Cost-Saving Venue Polish & Rescue Fill-Back
        unplaced_now = [e for e in adjustable_events if e.id not in placements]
        if unplaced_now and placements:
            saved_p5 = dict(placements)
            for pid in sorted(
                list(placements.keys()),
                key=lambda k: -venues_by_id[placements[k][1]].operating_cost,
            ):
                ev_p = next(x for x in adjustable_events if x.id == pid)
                cur_s, cur_v = placements[pid]
                cur_cost = venues_by_id[cur_v].operating_cost
                cheaper_same_slot = [
                    (v.operating_cost, v.capacity, v.id)
                    for v in problem.venues
                    if v.operating_cost < cur_cost and can_place(ev_p, cur_s, v.id, ignore_event_ids={pid})
                ]
                if cheaper_same_slot:
                    cheaper_same_slot.sort()
                    placements[pid] = (cur_s, cheaper_same_slot[0][2])

            unplaced_now.sort(key=lambda e: (-e.priority, e.operating_cost, e.id))
            rescued_p5 = False
            for ev in unplaced_now:
                if try_place_with_chain(ev):
                    rescued_p5 = True
            if not rescued_p5:
                placements.clear()
                placements.update(saved_p5)

        # Phase 6: Assign concrete Volunteer IDs per slot deterministically (stipend-budget-safe)
        slot_assignments: Dict[str, List[Event]] = {s.id: [] for s in problem.slots}
        for ev in adjustable_events:
            if ev.id in placements:
                sid, vid = placements[ev.id]
                ev.status = "scheduled"
                ev.assigned_slot = sid
                ev.assigned_venue = vid
                ev.cancellation_reason = None
                slot_assignments[sid].append(ev)
            else:
                ev.status = "cancelled"
                ev.assigned_slot = None
                ev.assigned_venue = None
                ev.assigned_volunteers = []
                ev.cancellation_reason = self._diagnose_unplaced_reason(
                    ev=ev,
                    problem=problem,
                    budget_limit=budget_limit,
                    current_spend=current_total_spend(),
                    placements=placements,
                    occupied=occupied,
                    vols_by_slot=vols_by_slot,
                    locked_vols_in_slot=locked_vols_in_slot,
                    allowed_slots=allowed_slot_ids(ev),
                )

        # Compute exact budget headroom over cheapest-volunteer baseline so retaining previous volunteers
        # never pushes actual spend above budget_limit when volunteer stipends differ.
        vol_headroom = max(0, budget_limit - current_total_spend())

        for sid, evs in slot_assignments.items():
            used = set(locked_vols_in_slot[sid])
            avail_list = [v for v in vols_by_slot[sid] if v.id not in used]
            avail_map = {v.id: v for v in avail_list}
            total_needed = sum(e.min_volunteers for e in evs)
            baseline_cheapest_cost = sum(v.stipend_per_event for v in avail_list[:total_needed])
            cheapest_ids = {v.id for v in avail_list[:total_needed]}

            evs_sorted = sorted(evs, key=lambda e: (-e.priority, e.id))
            retained_set: Set[str] = set()
            for ev in evs_sorted:
                chosen: List[str] = []
                prev = previous_assignments.get(ev.id)
                if prev and prev.assigned_slot == sid:
                    for vid in prev.assigned_volunteers:
                        if vid in avail_map and vid not in used and len(chosen) < ev.min_volunteers:
                            candidate_pool = [
                                v for v in avail_list if v.id not in used and v.id != vid
                            ]
                            rem_needed = total_needed - len(retained_set) - 1
                            new_fill = candidate_pool[: max(0, rem_needed)]
                            new_total = (
                                sum(avail_map[r].stipend_per_event for r in retained_set)
                                + avail_map[vid].stipend_per_event
                                + sum(v.stipend_per_event for v in new_fill)
                            )
                            extra = new_total - baseline_cheapest_cost
                            if extra <= vol_headroom:
                                chosen.append(vid)
                                used.add(vid)
                                retained_set.add(vid)
                ev.assigned_volunteers = chosen

            # Top up remaining required volunteers from cheapest available
            for ev in evs_sorted:
                while len(ev.assigned_volunteers) < ev.min_volunteers:
                    nxt = next((v.id for v in avail_list if v.id not in used), None)
                    if nxt is None:
                        break
                    ev.assigned_volunteers.append(nxt)
                    used.add(nxt)

            actual_slot_vol_cost = sum(avail_map[vid].stipend_per_event for ev in evs_sorted for vid in ev.assigned_volunteers)
            vol_headroom = max(0, vol_headroom - max(0, actual_slot_vol_cost - baseline_cheapest_cost))

    def _diagnose_unplaced_reason(
        self,
        ev: Event,
        problem: FestivalProblem,
        budget_limit: int,
        current_spend: int,
        placements: Dict[str, Tuple[str, str]],
        occupied: Dict[Tuple[str, str], Event],
        vols_by_slot: Dict[str, List[Volunteer]],
        locked_vols_in_slot: Dict[str, Set[str]],
        allowed_slots: List[str],
    ) -> str:
        """Produce a crystal-clear human reason why an event could not be scheduled."""
        if not allowed_slots:
            return "No upcoming time slots available for this event."

        open_venues = [v for v in problem.venues if v.available]
        fitting_venues = [v for v in open_venues if v.capacity >= ev.expected_attendees]
        if not fitting_venues:
            max_cap = max((v.capacity for v in open_venues), default=0)
            return (
                f"No available venue seats {ev.expected_attendees} attendees "
                f"(largest open venue seats {max_cap})."
            )

        min_venue_cost = min(v.operating_cost for v in fitting_venues)
        min_needed_cost = ev.operating_cost + min_venue_cost
        remaining_budget = budget_limit - current_spend
        if remaining_budget < min_needed_cost:
            return (
                f"Insufficient revised budget: needs at least INR {min_needed_cost:,} "
                f"(event + cheapest fitting room), only INR {max(0, remaining_budget):,} remaining."
            )

        # Check staffing across all slots
        staffable_slots = []
        for sid in allowed_slots:
            avail = len([v for v in vols_by_slot[sid] if v.id not in locked_vols_in_slot[sid]])
            used = sum(
                next(x for x in problem.events if x.id == pid).min_volunteers
                for pid, (psid, _) in placements.items()
                if psid == sid
            )
            if avail - used >= ev.min_volunteers:
                staffable_slots.append(sid)

        if not staffable_slots:
            return (
                f"Insufficient volunteer staffing: requires {ev.min_volunteers} volunteers "
                f"in an allowed slot, but remaining shifts are fully allocated."
            )

        return (
            f"All fitting venues ({', '.join(v.id for v in fitting_venues)}) are occupied "
            f"by higher-priority events in every staffable slot."
        )

    def _build_snapshot(
        self,
        step_index: int,
        step_id: str,
        step_title: str,
        step_description: str,
        problem: FestivalProblem,
        budget_limit: int,
        prev_events_map: Dict[str, Event],
        forced_reasons: Dict[str, str],
        removed_vols: Set[str],
        prev_snapshot: Optional[ScheduleSnapshot],
        update: Optional[DisruptionUpdate],
        min_upcoming_slot_order: int = 0,
    ) -> ScheduleSnapshot:
        venues_by_id = {v.id: v for v in problem.venues}
        slot_labels = _slot_label_map(problem.slots)
        slot_orders = _slot_order_map(problem.slots)

        rows: List[ScheduleRow] = []
        total_spend = 0
        completed_count = 0
        scheduled_count = 0
        cancelled_count = 0
        attendees_served = 0
        assigned_vol_slots = 0

        for ev in sorted(
            problem.events,
            key=lambda e: (
                0 if e.status != "cancelled" else 1,
                slot_orders.get(e.assigned_slot or e.preferred_slot, 999),
                -e.priority,
                e.id,
            ),
        ):
            if ev.status in ("completed", "scheduled") and ev.assigned_venue and ev.assigned_slot:
                venue = venues_by_id[ev.assigned_venue]
                v_cost = venue.operating_cost
                vol_cost = _volunteer_cost(problem.volunteers, ev.assigned_volunteers)
                row_total = ev.operating_cost + v_cost + vol_cost
                total_spend += row_total
                attendees_served += ev.expected_attendees
                assigned_vol_slots += len(ev.assigned_volunteers)
                if ev.status == "completed":
                    completed_count += 1
                else:
                    scheduled_count += 1
                rows.append(
                    ScheduleRow(
                        event_id=ev.id,
                        event_name=ev.name,
                        category=ev.category,
                        priority=ev.priority,
                        expected_attendees=ev.expected_attendees,
                        slot_id=ev.assigned_slot,
                        slot_label=slot_labels.get(ev.assigned_slot, ev.assigned_slot),
                        venue_id=venue.id,
                        venue_name=venue.name,
                        venue_capacity=venue.capacity,
                        assigned_volunteers=list(ev.assigned_volunteers),
                        min_volunteers=ev.min_volunteers,
                        status=ev.status,
                        event_cost=ev.operating_cost,
                        venue_cost=v_cost,
                        volunteer_cost=vol_cost,
                        total_cost=row_total,
                        notes="Fixed (already completed)" if ev.status == "completed" else "",
                    )
                )
            else:
                cancelled_count += 1
                rows.append(
                    ScheduleRow(
                        event_id=ev.id,
                        event_name=ev.name,
                        category=ev.category,
                        priority=ev.priority,
                        expected_attendees=ev.expected_attendees,
                        slot_id=None,
                        slot_label=None,
                        venue_id=None,
                        venue_name=None,
                        venue_capacity=None,
                        assigned_volunteers=[],
                        min_volunteers=ev.min_volunteers,
                        status="cancelled",
                        event_cost=0,
                        venue_cost=0,
                        volunteer_cost=0,
                        total_cost=0,
                        notes=ev.cancellation_reason or "Cancelled",
                    )
                )

        # Unassigned volunteers per slot and overall
        active_vols = [v for v in problem.volunteers if v.id not in removed_vols]
        assigned_per_slot: Dict[str, Set[str]] = {s.id: set() for s in problem.slots}
        all_assigned_vols: Set[str] = set()
        for ev in problem.events:
            if ev.status in ("completed", "scheduled") and ev.assigned_slot:
                assigned_per_slot[ev.assigned_slot].update(ev.assigned_volunteers)
                all_assigned_vols.update(ev.assigned_volunteers)

        unassigned_by_slot: Dict[str, List[str]] = {}
        for s in problem.slots:
            avail_in_s = [v.id for v in active_vols if s.id in v.available_slots]
            unassigned_by_slot[s.id] = [vid for vid in avail_in_s if vid not in assigned_per_slot[s.id]]

        unique_unassigned = [v.id for v in active_vols if v.id not in all_assigned_vols]

        # Change log vs previous step
        change_log = self._compute_change_log(
            problem=problem,
            prev_events_map=prev_events_map,
            venues_by_id=venues_by_id,
            forced_reasons=forced_reasons,
            update=update,
        )

        # Independent feasibility audit & 100-point case score
        score = self._audit_and_score(
            problem=problem,
            rows=rows,
            change_log=change_log,
            budget_limit=budget_limit,
            total_spend=total_spend,
            prev_events_map=prev_events_map,
            forced_reasons=forced_reasons,
            removed_vols=removed_vols,
            active_vols=active_vols,
            min_upcoming_slot_order=min_upcoming_slot_order,
        )

        impact_summary = self._compute_impact_summary(
            rows=rows,
            change_log=change_log,
            total_spend=total_spend,
            budget_limit=budget_limit,
            prev_snapshot=prev_snapshot,
            update=update,
        )

        return ScheduleSnapshot(
            step_index=step_index,
            step_id=step_id,
            step_title=step_title,
            step_description=step_description,
            budget_limit=budget_limit,
            total_spend=total_spend,
            remaining_funds=budget_limit - total_spend,
            active_events_count=completed_count + scheduled_count,
            completed_events_count=completed_count,
            scheduled_events_count=scheduled_count,
            cancelled_events_count=cancelled_count,
            total_attendees_served=attendees_served,
            assigned_volunteer_slots=assigned_vol_slots,
            unassigned_volunteers_by_slot=unassigned_by_slot,
            unique_unassigned_volunteers=unique_unassigned,
            rows=rows,
            change_log=change_log,
            score=score,
            impact_summary=impact_summary,
        )

    def _event_cost(self, ev: Optional[Event], venues_by_id: Dict[str, Venue], volunteers: List[Volunteer]) -> int:
        if ev is None or ev.status == "cancelled" or not ev.assigned_venue:
            return 0
        v = venues_by_id.get(ev.assigned_venue)
        vc = v.operating_cost if v else 0
        return ev.operating_cost + vc + _volunteer_cost(volunteers, ev.assigned_volunteers)

    def _compute_change_log(
        self,
        problem: FestivalProblem,
        prev_events_map: Dict[str, Event],
        venues_by_id: Dict[str, Venue],
        forced_reasons: Dict[str, str],
        update: Optional[DisruptionUpdate],
    ) -> List[ChangeLogEntry]:
        logs: List[ChangeLogEntry] = []
        is_initial = len(prev_events_map) == 0

        for ev in sorted(problem.events, key=lambda e: (-e.priority, e.id)):
            new_cost = self._event_cost(ev, venues_by_id, problem.volunteers)
            new_staff = len(ev.assigned_volunteers)

            if is_initial:
                if ev.status == "scheduled":
                    notes = []
                    if ev.assigned_slot == ev.preferred_slot:
                        notes.append("preferred slot")
                    else:
                        notes.append(f"shifted from preferred {ev.preferred_slot} to avoid conflict")
                    if ev.preferred_venue and ev.assigned_venue == ev.preferred_venue:
                        notes.append("preferred venue")
                    elif ev.preferred_venue:
                        notes.append(f"assigned {ev.assigned_venue} instead of {ev.preferred_venue}")
                    logs.append(
                        ChangeLogEntry(
                            event_id=ev.id,
                            event_name=ev.name,
                            action="INITIAL_SCHEDULED",
                            old_slot=None,
                            new_slot=ev.assigned_slot,
                            old_venue=None,
                            new_venue=ev.assigned_venue,
                            old_cost=0,
                            new_cost=new_cost,
                            old_staffing=0,
                            new_staffing=new_staff,
                            reason=f"Initial feasible plan ({', '.join(notes)}).",
                        )
                    )
                else:
                    logs.append(
                        ChangeLogEntry(
                            event_id=ev.id,
                            event_name=ev.name,
                            action="INITIAL_UNSCHEDULED",
                            old_slot=None,
                            new_slot=None,
                            old_venue=None,
                            new_venue=None,
                            old_cost=0,
                            new_cost=0,
                            old_staffing=0,
                            new_staffing=0,
                            reason=ev.cancellation_reason or "Could not fit in initial constraints.",
                        )
                    )
                continue

            prev = prev_events_map[ev.id]
            old_cost = self._event_cost(prev, venues_by_id, problem.volunteers)
            old_staff = len(prev.assigned_volunteers)

            if ev.status == "completed":
                action = "FIXED_COMPLETED"
                reason = (
                    "Completed prior to update; locked with no changes."
                    if prev.status == "completed"
                    else f"Finished by slot {ev.assigned_slot} and locked before processing update."
                )
            elif prev.status == "cancelled" and ev.status == "cancelled":
                action = "UNCHANGED_CANCELLED"
                reason = ev.cancellation_reason or "Remains cancelled from earlier update."
            elif prev.status == "cancelled" and ev.status == "scheduled":
                action = "RESCUED"
                reason = f"Rescued into {ev.assigned_slot} @ {ev.assigned_venue} using newly freed capacity/budget."
            elif prev.status != "cancelled" and ev.status == "cancelled":
                action = "CANCELLED"
                reason = ev.cancellation_reason or "Cancelled due to updated constraints."
            else:
                slot_changed = prev.assigned_slot != ev.assigned_slot
                venue_changed = prev.assigned_venue != ev.assigned_venue
                if not slot_changed and not venue_changed:
                    action = "UNCHANGED"
                    reason = "Unaffected; kept original slot and venue."
                elif not slot_changed and venue_changed:
                    action = "MOVED_VENUE"
                    old_v_obj = venues_by_id.get(prev.assigned_venue or "")
                    if old_v_obj and not old_v_obj.available:
                        reason = (
                            f"Previous venue {prev.assigned_venue} closed ({old_v_obj.closed_reason}); "
                            f"relocated to {ev.assigned_venue} ({venues_by_id[ev.assigned_venue].capacity} seats) in same slot."
                        )
                    elif new_cost < old_cost:
                        reason = (
                            f"Moved from {prev.assigned_venue} to {ev.assigned_venue} to save "
                            f"INR {old_cost - new_cost:,} under revised budget."
                        )
                    else:
                        reason = f"Reassigned venue from {prev.assigned_venue} to {ev.assigned_venue} to resolve room conflict."
                elif slot_changed and not venue_changed:
                    action = "MOVED_SLOT"
                    reason = f"Moved from {prev.assigned_slot} to {ev.assigned_slot} at {ev.assigned_venue} to resolve conflict."
                else:
                    action = "RELOCATED"
                    old_v_obj = venues_by_id.get(prev.assigned_venue or "")
                    if old_v_obj and not old_v_obj.available:
                        reason = (
                            f"Previous venue {prev.assigned_venue} closed; no fitting room in {prev.assigned_slot}, "
                            f"so moved to {ev.assigned_slot} @ {ev.assigned_venue}."
                        )
                    else:
                        reason = (
                            f"Rescheduled from {prev.assigned_slot}@{prev.assigned_venue} to "
                            f"{ev.assigned_slot}@{ev.assigned_venue} to maximize festival survival."
                        )

            logs.append(
                ChangeLogEntry(
                    event_id=ev.id,
                    event_name=ev.name,
                    action=action,
                    old_slot=prev.assigned_slot,
                    new_slot=ev.assigned_slot,
                    old_venue=prev.assigned_venue,
                    new_venue=ev.assigned_venue,
                    old_cost=old_cost,
                    new_cost=new_cost,
                    old_staffing=old_staff,
                    new_staffing=new_staff,
                    reason=reason,
                )
            )
        return logs

    def _audit_and_score(
        self,
        problem: FestivalProblem,
        rows: List[ScheduleRow],
        change_log: List[ChangeLogEntry],
        budget_limit: int,
        total_spend: int,
        prev_events_map: Dict[str, Event],
        forced_reasons: Dict[str, str],
        removed_vols: Set[str],
        active_vols: List[Volunteer],
        min_upcoming_slot_order: int = 0,
    ) -> ScoreBreakdown:
        venues_by_id = {v.id: v for v in problem.venues}
        vols_by_id = {v.id: v for v in active_vols}
        slot_orders = _slot_order_map(problem.slots)
        violations: List[str] = []
        infeasible_events: Set[str] = set()

        slot_venue_seen: Dict[Tuple[str, str], str] = {}
        slot_vol_seen: Dict[Tuple[str, str], str] = {}

        for ev in problem.events:
            if ev.status == "cancelled":
                continue

            if not ev.assigned_slot or not ev.assigned_venue:
                violations.append(f"{ev.id}: Active event missing slot or venue.")
                infeasible_events.add(ev.id)
                continue

            if ev.assigned_slot not in slot_orders:
                violations.append(f"{ev.id}: Unknown slot {ev.assigned_slot}.")
                infeasible_events.add(ev.id)
                continue

            if ev.status == "scheduled" and slot_orders[ev.assigned_slot] <= min_upcoming_slot_order:
                violations.append(
                    f"{ev.id}: Scheduled into already-elapsed slot {ev.assigned_slot}."
                )
                infeasible_events.add(ev.id)

            if ev.status == "scheduled" and ev.allowed_slots is not None and ev.assigned_slot not in ev.allowed_slots:
                violations.append(
                    f"{ev.id}: Assigned to disallowed slot {ev.assigned_slot}."
                )
                infeasible_events.add(ev.id)

            venue = venues_by_id.get(ev.assigned_venue)
            if venue is None:
                violations.append(f"{ev.id}: Unknown venue {ev.assigned_venue}.")
                infeasible_events.add(ev.id)
                continue

            # Upcoming events cannot use closed venues (completed events before closure are valid)
            prev = prev_events_map.get(ev.id)
            was_completed = prev is not None and prev.status == "completed"
            if ev.status == "scheduled" and not venue.available:
                violations.append(f"{ev.id}: Assigned to closed venue {venue.id}.")
                infeasible_events.add(ev.id)

            if venue.capacity < ev.expected_attendees:
                violations.append(
                    f"{ev.id}: Venue {venue.id} capacity ({venue.capacity}) < attendees ({ev.expected_attendees})."
                )
                infeasible_events.add(ev.id)

            if len(ev.assigned_volunteers) < ev.min_volunteers:
                violations.append(
                    f"{ev.id}: Assigned {len(ev.assigned_volunteers)} volunteers < required {ev.min_volunteers}."
                )
                infeasible_events.add(ev.id)

            for vid in ev.assigned_volunteers:
                vol = vols_by_id.get(vid)
                if ev.status == "scheduled" and (vol is None or ev.assigned_slot not in vol.available_slots):
                    violations.append(f"{ev.id}: Volunteer {vid} unavailable in slot {ev.assigned_slot}.")
                    infeasible_events.add(ev.id)
                key_sv = (ev.assigned_slot, vid)
                if key_sv in slot_vol_seen:
                    violations.append(
                        f"Volunteer {vid} double-booked in {ev.assigned_slot} ({slot_vol_seen[key_sv]} & {ev.id})."
                    )
                    infeasible_events.add(ev.id)
                else:
                    slot_vol_seen[key_sv] = ev.id

            key_rv = (ev.assigned_slot, ev.assigned_venue)
            if key_rv in slot_venue_seen:
                violations.append(
                    f"Room {ev.assigned_venue} double-booked in {ev.assigned_slot} ({slot_venue_seen[key_rv]} & {ev.id})."
                )
                infeasible_events.add(ev.id)
            else:
                slot_venue_seen[key_rv] = ev.id

            if was_completed:
                if (
                    ev.status != "completed"
                    or ev.assigned_slot != prev.assigned_slot
                    or ev.assigned_venue != prev.assigned_venue
                    or ev.assigned_volunteers != prev.assigned_volunteers
                ):
                    violations.append(f"{ev.id}: Previously completed event was modified.")
                    infeasible_events.add(ev.id)

        if total_spend > budget_limit:
            violations.append(f"Total spend INR {total_spend:,} exceeds budget INR {budget_limit:,}.")

        # Consistency checks
        row_cost_sum = sum(r.total_cost for r in rows)
        consistency_ok = row_cost_sum == total_spend and len(change_log) == len(problem.events) and len(violations) == 0

        # Score 1: Completed / Active Events (30 points) - infeasible assignments earn 0 credit
        feasible_active = [
            e for e in problem.events if e.status != "cancelled" and e.id not in infeasible_events
        ]
        eligible_events = [e for e in problem.events if e.id not in forced_reasons]
        if eligible_events:
            count_ratio = len(feasible_active) / len(eligible_events)
            prio_ratio = sum(e.priority for e in feasible_active) / max(1, sum(e.priority for e in eligible_events))
            completed_score = round(30.0 * (0.65 * count_ratio + 0.35 * prio_ratio), 1)
        else:
            completed_score = 30.0

        # Score 2: Budget Efficiency (20 points)
        if total_spend > budget_limit:
            budget_score = 0.0
        elif not eligible_events:
            budget_score = 20.0
        elif budget_limit <= 0:
            budget_score = 20.0 if total_spend == 0 else 0.0
        else:
            # Reward delivering high priority within budget and maintaining sensible headroom
            prio_per_budget = sum(e.priority for e in feasible_active) / max(1, sum(e.priority for e in eligible_events))
            spend_ratio = total_spend / budget_limit
            headroom_factor = 1.0 if 0.45 <= spend_ratio <= 1.0 else (0.75 + 0.25 * spend_ratio)
            budget_score = round(min(20.0, 20.0 * (0.75 * prio_per_budget + 0.25 * headroom_factor)), 1)

        # Score 3: Resource Allocation (20 points)
        if not eligible_events and len(violations) == 0:
            resource_score = 20.0
        elif feasible_active:
            cap_fits = [
                e.expected_attendees / venues_by_id[e.assigned_venue].capacity
                for e in feasible_active
                if e.assigned_venue in venues_by_id
            ]
            avg_cap_fit = sum(cap_fits) / len(cap_fits)
            staff_ok = sum(
                1 for e in feasible_active if len(e.assigned_volunteers) >= e.min_volunteers
            ) / len(feasible_active)
            # Tightness target: avg >= 0.65 yields full points on capacity side
            cap_score_ratio = min(1.0, avg_cap_fit / 0.65)
            resource_score = round(20.0 * (0.5 * cap_score_ratio + 0.5 * staff_ok), 1)
        else:
            resource_score = 0.0

        # Score 4: Adapting to Disruptions (20 points)
        if not prev_events_map:
            adapt_score = 20.0 if len(violations) == 0 else 10.0
        else:
            if len(violations) > 0:
                adapt_score = 5.0
            else:
                kept_or_relocated = sum(
                    1
                    for c in change_log
                    if c.action in ("FIXED_COMPLETED", "UNCHANGED", "MOVED_VENUE", "MOVED_SLOT", "RELOCATED", "RESCUED")
                )
                eligible_prev = sum(1 for e in problem.events if e.id not in forced_reasons)
                if eligible_prev == 0:
                    adapt_score = 20.0
                else:
                    survival_ratio = kept_or_relocated / eligible_prev
                    unchanged_ratio = sum(
                        1 for c in change_log if c.action in ("FIXED_COMPLETED", "UNCHANGED")
                    ) / max(1, len(feasible_active))
                    adapt_score = round(20.0 * (0.75 * survival_ratio + 0.25 * unchanged_ratio), 1)

        # Score 5: Consistency (10 points)
        consistency_score = 10.0 if consistency_ok else max(0.0, 10.0 - 2.5 * len(violations))

        total_score = round(
            completed_score + budget_score + resource_score + adapt_score + consistency_score, 1
        )
        return ScoreBreakdown(
            completed_events_score=completed_score,
            budget_efficiency_score=budget_score,
            resource_allocation_score=resource_score,
            disruption_adaptation_score=adapt_score,
            consistency_score=consistency_score,
            total_score=total_score,
            infeasible_count=len(infeasible_events),
            audit_violations=violations,
        )

    def _compute_impact_summary(
        self,
        rows: List[ScheduleRow],
        change_log: List[ChangeLogEntry],
        total_spend: int,
        budget_limit: int,
        prev_snapshot: Optional[ScheduleSnapshot],
        update: Optional[DisruptionUpdate],
    ) -> Dict[str, Any]:
        moved = [c for c in change_log if c.action in ("MOVED_VENUE", "MOVED_SLOT", "RELOCATED")]
        cancelled_now = [c for c in change_log if c.action == "CANCELLED"]
        rescued_now = [c for c in change_log if c.action == "RESCUED"]
        fixed_completed = [c for c in change_log if c.action == "FIXED_COMPLETED"]
        active_now = sum(1 for r in rows if r.status != "cancelled")

        if prev_snapshot is None:
            return {
                "events_delta": 0,
                "spend_delta": 0,
                "budget_delta": 0,
                "moved_count": 0,
                "cancelled_this_step": sum(1 for r in rows if r.status == "cancelled"),
                "rescued_this_step": 0,
                "fixed_completed_count": 0,
                "headline": f"Baseline plan scheduled {active_now}/{len(rows)} events within INR {budget_limit:,}.",
            }

        events_delta = active_now - prev_snapshot.active_events_count
        spend_delta = total_spend - prev_snapshot.total_spend
        budget_delta = budget_limit - prev_snapshot.budget_limit
        return {
            "events_delta": events_delta,
            "spend_delta": spend_delta,
            "budget_delta": budget_delta,
            "moved_count": len(moved),
            "cancelled_this_step": len(cancelled_now),
            "rescued_this_step": len(rescued_now),
            "fixed_completed_count": len(fixed_completed),
            "headline": (
                f"{active_now}/{len(rows)} events active "
                f"({len(fixed_completed)} completed locked, {len(moved)} moved, "
                f"{len(cancelled_now)} newly cancelled, {len(rescued_now)} rescued); "
                f"spend INR {total_spend:,} / INR {budget_limit:,}."
            ),
        }
