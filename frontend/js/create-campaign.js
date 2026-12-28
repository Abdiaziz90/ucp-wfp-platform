/* UCP WFP - Create Campaign form */

const CreateCampaign = {
  files: { audience: null, voice: null },

  async init() {
    await this.loadOptions();
    this.bindSchedule();
    this.bindInterface();
    this.bindDropzones();
    this.bindActions();
    this.setSchedule("now");
    this.toggleVoice();
  },

  async loadOptions() {
    const opts = await API.get("/api/campaigns/options");
    fillSelect("department", opts.departments, "Select department");
    fillSelect("interfaceType", opts.interfaces, null, true);
    fillSelect("senderId", opts.sender_ids, "Select sender ID", true);
    fillSelect("primaryUnit", opts.charging_units, "Select primary unit", true);
    fillSelect("secondaryUnit", opts.charging_units, "Select secondary unit", true);
    fillSelect("language", opts.languages, null, true);
    document.getElementById("language").value = "English";
    document.getElementById("retryCount").value = opts.retry_default;
  },

  setSchedule(mode) {
    document.getElementById("scheduleType").value = mode;
    document.querySelectorAll("#scheduleCards .radio-card").forEach((c) => {
      c.classList.toggle("selected", c.dataset.mode === mode);
    });
    document.getElementById("scheduleLaterFields").style.display = mode === "later" ? "block" : "none";
  },

  bindSchedule() {
    document.querySelectorAll("#scheduleCards .radio-card").forEach((card) => {
      card.addEventListener("click", () => this.setSchedule(card.dataset.mode));
    });
  },

  bindInterface() {
    const sel = document.getElementById("interfaceType");
    sel.addEventListener("change", () => this.toggleVoice());
  },

  toggleVoice() {
    const iface = document.getElementById("interfaceType").value;
    document.getElementById("voiceBlock").style.display = iface === "OBD" ? "block" : "none";
    document.getElementById("smsBlock").style.display = iface === "SMS" ? "block" : "none";
  },

  bindDropzones() {
    this.dropzone("audienceZone", "audienceInput", "audienceFile", "audience");
    this.dropzone("voiceZone", "voiceInput", "voiceFile", "voice");
  },

  dropzone(zoneId, inputId, labelId, key) {
    const zone = document.getElementById(zoneId);
    const input = document.getElementById(inputId);
    zone.addEventListener("click", () => input.click());
    ["dragenter", "dragover"].forEach((ev) =>
      zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("dragover"); })
    );
    ["dragleave", "drop"].forEach((ev) =>
      zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.remove("dragover"); })
    );
    zone.addEventListener("drop", (e) => {
      if (e.dataTransfer.files.length) { input.files = e.dataTransfer.files; this.setFile(key, input.files[0], labelId); }
    });
    input.addEventListener("change", () => {
      if (input.files.length) this.setFile(key, input.files[0], labelId);
    });
  },

  setFile(key, file, labelId) {
    this.files[key] = file;
    const el = document.getElementById(labelId);
    el.innerHTML = `${icon("check")} ${file.name} · ${(file.size / 1024).toFixed(1)} KB`;
    el.classList.add("show");
  },

  bindActions() {
    document.getElementById("saveDraft").addEventListener("click", () => this.submit(true));
    document.getElementById("launchBtn").addEventListener("click", () => this.submit(false));
    document.getElementById("downloadSample").addEventListener("click", () => {
      window.location.href = "/api/campaigns/sample-audience";
    });
  },

  validate() {
    const required = [
      ["campaignName", "Campaign name is required"],
      ["department", "Department is required"],
      ["senderId", "Sender ID is required"],
    ];
    for (const [id, msg] of required) {
      const el = document.getElementById(id);
      if (!el.value.trim()) { toast(msg, "error", "Validation"); el.focus(); return false; }
    }
    const iface = document.getElementById("interfaceType").value;
    if (iface === "SMS" && !document.getElementById("messageText").value.trim()) {
      toast("SMS campaigns require message text", "error", "Validation");
      return false;
    }
    if (document.getElementById("scheduleType").value === "later") {
      const dt = document.getElementById("scheduledTime").value;
      if (!dt) { toast("Pick a date and time for scheduled campaigns", "error", "Validation"); return false; }
    }
    return true;
  },

  async submit(asDraft) {
    if (!this.validate()) return;
    const iface = document.getElementById("interfaceType").value;
    if (!asDraft && !this.files.audience) {
      toast("Upload an audience file (.xlsx or .csv) before launching", "warning", "Audience required");
      return;
    }
    if (!asDraft && iface === "OBD" && !this.files.voice) {
      toast("Upload a voice recording for OBD campaigns", "warning", "Voice required");
      return;
    }

    const form = new FormData();
    form.append("name", document.getElementById("campaignName").value.trim());
    form.append("department", document.getElementById("department").value);
    form.append("interface_type", iface);
    form.append("sender_id", document.getElementById("senderId").value);
    form.append("primary_charging_unit", document.getElementById("primaryUnit").value);
    form.append("secondary_charging_unit", document.getElementById("secondaryUnit").value);
    form.append("location", document.getElementById("targetLocation").value.trim());
    form.append("message_text", document.getElementById("messageText").value.trim());
    form.append("schedule_type", document.getElementById("scheduleType").value);
    form.append("retry_count", document.getElementById("retryCount").value || "3");
    form.append("language", document.getElementById("language").value);
    form.append("save_as_draft", asDraft ? "true" : "false");
    const sched = document.getElementById("scheduledTime").value;
    if (sched) form.append("scheduled_time", sched);
    if (this.files.audience) form.append("audience_file", this.files.audience);
    if (this.files.voice) form.append("voice_file", this.files.voice);

    const btn = asDraft ? document.getElementById("saveDraft") : document.getElementById("launchBtn");
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = "Processing...";
    try {
      const res = await API.post("/api/campaigns/launch", form);
      toast(`Campaign "${res.name}" ${asDraft ? "saved as draft" : `launched (${res.audience_size} recipients)`}`, "success", asDraft ? "Draft saved" : "Campaign launched");
      setTimeout(() => { location.hash = "#campaigns"; }, 900);
      this.reset();
    } catch (e) {
      toast(e.message, "error", "Failed");
    } finally {
      btn.disabled = false;
      btn.innerHTML = original;
    }
  },

  reset() {
    this.files = { audience: null, voice: null };
    ["campaignName", "targetLocation", "messageText", "scheduledTime"].forEach((id) => { const el = document.getElementById(id); if (el) el.value = ""; });
    ["audienceFile", "voiceFile"].forEach((id) => {
      const label = id === "audienceFile" ? "audienceFile" : "voiceFile";
      document.getElementById(label).classList.remove("show");
    });
    document.getElementById("audienceInput").value = "";
    document.getElementById("voiceInput").value = "";
    this.setSchedule("now");
  },
};

window.PAGE_INIT = window.PAGE_INIT || {};
window.PAGE_INIT["create-campaign"] = () => CreateCampaign.init();
