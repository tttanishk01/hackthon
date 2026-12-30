(function () {
  "use strict";

  const { solveFestivalProblem, parseEventsCsv, exportSnapshotCsv, exportMarkdown, formatINR } = window.CrisisEngine;

  const state = {
    datasetKey: "full",
    problem: null,
    snapshots: [],
    selectedStep: 0,
    activeTab: document.body.dataset.page,
    statusFilter: "all",
    searchQuery: "",
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  const KEY = "crisis-manager-state";
  // Keeps the plan when moving between pages.
  function save() {
    const data = JSON.stringify({ datasetKey: state.datasetKey, problem: state.problem, selectedStep: state.selectedStep });
    try { sessionStorage.setItem(KEY, data); } catch (e) { console.warn("Could not save plan", e); }
  }

  function restore() {
    let saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { console.warn("Could not restore plan", e); }
    if (!saved) return loadPreset("full");
    state.datasetKey = saved.datasetKey;
    state.problem = saved.problem;
    document.getElementById("dataset-select").value = saved.datasetKey;
    recompute(saved.selectedStep);
  }

  function loadPreset(key) {
    state.datasetKey = key;
    state.problem = JSON.parse(JSON.stringify(window.CRISIS_DATASETS[key]));
    recompute(0);
  }

  function recompute(jumpToStep) {
    state.snapshots = solveFestivalProblem(state.problem);
    if (typeof jumpToStep === "number") {
      state.selectedStep = Math.max(0, Math.min(jumpToStep, state.snapshots.length - 1));
    } else {
      state.selectedStep = Math.min(state.selectedStep, state.snapshots.length - 1);
    }
    render();
  }

  function currentSnap() {
    return state.snapshots[state.selectedStep];
  }

  function movedEventSet(snap) {
    const set = new Set();
    for (const c of snap.change_log) {
      if (["MOVED_VENUE", "MOVED_SLOT", "RELOCATED", "RESCUED"].includes(c.action)) {
        set.add(c.event_id);
      }
    }
    return set;
  }

  function render() {
    const snap = currentSnap();
    const has = (id) => document.getElementById(id);
    has("problem-title").textContent = state.problem.name;
    if (has("timeline-bar")) renderTimeline();
    if (has("kpi-cards")) {
      renderBanner(snap);
      renderKPIs(snap);
      renderScorePanel(snap);
    }
    if (has("tab-content")) renderTabContent(snap);
    if (has("whatif")) renderWhatIf();
    save();
  }

  // Front page simulator: runs the planner on a copy, so the real plan is untouched.
  function renderWhatIf() {
    const latest = state.snapshots[state.snapshots.length - 1];
    const slider = document.getElementById("wi-budget");
    const apply = document.getElementById("wi-apply");
    const result = document.getElementById("wi-result");
    const rooms = document.getElementById("wi-rooms");
    const closed = new Set();
    let update = null;

    function preview() {
      const pct = Number(slider.value);
      document.getElementById("wi-pct").textContent = `${pct}%`;
      apply.disabled = !pct && !closed.size;
      if (apply.disabled) {
        result.textContent = `Right now ${latest.active_events_count} events are running.`;
        return;
      }
      update = {
        id: `custom-${Date.now()}`,
        title: "What-if change",
        kind: "custom",
        description: "Added from the what-if simulator.",
        complete_through_slot_order: Math.max(0, ...state.problem.updates.map((u) => u.complete_through_slot_order || 0)),
        budget_drop_percent: pct,
        budget_drop_amount: 0,
        cancelled_speakers: [],
        closed_venue_ids: [...closed],
        cancelled_event_ids: [],
        removed_volunteer_ids: [],
      };
      const copy = JSON.parse(JSON.stringify(state.problem));
      copy.updates.push(update);
      const next = solveFestivalProblem(copy).pop();
      const running = new Set(next.rows.filter((r) => r.status !== "cancelled").map((r) => r.event_id));
      const lost = latest.rows.filter((r) => r.status !== "cancelled" && !running.has(r.event_id)).map((r) => r.event_name);
      result.textContent =
        `${next.active_events_count} events would run (now ${latest.active_events_count}). ` +
        `${next.impact_summary.moved_count} would move. Spend: ${formatINR(next.total_spend)} of ${formatINR(next.budget_limit)}. ` +
        (lost.length ? `You would lose: ${lost.join(", ")}.` : "No events are lost.");
    }

    const venues = latest.venues_snapshot || state.problem.venues;
    rooms.innerHTML = venues
      .filter((v) => v.available)
      .map((v) => `<button class="chip" data-id="${esc(v.id)}" aria-pressed="false">${esc(v.name)}</button>`)
      .join("");
    rooms.querySelectorAll(".chip").forEach((chip) => {
      chip.onclick = () => {
        const id = chip.dataset.id;
        const on = !closed.has(id);
        if (on) closed.add(id);
        else closed.delete(id);
        chip.setAttribute("aria-pressed", String(on));
        preview();
      };
    });
    slider.value = 0;
    slider.oninput = preview;
    apply.onclick = () => {
      state.problem.updates.push(update);
      recompute(state.problem.updates.length);
    };
    preview();
  }

  function renderTimeline() {
    const container = document.getElementById("timeline-bar");
    container.innerHTML = state.snapshots
      .map((s, idx) => {
        const activeCls = idx === state.selectedStep ? "active" : "";
        return `<button class="step-card ${activeCls}" data-step="${idx}" aria-pressed="${idx === state.selectedStep}">
            <span class="step-pill">${idx === 0 ? "Original plan" : `Change ${idx}`}</span>
            <span class="step-title">${esc(s.step_title)}</span>
          </button>`;
      })
      .join("");

    container.querySelectorAll(".step-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedStep = parseInt(btn.getAttribute("data-step"), 10);
        render();
      });
    });
  }

  function renderBanner(snap) {
    document.getElementById("banner-title").textContent = snap.step_title;
    document.getElementById("banner-desc").textContent = `${snap.step_description} — ${snap.impact_summary.headline}`;
    const badge = document.getElementById("audit-badge");
    if (snap.score.infeasible_count === 0 && snap.score.audit_violations.length === 0) {
      badge.className = "audit-badge audit-ok";
      badge.textContent = "✓ Plan works, no clashes";
    } else {
      badge.className = "audit-badge audit-fail";
      badge.textContent = `${snap.score.audit_violations.length || snap.score.infeasible_count} problems to fix`;
    }
  }

  function renderKPIs(snap) {
    const kpis = [
      { label: "Events running", value: `${snap.active_events_count} of ${snap.rows.length}`, sub: `${snap.completed_events_count} done, ${snap.cancelled_events_count} cancelled` },
      { label: "Money spent", value: formatINR(snap.total_spend), sub: `${formatINR(snap.remaining_funds)} left of ${formatINR(snap.budget_limit)}` },
      { label: "Attendees covered", value: snap.total_attendees_served.toLocaleString("en-IN"), sub: `target ${state.problem.total_attendees.toLocaleString("en-IN")}` },
      { label: "Events moved", value: `${snap.impact_summary.moved_count}`, sub: `${snap.impact_summary.cancelled_this_step} newly cancelled, ${snap.impact_summary.rescued_this_step} rescued` },
    ];

    document.getElementById("kpi-cards").innerHTML = kpis
      .map(
        (k) => `
        <div class="kpi-card">
          <div class="kpi-label">${esc(k.label)}</div>
          <div class="kpi-value">${esc(k.value)}</div>
          <div class="kpi-sub">${esc(k.sub)}</div>
        </div>
      `
      )
      .join("");
  }

  function renderScorePanel(snap) {
    const sc = snap.score;
    const bars = [
      ["Completed events", sc.completed_events_score, 30],
      ["Budget use", sc.budget_efficiency_score, 20],
      ["Staff and rooms", sc.resource_allocation_score, 20],
      ["Handling problems", sc.disruption_adaptation_score, 20],
      ["Consistency", sc.consistency_score, 10],
    ];
    document.getElementById("score-summary").textContent = `Plan score: ${sc.total_score} out of 100`;
    document.getElementById("score-panel").innerHTML = bars
      .map(([label, val, max]) => `<div class="sbar-row"><span>${label}</span><div class="sbar-track"><div class="sbar-fill" style="width:${(val / max) * 100}%"></div></div><span>${val}/${max}</span></div>`)
      .join("");
  }

  function renderTabContent(snap) {
    const el = document.getElementById("tab-content");
    if (state.activeTab === "schedule") renderScheduleTable(el, snap);
    else if (state.activeTab === "matrix") renderMatrix(el, snap);
    else if (state.activeTab === "changelog") renderChangeLog(el, snap);
    else if (state.activeTab === "inputs") renderInputsSpec(el);
    else renderResources(el, snap);
  }

  function renderScheduleTable(el, snap) {
    const moved = movedEventSet(snap);
    const q = state.searchQuery.trim().toLowerCase();
    const rows = snap.rows.filter((r) => {
      if (state.statusFilter === "completed" && r.status !== "completed") return false;
      if (state.statusFilter === "scheduled" && r.status !== "scheduled") return false;
      if (state.statusFilter === "cancelled" && r.status !== "cancelled") return false;
      if (state.statusFilter === "moved" && !moved.has(r.event_id)) return false;
      if (q) {
        const hay = `${r.event_id} ${r.event_name} ${r.category} ${r.slot_id || ""} ${r.venue_id || ""} ${r.venue_name || ""} ${r.notes}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sm = (t) => `<div class="sub">${t}</div>`;
    const body = rows.map((r) => {
      const [cls, text] = r.status === "completed" ? ["completed", "Done"]
        : r.status === "cancelled" ? ["cancelled", "Cancelled"]
        : moved.has(r.event_id) ? ["moved", "Moved"] : ["scheduled", "Upcoming"];
      return `<tr>
        <td><strong>${esc(r.event_name)}</strong>${sm(`${esc(r.event_id)}, ${esc(r.category)}, priority ${r.priority}`)}</td>
        <td>${r.slot_id ? esc(r.slot_label) + sm(esc(r.slot_id)) : "—"}</td>
        <td>${r.venue_id ? esc(r.venue_name) + sm(`${r.expected_attendees} of ${r.venue_capacity} seats`) : "—"}</td>
        <td>${r.assigned_volunteers.length} of ${r.min_volunteers}${sm(esc(r.assigned_volunteers.join(", ")))}</td>
        <td>${formatINR(r.total_cost || 0)}</td>
        <td><span class="badge badge-${cls}">${text}</span>${r.notes ? sm(esc(r.notes)) : ""}</td>
      </tr>`;
    }).join("");
    el.innerHTML = rows.length
      ? `<div class="table-wrap"><table><thead><tr><th>Event</th><th>Time</th><th>Room</th><th>Volunteers</th><th>Cost</th><th>Status</th></tr></thead><tbody>${body}</tbody></table></div>`
      : `<p class="empty">No events match. Clear the search or choose “All events”.</p>`;
  }

  function renderMatrix(el, snap) {
    const moved = movedEventSet(snap);
    const venues = snap.venues_snapshot || state.problem.venues;
    const bySlotVenue = new Map();
    for (const r of snap.rows) {
      if (r.status !== "cancelled" && r.slot_id && r.venue_id) {
        bySlotVenue.set(`${r.slot_id}|${r.venue_id}`, r);
      }
    }

    el.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Time Slot</th>
              ${venues
                .map(
                  (v) => `<th>${esc(v.id)} · ${esc(v.name)}<div style="font-weight:500;text-transform:none;">Cap ${v.capacity} · ${formatINR(v.operating_cost)} ${v.available ? "" : "· CLOSED"}</div></th>`
                )
                .join("")}
            </tr>
          </thead>
          <tbody>
            ${state.problem.slots
              .map(
                (s) => `
              <tr>
                <td><strong>${esc(s.id)}</strong><div style="font-size:11px;color:var(--muted);">${esc(s.label)}<br/>${esc(s.time_range)}</div></td>
                ${venues
                  .map((v) => {
                    const row = bySlotVenue.get(`${s.id}|${v.id}`);
                    if (!v.available && !row) {
                      return `<td class="matrix-cell matrix-closed">CLOSED</td>`;
                    }
                    if (!row) {
                      return `<td class="matrix-cell" style="color:var(--muted);font-size:11px;">Open</td>`;
                    }
                    const cls = row.status === "completed" ? "completed" : moved.has(row.event_id) ? "moved" : "";
                    return `
                      <td class="matrix-cell">
                        <div class="matrix-card ${cls}">
                          <div style="font-weight:700;font-size:12px;">${esc(row.event_id)}</div>
                          <div style="font-size:11px;margin:2px 0;">${esc(row.event_name)}</div>
                          <div style="font-size:11px;color:var(--muted);">${row.expected_attendees}/${v.capacity} · ${row.assigned_volunteers.length} vols</div>
                        </div>
                      </td>
                    `;
                  })
                  .join("")}
              </tr>
            `
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderChangeLog(el, snap) {
    const interesting = snap.change_log.filter((c) => !["UNCHANGED", "UNCHANGED_CANCELLED"].includes(c.action));
    const list = interesting.length ? interesting : snap.change_log;

    el.innerHTML = `
      <div class="changelog-list">
        ${list
          .map((c) => {
            const badgeCls =
              c.action.includes("CANCEL") || c.action.includes("UNSCHEDULED")
                ? "badge-cancelled"
                : c.action === "FIXED_COMPLETED"
                ? "badge-completed"
                : c.action.includes("MOVED") || c.action === "RELOCATED" || c.action === "RESCUED"
                ? "badge-moved"
                : "badge-scheduled";
            const delta = c.new_cost - c.old_cost;
            const deltaText = delta === 0 ? "INR 0" : (delta > 0 ? `+${formatINR(delta)}` : `-${formatINR(Math.abs(delta))}`);
            return `
              <div class="change-item">
                <div style="flex:1;min-width:260px;">
                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                    <strong>${esc(c.event_id)} · ${esc(c.event_name)}</strong>
                    <span class="badge ${badgeCls}">${esc(c.action.replace(/_/g, " ").toLowerCase())}</span>
                  </div>
                  <div style="font-size:13px;color:var(--muted);">${esc(c.reason)}</div>
                </div>
                <div style="text-align:right;font-size:12px;font-variant-numeric:tabular-nums;">
                  <div>${esc(c.old_slot || "—")}@${esc(c.old_venue || "—")} → <strong>${esc(c.new_slot || "—")}@${esc(c.new_venue || "—")}</strong></div>
                  <div style="color:var(--muted);margin-top:3px;">Staff ${c.old_staffing} → ${c.new_staffing} · Cost delta: <strong>${deltaText}</strong></div>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderResources(el, snap) {
    const venues = snap.venues_snapshot || state.problem.venues;
    const slotRows = state.problem.slots
      .map((s) => {
        const unassigned = snap.unassigned_volunteers_by_slot[s.id] || [];
        const eventsInSlot = snap.rows.filter((r) => r.slot_id === s.id && r.status !== "cancelled");
        const assignedCount = eventsInSlot.reduce((acc, r) => acc + r.assigned_volunteers.length, 0);
        return `
          <tr>
            <td><strong>${esc(s.id)}</strong> · ${esc(s.label)}</td>
            <td>${eventsInSlot.length}</td>
            <td><strong>${assignedCount}</strong> assigned</td>
            <td><strong>${unassigned.length}</strong> idle</td>
            <td style="font-size:11px;color:var(--muted);max-width:420px;">${unassigned.length ? esc(unassigned.join(", ")) : "All shift volunteers assigned"}</td>
          </tr>
        `;
      })
      .join("");

    const venueRows = venues
      .map((v) => {
        const usedCount = snap.rows.filter((r) => r.venue_id === v.id && r.status !== "cancelled").length;
        return `
          <tr>
            <td><strong>${esc(v.id)}</strong> · ${esc(v.name)}</td>
            <td>${esc(v.venue_type || "Hall")}</td>
            <td>${v.capacity}</td>
            <td>${formatINR(v.operating_cost)}</td>
            <td>${v.available ? '<span class="badge badge-scheduled">Open</span>' : `<span class="badge badge-cancelled">Closed (${esc(v.closed_reason || "")})</span>`}</td>
            <td>${usedCount} slot(s)</td>
          </tr>
        `;
      })
      .join("");

    el.innerHTML = `
      <div style="padding:16px 18px;border-bottom:1px solid var(--border);">
        <h3 style="margin:0 0 10px;font-size:15px;">Volunteer Shift Allocation &amp; Unassigned Pool</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Slot</th><th>Active Events</th><th>Assigned Volunteers</th><th>Unassigned Count</th><th>Unassigned Volunteer IDs</th></tr></thead>
            <tbody>${slotRows}</tbody>
          </table>
        </div>
      </div>
      <div style="padding:16px 18px;">
        <h3 style="margin:0 0 10px;font-size:15px;">Venue Status &amp; Capacities</h3>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Venue</th><th>Type</th><th>Capacity</th><th>Operating Cost</th><th>Status</th><th>Scheduled Usage</th></tr></thead>
            <tbody>${venueRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderInputsSpec(el) {
    const p = state.problem;
    const totalAtt = p.events.reduce((s, e) => s + e.expected_attendees, 0);
    el.innerHTML = `
      <div style="padding:16px 18px;border-bottom:1px solid var(--border);display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:center;">
        <div>
          <h3 style="margin:0;font-size:15px;">Active Input Dataset: ${esc(p.name)}</h3>
          <p style="margin:4px 0 0;font-size:12px;color:var(--muted);">${esc(p.description)}</p>
        </div>
        <div style="font-size:12px;color:var(--cyan);font-weight:700;">
          ${p.events.length} Events · ${p.venues.length} Venues · ${p.volunteers.length} Volunteers · ${totalAtt.toLocaleString("en-IN")} Attendees · ${formatINR(p.initial_budget)} Initial Budget
        </div>
      </div>
      <div style="padding:16px 18px;border-bottom:1px solid var(--border);">
        <h4 style="margin:0 0 8px;font-size:14px;">Sequential Disruption Updates (${p.updates.length})</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Order</th><th>Title</th><th>Completed Through</th><th>Speaker/Events Cancelled</th><th>Closed Venues</th><th>Budget Cut</th></tr></thead>
            <tbody>
              ${p.updates
                .map(
                  (u, idx) => `
                <tr>
                  <td><strong>#${idx + 1}</strong></td>
                  <td><strong>${esc(u.title)}</strong><div style="font-size:11px;color:var(--muted);">${esc(u.description)}</div></td>
                  <td>Slot order &le; ${u.complete_through_slot_order || 0}</td>
                  <td>${esc([...(u.cancelled_speakers || []), ...(u.cancelled_event_ids || [])].join(", ") || "—")}</td>
                  <td>${esc((u.closed_venue_ids || []).join(", ") || "—")}</td>
                  <td>${u.budget_drop_percent ? `${u.budget_drop_percent}% ` : ""}${u.budget_drop_amount ? formatINR(u.budget_drop_amount) : (!u.budget_drop_percent ? "—" : "")}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
      <div style="padding:16px 18px;">
        <h4 style="margin:0 0 8px;font-size:14px;">Raw Event Timetable &amp; Requirements (${p.events.length})</h4>
        <div class="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>Name</th><th>Category</th><th>Priority</th><th>Attendees</th><th>Min Staff</th><th>Preferred Slot</th><th>Preferred Room</th><th>Op Cost</th><th>Speaker</th></tr></thead>
            <tbody>
              ${p.events
                .map(
                  (e) => `
                <tr>
                  <td><strong>${esc(e.id)}</strong></td>
                  <td>${esc(e.name)}</td>
                  <td>${esc(e.category)}</td>
                  <td>${e.priority}</td>
                  <td>${e.expected_attendees}</td>
                  <td>${e.min_volunteers}</td>
                  <td>${esc(e.preferred_slot)}</td>
                  <td>${esc(e.preferred_venue || "Any")}</td>
                  <td>${formatINR(e.operating_cost)}</td>
                  <td>${esc(e.speaker || "—")}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function openModal() {
    const sel = document.getElementById("upd-complete-slot");
    const p = state.problem;
    const check = (group, id, name) => `<label><input type="checkbox" name="${group}" value="${esc(id)}" /> ${esc(name)}</label>`;
    document.getElementById("upd-venues").innerHTML = p.venues.map((v) => check("venue", v.id, v.name)).join("");
    document.getElementById("upd-events").innerHTML = p.events.map((e) => check("event", e.id, e.name)).join("");
    document.getElementById("upd-speaker").innerHTML = `<option value="">None</option>` +
      [...new Set(p.events.map((e) => e.speaker).filter(Boolean))].sort().map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
    sel.innerHTML = `<option value="0">None yet</option>` +
      state.problem.slots.map((s) => `<option value="${s.order}">Up to ${esc(s.label)}</option>`).join("");
    document.getElementById("crisis-modal").classList.add("open");
  }

  function closeModal() {
    document.getElementById("crisis-modal").classList.remove("open");
  }

  // Event bindings
  document.getElementById("dataset-select").addEventListener("change", (e) => loadPreset(e.target.value));
  document.getElementById("btn-reset").addEventListener("click", () => loadPreset(state.datasetKey));

  document.getElementById("status-filter")?.addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    renderTabContent(currentSnap());
  });

  document.getElementById("search-input")?.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderTabContent(currentSnap());
  });

  document.getElementById("file-upload").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result);
        if (file.name.toLowerCase().endsWith(".csv")) {
          state.problem = parseEventsCsv(text, state.problem);
        } else {
          state.problem = JSON.parse(text);
        }
        recompute(0);
      } catch (err) {
        alert("Failed to parse uploaded file: " + err.message);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  });

  document.getElementById("btn-download-input").addEventListener("click", () => {
    downloadFile(`${state.datasetKey}_festival_input.json`, JSON.stringify(state.problem, null, 2), "application/json");
  });
  document.getElementById("btn-export-md").addEventListener("click", () => {
    downloadFile("crisis_manager_report.md", exportMarkdown(state.problem.name, state.snapshots), "text/markdown");
  });
  document.getElementById("btn-export-csv").addEventListener("click", () => {
    const snap = currentSnap();
    downloadFile(`schedule_step_${snap.step_index}.csv`, exportSnapshotCsv(snap), "text/csv");
  });
  document.getElementById("btn-export-json").addEventListener("click", () => {
    downloadFile("crisis_manager_snapshots.json", JSON.stringify(state.snapshots, null, 2), "application/json");
  });

  document.getElementById("btn-custom-crisis").addEventListener("click", openModal);
  document.getElementById("btn-close-modal").addEventListener("click", closeModal);
  document.getElementById("btn-cancel-modal").addEventListener("click", closeModal);

  document.getElementById("crisis-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const checked = (name) => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map((x) => x.value);
    const upd = {
      id: `custom-${Date.now()}`,
      title: document.getElementById("upd-title").value.trim() || "Custom Disruption",
      kind: "custom",
      description: "Live user-injected disruption update.",
      complete_through_slot_order: parseInt(document.getElementById("upd-complete-slot").value || "0", 10),
      budget_drop_percent: parseFloat(document.getElementById("upd-budget-pct").value || "0"),
      budget_drop_amount: parseInt(document.getElementById("upd-budget-amt").value || "0", 10),
      cancelled_speakers: [document.getElementById("upd-speaker").value].filter(Boolean),
      closed_venue_ids: checked("venue"),
      cancelled_event_ids: checked("event"),
      removed_volunteer_ids: [],
    };
    state.problem.updates.push(upd);
    closeModal();
    recompute(state.problem.updates.length);
  });

  const menu = document.getElementById("file-menu");
  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target) || e.target.closest("button")) menu.open = false;
  });
  menu.addEventListener("change", () => (menu.open = false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeModal(); menu.open = false; }
  });

  restore();
})();
