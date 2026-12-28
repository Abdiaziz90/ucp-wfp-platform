/* UCP WFP - M-Survey Reports (list + drill-down detail) */

const SURVEY_THEMES = ["Cash", "Nutrition", "Drought", "Livestock", "DRR", "Health"];

const SurveyReports = {
  rows: [],
  charts: {},

  themeKey(theme) {
    return String(theme || "").toLowerCase().replace(/[^a-z]/g, "");
  },

  themePill(theme) {
    return `<span class="theme-pill ${this.themeKey(theme)}">${theme}</span>`;
  },

  statusPill(status) {
    if (status === "Running")
      return `<span class="status-pill running">${icon("sync", "sync-spin")} Running</span>`;
    return `<span class="status-pill completed">${icon("check")} Completed</span>`;
  },

  async load() {
    const [summary, rows] = await Promise.all([
      API.get("/api/surveys/summary"),
      API.get("/api/surveys"),
    ]);
    this.rows = rows;
    this.renderKpis(summary);
    this.renderTable(rows);
    this.populateThemes(rows);
    this.showList();
  },

  renderKpis(s) {
    const cards = [
      { label: "Total Surveys", value: fmt.number(s.total_surveys), color: "#0065cf" },
      { label: "Completed", value: fmt.number(s.completed), color: "#04ab62" },
      { label: "Running", value: fmt.number(s.running), color: "#0092d2" },
      { label: "Total Reached", value: fmt.number(s.total_reached), color: "#8755e6" },
    ];
    document.getElementById("surveyKpis").innerHTML = cards.map((c) => `
      <div class="card stat-kpi">
        <span class="sk-bar" style="background:${c.color}"></span>
        <div class="sk-label">${c.label}</div>
        <div class="sk-value" style="color:${c.color}">${c.value}</div>
      </div>`).join("");
  },

  renderTable(rows) {
    const body = document.getElementById("srTableBody");
    if (!rows.length) {
      body.innerHTML = `<tr><td colspan="13"><div class="empty-state">${icon("chart")}<h4>No surveys found</h4><p>Try a different search or theme.</p></div></td></tr>`;
      return;
    }
    body.innerHTML = rows.map((r) => `
      <tr class="clickable" data-id="${r.id}">
        <td><b>${r.name}</b></td>
        <td>${this.themePill(r.theme)}</td>
        <td><span class="chan-badge">${r.channel}</span></td>
        <td>${fmt.number(r.reached)}</td>
        <td>${fmt.number(r.answered)}</td>
        <td style="color:#0065cf;font-weight:600">${fmt.number(r.yes_count)}</td>
        <td style="color:#ea2126;font-weight:600">${fmt.number(r.no_count)}</td>
        <td>${fmt.number(r.no_answer)}</td>
        <td>${fmt.number(r.busy)}</td>
        <td>${fmt.number(r.declined)}</td>
        <td>${fmt.number(r.failed)}</td>
        <td>${this.statusPill(r.status)}</td>
        <td>${icon("chevronRight")}</td>
      </tr>`).join("");
    body.querySelectorAll("tr[data-id]").forEach((tr) =>
      tr.addEventListener("click", () => this.openDetail(Number(tr.dataset.id)))
    );
  },

  populateThemes(rows) {
    const select = document.getElementById("srFilterTheme");
    const themes = ["All", ...new Set(rows.map((r) => r.theme))];
    const current = select.value;
    select.innerHTML = themes
      .map((t) => `<option value="${t === "All" ? "" : t}">${t}</option>`)
      .join("");
    select.value = current;
  },

  applyFilters() {
    const q = document.getElementById("srSearch").value.trim().toLowerCase();
    const theme = document.getElementById("srFilterTheme").value;
    const rows = this.rows.filter((r) => {
      const matchesTheme = !theme || r.theme === theme;
      const hay = `${r.name} ${r.theme} ${r.channel}`.toLowerCase();
      return matchesTheme && (!q || hay.includes(q));
    });
    this.renderTable(rows);
  },

  showList() {
    document.getElementById("surveyListView").style.display = "";
    document.getElementById("surveyDetailView").style.display = "none";
  },

  async openDetail(id) {
    const s = await API.get(`/api/surveys/${id}`);
    this.renderDetail(s);
    document.getElementById("surveyListView").style.display = "none";
    document.getElementById("surveyDetailView").style.display = "";
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  renderDetail(s) {
    const answered = s.answered || (s.yes_count + s.no_count);
    const reached = s.reached || 0;
    const shareAnswered = (v) => (answered ? ((v / answered) * 100).toFixed(1) : "0.0");
    const shareReached = (v) => (reached ? ((v / reached) * 100).toFixed(1) : "0.0");

    const responses = [
      { label: "1 — Yes", value: s.yes_count, color: "#0065cf", icon: "thumbsUp" },
      { label: "2 — No", value: s.no_count, color: "#ea2126", icon: "thumbsDown" },
    ];
    const outOfNumber = [
      { label: "Reached", value: s.reached, color: "#8755e6", icon: "phone" },
      { label: "No Answer", value: s.no_answer, color: "#eb9500", icon: "phoneMiss" },
      { label: "Busy", value: s.busy, color: "#0092d2", icon: "slash" },
      { label: "Declined", value: s.declined, color: "#f4428d", icon: "x" },
      { label: "Failed", value: s.failed, color: "#ea2126", icon: "alert" },
    ];

    const metricRow = (label, category, value, sa, sr) => `
      <tr>
        <td><b>${label}</b></td>
        <td>${category}</td>
        <td>${fmt.number(value)}</td>
        <td style="font-weight:700">${sa}%</td>
        <td style="color:#606a78">${sr}%</td>
      </tr>`;

    const metricsRows = [
      metricRow("1 — Yes", "Response", s.yes_count, shareAnswered(s.yes_count), shareReached(s.yes_count)),
      metricRow("2 — No", "Response", s.no_count, shareAnswered(s.no_count), shareReached(s.no_count)),
      metricRow("No Answer", "Out of number", s.no_answer, shareAnswered(s.no_answer), shareReached(s.no_answer)),
      metricRow("Busy", "Out of number", s.busy, shareAnswered(s.busy), shareReached(s.busy)),
      metricRow("Declined", "Out of number", s.declined, shareAnswered(s.declined), shareReached(s.declined)),
      metricRow("Failed", "Out of number", s.failed, shareAnswered(s.failed), shareReached(s.failed)),
    ].join("");

    document.getElementById("surveyDetailView").innerHTML = `
      <div class="stack-8">
        <a class="detail-back" id="srBack">${icon("arrowLeft")} Back to Surveys</a>

        <div class="detail-head">
          <div>
            <div class="detail-chips">
              ${this.themePill(s.theme)}
              <span class="chan-badge">${s.channel}</span>
              ${this.statusPill(s.status)}
            </div>
            <h2>${s.name}</h2>
          </div>
          <button class="btn btn-outline" id="srDetailExport">${icon("download")} Export</button>
        </div>

        <div>
          <div class="metric-group-label">Responses (callers who pressed a key)</div>
          <div class="detail-metrics cols-2">
            ${responses.map((m) => `
              <div class="metric-mini">
                <div class="mm-top">${icon(m.icon)}<span>${m.label}</span></div>
                <div class="mm-value" style="color:${m.color}">${fmt.number(m.value)}</div>
              </div>`).join("")}
          </div>
        </div>

        <div>
          <div class="metric-group-label">Out of number (call not completed)</div>
          <div class="detail-metrics cols-5">
            ${outOfNumber.map((m) => `
              <div class="metric-mini">
                <div class="mm-top">${icon(m.icon)}<span>${m.label}</span></div>
                <div class="mm-value" style="color:${m.color}">${fmt.number(m.value)}</div>
              </div>`).join("")}
          </div>
        </div>

        <div class="grid grid-2">
          <div class="panel">
            <div class="panel-head"><div><h3>Response Breakdown</h3><p>Yes vs No answers — only counted out of ${fmt.number(answered)} answered calls.</p></div></div>
            <div class="chart-box"><canvas id="srRespChart"></canvas></div>
          </div>
          <div class="panel">
            <div class="panel-head"><div><h3>Out-of-Number Breakdown</h3><p>Why some calls did not produce a response.</p></div></div>
            <div class="chart-box"><canvas id="srOONChart"></canvas></div>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><h3>Detailed Metrics</h3></div>
          <div class="table-wrap">
            <table class="data">
              <thead><tr><th>Metric</th><th>Category</th><th>Count</th><th>Share of Answered</th><th>Share of Reached</th></tr></thead>
              <tbody>${metricsRows}</tbody>
            </table>
          </div>
        </div>
      </div>`;

    document.getElementById("srBack").addEventListener("click", () => this.showList());
    document.getElementById("srDetailExport").addEventListener("click", () => {
      window.location.href = "/api/surveys/export";
    });

    this.renderDetailCharts(s);
  },

  renderDetailCharts(s) {
    ["resp", "oon"].forEach((k) => {
      if (this.charts[k]) { this.charts[k].destroy(); this.charts[k] = null; }
    });

    this.charts.resp = new Chart(document.getElementById("srRespChart"), {
      type: "bar",
      data: {
        labels: ["1 — Yes", "2 — No"],
        datasets: [{
          data: [s.yes_count, s.no_count],
          backgroundColor: ["#0065cf", "#ea2126"],
          borderRadius: 8,
          barPercentage: 0.5,
          categoryPercentage: 0.6,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (c) => ` ${c.parsed.y} responses` } },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: "#606a78", font: { size: 12, weight: "600" } } },
          y: { beginAtZero: true, grid: { color: "#eef2f6" }, ticks: { color: "#94a3b8", font: { size: 11 } } },
        },
      },
    });

    this.charts.oon = new Chart(document.getElementById("srOONChart"), {
      type: "doughnut",
      data: {
        labels: ["No Answer", "Busy", "Declined", "Failed"],
        datasets: [{
          data: [s.no_answer, s.busy, s.declined, s.failed],
          backgroundColor: ["#eb9500", "#0092d2", "#f4428d", "#ea2126"],
          borderWidth: 3,
          borderColor: "#fff",
          hoverOffset: 6,
        }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: "62%",
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: "circle", padding: 12, font: { size: 11.5 }, color: "#606a78" } },
          tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed}` } },
        },
      },
    });
  },
};

function initSurveyReports() {
  const wrap = document.getElementById("srSearchWrap");
  if (wrap && !wrap.querySelector("svg")) wrap.insertAdjacentHTML("afterbegin", icon("search"));
  document.getElementById("srSearch").addEventListener("input", () => SurveyReports.applyFilters());
  document.getElementById("srFilterTheme").addEventListener("change", () => SurveyReports.applyFilters());
  document.getElementById("srExport").addEventListener("click", () => {
    window.location.href = "/api/surveys/export";
  });
}

window.PAGE_INIT = window.PAGE_INIT || {};
window.PAGE_INIT["m-survey-reports"] = async () => {
  initSurveyReports();
  await SurveyReports.load();
};
