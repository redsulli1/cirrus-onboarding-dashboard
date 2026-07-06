(function () {
  const data = window.CIRRUS_ONBOARDING_DATA;
  const defaultDoorway = data.properties
    .map((property) => property.doorway || {})
    .find((doorway) => doorway.contactButton || doorway.schedulingButton) || {};
  const defaultContactButton = defaultDoorway.contactButton || '<button onclick="event.preventDefault(); knockDoorway.openContact();">Contact Us!</button>';
  const defaultSchedulingButton = defaultDoorway.schedulingButton || '<button onclick="event.preventDefault(); knockDoorway.openScheduling();">Book tour</button>';
  const trackerStorageKey = "cirrus-onboarding-tracker-v1";
  const checklistItems = [
    { id: "confirm-community", label: "Confirm prospect destination number is correct" },
    { id: "install-doorway", label: "Confirm prospect destination number is correct" },
    { id: "add-buttons", label: "Confirm property website url is correct" },
    { id: "apply-tracking", label: "Add Knock Bot script to property website" },
    { id: "verify-phone-email", label: "Add Contact and Scheduling buttons" },
    { id: "test-lead-flow", label: "Send tracking to advertising partners to implement" },
    { id: "customer-signoff", label: "Customer signoff as completed" }
  ];

  const state = {
    propertyIndex: 0,
    propertySearch: "",
    sourceSearch: "",
    statusSearch: "",
    activeTab: "onboarding",
    tracker: loadTracker()
  };

  const els = {
    propertySearch: document.querySelector("#propertySearch"),
    propertySelect: document.querySelector("#propertySelect"),
    propertyCount: document.querySelector("#propertyCount"),
    sourceRowCount: document.querySelector("#sourceRowCount"),
    refreshedDate: document.querySelector("#refreshedDate"),
    propertyName: document.querySelector("#propertyName"),
    communityId: document.querySelector("#communityId"),
    prospectDestination: document.querySelector("#prospectDestination"),
    residentDestination: document.querySelector("#residentDestination"),
    propertyWebsiteUrl: document.querySelector("#propertyWebsiteUrl"),
    sourceCount: document.querySelector("#sourceCount"),
    headSnippet: document.querySelector("#headSnippet"),
    contactButton: document.querySelector("#contactButton"),
    schedulingButton: document.querySelector("#schedulingButton"),
    sourceRows: document.querySelector("#sourceRows"),
    sourceSearch: document.querySelector("#sourceSearch"),
    portfolioProgress: document.querySelector("#portfolioProgress"),
    checklistItems: document.querySelector("#checklistItems"),
    completedBy: document.querySelector("#completedBy"),
    completedDate: document.querySelector("#completedDate"),
    markComplete: document.querySelector("#markComplete"),
    propertyStatus: document.querySelector("#propertyStatus"),
    checklistProgress: document.querySelector("#checklistProgress"),
    statusCompletedDate: document.querySelector("#statusCompletedDate"),
    statusCompletedBy: document.querySelector("#statusCompletedBy"),
    statusSearch: document.querySelector("#statusSearch"),
    statusRows: document.querySelector("#statusRows"),
    exportProgress: document.querySelector("#exportProgress"),
    importProgress: document.querySelector("#importProgress"),
    copyPacket: document.querySelector("#copyPacket"),
    tabButtons: document.querySelectorAll("[data-tab]"),
    onboardingPanel: document.querySelector("#onboardingPanel"),
    checklistPanel: document.querySelector("#checklistPanel"),
    toast: document.querySelector("#toast")
  };

  function currentProperty() {
    return data.properties[state.propertyIndex] || data.properties[0];
  }

  function propertyKey(property) {
    return property.communityId || property.property;
  }

  function blankRecord() {
    return {
      checked: {},
      completedDate: "",
      completedBy: ""
    };
  }

  function loadTracker() {
    try {
      const saved = window.localStorage.getItem(trackerStorageKey);
      return saved ? JSON.parse(saved) : {};
    } catch (error) {
      return {};
    }
  }

  function saveTracker() {
    try {
      window.localStorage.setItem(trackerStorageKey, JSON.stringify(state.tracker));
    } catch (error) {
      showToast("Progress could not be saved in this browser");
    }
  }

  function trackerRecord(property) {
    const key = propertyKey(property);
    if (!state.tracker[key]) state.tracker[key] = blankRecord();
    if (!state.tracker[key].checked) state.tracker[key].checked = {};
    return state.tracker[key];
  }

  function checkedCount(record) {
    return checklistItems.filter((item) => record.checked[item.id]).length;
  }

  function statusFor(record) {
    const complete = checkedCount(record) === checklistItems.length && record.completedDate && record.completedBy;
    if (complete) return "Complete";
    if (checkedCount(record) || record.completedDate || record.completedBy) return "In Progress";
    return "Not Started";
  }

  function todayISO() {
    return new Date().toISOString().slice(0, 10);
  }

  function normalize(value) {
    return String(value || "").toLowerCase();
  }

  function filteredProperties() {
    const term = normalize(state.propertySearch);
    return data.properties.filter((property) => normalize(property.property).includes(term));
  }

  function filteredSources(property) {
    const term = normalize(state.sourceSearch);
    return property.sources.filter((source) => {
      const matchesTerm = [
        source.source,
        source.email,
        source.phone,
        source.trackingLink
      ].some((value) => normalize(value).includes(term));

      return matchesTerm;
    });
  }

  function renderProperties() {
    const properties = filteredProperties();
    els.propertySelect.innerHTML = "";

    properties.forEach((property) => {
      const option = document.createElement("option");
      option.value = String(data.properties.indexOf(property));
      option.textContent = property.property;
      option.selected = Number(option.value) === state.propertyIndex;
      els.propertySelect.appendChild(option);
    });

    if (!properties.length) {
      const option = document.createElement("option");
      option.textContent = "No matches";
      option.disabled = true;
      els.propertySelect.appendChild(option);
    }
  }

  function textOrDash(value) {
    return value || "-";
  }

  function linkCell(url) {
    if (!url) return '<span class="muted">Missing</span>';
    return `<a href="${escapeAttr(url)}" target="_blank" rel="noopener">${escapeHtml(url)}</a>`;
  }

  function propertyWebsiteUrl(property) {
    const trackingUrl = (property.sources.find((source) => source.trackingLink) || {}).trackingLink;
    if (!trackingUrl) return "";

    try {
      const url = new URL(trackingUrl);
      url.searchParams.delete("utm_knock");
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch (error) {
      return trackingUrl.replace(/[?&]utm_knock=[^&#]*/i, "").replace(/[?&]$/, "");
    }
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/`/g, "&#096;");
  }

  function renderDashboard() {
    const property = currentProperty();
    const doorway = property.doorway || {};
    const sources = filteredSources(property);

    els.propertyName.textContent = property.property;
    els.communityId.textContent = textOrDash(property.communityId || doorway.communityId);
    els.prospectDestination.textContent = textOrDash(property.prospectDestination);
    els.residentDestination.textContent = textOrDash(property.residentDestination);
    els.propertyWebsiteUrl.textContent = textOrDash(propertyWebsiteUrl(property));
    els.sourceCount.textContent = property.sources.length;
    els.headSnippet.textContent = textOrDash(doorway.headSnippet);
    els.contactButton.textContent = textOrDash(defaultContactButton);
    els.schedulingButton.textContent = textOrDash(defaultSchedulingButton);

    els.sourceRows.innerHTML = sources.map((source) => `
      <tr>
        <td><strong>${escapeHtml(source.source)}</strong></td>
        <td>${escapeHtml(textOrDash(source.email))}</td>
        <td>${escapeHtml(textOrDash(source.phone))}</td>
        <td>${linkCell(source.trackingLink)}</td>
      </tr>
    `).join("");

    if (!sources.length) {
      els.sourceRows.innerHTML = '<tr><td colspan="4" class="muted">No source rows match this view.</td></tr>';
    }

    renderTracker(property);
    renderStatusRows();
    renderPortfolioProgress();
  }

  function renderTracker(property) {
    const record = trackerRecord(property);
    const completeCount = checkedCount(record);

    els.checklistItems.innerHTML = checklistItems.map((item) => `
      <label class="checklist-item">
        <input type="checkbox" data-checklist-id="${escapeAttr(item.id)}" ${record.checked[item.id] ? "checked" : ""}>
        <span>${escapeHtml(item.label)}</span>
      </label>
    `).join("");

    els.completedBy.value = record.completedBy || "";
    els.completedDate.value = record.completedDate || "";
    els.propertyStatus.textContent = statusFor(record);
    els.propertyStatus.className = `status-pill ${statusFor(record).toLowerCase().replace(" ", "-")}`;
    els.checklistProgress.textContent = `${completeCount} / ${checklistItems.length}`;
    els.statusCompletedDate.textContent = record.completedDate || "-";
    els.statusCompletedBy.textContent = record.completedBy || "-";
  }

  function renderPortfolioProgress() {
    const completeTotal = data.properties.filter((property) => statusFor(trackerRecord(property)) === "Complete").length;
    els.portfolioProgress.textContent = `${completeTotal} / ${data.properties.length}`;
  }

  function renderStatusRows() {
    const term = normalize(state.statusSearch);
    const properties = data.properties.filter((property) => normalize(property.property).includes(term));

    els.statusRows.innerHTML = properties.map((property) => {
      const record = trackerRecord(property);
      const status = statusFor(record);
      return `
        <tr>
          <td><button class="link-button" type="button" data-property-index="${data.properties.indexOf(property)}">${escapeHtml(property.property)}</button></td>
          <td><span class="status-pill ${status.toLowerCase().replace(" ", "-")}">${escapeHtml(status)}</span></td>
          <td>${checkedCount(record)} / ${checklistItems.length}</td>
          <td>${escapeHtml(record.completedDate || "-")}</td>
          <td>${escapeHtml(record.completedBy || "-")}</td>
        </tr>
      `;
    }).join("");

    if (!properties.length) {
      els.statusRows.innerHTML = '<tr><td colspan="5" class="muted">No properties match this view.</td></tr>';
    }
  }

  function updateCurrentTracker(updates) {
    const record = trackerRecord(currentProperty());
    Object.assign(record, updates);
    saveTracker();
    renderDashboard();
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    els.tabButtons.forEach((button) => {
      button.classList.toggle("is-active", button.dataset.tab === tabName);
    });
    els.onboardingPanel.classList.toggle("is-active", tabName === "onboarding");
    els.checklistPanel.classList.toggle("is-active", tabName === "checklist");
  }

  function getCopyText(targetId) {
    const property = currentProperty();
    const doorway = property.doorway || {};
    const map = {
      communityId: property.communityId || doorway.communityId,
      prospectDestination: property.prospectDestination,
      residentDestination: property.residentDestination,
      propertyWebsiteUrl: propertyWebsiteUrl(property),
      headSnippet: doorway.headSnippet,
      contactButton: defaultContactButton,
      schedulingButton: defaultSchedulingButton
    };
    return map[targetId] || "";
  }

  function implementationPacket() {
    const property = currentProperty();
    const doorway = property.doorway || {};
    const record = trackerRecord(property);
    const sourceLines = property.sources.map((source) => [
      source.source,
      source.email,
      source.phone,
      source.trackingLink
    ].join(" | "));

    return [
      `Property: ${property.property}`,
      `Community ID: ${property.communityId || doorway.communityId || ""}`,
      `Prospect Destination: ${property.prospectDestination || ""}`,
      `Resident Destination: ${property.residentDestination || ""}`,
      `Property Website URL: ${propertyWebsiteUrl(property) || ""}`,
      `Implementation Status: ${statusFor(record)}`,
      `Checklist: ${checkedCount(record)} / ${checklistItems.length}`,
      `Completed Date: ${record.completedDate || ""}`,
      `Completed By: ${record.completedBy || ""}`,
      "",
      "Doorway head snippet:",
      doorway.headSnippet || "",
      "",
      "Contact button:",
      defaultContactButton,
      "",
      "Scheduling button:",
      defaultSchedulingButton,
      "",
      "Sources:",
      "Source | Email | Phone | Knock Tracking URL",
      ...sourceLines
    ].join("\n");
  }

  async function copyText(text, label) {
    if (!text) {
      showToast("Nothing to copy");
      return;
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} copied`);
    } catch (error) {
      const temp = document.createElement("textarea");
      temp.value = text;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      temp.remove();
      showToast(`${label} copied`);
    }
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    window.clearTimeout(showToast.timeout);
    showToast.timeout = window.setTimeout(() => els.toast.classList.remove("is-visible"), 1800);
  }

  function exportTracker() {
    const payload = {
      customer: data.customer,
      exportedAt: new Date().toISOString(),
      checklistItems,
      tracker: state.tracker
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cirrus-onboarding-tracker.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Tracker exported");
  }

  function importTracker(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      try {
        const payload = JSON.parse(String(reader.result || "{}"));
        state.tracker = payload.tracker || payload;
        saveTracker();
        renderDashboard();
        showToast("Tracker imported");
      } catch (error) {
        showToast("Import failed");
      }
    });
    reader.readAsText(file);
  }

  function init() {
    els.propertyCount.textContent = data.propertyCount;
    els.sourceRowCount.textContent = data.sourceRowCount.toLocaleString();
    els.refreshedDate.textContent = data.refreshed || "-";

    els.propertySearch.addEventListener("input", (event) => {
      state.propertySearch = event.target.value;
      renderProperties();
    });

    els.propertySelect.addEventListener("change", (event) => {
      state.propertyIndex = Number(event.target.value);
      renderProperties();
      renderDashboard();
    });

    els.sourceSearch.addEventListener("input", (event) => {
      state.sourceSearch = event.target.value;
      renderDashboard();
    });

    els.statusSearch.addEventListener("input", (event) => {
      state.statusSearch = event.target.value;
      renderStatusRows();
    });

    els.checklistItems.addEventListener("change", (event) => {
      const checkbox = event.target.closest("[data-checklist-id]");
      if (!checkbox) return;
      const record = trackerRecord(currentProperty());
      record.checked[checkbox.dataset.checklistId] = checkbox.checked;
      saveTracker();
      renderDashboard();
    });

    els.completedBy.addEventListener("change", (event) => {
      updateCurrentTracker({ completedBy: event.target.value.trim() });
    });

    els.completedDate.addEventListener("change", (event) => {
      updateCurrentTracker({ completedDate: event.target.value });
    });

    els.markComplete.addEventListener("click", () => {
      const record = trackerRecord(currentProperty());
      const completedBy = els.completedBy.value.trim() || record.completedBy;
      if (!completedBy) {
        showToast("Add completed by first");
        return;
      }
      checklistItems.forEach((item) => {
        record.checked[item.id] = true;
      });
      record.completedDate = els.completedDate.value || todayISO();
      record.completedBy = completedBy;
      saveTracker();
      renderDashboard();
      showToast("Property marked complete");
    });

    els.statusRows.addEventListener("click", (event) => {
      const button = event.target.closest("[data-property-index]");
      if (!button) return;
      state.propertyIndex = Number(button.dataset.propertyIndex);
      state.propertySearch = "";
      els.propertySearch.value = "";
      renderProperties();
      renderDashboard();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    els.tabButtons.forEach((button) => {
      button.addEventListener("click", () => switchTab(button.dataset.tab));
    });

    document.querySelectorAll("[data-copy-target]").forEach((button) => {
      button.addEventListener("click", () => {
        const targetId = button.dataset.copyTarget;
        copyText(getCopyText(targetId), button.textContent.trim() || "Value");
      });
    });

    els.copyPacket.addEventListener("click", () => copyText(implementationPacket(), "Implementation packet"));
    els.exportProgress.addEventListener("click", exportTracker);
    els.importProgress.addEventListener("change", (event) => {
      importTracker(event.target.files[0]);
      event.target.value = "";
    });

    renderProperties();
    renderDashboard();
  }

  init();
}());
