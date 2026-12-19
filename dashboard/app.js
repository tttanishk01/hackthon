(function () {
  "use strict";

  const { solveFestivalProblem, parseEventsCsv, exportSnapshotCsv, exportMarkdown, formatINR } = window.CrisisEngine;

  const state = {
    datasetKey: "full",
    problem: null,
    snapshots: [],
    selectedStep: 0,
    activeTab: "schedule",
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
    document.getElementById("problem-title").textContent = state.problem.name;
    renderTimeline();
    renderBanner(snap);
    renderKPIs(snap);
    renderScorePanel(snap);
    renderFiltersVisibility();
    renderTabContent(snap);
  }

  function renderTimeline() {
    const container = document.getElementById("timeline-bar");
    container.innerHTML = state.snapshots
      .map((s, idx) => {
        const activeCls = idx === state.selectedStep ? "active" : "";
        const pillText = idx === 0 ? "Baseline" : `Update ${idx}`;
        return `
          <button class="step-card ${activeCls}" data-step="${idx}">
            <div class="step-pill">
              <span>${pillText}</span>
              <span>· ${s.score.total_score}/100</span>
            </div>
            <div class="step-title">${esc(s.step_title)}</div>
            <div class="step-meta">
              <span>${s.active_events_count}/${s.rows.length} active</span>
              <span>${formatINR(s.total_spend)} / ${formatINR(s.budget_limit)}</span>
            </div>
          </button>
        `;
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
    document.getElementById("banner-title").textContent = `Step ${snap.step_index}: ${snap.step_title}`;
    document.getElementById("banner-desc").textContent = `${snap.step_description} — ${snap.impact_summary.headline}`;
    const badge = document.getElementById("audit-badge");
    if (snap.score.infeasible_count === 0 && snap.score.audit_violations.length === 0) {
      badge.className = "audit-badge audit-ok";
      badge.textContent = "0 VIOLATIONS · 100% FEASIBLE";
    } else {
      badge.className = "audit-badge audit-fail";
      badge.textContent = `${snap.score.audit_violations.length} VIOLATIONS · CHECK AUDIT`;
    }
  }

  function renderKPIs(snap) {
    const pctBudget = snap.budget_limit > 0 ? Math.round((snap.total_spend / snap.budget_limit) * 100) : 0;
    const totalUnassigned = snap.unique_unassigned_volunteers.length;
    const totalVols = state.problem.volunteers.length;
    const kpis = [
      {
        label: "Active Events",
        value: `${snap.active_events_count} / ${snap.rows.length}`,
        sub: `${snap.completed_events_count} completed locked · ${snap.cancelled_events_count} cancelled`,
      },
      {
        label: "Total Spend vs Budget",
        value: formatINR(snap.total_spend),
        sub: `${pctBudget}% of ${formatINR(snap.budget_limit)} limit`,
      },
      {
        label: "Remaining Funds",
        value: formatINR(snap.remaining_funds),
        sub: snap.impact_summary.budget_delta < 0 ? `Budget cut ${formatINR(Math.abs(snap.impact_summary.budget_delta))}` : "Within cap",
      },
      {
        label: "Attendees Served",
        value: snap.total_attendees_served.toLocaleString("en-IN"),
        sub: `of ${state.problem.total_attendees.toLocaleString("en-IN")} target`,
      },
      {
        label: "Disruption Impact",
        value: `${snap.impact_summary.moved_count} moved`,
        sub: `${snap.impact_summary.cancelled_this_step} newly cancelled · ${snap.impact_summary.rescued_this_step} rescued`,
      },
      {
        label: "Volunteer Staffing",
        value: `${snap.assigned_volunteer_slots} shifts`,
        sub: `${totalUnassigned}/${totalVols} volunteers unassigned overall`,
      },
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
    const r = 44;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - Math.min(100, Math.max(0, sc.total_score)) / 100);
    const bars = [
      ["Completed Events", sc.completed_events_score, 30],
      ["Budget Efficiency", sc.budget_efficiency_score, 20],
      ["Resource Allocation", sc.resource_allocation_score, 20],
      ["Disruption Adapt", sc.disruption_adaptation_score, 20],
      ["Consistency", sc.consistency_score, 10],
    ];

    document.getElementById("score-panel").innerHTML = `
      <div class="score-ring">
        <svg width="108" height="108" viewBox="0 0 108 108">
          <circle cx="54" cy="54" r="${r}" stroke="rgba(148,163,184,0.16)" stroke-width="10" fill="none" />
          <circle cx="54" cy="54" r="${r}" stroke="url(#scoreGrad)" stroke-width="10" fill="none"
            stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${offset}"
            transform="rotate(-90 54 54)" />
          <defs>
            <linearGradient id="scoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#6366f1" />
              <stop offset="100%" stop-color="#22d3ee" />
            </linearGradient>
          </defs>
        </svg>
        <div class="score-ring-text">
          <div class="score-ring-num">${sc.total_score}</div>
          <div class="score-ring-den">/ 100 pts</div>
        </div>
      </div>
      <div class="score-bars">
        ${bars
          .map(
            ([label, val, max]) => `
          <div class="sbar-row">
            <span>${label}</span>
            <div class="sbar-track"><div class="sbar-fill" style="width:${(val / max) * 100}%"></div></div>
            <span style="text-align:right;font-weight:700;">${val}/${max}</span>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  function renderFiltersVisibility() {
    document.getElementById("schedule-filters").style.display = state.activeTab === "schedule" ? "flex" : "none";
    document.querySelectorAll(".tab-btn").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-tab") === state.activeTab);
    });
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

    el.innerHTML = `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Event</th>
              <th>Prio</th>
              <th>Attendees</th>
              <th>Slot</th>
              <th>Room &amp; Fit</th>
              <th>Staffing</th>
              <th>Status</th>
              <th>Cost (Evt + Room)</th>
              <th>Reason / Notes</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((r) => {
                const isMoved = moved.has(r.event_id);
                const statusBadge =
                  r.status === "completed"
                    ? '<span class="badge badge-completed">Completed Fixed</span>'
                    : r.status === "cancelled"
                    ? '<span class="badge badge-cancelled">Cancelled</span>'
                    : isMoved
                    ? '<span class="badge badge-moved">Scheduled · Moved</span>'
                    : '<span class="badge badge-scheduled">Scheduled</span>';
                const fitPct = r.venue_capacity ? Math.min(100, Math.round((r.expected_attendees / r.venue_capacity) * 100)) : 0;
                const roomHtml = r.venue_id
                  ? `<div><strong>${esc(r.venue_id)}</strong> · ${esc(r.venue_name)}</div>
                     <div style="font-size:11px;color:var(--muted);">${r.expected_attendees}/${r.venue_capacity} seats (${fitPct}%)</div>
                     <div class="cap-bar"><div class="cap-fill" style="width:${fitPct}%"></div></div>`
                  : '<span style="color:var(--muted);">—</span>';
                const volsPreview = r.assigned_volunteers.length
                  ? `${r.assigned_volunteers.length}/${r.min_volunteers} <span style="color:var(--muted);font-size:11px;">(${r.assigned_volunteers.slice(0, 3).join(", ")}${r.assigned_volunteers.length > 3 ? "…" : ""})</span>`
                  : `0/${r.min_volunteers}`;
                const costHtml = r.total_cost
                  ? `<strong>${formatINR(r.total_cost)}</strong><div style="font-size:11px;color:var(--muted);">${formatINR(r.event_cost)} + ${formatINR(r.venue_cost)}</div>`
                  : '<span style="color:var(--muted);">INR 0</span>';
                return `
                  <tr>
                    <td><strong>${esc(r.event_id)}</strong> · ${esc(r.event_name)}<div style="font-size:11px;color:var(--muted);">${esc(r.category)}</div></td>
                    <td><strong>${r.priority}</strong></td>
                    <td>${r.expected_attendees}</td>
                    <td>${r.slot_id ? `<strong>${esc(r.slot_id)}</strong><div style="font-size:11px;color:var(--muted);">${esc(r.slot_label)}</div>` : "—"}</td>
                    <td>${roomHtml}</td>
                    <td>${volsPreview}</td>
                    <td>${statusBadge}</td>
                    <td>${costHtml}</td>
                    <td style="max-width:260px;font-size:12px;color:var(--muted);">${esc(r.notes || "On track")}</td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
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
                    <span class="badge ${badgeCls}">${esc(c.action)}</span>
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
    sel.innerHTML = `<option value="0">0 (None completed yet)</option>` +
      state.problem.slots.map((s) => `<option value="${s.order}">${s.order} (${s.id} - ${s.label})</option>`).join("");
    document.getElementById("crisis-modal").classList.add("open");
  }

  function closeModal() {
    document.getElementById("crisis-modal").classList.remove("open");
  }

  // Event bindings
  document.getElementById("dataset-select").addEventListener("change", (e) => loadPreset(e.target.value));
  document.getElementById("btn-reset").addEventListener("click", () => loadPreset(state.datasetKey));

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.activeTab = btn.getAttribute("data-tab");
      renderFiltersVisibility();
      renderTabContent(currentSnap());
    });
  });

  document.getElementById("status-filter").addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    renderTabContent(currentSnap());
  });

  document.getElementById("search-input").addEventListener("input", (e) => {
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
    const parseList = (val) =>
      val
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
    const upd = {
      id: `custom-${Date.now()}`,
      title: document.getElementById("upd-title").value.trim() || "Custom Disruption",
      kind: "custom",
      description: "Live user-injected disruption update.",
      complete_through_slot_order: parseInt(document.getElementById("upd-complete-slot").value || "0", 10),
      budget_drop_percent: parseFloat(document.getElementById("upd-budget-pct").value || "0"),
      budget_drop_amount: parseInt(document.getElementById("upd-budget-amt").value || "0", 10),
      cancelled_speakers: parseList(document.getElementById("upd-speaker").value),
      closed_venue_ids: parseList(document.getElementById("upd-venues").value),
      cancelled_event_ids: parseList(document.getElementById("upd-events").value),
      removed_volunteer_ids: [],
    };
    state.problem.updates.push(upd);
    closeModal();
    recompute(state.problem.updates.length);
  });

  loadPreset("full");
})();
