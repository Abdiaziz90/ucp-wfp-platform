/* UCP WFP - M-Survey / Create Survey form */

const Survey = {
  files: { audience: null, voice: null },

  async init() {
    await this.loadOptions();
    this.bindSchedule();
    this.bindDropzones();
    this.bindActions();
    this.setSchedule("now");
  },

  async loadOptions() {
    const opts = await API.get("/api/campaigns/options");
    fillSelect("surveyDepartment", opts.departments, "Select department");
    fillSelect("surveyInterface", opts.interfaces, null, true);
    fillSelect("surveySender", opts.sender_ids, "Select sender ID", true);
    fillSelect("surveyPrimaryUnit", opts.charging_units, "Select primary unit", true);
    fillSelect("surveySecondaryUnit", opts.charging_units, "Select secondary unit", true);
    fillSelect("surveyLanguage", opts.languages, null, true);
    document.getElementById("surveyLanguage").value = "English";
    document.getElementById("surveyRetryCount").value = opts.retry_default;
  },

  setSchedule(mode) {
    document.getElementById("surveyScheduleType").value = mode;
    document.querySelectorAll("#surveyScheduleCards .radio-card").forEach((c) => {
      c.classList.toggle("selected", c.dataset.mode === mode);
    });
    document.getElementById("surveyScheduleLaterFields").style.display = mode === "later" ? "block" : "none";
  },

  bindSchedule() {
    document.querySelectorAll("#surveyScheduleCards .radio-card").forEach((card) => {
      card.addEventListener("click", () => this.setSchedule(card.dataset.mode));
    });
  },

  bindDropzones() {
    this.dropzone("surveyAudienceZone", "surveyAudienceInput", "surveyAudienceFile", "audience");
    this.dropzone("surveyVoiceZone", "surveyVoiceInput", "surveyVoiceFile", "voice");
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
    document.getElementById("surveySubmit").addEventListener("click", () => this.submit());
    document.getElementById("surveyCancel").addEventListener("click", () => { location.hash = "#dashboard"; });
    document.getElementById("msClose").addEventListener("click", () => { location.hash = "#dashboard"; });
    document.getElementById("surveyDownloadSample").addEventListener("click", () => {
      window.location.href = "/api/campaigns/sample-audience";
    });
  },

  validate() {
    const required = [
      ["surveyName", "Survey name is required"],
      ["surveyDepartment", "Department is required"],
      ["surveySender", "Sender ID is required"],
    ];
    for (const [id, msg] of required) {
      const el = document.getElementById(id);
      if (!el.value.trim()) { toast(msg, "error", "Validation"); el.focus(); return false; }
    }
    if (document.getElementById("surveyScheduleType").value === "later") {
      const dt = document.getElementById("surveyScheduledTime").value;
      if (!dt) { toast("Pick a date and time for scheduled surveys", "error", "Validation"); return false; }
    }
    return true;
  },

  async submit() {
    if (!this.validate()) return;
    if (!this.files.audience) {
      toast("Upload an audience file (.xlsx or .csv) before submitting", "warning", "Audience required");
      return;
    }

    const form = new FormData();
    form.append("name", document.getElementById("surveyName").value.trim());
    form.append("department", document.getElementById("surveyDepartment").value);
    form.append("interface_type", document.getElementById("surveyInterface").value);
    form.append("sender_id", document.getElementById("surveySender").value);
    form.append("primary_charging_unit", document.getElementById("surveyPrimaryUnit").value);
    form.append("secondary_charging_unit", document.getElementById("surveySecondaryUnit").value);
    form.append("location", document.getElementById("surveyLocation").value.trim());
    form.append("schedule_type", document.getElementById("surveyScheduleType").value);
    form.append("retry_count", document.getElementById("surveyRetryCount").value || "3");
    form.append("language", document.getElementById("surveyLanguage").value);
    form.append("save_as_draft", "false");
    const sched = document.getElementById("surveyScheduledTime").value;
    if (sched) form.append("scheduled_time", sched);
    if (this.files.audience) form.append("audience_file", this.files.audience);
    if (this.files.voice) form.append("voice_file", this.files.voice);

    const btn = document.getElementById("surveySubmit");
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = "Submitting...";
    try {
      const res = await API.post("/api/campaigns/launch", form);
      toast(`Survey "${res.name}" submitted (${res.audience_size} recipients)`, "success", "Survey submitted");
      setTimeout(() => { location.hash = "#m-survey-reports"; }, 900);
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
    ["surveyName", "surveyLocation", "surveyScheduledTime"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    ["surveyAudienceFile", "surveyVoiceFile"].forEach((id) => {
      document.getElementById(id).classList.remove("show");
    });
    document.getElementById("surveyAudienceInput").value = "";
    document.getElementById("surveyVoiceInput").value = "";
    this.setSchedule("now");
  },
};

window.PAGE_INIT = window.PAGE_INIT || {};
window.PAGE_INIT["m-survey"] = () => Survey.init();
