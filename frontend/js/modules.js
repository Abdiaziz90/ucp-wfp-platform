/* UCP WFP - Secondary module pages */

const Modules = {
  async campaigns() {
    const rows = await API.get("/api/campaigns");
    const body = document.getElementById("campaignsBody");
    if (!rows.length) {
      body.innerHTML = `<tr><td colspan="8"><div class="empty-state">${icon("grid")}<h4>No campaigns yet</h4><p>Create your first campaign to get started.</p></div></td></tr>`;
    } else {
      body.innerHTML = rows.map((c) => `
        <tr>
          <td><b>#${c.id}</b></td>
          <td><b>${c.name}</b><div class="hint">${c.location || "—"}</div></td>
          <td>${c.department}</td>
          <td><span class="badge ${c.interface_type === "OBD" ? "delivered" : "unavailable"}">${c.interface_type}</span></td>
          <td>${c.sender_id}</td>
          <td>${c.audience_size || 0}</td>
          <td>${fmt.badge(c.status)}</td>
          <td>${fmt.date(c.created_at)}</td>
        </tr>`).join("");
    }
    document.getElementById("campaignCount").textContent = fmt.number(rows.length);
  },

  async reports() {
    const summary = await API.get("/api/reports/summary");
    document.getElementById("reportProgrammeBody").innerHTML = summary.programme.map((p) => `
      <tr>
        <td><b>${p.programme}</b></td>
        <td>${fmt.number(p.total)}</td>
        <td style="color:#04ab62;font-weight:700">${fmt.number(p.answered)}</td>
        <td>${p.avg_duration}s</td>
      </tr>`).join("");
    document.getElementById("reportSenderBody").innerHTML = summary.sender.map((s) => `
      <tr><td><b>${s.sender_id}</b></td><td>${fmt.number(s.total)}</td></tr>`).join("");

    const records = await API.get("/api/records?page_size=20");
    this._records = records.items;
    this.renderRecords(records.items);
    const search = document.getElementById("reportsSearch");
    search.addEventListener("input", () => {
      const q = search.value.toLowerCase();
      this.renderRecords(this._records.filter((r) => r.phone_number.toLowerCase().includes(q) || r.status.toLowerCase().includes(q) || r.programme_unit.toLowerCase().includes(q)));
    });
  },

  renderRecords(items) {
    const body = document.getElementById("recordsBody");
    if (!items.length) { body.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:30px">No matching records</td></tr>`; return; }
    body.innerHTML = items.map((r) => `
      <tr>
        <td><b>${r.phone_number}</b></td>
        <td>${fmt.badge(r.status)}</td>
        <td>${r.interface_type}</td>
        <td>${r.programme_unit}</td>
        <td>${r.location_name || "—"}</td>
        <td>${r.duration ? r.duration + "s" : "—"}</td>
        <td>${fmt.date(r.record_date)}</td>
      </tr>`).join("");
  },

  async integrations() {
    const items = await API.get("/api/integrations");
    document.getElementById("integrationsGrid").innerHTML = items.map((i) => `
      <div class="card card-pad">
        <div style="display:flex;align-items:center;justify-content:space-between">
          <div style="display:flex;align-items:center;gap:12px">
            <span class="kpi-icon" style="background:rgba(0,101,207,.12);color:#0065cf">${icon("plug")}</span>
            <div><b>${i.name}</b><div class="hint">${i.category}</div></div>
          </div>
          ${fmt.badge(i.status)}
        </div>
        <div class="hint" style="margin-top:12px">Endpoint: ${i.endpoint || "—"}</div>
        <div class="hint">Last sync: ${fmt.datetime(i.last_sync)}</div>
      </div>`).join("");
    const status = await API.get("/api/system/status");
    document.getElementById("sysStatus").textContent = status.message;
    document.getElementById("sysDot").style.background = status.system_operational ? "#04ab62" : "#ea2126";
  },

  async activityLogs() {
    const items = await API.get("/api/activity-logs?limit=60");
    document.getElementById("logsBody").innerHTML = items.map((l) => `
      <tr>
        <td>${fmt.datetime(l.created_at)}</td>
        <td><b>${l.actor}</b></td>
        <td>${l.action}</td>
        <td>${l.target || "—"}</td>
        <td>${fmt.badge(l.level)}</td>
      </tr>`).join("");
    const notif = await API.get("/api/notifications");
    document.getElementById("notificationsList").innerHTML = notif.map((n) => `
      <div class="card card-pad" style="margin-bottom:12px;border-left:4px solid ${n.level === 'warning' ? '#eb9500' : n.level === 'success' ? '#04ab62' : '#0065cf'}">
        <b>${n.title}</b>
        <div class="hint">${n.body || ""}</div>
        <div class="hint">${fmt.datetime(n.created_at)}</div>
      </div>`).join("");
  },

  async esim() {
    const d = await API.get("/api/dashboard");
    const esim = d.sim.esim.reduce((a, b) => a + b, 0);
    const phys = d.sim.physical.reduce((a, b) => a + b, 0);
    const canc = d.sim.cancelled.reduce((a, b) => a + b, 0);
    document.getElementById("simStats").innerHTML = `
      <div class="stat-pill"><div class="sp-label">eSIM</div><div class="sp-value" style="color:#8755e6">${fmt.number(esim)}</div></div>
      <div class="stat-pill"><div class="sp-label">Physical SIM</div><div class="sp-value" style="color:#0065cf">${fmt.number(phys)}</div></div>
      <div class="stat-pill"><div class="sp-label">Cancelled</div><div class="sp-value" style="color:#ea2126">${fmt.number(canc)}</div></div>`;
    if (Dashboard.charts.simPage) Dashboard.charts.simPage.destroy();
    Dashboard.charts.simPage = new Chart(document.getElementById("chartSimPage"), {
      type: "bar",
      data: { labels: d.sim.labels, datasets: [
        { label: "eSIM", data: d.sim.esim, backgroundColor: "#8755e6", borderRadius: 6, stack: "s" },
        { label: "Physical", data: d.sim.physical, backgroundColor: "#0065cf", borderRadius: 6, stack: "s" },
        { label: "Cancelled", data: d.sim.cancelled, backgroundColor: "#ea2126", borderRadius: 6, stack: "s" },
      ] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "top", align: "end" } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, beginAtZero: true, grid: { color: "#f1f5f9" } } } },
    });
  },

  saveSettings(e) {
    e.preventDefault();
    toast("Platform settings saved", "success", "Settings");
  },

  createTicket(e) {
    e.preventDefault();
    const subject = document.getElementById("ticketSubject").value.trim();
    if (!subject) { toast("Enter a subject", "error", "Helpdesk"); return; }
    toast(`Ticket "${subject}" created. A duty officer will respond within 15 minutes.`, "success", "Helpdesk 24/7");
    e.target.reset();
  },
};

window.PAGE_INIT = window.PAGE_INIT || {};
Object.assign(window.PAGE_INIT, {
  campaigns: () => Modules.campaigns(),
  reports: () => Modules.reports(),
  integrations: () => Modules.integrations(),
  "activity-logs": () => Modules.activityLogs(),
  "esim-sim": () => Modules.esim(),
});
