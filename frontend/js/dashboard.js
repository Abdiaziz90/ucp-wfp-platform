/* UCP WFP - Phase 1 Dashboard rendering (KPIs, charts, gauges, map)
   Consumes GET /api/v1/dashboard/analytics                            */

const BRAND = "#0065cf";
const C = {
  brand: "#0065cf", success: "#04ab62", violet: "#8755e6",
  destructive: "#ea2126", info: "#0092d2", warning: "#eb9500", pink: "#f4428d",
};

const KPI_ICON = {
  total_records: "grid",
  delivery_rate: "check",
  answer_rate: "phoneCheck",
  avg_duration: "clock",
  failed_rate: "xCircle",
  campaigns: "megaphone",
  no_answer: "phoneMiss",
  others: "alert",
};

const Dashboard = {
  state: { interface: "", data: null },
  charts: {},
  map: null,
  layer: null,

  async load(interfaceType = "") {
    this.state.interface = interfaceType;
    const q = interfaceType ? `?interface=${interfaceType}` : "";
    const data = await API.get(`/api/v1/dashboard/analytics${q}`);
    this.state.data = data;
    this.renderInterface(data.interface_overview);
    this.renderKpis(data.summary_cards);
    this.renderCharts(data);
    this.renderGauges(data.programme_usage);
    this.renderMap(data.location_map);
    const total = data.interface_overview.obd.total + data.interface_overview.sms.total;
    document.getElementById("liveCount").textContent = `Live · ${total} records`;
    this.populateFilters(data);
  },

  renderInterface(o) {
    const config = {
      OBD: { color: C.info, icon: "phone", label: "OUTBOUND CALLS", data: o.obd },
      SMS: { color: C.success, icon: "mail", label: "MESSAGES", data: o.sms },
    };
    document.getElementById("interfaceCards").innerHTML = ["OBD", "SMS"].map((key) => {
      const c = config[key];
      return `
      <div class="card interface-card">
        <div class="ic-top">
          <div class="ic-icon" style="background:color-mix(in oklab, ${c.color} 12%, transparent);color:${c.color}">${icon(c.icon)}</div>
          <div>
            <div class="ic-name">${key} — ${c.label}</div>
            <div class="ic-value">${fmt.number(c.data.total)}</div>
          </div>
        </div>
        <div class="ic-bar-wrap">
          <div class="ic-sub">${c.data.percentage}% of total records</div>
          <div class="progress"><span style="width:${c.data.percentage}%;background:${c.color}"></span></div>
        </div>
      </div>`;
    }).join("");
  },

  renderKpis(cards) {
    const order = ["total_records", "delivery_rate", "answer_rate", "avg_duration",
      "failed_rate", "campaigns", "no_answer", "others"];
    document.getElementById("kpiRow").innerHTML = order.map((key) => {
      const k = cards[key];
      if (!k) return "";
      const trend = ["total_records", "campaigns"].includes(key)
        ? `<span class="trend up">▲ 4.2%</span>` : "";
      return `
      <div class="card kpi">
        <span class="kpi-bar" style="background:${k.accent}"></span>
        <div class="kpi-top">
          <span class="kpi-label">${k.label.toUpperCase()}</span>
          <span class="kpi-icon" style="color:${k.accent}">${icon(KPI_ICON[key] || "chart")}</span>
        </div>
        <div class="kpi-value">${k.display}</div>
        <div class="kpi-sub">${k.subtext} ${trend}</div>
      </div>`;
    }).join("");
  },

  renderCharts(d) {
    this.dailyVolume(d.daily_volume_trend);
    this.statusMix(d.status_mix);
    this.crbt(d.crbt_performance);
    this.sim(d.sim_performance);
    this.sender(d.sender_performance);
    this.programmeTrend(d.programme_trend);
  },

  baseOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: { legend: { display: false }, tooltip: { padding: 10, cornerRadius: 8 } },
    };
  },

  dailyVolume(points) {
    const ctx = document.getElementById("chartVolume");
    const grad = ctx.getContext("2d").createLinearGradient(0, 0, 0, 300);
    grad.addColorStop(0, "rgba(0,101,207,0.28)");
    grad.addColorStop(1, "rgba(0,101,207,0.01)");
    this.replace("volume", ctx, {
      type: "line",
      data: {
        labels: points.map((p) => p.date),
        datasets: [{
          label: "Records", data: points.map((p) => p.total),
          borderColor: "#0065cf", backgroundColor: grad,
          fill: true, tension: 0.45, borderWidth: 2.5,
          pointRadius: 0, pointHoverRadius: 6, pointHoverBackgroundColor: "#0065cf",
          pointHoverBorderColor: "#fff", pointHoverBorderWidth: 2,
        }],
      },
      options: {
        ...this.baseOptions(),
        plugins: {
          legend: { display: false },
          tooltip: {
            displayColors: false, padding: 10, cornerRadius: 8,
            callbacks: { title: (c) => c[0].label, label: (c) => `Total : ${c.parsed.y}` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: "#94a3b8", font: { size: 11 }, maxRotation: 0, autoSkipPadding: 16 } },
          y: { beginAtZero: true, suggestedMax: 36, ticks: { stepSize: 9, color: "#94a3b8", font: { size: 11 } }, grid: { color: "#f1f5f9" } },
        },
      },
    });
  },

  statusMix(slices) {
    const ctx = document.getElementById("chartStatus");
    this.replace("status", ctx, {
      type: "doughnut",
      data: {
        labels: slices.map((s) => s.status),
        datasets: [{
          data: slices.map((s) => s.count),
          backgroundColor: slices.map((s) => s.color),
          borderWidth: 3, borderColor: "#fff", hoverOffset: 6,
        }],
      },
      options: {
        ...this.baseOptions(),
        cutout: "62%",
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: "circle", padding: 12, font: { size: 11.5 }, color: "#64748b" } },
          tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed}` } },
        },
      },
    });
  },

  crbt(d) {
    const sub = document.getElementById("crbtSubtitle");
    if (sub) sub.textContent = `${fmt.number(d.total_active)} active · ${fmt.number(d.total_failed)} failed`;
    const ctx = document.getElementById("chartCrbt");
    this.replace("crbt", ctx, {
      type: "line",
      data: {
        labels: d.labels,
        datasets: [
          { label: "Active", data: d.active, borderColor: "#04ab62", backgroundColor: "rgba(4,171,98,0.08)", tension: 0.35, borderWidth: 2.5, pointRadius: 3.5, pointBackgroundColor: "#04ab62", pointBorderColor: "#fff", pointBorderWidth: 1.5, fill: true },
          { label: "Failed", data: d.failed, borderColor: "#ea2126", backgroundColor: "rgba(234,33,38,0.05)", tension: 0.35, borderWidth: 2.5, pointRadius: 3.5, pointBackgroundColor: "#ea2126", pointBorderColor: "#fff", pointBorderWidth: 1.5, fill: true },
        ],
      },
      options: {
        ...this.baseOptions(),
        plugins: { legend: { position: "top", align: "end", labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: "circle", font: { size: 11.5 }, color: "#64748b" } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: "#94a3b8", font: { size: 11 } } },
          y: { beginAtZero: true, grid: { color: "#f1f5f9" }, ticks: { color: "#94a3b8", font: { size: 11 } } },
        },
      },
    });
  },

  sim(d) {
    const ctx = document.getElementById("chartSim");
    this.replace("sim", ctx, {
      type: "bar",
      data: {
        labels: d.labels,
        datasets: [
          { label: "eSIM", data: d.esim, backgroundColor: "#8755e6", borderRadius: 4, stack: "s", barPercentage: 0.55, categoryPercentage: 0.6 },
          { label: "Physical", data: d.physical, backgroundColor: "#0065cf", borderRadius: 4, stack: "s", barPercentage: 0.55, categoryPercentage: 0.6 },
          { label: "Cancelled", data: d.cancelled, backgroundColor: "#ea2126", borderRadius: 4, stack: "s", barPercentage: 0.55, categoryPercentage: 0.6 },
        ],
      },
      options: {
        ...this.baseOptions(),
        plugins: { legend: { position: "top", align: "end", labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: "circle", font: { size: 11.5 }, color: "#64748b" } } },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: { color: "#94a3b8", font: { size: 11 } } },
          y: { stacked: true, beginAtZero: true, grid: { color: "#f1f5f9" }, ticks: { color: "#94a3b8", font: { size: 11 } } },
        },
      },
    });
  },

  sender(d) {
    const ctx = document.getElementById("chartSender");
    const labels = d.senders.map((s) => s.name);
    this.replace("sender", ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Answered", data: d.senders.map((s) => s.answered), backgroundColor: "#04ab62", borderRadius: 4, stack: "s", barPercentage: 0.62 },
          { label: "Others", data: d.senders.map((s) => s.others), backgroundColor: "#eb9500", borderRadius: 4, stack: "s", barPercentage: 0.62 },
        ],
      },
      options: {
        ...this.baseOptions(),
        indexAxis: "y",
        plugins: { legend: { position: "top", align: "end", labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: "circle", font: { size: 11.5 }, color: "#64748b" } } },
        scales: {
          x: { stacked: true, beginAtZero: true, max: 100, grid: { color: "#f1f5f9" }, ticks: { color: "#94a3b8", font: { size: 11 } } },
          y: { stacked: true, grid: { display: false }, ticks: { color: "#475569", font: { size: 11.5, weight: "600" } } },
        },
      },
    });
  },

  programmeTrend(d) {
    const ctx = document.getElementById("chartProgramme");
    this.replace("programme", ctx, {
      type: "bar",
      data: {
        labels: d.labels,
        datasets: [
          { label: "Answered", data: d.answered, backgroundColor: "#04ab62", borderRadius: 4, barPercentage: 0.6, categoryPercentage: 0.6 },
          { label: "Others", data: d.others, backgroundColor: "#eb9500", borderRadius: 4, barPercentage: 0.6, categoryPercentage: 0.6 },
        ],
      },
      options: {
        ...this.baseOptions(),
        plugins: { legend: { position: "top", align: "end", labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: "circle", font: { size: 11.5 }, color: "#64748b" } } },
        scales: {
          x: { grid: { display: false }, ticks: { color: "#94a3b8", font: { size: 11.5 } } },
          y: { beginAtZero: true, grid: { color: "#f1f5f9" }, ticks: { color: "#94a3b8", font: { size: 11 } } },
        },
      },
    });
  },

  renderGauges(usage) {
    const order = ["Relief", "Baxnano", "VAM", "Food"];
    const container = document.getElementById("gaugeGrid");
    container.innerHTML = order.map((label) => {
      const g = usage[label];
      return `
      <div class="gauge">
        ${this.gaugeSvg(g.percentage)}
        <div class="g-label">${label}</div>
        <div class="g-sub">${g.count} of ${g.total} requests</div>
      </div>`;
    }).join("");
  },

  /* Four-zone semi-circle gauge (SVG) with needle pointer. */
  gaugeSvg(pct) {
    const pts = [[28, 100], [49.09, 49.09], [100, 28], [150.91, 49.09], [172, 100]];
    const colors = ["#ef4444", "#f97316", "#fde047", "#facc15"];
    const arcs = colors.map((c, i) => {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      return `<path d="M ${x1} ${y1} A 72 72 0 0 1 ${x2} ${y2}" fill="none" stroke="${c}" stroke-width="26"/>`;
    }).join("");
    const label = (x, y, t) => `<text x="${x}" y="${y}" font-size="8.5" fill="#606a78">${t}</text>`;
    const angle = -90 + Math.max(0, Math.min(100, pct)) * 1.8;
    return `
    <svg viewBox="0 0 200 130" class="g-svg" role="img" aria-label="${pct}%">
      ${arcs}
      ${label(20, 118, "Far behind")}
      ${label(60, 50, "Getting there")}
      ${label(110, 50, "On track")}
      ${label(148, 118, "Ahead")}
      <text x="100" y="78" text-anchor="middle" font-size="18" font-weight="700" fill="#0c121a">${pct}%</text>
      <g transform="rotate(${angle} 100 100)">
        <line x1="100" y1="100" x2="100" y2="34" stroke="#0c121a" stroke-width="3" stroke-linecap="round"/>
      </g>
      <circle cx="100" cy="100" r="7" fill="#0c121a"/>
    </svg>`;
  },

  renderMap(cfg) {
    const locations = cfg.locations;
    const center = cfg.center || [5.1521, 46.1996];
    if (!this.map) {
      this.map = L.map("map", { scrollWheelZoom: false, zoomControl: true }).setView(center, 5.3);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(this.map);
      this.layer = L.layerGroup().addTo(this.map);
    } else {
      this.map.setView(center, 5.3);
    }
    this.layer.clearLayers();
    const max = Math.max(...locations.map((l) => l.records), 1);
    locations.forEach((loc) => {
      const radius = 12 + (loc.records / max) * 24;
      L.circleMarker([loc.lat, loc.lng], {
        radius, color: "#0065cf", weight: 1.5,
        fillColor: "#0065cf", fillOpacity: 0.25,
      })
        .addTo(this.layer)
        .bindPopup(`<b>${loc.name}</b><br>${loc.records} records · ${loc.answered} answered`);
      L.marker([loc.lat, loc.lng], {
        icon: L.divIcon({
          className: "",
          html: `<div style="background:#0065cf;color:#fff;font-size:10px;font-weight:700;padding:2px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.25)">${loc.name} · ${loc.records}</div>`,
          iconSize: [0, 0], iconAnchor: [0, 0],
        }),
      }).addTo(this.layer);
    });
    setTimeout(() => this.map.invalidateSize(), 200);
  },

  populateFilters(d) {
    const prog = ["Relief", "Baxnano", "VAM", "Food"];
    const senders = d.sender_performance.senders.map((s) => s.name);
    fillSelect("filterProgramme", prog, "All Program Units");
    fillSelect("filterSender", senders, "All Sender IDs");
  },

  replace(key, canvas, config) {
    if (this.charts[key]) this.charts[key].destroy();
    this.charts[key] = new Chart(canvas, config);
  },
};

function fillSelect(id, values, placeholder, required = false) {
  const el = document.getElementById(id);
  if (!el) return;
  const current = el.value || el.dataset.value || "";
  const lead = placeholder ? `<option value="">${placeholder}</option>` : "";
  el.innerHTML = lead + values.map((v) => `<option value="${v}">${v}</option>`).join("");
  if (current && values.includes(current)) el.value = current;
  if (required && !placeholder && values.length) el.value = current || values[0];
}

function initDashboardFilters() {
  const seg = document.getElementById("interfaceToggle");
  seg.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      seg.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      Dashboard.load(btn.dataset.value);
    });
  });
  document.getElementById("resetFilters").addEventListener("click", () => {
    seg.querySelectorAll("button").forEach((b) => b.classList.remove("active"));
    seg.querySelector('button[data-value=""]').classList.add("active");
    ["filterLocation", "filterProgramme", "filterCampaign", "filterSender", "filterStatus", "filterDate"]
      .forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
    Dashboard.load("");
    toast("Filters reset", "info", "Dashboard");
  });
  document.getElementById("exportReport").addEventListener("click", () => {
    window.location.href = "/api/reports/export";
  });
}

window.PAGE_INIT = window.PAGE_INIT || {};
window.PAGE_INIT["dashboard"] = async () => {
  initDashboardFilters();
  await Dashboard.load("");
};
