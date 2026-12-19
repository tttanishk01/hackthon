// Exact client-side mirror of engine/solver.py + exporters + CSV/JSON upload parsers.
(function () {
  "use strict";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function cmpStr(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function roundHalfToEven(x) {
    const floor = Math.floor(x);
    const diff = x - floor;
    if (Math.abs(diff - 0.5) < 1e-12) {
      return floor % 2 === 0 ? floor : floor + 1;
    }
    return Math.round(x);
  }

  function round1Py(x) {
    const scaled = x * 10;
    const floor = Math.floor(scaled);
    const diff = scaled - floor;
    if (Math.abs(diff - 0.5) < 1e-9) {
      return (floor % 2 === 0 ? floor : floor + 1) / 10;
    }
    return Math.round(scaled) / 10;
  }

  function cmpTuples(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return a.length - b.length;
  }

  function formatINR(num) {
    return "INR " + Math.round(num).toLocaleString("en-IN");
  }

  function volunteerCost(volunteers, volIds) {
    const vmap = new Map(volunteers.map((v) => [v.id, v]));
    let total = 0;
    for (const vid of volIds || []) {
      const v = vmap.get(vid);
      if (v) total += v.stipend_per_event || 0;
    }
    return total;
  }

  function solveFestivalProblem(baseProblem) {
    const problem = deepClone(baseProblem);
    for (const v of problem.venues) {
      if (v.available === undefined) v.available = true;
    }
    for (const ev of problem.events) {
      ev.status = "scheduled";
      ev.assigned_slot = null;
      ev.assigned_venue = null;
      ev.assigned_volunteers = [];
      ev.cancellation_reason = null;
    }

    const snapshots = [];
    let prevEventsMap = new Map();
    let currentBudget = problem.initial_budget;
    const removedVols = new Set();
    const forcedReasons = new Map();
    let completedThroughOrder = 0;

    optimizeUpcoming(problem, currentBudget, removedVols, forcedReasons, prevEventsMap, true, 0);
    snapshots.push(
      buildSnapshot(
        0,
        "step-0-initial",
        "Starting Plan",
        "Initial feasible schedule optimized across timetable, venue capacities, volunteer shifts, priorities, and budget.",
        problem,
        currentBudget,
        prevEventsMap,
        forcedReasons,
        removedVols,
        null,
        null,
        0
      )
    );
    prevEventsMap = new Map(problem.events.map((e) => [e.id, deepClone(e)]));

    const updates = problem.updates || [];
    for (let idx = 0; idx < updates.length; idx++) {
      const update = updates[idx];
      completedThroughOrder = Math.max(completedThroughOrder, update.complete_through_slot_order || 0);
      const res = applyUpdate(problem, update, currentBudget, removedVols, completedThroughOrder);
      currentBudget = res.newBudget;
      for (const [k, v] of res.newlyForced.entries()) {
        forcedReasons.set(k, v);
      }

      optimizeUpcoming(problem, currentBudget, removedVols, forcedReasons, prevEventsMap, false, completedThroughOrder);
      snapshots.push(
        buildSnapshot(
          idx + 1,
          update.id || `upd-${idx + 1}`,
          update.title || `Update ${idx + 1}`,
          update.description || "",
          problem,
          currentBudget,
          prevEventsMap,
          forcedReasons,
          removedVols,
          snapshots[snapshots.length - 1],
          update,
          completedThroughOrder
        )
      );
      prevEventsMap = new Map(problem.events.map((e) => [e.id, deepClone(e)]));
    }

    return snapshots;
  }

  function applyUpdate(problem, update, currentBudget, removedVols, completedThroughOrder) {
    const slotOrders = new Map(problem.slots.map((s) => [s.id, s.order]));
    const newlyForced = new Map();
    const completeThrough = completedThroughOrder !== undefined ? completedThroughOrder : (update.complete_through_slot_order || 0);

    for (const ev of problem.events) {
      if (ev.status === "scheduled" && ev.assigned_slot) {
        const order = slotOrders.get(ev.assigned_slot) ?? 999;
        if (order <= completeThrough) {
          ev.status = "completed";
        }
      }
    }

    const closedSet = new Set(update.closed_venue_ids || []);
    for (const v of problem.venues) {
      if (closedSet.has(v.id)) {
        v.available = false;
        v.closed_reason = update.title || "Closed";
      }
    }

    for (const vid of update.removed_volunteer_ids || []) {
      removedVols.add(vid);
    }

    const cancelledSpeakers = new Set((update.cancelled_speakers || []).map((s) => s.trim().toLowerCase()));
    const cancelledIds = new Set(update.cancelled_event_ids || []);
    for (const ev of problem.events) {
      if (ev.status === "completed") continue;
      const speakerMatch = ev.speaker && cancelledSpeakers.has(ev.speaker.trim().toLowerCase());
      if (cancelledIds.has(ev.id) || speakerMatch) {
        ev.status = "cancelled";
        ev.assigned_slot = null;
        ev.assigned_venue = null;
        ev.assigned_volunteers = [];
        const reason = speakerMatch
          ? `Speaker ${ev.speaker} cancelled (${update.title}).`
          : `Event cancelled directly by update (${update.title}).`;
        ev.cancellation_reason = reason;
        newlyForced.set(ev.id, reason);
      }
    }

    let newBudget = currentBudget;
    if ((update.budget_drop_percent || 0) > 0) {
      newBudget = roundHalfToEven(newBudget * (1.0 - update.budget_drop_percent / 100.0));
    }
    if ((update.budget_drop_amount || 0) > 0) {
      newBudget = Math.max(0, newBudget - update.budget_drop_amount);
    }

    return { newBudget, newlyForced };
  }

  function optimizeUpcoming(problem, budgetLimit, removedVols, forcedReasons, previousAssignments, isInitial, minUpcomingSlotOrder = 0) {
    const venuesById = new Map(problem.venues.map((v) => [v.id, v]));
    const slotsById = new Map(problem.slots.map((s) => [s.id, s]));
    const slotOrders = new Map(problem.slots.map((s) => [s.id, s.order]));

    const activeVols = problem.volunteers.filter((v) => !removedVols.has(v.id));
    const volsBySlot = new Map();
    for (const s of problem.slots) {
      const list = activeVols
        .filter((v) => (v.available_slots || []).includes(s.id))
        .sort((a, b) => (a.stipend_per_event || 0) - (b.stipend_per_event || 0) || cmpStr(a.id, b.id));
      volsBySlot.set(s.id, list);
    }

    const completedEvents = [];
    const adjustableEvents = [];
    const adjustableById = new Map();
    for (const ev of problem.events) {
      if (ev.status === "completed") {
        completedEvents.push(ev);
      } else if (forcedReasons.has(ev.id)) {
        ev.status = "cancelled";
        ev.assigned_slot = null;
        ev.assigned_venue = null;
        ev.assigned_volunteers = [];
        ev.cancellation_reason = forcedReasons.get(ev.id);
      } else {
        adjustableEvents.push(ev);
        adjustableById.set(ev.id, ev);
      }
    }

    const occupied = new Map(); // `${sid}|${vid}` -> ev
    const lockedVolsInSlot = new Map(problem.slots.map((s) => [s.id, new Set()]));
    let fixedSpend = 0;
    for (const ev of completedEvents) {
      if (ev.assigned_slot && ev.assigned_venue) {
        occupied.set(`${ev.assigned_slot}|${ev.assigned_venue}`, ev);
        const set = lockedVolsInSlot.get(ev.assigned_slot);
        for (const vid of ev.assigned_volunteers || []) set.add(vid);
        const venue = venuesById.get(ev.assigned_venue);
        fixedSpend += ev.operating_cost + (venue ? venue.operating_cost : 0) + volunteerCost(problem.volunteers, ev.assigned_volunteers);
      }
    }

    const placements = new Map(); // ev.id -> [sid, vid]
    const maxCompletedOrder = completedEvents.reduce((mx, e) => {
      const o = slotOrders.get(e.assigned_slot);
      return o !== undefined && o > mx ? o : mx;
    }, minUpcomingSlotOrder);

    function allowedSlotIds(ev) {
      const base = ev.allowed_slots !== null && ev.allowed_slots !== undefined
        ? ev.allowed_slots.filter((sid) => slotsById.has(sid))
        : problem.slots.map((s) => s.id);
      return base.filter((sid) => slotOrders.get(sid) > maxCompletedOrder);
    }

    function currentTotalSpend() {
      let spend = fixedSpend;
      const slotEvents = new Map(problem.slots.map((s) => [s.id, []]));
      for (const [eid, [sid, vid]] of placements.entries()) {
        const ev = adjustableById.get(eid);
        spend += ev.operating_cost + venuesById.get(vid).operating_cost;
        slotEvents.get(sid).push(ev);
      }
      for (const [sid, evs] of slotEvents.entries()) {
        if (!evs.length) continue;
        const needed = evs.reduce((acc, e) => acc + e.min_volunteers, 0);
        const locked = lockedVolsInSlot.get(sid);
        const avail = volsBySlot.get(sid).filter((v) => !locked.has(v.id));
        for (let i = 0; i < Math.min(needed, avail.length); i++) {
          spend += avail[i].stipend_per_event || 0;
        }
      }
      return spend;
    }

    function canPlace(ev, slotId, venueId, ignoreSet = new Set()) {
      if (!allowedSlotIds(ev).includes(slotId)) return false;
      const venue = venuesById.get(venueId);
      if (!venue || !venue.available) return false;
      if (venue.capacity < ev.expected_attendees) return false;
      if (occupied.has(`${slotId}|${venueId}`)) return false;

      for (const [otherId, [osid, ovid]] of placements.entries()) {
        if (!ignoreSet.has(otherId) && osid === slotId && ovid === venueId) return false;
      }

      const locked = lockedVolsInSlot.get(slotId);
      const avail = volsBySlot.get(slotId).filter((v) => !locked.has(v.id));
      let usedVols = 0;
      for (const [otherId, [osid]] of placements.entries()) {
        if (!ignoreSet.has(otherId) && osid === slotId) {
          usedVols += adjustableById.get(otherId).min_volunteers;
        }
      }
      if (usedVols + ev.min_volunteers > avail.length) return false;

      let spendWithout = fixedSpend;
      const slotNeed = new Map(problem.slots.map((s) => [s.id, 0]));
      for (const [otherId, [osid, ovid]] of placements.entries()) {
        if (ignoreSet.has(otherId)) continue;
        const oev = adjustableById.get(otherId);
        spendWithout += oev.operating_cost + venuesById.get(ovid).operating_cost;
        slotNeed.set(osid, slotNeed.get(osid) + oev.min_volunteers);
      }
      for (const [sid, need] of slotNeed.entries()) {
        if (need > 0) {
          const lck = lockedVolsInSlot.get(sid);
          const av = volsBySlot.get(sid).filter((v) => !lck.has(v.id));
          for (let i = 0; i < Math.min(need, av.length); i++) {
            spendWithout += av[i].stipend_per_event || 0;
          }
        }
      }
      const needHere = slotNeed.get(slotId);
      let beforeVol = 0;
      let afterVol = 0;
      for (let i = 0; i < Math.min(needHere, avail.length); i++) beforeVol += avail[i].stipend_per_event || 0;
      for (let i = 0; i < Math.min(needHere + ev.min_volunteers, avail.length); i++) afterVol += avail[i].stipend_per_event || 0;
      const incCost = ev.operating_cost + venue.operating_cost + (afterVol - beforeVol);
      return spendWithout + incCost <= budgetLimit;
    }

    function candidateScore(ev, slotId, venueId) {
      const venue = venuesById.get(venueId);
      const prev = previousAssignments.get(ev.id);
      let sameSlot, sameVenue;
      if (!isInitial && prev && prev.status === "scheduled") {
        sameSlot = prev.assigned_slot === slotId ? 0 : 1;
        sameVenue = prev.assigned_venue === venueId ? 0 : 1;
      } else {
        sameSlot = ev.preferred_slot === slotId ? 0 : 1;
        sameVenue = ev.preferred_venue === venueId ? 0 : 1;
      }
      const prefDist = Math.abs(slotOrders.get(slotId) - (slotOrders.get(ev.preferred_slot) ?? slotOrders.get(slotId)));
      const wastedSeats = venue.capacity - ev.expected_attendees;
      const totalCost = ev.operating_cost + venue.operating_cost;
      return [sameSlot, sameVenue, prefDist, totalCost, wastedSeats, venueId];
    }

    function bestCandidate(ev, ignoreSet = new Set()) {
      const options = [];
      for (const sid of allowedSlotIds(ev)) {
        for (const v of problem.venues) {
          if (canPlace(ev, sid, v.id, ignoreSet)) {
            options.push({ key: candidateScore(ev, sid, v.id), sid, vid: v.id });
          }
        }
      }
      if (!options.length) return null;
      options.sort((a, b) => cmpTuples(a.key, b.key));
      return [options[0].sid, options[0].vid];
    }

    // Phase 1
    let displaced = [];
    if (!isInitial) {
      const orderedAdj = [...adjustableEvents].sort(
        (a, b) => b.priority - a.priority || a.operating_cost - b.operating_cost || cmpStr(a.id, b.id)
      );
      for (const ev of orderedAdj) {
        const prev = previousAssignments.get(ev.id);
        if (prev && prev.status === "scheduled" && prev.assigned_slot && prev.assigned_venue) {
          if (canPlace(ev, prev.assigned_slot, prev.assigned_venue)) {
            placements.set(ev.id, [prev.assigned_slot, prev.assigned_venue]);
          } else {
            displaced.push(ev);
          }
        } else {
          displaced.push(ev);
        }
      }

      if (currentTotalSpend() > budgetLimit) {
        const pids = [...placements.keys()].sort(
          (a, b) => venuesById.get(placements.get(b)[1]).operating_cost - venuesById.get(placements.get(a)[1]).operating_cost
        );
        for (const pid of pids) {
          if (currentTotalSpend() <= budgetLimit) break;
          const ev = adjustableById.get(pid);
          const [curS, curV] = placements.get(pid);
          const curCost = venuesById.get(curV).operating_cost;
          const cheaper = [];
          for (const sid of allowedSlotIds(ev)) {
            for (const v of problem.venues) {
              if (v.operating_cost < curCost && canPlace(ev, sid, v.id, new Set([pid]))) {
                cheaper.push([sid === curS ? 0 : 1, v.operating_cost, sid, v.id]);
              }
            }
          }
          if (cheaper.length) {
            cheaper.sort((a, b) => cmpTuples(a, b));
            placements.set(pid, [cheaper[0][2], cheaper[0][3]]);
          }
        }

        while (currentTotalSpend() > budgetLimit && placements.size > 0) {
          let worstPid = null;
          let worstKey = null;
          for (const pid of placements.keys()) {
            const ev = adjustableById.get(pid);
            const cost = Math.max(1, ev.operating_cost + venuesById.get(placements.get(pid)[1]).operating_cost);
            const k = [ev.priority / cost, ev.priority, pid];
            if (!worstKey || cmpTuples(k, worstKey) < 0) {
              worstKey = k;
              worstPid = pid;
            }
          }
          placements.delete(worstPid);
          displaced.push(adjustableById.get(worstPid));
        }
      }
    } else {
      displaced = [...adjustableEvents].sort(
        (a, b) =>
          b.priority - a.priority ||
          b.expected_attendees - a.expected_attendees ||
          b.min_volunteers - a.min_volunteers ||
          a.operating_cost - b.operating_cost ||
          cmpStr(a.id, b.id)
      );
    }

    function tryPlaceWithChain(ev, allowVolunteerShift = true) {
      const choice = bestCandidate(ev);
      if (choice) {
        placements.set(ev.id, choice);
        return true;
      }
      const prevEv = previousAssignments.get(ev.id);
      const candidateSlots = allowedSlotIds(ev).sort((a, b) => {
        const pa = prevEv && prevEv.assigned_slot === a ? 0 : 1;
        const pb = prevEv && prevEv.assigned_slot === b ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return (
          Math.abs(slotOrders.get(a) - (slotOrders.get(ev.preferred_slot) ?? slotOrders.get(a))) -
          Math.abs(slotOrders.get(b) - (slotOrders.get(ev.preferred_slot) ?? slotOrders.get(b)))
        );
      });
      const sortedVenues = [...problem.venues].sort((a, b) => a.operating_cost - b.operating_cost || a.capacity - b.capacity || cmpStr(a.id, b.id));

      for (const sid of candidateSlots) {
        for (const v of sortedVenues) {
          if (!v.available || v.capacity < ev.expected_attendees) continue;
          if (occupied.has(`${sid}|${v.id}`)) continue;
          let occId = null;
          for (const [oid, [osid, ovid]] of placements.entries()) {
            if (osid === sid && ovid === v.id) {
              occId = oid;
              break;
            }
          }
          if (!occId) continue;
          const occEv = adjustableById.get(occId);
          if (!canPlace(ev, sid, v.id, new Set([occId]))) continue;
          const savedPos = placements.get(occId);
          placements.delete(occId);
          placements.set(ev.id, [sid, v.id]);
          const alt = bestCandidate(occEv);
          if (alt) {
            placements.set(occId, alt);
            return true;
          }
          placements.delete(ev.id);
          placements.set(occId, savedPos);
        }
      }

      if (allowVolunteerShift) {
        for (const sid of candidateSlots) {
          for (const v of sortedVenues) {
            if (!v.available || v.capacity < ev.expected_attendees) continue;
            if (occupied.has(`${sid}|${v.id}`)) continue;
            let roomOccupied = false;
            for (const [, [osid, ovid]] of placements.entries()) {
              if (osid === sid && ovid === v.id) {
                roomOccupied = true;
                break;
              }
            }
            if (roomOccupied) continue;
            const slotPeers = [];
            for (const [oid, [osid]] of placements.entries()) {
              if (osid === sid) slotPeers.push(oid);
            }
            for (const peerId of slotPeers) {
              const peerEv = adjustableById.get(peerId);
              if (!canPlace(ev, sid, v.id, new Set([peerId]))) continue;
              const savedPeerPos = placements.get(peerId);
              placements.delete(peerId);
              placements.set(ev.id, [sid, v.id]);
              const altPeer = bestCandidate(peerEv);
              if (altPeer) {
                placements.set(peerId, altPeer);
                return true;
              }
              placements.delete(ev.id);
              placements.set(peerId, savedPeerPos);
            }
          }
        }
      }
      return false;
    }

    // Phase 2
    displaced.sort(
      (a, b) =>
        b.priority - a.priority ||
        b.expected_attendees - a.expected_attendees ||
        a.operating_cost - b.operating_cost ||
        cmpStr(a.id, b.id)
    );
    let stillUnplaced = [];
    for (const ev of displaced) {
      if (!tryPlaceWithChain(ev)) stillUnplaced.push(ev);
    }

    // Conditional cost-saving venue downgrade before sacrificing events in Phase 3
    if (stillUnplaced.length && placements.size > 0) {
      const savedPlacements = new Map(placements);
      const pids = [...placements.keys()].sort(
        (a, b) => venuesById.get(placements.get(b)[1]).operating_cost - venuesById.get(placements.get(a)[1]).operating_cost
      );
      for (const pid of pids) {
        const evP = adjustableById.get(pid);
        const [curS, curV] = placements.get(pid);
        const curCost = venuesById.get(curV).operating_cost;
        const cheaperSame = problem.venues
          .filter((v) => v.operating_cost < curCost && canPlace(evP, curS, v.id, new Set([pid])))
          .sort((a, b) => a.operating_cost - b.operating_cost || a.capacity - b.capacity || cmpStr(a.id, b.id));
        if (cheaperSame.length) {
          placements.set(pid, [curS, cheaperSame[0].id]);
        }
      }
      let rescuedAny = false;
      const remUnplaced = [];
      for (const ev of stillUnplaced) {
        if (tryPlaceWithChain(ev)) rescuedAny = true;
        else remUnplaced.push(ev);
      }
      if (rescuedAny) {
        stillUnplaced = remUnplaced;
      } else {
        placements.clear();
        for (const [k, v] of savedPlacements.entries()) placements.set(k, v);
      }
    }

    // Phase 3
    stillUnplaced.sort((a, b) => b.priority - a.priority || a.operating_cost - b.operating_cost);
    for (const ev of stillUnplaced) {
      if (placements.has(ev.id)) continue;
      if (tryPlaceWithChain(ev, false)) continue;
      const placedLow = [...placements.keys()]
        .map((pid) => adjustableById.get(pid))
        .sort((a, b) => a.priority - b.priority || b.operating_cost - a.operating_cost);

      let placedEv = false;
      const singleVictims = placedLow
        .filter((v) => v.priority < ev.priority)
        .sort((a, b) => {
          const ca = venuesById.get(placements.get(a.id)[1]).operating_cost + a.operating_cost;
          const cb = venuesById.get(placements.get(b.id)[1]).operating_cost + b.operating_cost;
          return cb - ca || a.priority - b.priority;
        });

      for (const victim of singleVictims) {
        const savedPos = placements.get(victim.id);
        placements.delete(victim.id);
        const cand = bestCandidate(ev);
        if (cand) {
          placements.set(ev.id, cand);
          const vicAlt = bestCandidate(victim);
          if (vicAlt) placements.set(victim.id, vicAlt);
          placedEv = true;
          break;
        }
        placements.set(victim.id, savedPos);
      }
      if (placedEv) continue;

      const removedVictims = [];
      let prioSum = 0;
      for (const victim of placedLow) {
        if (victim.priority >= ev.priority) break;
        if (prioSum + victim.priority >= ev.priority) break;
        const savedPos = placements.get(victim.id);
        placements.delete(victim.id);
        removedVictims.push([victim, savedPos]);
        prioSum += victim.priority;
        const cand = bestCandidate(ev);
        if (cand) {
          placements.set(ev.id, cand);
          for (const [vic] of [...removedVictims].sort((a, b) => b[0].priority - a[0].priority)) {
            const vicAlt = bestCandidate(vic);
            if (vicAlt) placements.set(vic.id, vicAlt);
          }
          placedEv = true;
          break;
        }
      }
      if (!placedEv) {
        for (const [vic, pos] of removedVictims) {
          placements.set(vic.id, pos);
        }
      }
    }

    // Phase 4: Budget repair
    if (currentTotalSpend() > budgetLimit) {
      const pids = [...placements.keys()].sort(
        (a, b) => venuesById.get(placements.get(b)[1]).operating_cost - venuesById.get(placements.get(a)[1]).operating_cost
      );
      for (const pid of pids) {
        if (currentTotalSpend() <= budgetLimit) break;
        const ev = adjustableById.get(pid);
        const [curS, curV] = placements.get(pid);
        const curCost = venuesById.get(curV).operating_cost;
        const cheaper = [];
        for (const sid of allowedSlotIds(ev)) {
          for (const v of problem.venues) {
            if (v.operating_cost < curCost && canPlace(ev, sid, v.id, new Set([pid]))) {
              cheaper.push([sid === curS ? 0 : 1, v.operating_cost, sid, v.id]);
            }
          }
        }
        if (cheaper.length) {
          cheaper.sort((a, b) => cmpTuples(a, b));
          placements.set(pid, [cheaper[0][2], cheaper[0][3]]);
        }
      }
      while (currentTotalSpend() > budgetLimit && placements.size > 0) {
        let worstPid = null;
        let worstKey = null;
        for (const pid of placements.keys()) {
          const ev = adjustableById.get(pid);
          const cost = Math.max(1, ev.operating_cost + venuesById.get(placements.get(pid)[1]).operating_cost);
          const k = [ev.priority / cost, ev.priority, pid];
          if (!worstKey || cmpTuples(k, worstKey) < 0) {
            worstKey = k;
            worstPid = pid;
          }
        }
        placements.delete(worstPid);
      }
    }

    // Phase 5: Same-slot venue cost polish & rescue fill-back
    const unplacedNow = adjustableEvents.filter((e) => !placements.has(e.id));
    if (unplacedNow.length && placements.size > 0) {
      const savedP5 = new Map(placements);
      const pids = [...placements.keys()].sort(
        (a, b) => venuesById.get(placements.get(b)[1]).operating_cost - venuesById.get(placements.get(a)[1]).operating_cost
      );
      for (const pid of pids) {
        const evP = adjustableById.get(pid);
        const [curS, curV] = placements.get(pid);
        const curCost = venuesById.get(curV).operating_cost;
        const cheaperSame = problem.venues
          .filter((v) => v.operating_cost < curCost && canPlace(evP, curS, v.id, new Set([pid])))
          .sort((a, b) => a.operating_cost - b.operating_cost || a.capacity - b.capacity || cmpStr(a.id, b.id));
        if (cheaperSame.length) {
          placements.set(pid, [curS, cheaperSame[0].id]);
        }
      }
      unplacedNow.sort((a, b) => b.priority - a.priority || a.operating_cost - b.operating_cost || cmpStr(a.id, b.id));
      let rescuedP5 = false;
      for (const ev of unplacedNow) {
        if (tryPlaceWithChain(ev)) rescuedP5 = true;
      }
      if (!rescuedP5) {
        placements.clear();
        for (const [k, v] of savedP5.entries()) placements.set(k, v);
      }
    }

    // Phase 6: Volunteer assignment (stipend-budget-safe)
    const slotAssignments = new Map(problem.slots.map((s) => [s.id, []]));
    for (const ev of adjustableEvents) {
      if (placements.has(ev.id)) {
        const [sid, vid] = placements.get(ev.id);
        ev.status = "scheduled";
        ev.assigned_slot = sid;
        ev.assigned_venue = vid;
        ev.cancellation_reason = null;
        slotAssignments.get(sid).push(ev);
      } else {
        ev.status = "cancelled";
        ev.assigned_slot = null;
        ev.assigned_venue = null;
        ev.assigned_volunteers = [];
        ev.cancellation_reason = diagnoseUnplaced(
          ev,
          problem,
          budgetLimit,
          currentTotalSpend(),
          placements,
          volsBySlot,
          lockedVolsInSlot,
          allowedSlotIds(ev),
          adjustableById
        );
      }
    }

    let volHeadroom = Math.max(0, budgetLimit - currentTotalSpend());

    for (const [sid, evs] of slotAssignments.entries()) {
      const used = new Set(lockedVolsInSlot.get(sid));
      const availList = volsBySlot.get(sid).filter((v) => !used.has(v.id));
      const availMap = new Map(availList.map((v) => [v.id, v]));
      const totalNeeded = evs.reduce((acc, e) => acc + e.min_volunteers, 0);
      const baselineCheapestCost = availList.slice(0, totalNeeded).reduce((acc, v) => acc + (v.stipend_per_event || 0), 0);

      const sortedEvs = [...evs].sort((a, b) => b.priority - a.priority || cmpStr(a.id, b.id));
      const retainedSet = new Set();
      for (const ev of sortedEvs) {
        const chosen = [];
        const prev = previousAssignments.get(ev.id);
        if (prev && prev.assigned_slot === sid) {
          for (const vid of prev.assigned_volunteers || []) {
            if (availMap.has(vid) && !used.has(vid) && chosen.length < ev.min_volunteers) {
              const candidatePool = availList.filter((v) => !used.has(v.id) && v.id !== vid);
              const remNeeded = Math.max(0, totalNeeded - retainedSet.size - 1);
              const newFill = candidatePool.slice(0, remNeeded);
              let newTotal = availMap.get(vid).stipend_per_event || 0;
              for (const r of retainedSet) newTotal += availMap.get(r).stipend_per_event || 0;
              for (const v of newFill) newTotal += v.stipend_per_event || 0;
              const extra = newTotal - baselineCheapestCost;
              if (extra <= volHeadroom) {
                chosen.push(vid);
                used.add(vid);
                retainedSet.add(vid);
              }
            }
          }
        }
        ev.assigned_volunteers = chosen;
      }
      for (const ev of sortedEvs) {
        while (ev.assigned_volunteers.length < ev.min_volunteers) {
          const nxt = availList.find((v) => !used.has(v.id));
          if (!nxt) break;
          ev.assigned_volunteers.push(nxt.id);
          used.add(nxt.id);
        }
      }
      const actualSlotVolCost = sortedEvs.reduce(
        (acc, ev) => acc + ev.assigned_volunteers.reduce((s2, vid) => s2 + (availMap.get(vid)?.stipend_per_event || 0), 0),
        0
      );
      volHeadroom = Math.max(0, volHeadroom - Math.max(0, actualSlotVolCost - baselineCheapestCost));
    }
  }

  function diagnoseUnplaced(ev, problem, budgetLimit, currentSpend, placements, volsBySlot, lockedVolsInSlot, allowedSlots, adjustableById) {
    if (!allowedSlots.length) return "No upcoming time slots available for this event.";
    const openVenues = problem.venues.filter((v) => v.available);
    const fitting = openVenues.filter((v) => v.capacity >= ev.expected_attendees);
    if (!fitting.length) {
      const maxCap = openVenues.reduce((mx, v) => Math.max(mx, v.capacity), 0);
      return `No available venue seats ${ev.expected_attendees} attendees (largest open venue seats ${maxCap}).`;
    }
    const minVenueCost = fitting.reduce((mn, v) => Math.min(mn, v.operating_cost), Infinity);
    const minNeeded = ev.operating_cost + minVenueCost;
    const remBudget = budgetLimit - currentSpend;
    if (remBudget < minNeeded) {
      return `Insufficient revised budget: needs at least ${formatINR(minNeeded)} (event + cheapest fitting room), only ${formatINR(Math.max(0, remBudget))} remaining.`;
    }
    const staffable = [];
    for (const sid of allowedSlots) {
      const avail = volsBySlot.get(sid).filter((v) => !lockedVolsInSlot.get(sid).has(v.id)).length;
      let used = 0;
      for (const [pid, [psid]] of placements.entries()) {
        if (psid === sid) used += adjustableById.get(pid).min_volunteers;
      }
      if (avail - used >= ev.min_volunteers) staffable.push(sid);
    }
    if (!staffable.length) {
      return `Insufficient volunteer staffing: requires ${ev.min_volunteers} volunteers in an allowed slot, but remaining shifts are fully allocated.`;
    }
    return `All fitting venues (${fitting.map((v) => v.id).join(", ")}) are occupied by higher-priority events in every staffable slot.`;
  }

  function buildSnapshot(stepIndex, stepId, stepTitle, stepDesc, problem, budgetLimit, prevEventsMap, forcedReasons, removedVols, prevSnapshot, update, minUpcomingSlotOrder = 0) {
    const venuesById = new Map(problem.venues.map((v) => [v.id, v]));
    const slotLabels = new Map(problem.slots.map((s) => [s.id, `${s.label} (${s.time_range})`]));
    const slotOrders = new Map(problem.slots.map((s) => [s.id, s.order]));

    const rows = [];
    let totalSpend = 0;
    let completedCount = 0;
    let scheduledCount = 0;
    let cancelledCount = 0;
    let attendeesServed = 0;
    let assignedVolSlots = 0;

    const sortedEvents = [...problem.events].sort((a, b) => {
      const sa = a.status !== "cancelled" ? 0 : 1;
      const sb = b.status !== "cancelled" ? 0 : 1;
      if (sa !== sb) return sa - sb;
      const oa = slotOrders.get(a.assigned_slot || a.preferred_slot) ?? 999;
      const ob = slotOrders.get(b.assigned_slot || b.preferred_slot) ?? 999;
      if (oa !== ob) return oa - ob;
      if (b.priority !== a.priority) return b.priority - a.priority;
      return cmpStr(a.id, b.id);
    });

    for (const ev of sortedEvents) {
      if ((ev.status === "completed" || ev.status === "scheduled") && ev.assigned_venue && ev.assigned_slot) {
        const venue = venuesById.get(ev.assigned_venue);
        const vCost = venue.operating_cost;
        const volCost = volunteerCost(problem.volunteers, ev.assigned_volunteers);
        const rowTotal = ev.operating_cost + vCost + volCost;
        totalSpend += rowTotal;
        attendeesServed += ev.expected_attendees;
        assignedVolSlots += ev.assigned_volunteers.length;
        if (ev.status === "completed") completedCount++;
        else scheduledCount++;
        rows.push({
          event_id: ev.id,
          event_name: ev.name,
          category: ev.category,
          priority: ev.priority,
          expected_attendees: ev.expected_attendees,
          slot_id: ev.assigned_slot,
          slot_label: slotLabels.get(ev.assigned_slot) || ev.assigned_slot,
          venue_id: venue.id,
          venue_name: venue.name,
          venue_capacity: venue.capacity,
          assigned_volunteers: [...ev.assigned_volunteers],
          min_volunteers: ev.min_volunteers,
          status: ev.status,
          event_cost: ev.operating_cost,
          venue_cost: vCost,
          volunteer_cost: volCost,
          total_cost: rowTotal,
          notes: ev.status === "completed" ? "Fixed (already completed)" : "",
        });
      } else {
        cancelledCount++;
        rows.push({
          event_id: ev.id,
          event_name: ev.name,
          category: ev.category,
          priority: ev.priority,
          expected_attendees: ev.expected_attendees,
          slot_id: null,
          slot_label: null,
          venue_id: null,
          venue_name: null,
          venue_capacity: null,
          assigned_volunteers: [],
          min_volunteers: ev.min_volunteers,
          status: "cancelled",
          event_cost: 0,
          venue_cost: 0,
          volunteer_cost: 0,
          total_cost: 0,
          notes: ev.cancellation_reason || "Cancelled",
        });
      }
    }

    const activeVols = problem.volunteers.filter((v) => !removedVols.has(v.id));
    const assignedPerSlot = new Map(problem.slots.map((s) => [s.id, new Set()]));
    const allAssigned = new Set();
    for (const ev of problem.events) {
      if ((ev.status === "completed" || ev.status === "scheduled") && ev.assigned_slot) {
        const s = assignedPerSlot.get(ev.assigned_slot);
        for (const vid of ev.assigned_volunteers) {
          s.add(vid);
          allAssigned.add(vid);
        }
      }
    }
    const unassignedBySlot = {};
    for (const s of problem.slots) {
      const availInS = activeVols.filter((v) => (v.available_slots || []).includes(s.id)).map((v) => v.id);
      unassignedBySlot[s.id] = availInS.filter((vid) => !assignedPerSlot.get(s.id).has(vid));
    }
    const uniqueUnassigned = activeVols.filter((v) => !allAssigned.has(v.id)).map((v) => v.id);

    const changeLog = computeChangeLog(problem, prevEventsMap, venuesById);
    const score = auditAndScore(problem, rows, changeLog, budgetLimit, totalSpend, prevEventsMap, forcedReasons, activeVols, minUpcomingSlotOrder);
    const impactSummary = computeImpactSummary(rows, changeLog, totalSpend, budgetLimit, prevSnapshot);

    return {
      step_index: stepIndex,
      step_id: stepId,
      step_title: stepTitle,
      step_description: stepDesc,
      budget_limit: budgetLimit,
      total_spend: totalSpend,
      remaining_funds: budgetLimit - totalSpend,
      active_events_count: completedCount + scheduledCount,
      completed_events_count: completedCount,
      scheduled_events_count: scheduledCount,
      cancelled_events_count: cancelledCount,
      total_attendees_served: attendeesServed,
      assigned_volunteer_slots: assignedVolSlots,
      unassigned_volunteers_by_slot: unassignedBySlot,
      unique_unassigned_volunteers: uniqueUnassigned,
      venues_snapshot: deepClone(problem.venues),
      rows,
      change_log: changeLog,
      score,
      impact_summary: impactSummary,
    };
  }

  function evCost(ev, venuesById, volunteers) {
    if (!ev || ev.status === "cancelled" || !ev.assigned_venue) return 0;
    const v = venuesById.get(ev.assigned_venue);
    return ev.operating_cost + (v ? v.operating_cost : 0) + volunteerCost(volunteers, ev.assigned_volunteers);
  }

  function computeChangeLog(problem, prevEventsMap, venuesById) {
    const logs = [];
    const isInitial = prevEventsMap.size === 0;
    const sorted = [...problem.events].sort((a, b) => b.priority - a.priority || cmpStr(a.id, b.id));
    for (const ev of sorted) {
      const newCost = evCost(ev, venuesById, problem.volunteers);
      const newStaff = (ev.assigned_volunteers || []).length;
      if (isInitial) {
        if (ev.status === "scheduled") {
          const notes = [];
          notes.push(ev.assigned_slot === ev.preferred_slot ? "preferred slot" : `shifted from preferred ${ev.preferred_slot} to avoid conflict`);
          if (ev.preferred_venue && ev.assigned_venue === ev.preferred_venue) notes.push("preferred venue");
          else if (ev.preferred_venue) notes.push(`assigned ${ev.assigned_venue} instead of ${ev.preferred_venue}`);
          logs.push({
            event_id: ev.id,
            event_name: ev.name,
            action: "INITIAL_SCHEDULED",
            old_slot: null,
            new_slot: ev.assigned_slot,
            old_venue: null,
            new_venue: ev.assigned_venue,
            old_cost: 0,
            new_cost: newCost,
            old_staffing: 0,
            new_staffing: newStaff,
            reason: `Initial feasible plan (${notes.join(", ")}).`,
          });
        } else {
          logs.push({
            event_id: ev.id,
            event_name: ev.name,
            action: "INITIAL_UNSCHEDULED",
            old_slot: null,
            new_slot: null,
            old_venue: null,
            new_venue: null,
            old_cost: 0,
            new_cost: 0,
            old_staffing: 0,
            new_staffing: 0,
            reason: ev.cancellation_reason || "Could not fit in initial constraints.",
          });
        }
        continue;
      }

      const prev = prevEventsMap.get(ev.id);
      const oldCost = evCost(prev, venuesById, problem.volunteers);
      const oldStaff = (prev.assigned_volunteers || []).length;
      let action, reason;
      if (ev.status === "completed") {
        action = "FIXED_COMPLETED";
        reason = prev.status === "completed"
          ? "Completed prior to update; locked with no changes."
          : `Finished by slot ${ev.assigned_slot} and locked before processing update.`;
      } else if (prev.status === "cancelled" && ev.status === "cancelled") {
        action = "UNCHANGED_CANCELLED";
        reason = ev.cancellation_reason || "Remains cancelled from earlier update.";
      } else if (prev.status === "cancelled" && ev.status === "scheduled") {
        action = "RESCUED";
        reason = `Rescued into ${ev.assigned_slot} @ ${ev.assigned_venue} using newly freed capacity/budget.`;
      } else if (prev.status !== "cancelled" && ev.status === "cancelled") {
        action = "CANCELLED";
        reason = ev.cancellation_reason || "Cancelled due to updated constraints.";
      } else {
        const slotChanged = prev.assigned_slot !== ev.assigned_slot;
        const venueChanged = prev.assigned_venue !== ev.assigned_venue;
        if (!slotChanged && !venueChanged) {
          action = "UNCHANGED";
          reason = "Unaffected; kept original slot and venue.";
        } else if (!slotChanged && venueChanged) {
          action = "MOVED_VENUE";
          const oldV = venuesById.get(prev.assigned_venue);
          if (oldV && !oldV.available) {
            reason = `Previous venue ${prev.assigned_venue} closed (${oldV.closed_reason}); relocated to ${ev.assigned_venue} (${venuesById.get(ev.assigned_venue).capacity} seats) in same slot.`;
          } else if (newCost < oldCost) {
            reason = `Moved from ${prev.assigned_venue} to ${ev.assigned_venue} to save ${formatINR(oldCost - newCost)} under revised budget.`;
          } else {
            reason = `Reassigned venue from ${prev.assigned_venue} to ${ev.assigned_venue} to resolve room conflict.`;
          }
        } else if (slotChanged && !venueChanged) {
          action = "MOVED_SLOT";
          reason = `Moved from ${prev.assigned_slot} to ${ev.assigned_slot} at ${ev.assigned_venue} to resolve conflict.`;
        } else {
          action = "RELOCATED";
          const oldV = venuesById.get(prev.assigned_venue);
          if (oldV && !oldV.available) {
            reason = `Previous venue ${prev.assigned_venue} closed; no fitting room in ${prev.assigned_slot}, so moved to ${ev.assigned_slot} @ ${ev.assigned_venue}.`;
          } else {
            reason = `Rescheduled from ${prev.assigned_slot}@${prev.assigned_venue} to ${ev.assigned_slot}@${ev.assigned_venue} to maximize festival survival.`;
          }
        }
      }
      logs.push({
        event_id: ev.id,
        event_name: ev.name,
        action,
        old_slot: prev.assigned_slot,
        new_slot: ev.assigned_slot,
        old_venue: prev.assigned_venue,
        new_venue: ev.assigned_venue,
        old_cost: oldCost,
        new_cost: newCost,
        old_staffing: oldStaff,
        new_staffing: newStaff,
        reason,
      });
    }
    return logs;
  }

  function auditAndScore(problem, rows, changeLog, budgetLimit, totalSpend, prevEventsMap, forcedReasons, activeVols, minUpcomingSlotOrder = 0) {
    const venuesById = new Map(problem.venues.map((v) => [v.id, v]));
    const volsById = new Map(activeVols.map((v) => [v.id, v]));
    const slotOrders = new Map(problem.slots.map((s) => [s.id, s.order]));
    const violations = [];
    const infeasibleEvents = new Set();
    const slotVenueSeen = new Map();
    const slotVolSeen = new Map();

    for (const ev of problem.events) {
      if (ev.status === "cancelled") continue;
      if (!ev.assigned_slot || !ev.assigned_venue) {
        violations.push(`${ev.id}: Active event missing slot or venue.`);
        infeasibleEvents.add(ev.id);
        continue;
      }
      if (!slotOrders.has(ev.assigned_slot)) {
        violations.push(`${ev.id}: Unknown slot ${ev.assigned_slot}.`);
        infeasibleEvents.add(ev.id);
        continue;
      }
      if (ev.status === "scheduled" && slotOrders.get(ev.assigned_slot) <= minUpcomingSlotOrder) {
        violations.push(`${ev.id}: Scheduled into already-elapsed slot ${ev.assigned_slot}.`);
        infeasibleEvents.add(ev.id);
      }
      if (ev.status === "scheduled" && ev.allowed_slots !== null && ev.allowed_slots !== undefined && !ev.allowed_slots.includes(ev.assigned_slot)) {
        violations.push(`${ev.id}: Assigned to disallowed slot ${ev.assigned_slot}.`);
        infeasibleEvents.add(ev.id);
      }
      const venue = venuesById.get(ev.assigned_venue);
      if (!venue) {
        violations.push(`${ev.id}: Unknown venue ${ev.assigned_venue}.`);
        infeasibleEvents.add(ev.id);
        continue;
      }
      const prev = prevEventsMap.get(ev.id);
      const wasCompleted = prev && prev.status === "completed";
      if (ev.status === "scheduled" && !venue.available) {
        violations.push(`${ev.id}: Assigned to closed venue ${venue.id}.`);
        infeasibleEvents.add(ev.id);
      }
      if (venue.capacity < ev.expected_attendees) {
        violations.push(`${ev.id}: Venue ${venue.id} capacity (${venue.capacity}) < attendees (${ev.expected_attendees}).`);
        infeasibleEvents.add(ev.id);
      }
      if (ev.assigned_volunteers.length < ev.min_volunteers) {
        violations.push(`${ev.id}: Assigned ${ev.assigned_volunteers.length} volunteers < required ${ev.min_volunteers}.`);
        infeasibleEvents.add(ev.id);
      }
      for (const vid of ev.assigned_volunteers) {
        const vol = volsById.get(vid);
        if (ev.status === "scheduled" && (!vol || !(vol.available_slots || []).includes(ev.assigned_slot))) {
          violations.push(`${ev.id}: Volunteer ${vid} unavailable in slot ${ev.assigned_slot}.`);
          infeasibleEvents.add(ev.id);
        }
        const ksv = `${ev.assigned_slot}|${vid}`;
        if (slotVolSeen.has(ksv)) {
          violations.push(`Volunteer ${vid} double-booked in ${ev.assigned_slot} (${slotVolSeen.get(ksv)} & ${ev.id}).`);
          infeasibleEvents.add(ev.id);
        } else slotVolSeen.set(ksv, ev.id);
      }
      const krv = `${ev.assigned_slot}|${ev.assigned_venue}`;
      if (slotVenueSeen.has(krv)) {
        violations.push(`Room ${ev.assigned_venue} double-booked in ${ev.assigned_slot} (${slotVenueSeen.get(krv)} & ${ev.id}).`);
        infeasibleEvents.add(ev.id);
      } else slotVenueSeen.set(krv, ev.id);

      if (wasCompleted) {
        if (
          ev.status !== "completed" ||
          ev.assigned_slot !== prev.assigned_slot ||
          ev.assigned_venue !== prev.assigned_venue ||
          JSON.stringify(ev.assigned_volunteers) !== JSON.stringify(prev.assigned_volunteers)
        ) {
          violations.push(`${ev.id}: Previously completed event was modified.`);
          infeasibleEvents.add(ev.id);
        }
      }
    }

    if (totalSpend > budgetLimit) {
      violations.push(`Total spend ${formatINR(totalSpend)} exceeds budget ${formatINR(budgetLimit)}.`);
    }

    const rowCostSum = rows.reduce((s, r) => s + r.total_cost, 0);
    const consistencyOk = rowCostSum === totalSpend && changeLog.length === problem.events.length && violations.length === 0;

    const feasibleActive = problem.events.filter((e) => e.status !== "cancelled" && !infeasibleEvents.has(e.id));
    const eligible = problem.events.filter((e) => !forcedReasons.has(e.id));
    const round1 = round1Py;

    let completedScore = 30.0;
    if (eligible.length) {
      const countRatio = feasibleActive.length / eligible.length;
      const prioRatio =
        feasibleActive.reduce((s, e) => s + e.priority, 0) /
        Math.max(1, eligible.reduce((s, e) => s + e.priority, 0));
      completedScore = round1(30.0 * (0.65 * countRatio + 0.35 * prioRatio));
    }

    let budgetScore = 0.0;
    if (totalSpend <= budgetLimit) {
      if (!eligible.length) budgetScore = 20.0;
      else if (budgetLimit <= 0) budgetScore = totalSpend === 0 ? 20.0 : 0.0;
      else {
        const prioPerBudget =
          feasibleActive.reduce((s, e) => s + e.priority, 0) /
          Math.max(1, eligible.reduce((s, e) => s + e.priority, 0));
        const spendRatio = totalSpend / budgetLimit;
        const headroom = spendRatio >= 0.45 && spendRatio <= 1.0 ? 1.0 : 0.75 + 0.25 * spendRatio;
        budgetScore = round1(Math.min(20.0, 20.0 * (0.75 * prioPerBudget + 0.25 * headroom)));
      }
    }

    let resourceScore = 0.0;
    if (!eligible.length && violations.length === 0) {
      resourceScore = 20.0;
    } else if (feasibleActive.length) {
      const capFits = feasibleActive.map((e) => e.expected_attendees / venuesById.get(e.assigned_venue).capacity);
      const avgCap = capFits.reduce((a, b) => a + b, 0) / capFits.length;
      const staffOk = feasibleActive.filter((e) => e.assigned_volunteers.length >= e.min_volunteers).length / feasibleActive.length;
      resourceScore = round1(20.0 * (0.5 * Math.min(1.0, avgCap / 0.65) + 0.5 * staffOk));
    }

    let adaptScore = 20.0;
    if (prevEventsMap.size === 0) {
      adaptScore = violations.length === 0 ? 20.0 : 10.0;
    } else if (violations.length > 0) {
      adaptScore = 5.0;
    } else {
      const kept = changeLog.filter((c) =>
        ["FIXED_COMPLETED", "UNCHANGED", "MOVED_VENUE", "MOVED_SLOT", "RELOCATED", "RESCUED"].includes(c.action)
      ).length;
      if (eligible.length === 0) {
        adaptScore = 20.0;
      } else {
        const survival = kept / eligible.length;
        const unchanged =
          changeLog.filter((c) => ["FIXED_COMPLETED", "UNCHANGED"].includes(c.action)).length /
          Math.max(1, feasibleActive.length);
        adaptScore = round1(20.0 * (0.75 * survival + 0.25 * unchanged));
      }
    }

    const consistencyScore = consistencyOk ? 10.0 : Math.max(0.0, 10.0 - 2.5 * violations.length);
    const totalScore = round1(completedScore + budgetScore + resourceScore + adaptScore + consistencyScore);

    return {
      completed_events_score: completedScore,
      budget_efficiency_score: budgetScore,
      resource_allocation_score: resourceScore,
      disruption_adaptation_score: adaptScore,
      consistency_score: consistencyScore,
      total_score: totalScore,
      infeasible_count: infeasibleEvents.size,
      audit_violations: violations,
    };
  }

  function computeImpactSummary(rows, changeLog, totalSpend, budgetLimit, prevSnapshot) {
    const moved = changeLog.filter((c) => ["MOVED_VENUE", "MOVED_SLOT", "RELOCATED"].includes(c.action));
    const cancelledNow = changeLog.filter((c) => c.action === "CANCELLED");
    const rescuedNow = changeLog.filter((c) => c.action === "RESCUED");
    const fixedCompleted = changeLog.filter((c) => c.action === "FIXED_COMPLETED");
    const activeNow = rows.filter((r) => r.status !== "cancelled").length;

    if (!prevSnapshot) {
      return {
        events_delta: 0,
        spend_delta: 0,
        budget_delta: 0,
        moved_count: 0,
        cancelled_this_step: rows.filter((r) => r.status === "cancelled").length,
        rescued_this_step: 0,
        fixed_completed_count: 0,
        headline: `Baseline plan scheduled ${activeNow}/${rows.length} events within ${formatINR(budgetLimit)}.`,
      };
    }

    return {
      events_delta: activeNow - prevSnapshot.active_events_count,
      spend_delta: totalSpend - prevSnapshot.total_spend,
      budget_delta: budgetLimit - prevSnapshot.budget_limit,
      moved_count: moved.length,
      cancelled_this_step: cancelledNow.length,
      rescued_this_step: rescuedNow.length,
      fixed_completed_count: fixedCompleted.length,
      headline: `${activeNow}/${rows.length} events active (${fixedCompleted.length} completed locked, ${moved.length} moved, ${cancelledNow.length} newly cancelled, ${rescuedNow.length} rescued); spend ${formatINR(totalSpend)} / ${formatINR(budgetLimit)}.`,
    };
  }

  function parseCsvLine(line) {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function parseEventsCsv(csvText, baseProblem) {
    const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) throw new Error("CSV must contain a header row and at least one event row.");
    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
    const newEvents = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      const row = {};
      headers.forEach((h, idx) => (row[h] = cols[idx] || ""));
      newEvents.push({
        id: row.id || `EVT-${String(i).padStart(2, "0")}`,
        name: row.name || `Event ${i}`,
        category: row.category || "Workshop",
        priority: parseInt(row.priority || "50", 10),
        expected_attendees: parseInt(row.expected_attendees || "100", 10),
        min_volunteers: parseInt(row.min_volunteers || "2", 10),
        operating_cost: parseInt(row.operating_cost || "5000", 10),
        preferred_slot: row.preferred_slot || baseProblem.slots[0].id,
        preferred_venue: row.preferred_venue || null,
        speaker: row.speaker || null,
      });
    }
    const cloned = deepClone(baseProblem);
    cloned.name = `${baseProblem.name} (Custom CSV)`;
    cloned.events = newEvents;
    cloned.total_attendees = newEvents.reduce((s, e) => s + e.expected_attendees, 0);
    return cloned;
  }

  function exportSnapshotCsv(snap) {
    const header = [
      "step_index", "step_title", "event_id", "event_name", "category", "priority",
      "expected_attendees", "slot_id", "venue_id", "venue_capacity", "staffing",
      "min_volunteers", "assigned_volunteers", "status", "total_cost", "notes",
    ];
    const lines = [header.join(",")];
    for (const r of snap.rows) {
      const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      lines.push(
        [
          snap.step_index, snap.step_title, r.event_id, r.event_name, r.category, r.priority,
          r.expected_attendees, r.slot_id || "-", r.venue_id || "-", r.venue_capacity ?? "-",
          r.assigned_volunteers.length, r.min_volunteers, r.assigned_volunteers.join(";"),
          r.status, r.total_cost, r.notes,
        ].map(esc).join(",")
      );
    }
    return lines.join("\n");
  }

  function exportMarkdown(title, snapshots) {
    const lines = [`# ${title} — Crisis Manager Report`, ""];
    for (const s of snapshots) {
      lines.push(`## Step ${s.step_index}: ${s.step_title}`);
      lines.push(s.step_description, "");
      lines.push(`- **Budget:** ${formatINR(s.budget_limit)} | **Spend:** ${formatINR(s.total_spend)} | **Remaining:** ${formatINR(s.remaining_funds)}`);
      lines.push(`- **Events:** ${s.active_events_count} active (${s.completed_events_count} completed, ${s.scheduled_events_count} scheduled), ${s.cancelled_events_count} cancelled`);
      lines.push(`- **Case Score:** ${s.score.total_score}/100 (Infeasible: ${s.score.infeasible_count})`, "");
      lines.push("| Event ID | Name | Slot | Room | Staffing | Status | Cost |");
      lines.push("|---|---|---|---|---|---|---|");
      for (const r of s.rows) {
        lines.push(`| ${r.event_id} | ${r.event_name} | ${r.slot_id || "-"} | ${r.venue_id ? `${r.venue_id} (${r.venue_capacity})` : "-"} | ${r.assigned_volunteers.length}/${r.min_volunteers} | ${r.status} | ${formatINR(r.total_cost)} |`);
      }
      lines.push("");
    }
    return lines.join("\n");
  }

  window.CrisisEngine = {
    solveFestivalProblem,
    parseEventsCsv,
    exportSnapshotCsv,
    exportMarkdown,
    formatINR,
  };
})();
