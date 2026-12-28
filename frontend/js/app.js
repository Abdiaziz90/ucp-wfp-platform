/* UCP WFP - shared layout, router and API helpers */

const API = {
  async request(path, options = {}) {
    const res = await fetch(path, {
      headers: options.body instanceof FormData ? {} : { "Content-Type": "application/json" },
      ...options,
    });
    if (!res.ok) {
      let detail = res.statusText;
      try { detail = (await res.json()).detail || detail; } catch (_) {}
      throw new Error(detail);
    }
    if (res.status === 204) return null;
    const ct = res.headers.get("content-type") || "";
    return ct.includes("application/json") ? res.json() : res.text();
  },
  get: (p) => API.request(p),
  post: (p, body) => API.request(p, { method: "POST", body: body instanceof FormData ? body : JSON.stringify(body || {}) }),
  put: (p, body) => API.request(p, { method: "PUT", body: JSON.stringify(body || {}) }),
  del: (p) => API.request(p, { method: "DELETE" }),
};

const I = {
  dashboard: '<path d="M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  survey: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  crbt: '<circle cx="12" cy="12" r="9"/><path d="M9 9h.01M15 9h.01M9 15c.5 1 1.5 1.5 3 1.5s2.5-.5 3-1.5"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  sim: '<rect x="6" y="2" width="12" height="20" rx="2"/><rect x="9" y="5" width="6" height="5" rx="1"/>',
  report: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  plug: '<path d="M9 2v6M15 2v6M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>',
  headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14a2 2 0 0 1 2 2v2a2 2 0 0 1-4 0v-2a2 2 0 0 1 2-2Zm16 0a2 2 0 0 1 2 2v2a2 2 0 0 1-4 0v-2a2 2 0 0 1 2-2Z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 0 1-4 0v-.1A1.7 1.7 0 0 0 8 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H2a2 2 0 0 1 0-4h.1A1.7 1.7 0 0 0 3.6 8a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H8a1.7 1.7 0 0 0 1-1.5V2a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V8a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  phoneCheck: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2Z"/><path d="m15 5 2 2 3-3"/>',
  phoneMiss: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.5 2.1L8 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2Z"/><path d="m16 3 5 5M21 3l-5 5"/>',
  xCircle: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>',
  megaphone: '<path d="m3 11 15-6v14L3 13v-2Z"/><path d="M11.6 16.8 10 22H7l-1.2-6"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  signal: '<path d="M2 20h.01M7 20v-4M12 20v-8M17 20V8M22 4v16"/>',
  thumbsUp: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
  thumbsDown: '<path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  play: '<path d="m6 3 14 9-14 9V3Z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 16v-4h4M21 8V4h-4"/>',
  slash: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  chevronRight: '<path d="m9 6 6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  filter: '<path d="M3 4h18l-7 8v6l-4 2v-8L3 4Z"/>',
};

function icon(name, cls = "") {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${I[name] || ""}</svg>`;
}

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "create-campaign", label: "Create Campaign", icon: "plus" },
  { id: "m-survey", label: "M-Survey", icon: "survey" },
  { id: "m-survey-reports", label: "M-Survey Reports", icon: "chart" },
  { id: "crbt", label: "CRBT", icon: "crbt" },
  { id: "verified-caller-id", label: "Verified Caller ID", icon: "phone" },
  { id: "bulk-email", label: "Bulk Email", icon: "mail" },
  { id: "esim-sim", label: "eSIM / SIM", icon: "sim" },
  { id: "reports", label: "Reports", icon: "report" },
  { id: "integrations", label: "Integrations", icon: "plug" },
  { id: "helpdesk", label: "Helpdesk 24/7", icon: "headset" },
  { id: "activity-logs", label: "Activity Logs", icon: "activity" },
  { id: "settings", label: "Settings", icon: "settings" },
];

function renderLayout() {
  const sidebar = document.getElementById("sidebar");
  sidebar.className = "sidebar";
  sidebar.innerHTML = `
    <div class="sidebar-brand">
      <div class="brand-logo">WFP</div>
      <div class="brand-text">
        <h1>UCP WFP</h1>
        <span>Unified Campaign Platform</span>
      </div>
    </div>
    <nav class="sidebar-nav">
      ${NAV.map((n) => `
        <a class="nav-item" data-nav="${n.id}" href="#${n.id}">
          ${icon(n.icon)}<span>${n.label}</span>
        </a>`).join("")}
    </nav>
    <div class="sidebar-footer">
      <div class="status-badge">
        <span class="status-dot"></span>
        <span>System Operational — All telecom interfaces healthy</span>
      </div>
      <div class="integrations-box">
        <span class="ib-label">Integrations:</span>
        <span class="ib-list">KoboCollect · RapidPro · ODK</span>
      </div>
    </div>`;

  const topbar = document.getElementById("topbar");
  topbar.className = "topbar";
  topbar.innerHTML = `
    <button class="menu-toggle icon-btn" id="menuToggle" aria-label="Menu">${icon("grid")}</button>
    <div class="search-box">
      ${icon("search")}
      <input id="globalSearch" type="text" placeholder="Search campaigns, numbers, IDs...">
    </div>
    <div class="topbar-actions">
      <div class="live-badge"><span class="live-dot"></span><span id="liveCount">Live · 320 records</span></div>
      <button class="icon-btn" id="notifBtn" aria-label="Notifications">${icon("bell")}<span class="badge" id="notifCount">3</span></button>
      <div class="avatar">AM</div>
    </div>`;

  document.getElementById("menuToggle").addEventListener("click", () => {
    sidebar.classList.toggle("open");
    document.getElementById("overlay").classList.toggle("show");
  });
  document.getElementById("overlay").addEventListener("click", () => {
    sidebar.classList.remove("open");
    document.getElementById("overlay").classList.remove("show");
  });
  sidebar.querySelectorAll("[data-nav]").forEach((el) =>
    el.addEventListener("click", () => {
      sidebar.classList.remove("open");
      document.getElementById("overlay").classList.remove("show");
    })
  );
  document.getElementById("notifBtn").addEventListener("click", () => {
    location.hash = "#activity-logs";
  });
  document.getElementById("globalSearch").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.value.trim()) {
      location.hash = "#reports";
      const input = document.querySelector("#reportsSearch");
      if (input) { input.value = e.target.value.trim(); input.dispatchEvent(new Event("input")); }
    }
  });
}

const loaded = new Set();
let currentRoute = null;

async function router() {
  const raw = (location.hash || "#dashboard").replace("#", "");
  const route = raw.split("?")[0];
  const sections = document.querySelectorAll(".page-section");
  let found = false;
  sections.forEach((s) => {
    const match = s.id === `section-${route}`;
    s.classList.toggle("active", match);
    if (match) found = true;
  });
  if (!found) {
    document.getElementById("section-dashboard")?.classList.add("active");
    route = "dashboard";
  }
  document.querySelectorAll(".nav-item").forEach((n) =>
    n.classList.toggle("active", n.dataset.nav === route)
  );
  currentRoute = route;
  window.scrollTo({ top: 0 });

  const init = window.PAGE_INIT && window.PAGE_INIT[route];
  if (init && !loaded.has(route)) {
    loaded.add(route);
    try { await init(); } catch (e) { toast(e.message, "error", "Failed to load"); }
  } else if (init && loaded.has(route) && window.PAGE_REFRESH && window.PAGE_REFRESH[route]) {
    try { await window.PAGE_REFRESH[route](); } catch (_) {}
  }
}

function toast(message, type = "info", title = "") {
  const wrap = document.getElementById("toastWrap");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<div class="t-title">${title || type.toUpperCase()}</div><div class="t-body">${message}</div>`;
  wrap.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .3s"; setTimeout(() => el.remove(), 300); }, 4200);
}

const fmt = {
  number: (n) => new Intl.NumberFormat("en-US").format(n ?? 0),
  pct: (n) => `${(n ?? 0).toFixed(1)}%`,
  date: (s) => s ? new Date(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "-",
  datetime: (s) => s ? new Date(s).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-",
  badge: (status) => {
    const key = String(status).toLowerCase().replace(/\s+/g, "-");
    return `<span class="badge ${key}">${status}</span>`;
  },
};

window.addEventListener("hashchange", router);
document.addEventListener("DOMContentLoaded", () => {
  renderLayout();
  router();
});
