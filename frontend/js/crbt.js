/* UCP WFP - CRBT campaigns (registered campaigns table + register modal) */

const CRBT_KNOWN_CATEGORIES = ["cash", "nutrition", "drought", "livestock", "drr", "health"];

const Crbt = {
  rows: [],
  toneFile: null,
  audienceFile: null,

  categoryPill(category) {
    const key = String(category || "").toLowerCase().replace(/[^a-z]/g, "");
    if (CRBT_KNOWN_CATEGORIES.includes(key)) {
      return `<span class="theme-pill ${key}">${category}</span>`;
    }
    return `<span class="chan-badge">${category || "—"}</span>`;
  },

  statusPill(status) {
    const cls = status === "Active" ? "active" : "paused";
    const ic = status === "Active" ? icon("check") : icon("pause");
    return `<span class="status-pill ${cls}">${ic} ${status}</span>`;
  },

  async load() {
    const [summary, rows] = await Promise.all([
      API.get("/api/crbt/summary"),
      API.get("/api/crbt"),
    ]);
    this.rows = rows;
    this.renderKpis(summary);
    this.renderTable(rows);
  },

  renderKpis(s) {
    const cards = [
      { label: "Campaigns", value: fmt.number(s.campaigns), color: "#0065cf" },
      { label: "Active", value: fmt.number(s.active), color: "#04ab62" },
      { label: "Subscribers", value: fmt.number(s.subscribers), color: "#8755e6" },
      { label: "Failed", value: fmt.number(s.failed), color: "#ea2126" },
    ];
    document.getElementById("crbtKpis").innerHTML = cards.map((c) => `
      <div class="card stat-kpi">
        <span class="sk-bar" style="background:${c.color}"></span>
        <div class="sk-label">${c.label}</div>
        <div class="sk-value" style="color:${c.color}">${c.value}</div>
      </div>`).join("");
  },

  renderTable(rows) {
    const body = document.getElementById("crbtTableBody");
    if (!rows.length) {
      body.innerHTML = `<tr><td colspan="12"><div class="empty-state">${icon("signal")}<h4>No CRBT campaigns</h4><p>Register your first campaign to get started.</p></div></td></tr>`;
      return;
    }
    body.innerHTML = rows.map((c) => {
      const paused = c.status !== "Active";
      const toggle = paused
        ? `<button class="icon-action success" data-action="toggle" data-id="${c.id}" title="Resume">${icon("play")}</button>`
        : `<button class="icon-action" data-action="toggle" data-id="${c.id}" title="Pause">${icon("pause")}</button>`;
      return `
      <tr>
        <td><b>${c.code}</b></td>
        <td><b>${c.name}</b></td>
        <td>${this.categoryPill(c.category)}</td>
        <td class="mono">${c.tone_file || "—"}</td>
        <td>${c.telco}</td>
        <td>${fmt.number(c.audience)}</td>
        <td style="color:#04ab62;font-weight:600">${fmt.number(c.active_users)}</td>
        <td style="color:#ea2126;font-weight:600">${fmt.number(c.failed)}</td>
        <td>
          <span class="mini-progress">
            <span class="mp-track"><span class="mp-fill" style="width:${c.success_rate}%"></span></span>
            <span>${c.success_rate}%</span>
          </span>
        </td>
        <td>${fmt.date(c.activated)}</td>
        <td>${this.statusPill(c.status)}</td>
        <td>
          <span class="row-actions">
            ${toggle}
            <button class="icon-action danger" data-action="delete" data-id="${c.id}" title="Delete">${icon("trash")}</button>
          </span>
        </td>
      </tr>`;
    }).join("");

    body.querySelectorAll("[data-action]").forEach((btn) =>
      btn.addEventListener("click", () => this.handleAction(btn.dataset.action, Number(btn.dataset.id)))
    );
  },

  async handleAction(action, id) {
    try {
      if (action === "toggle") {
        const c = await API.request(`/api/crbt/${id}/status`, { method: "PATCH", body: JSON.stringify({}) });
        toast(`${c.name} is now ${c.status}`, "success", "CRBT");
      } else if (action === "delete") {
        await API.del(`/api/crbt/${id}`);
        toast("CRBT campaign deleted", "success", "CRBT");
      }
      await this.load();
    } catch (e) {
      toast(e.message, "error", "CRBT");
    }
  },

  /* ---------------- Register modal ---------------- */
  openModal() {
    this.toneFile = null;
    this.audienceFile = null;
    document.getElementById("crbtToneFile").className = "dz-file";
    document.getElementById("crbtAudienceFile").className = "dz-file";
    document.getElementById("crbtForm").reset();
    this.prefillDates();
    document.getElementById("crbtModal").classList.add("show");
    document.body.style.overflow = "hidden";
  },

  closeModal() {
    document.getElementById("crbtModal").classList.remove("show");
    document.body.style.overflow = "";
  },

  prefillDates() {
    const now = new Date();
    const end = new Date(now.getTime() + 90 * 864e5);
    document.getElementById("crbtStart").value = this.toLocalInput(now);
    document.getElementById("crbtEnd").value = this.toLocalInput(end);
  },

  toLocalInput(d) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  },

  bindDropzone(zoneId, inputId, fileId, key) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    const label = document.getElementById(fileId);
    const set = (name) => {
      this[key] = name;
      label.className = "dz-file show";
      label.innerHTML = `${icon("check")} ${name}`;
    };
    zone.addEventListener("click", () => input.click());
    input.addEventListener("change", () => { if (input.files[0]) set(input.files[0].name); });
    ["dragover", "dragenter"].forEach((ev) =>
      zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("dragover"); })
    );
    ["dragleave", "drop"].forEach((ev) =>
      zone.addEventListener(ev, () => zone.classList.remove("dragover"))
    );
    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      if (e.dataTransfer.files[0]) set(e.dataTransfer.files[0].name);
    });
  },

  async submit() {
    const name = document.getElementById("crbtName").value.trim();
    const category = document.getElementById("crbtCategory").value.trim();
    if (!name) { toast("Enter a campaign name", "error", "CRBT"); return; }
    if (!category) { toast("Enter a category", "error", "CRBT"); return; }
    const payload = {
      name,
      category,
      telco: document.getElementById("crbtTelco").value,
      tone_file: this.toneFile,
      start_at: document.getElementById("crbtStart").value || null,
      end_at: document.getElementById("crbtEnd").value || null,
    };
    try {
      const c = await API.post("/api/crbt", payload);
      toast(`${c.code} · ${c.name} registered`, "success", "CRBT");
      this.closeModal();
      await this.load();
    } catch (e) {
      toast(e.message, "error", "CRBT");
    }
  },
};

function initCrbt() {
  document.getElementById("crbtRegister").addEventListener("click", () => Crbt.openModal());
  document.getElementById("crbtModalClose").addEventListener("click", () => Crbt.closeModal());
  document.getElementById("crbtCancel").addEventListener("click", () => Crbt.closeModal());
  document.getElementById("crbtSubmit").addEventListener("click", () => Crbt.submit());
  document.getElementById("crbtExport").addEventListener("click", () => {
    window.location.href = "/api/reports/export";
  });
  const backdrop = document.getElementById("crbtModal");
  backdrop.addEventListener("click", (e) => { if (e.target === backdrop) Crbt.closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") Crbt.closeModal(); });
  Crbt.bindDropzone("crbtToneZone", "crbtToneInput", "crbtToneFile", "toneFile");
  Crbt.bindDropzone("crbtAudienceZone", "crbtAudienceInput", "crbtAudienceFile", "audienceFile");
}

window.PAGE_INIT = window.PAGE_INIT || {};
window.PAGE_INIT["crbt"] = async () => {
  initCrbt();
  await Crbt.load();
};
