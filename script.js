// ── calculateTermPeriod ───────────────────────────────────

const calculateTermPeriod = (date1String, date2String) => {
  const date1 = new Date(date1String);
  const date2 = new Date(date2String);
  if (isNaN(date1) || isNaN(date2)) return "Invalid date(s) provided.";
  let startDate = new Date(date1), endDate = new Date(date2);
  if (startDate > endDate) [startDate, endDate] = [endDate, startDate];
  const isEndOfMonth = endDate.getDate() === new Date(endDate.getFullYear(), endDate.getMonth() + 1, 0).getDate();
  if (startDate.getDate() === 1 && startDate.getMonth() === 0 && endDate.getMonth() === 1 && isEndOfMonth && startDate.getFullYear() === endDate.getFullYear()) return { months: 2, days: 0 };
  if (isEndOfMonth && startDate.getDate() === 1) {
    const monthsPassed = endDate.getMonth() - startDate.getMonth() + (endDate.getFullYear() - startDate.getFullYear()) * 12 + 1;
    return { months: monthsPassed, days: 0 };
  }
  const timeDiff = endDate - startDate;
  const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
  if (daysDiff >= 30 && daysDiff <= 31) return { months: 1, days: 0 };
  let monthsPassed = endDate.getMonth() - startDate.getMonth() + (endDate.getFullYear() - startDate.getFullYear()) * 12;
  let daysPassed = endDate.getDate() - startDate.getDate() + 1;
  if (daysPassed <= 1) {
    const expectedEndDate = new Date(startDate.getFullYear(), startDate.getMonth() + monthsPassed, startDate.getDate());
    const diffDays = (endDate - expectedEndDate) / (1000 * 60 * 60 * 24);
    if (diffDays >= -1 && diffDays <= 0) daysPassed = 0;
    else if (daysPassed <= 0) { const prevMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 0); daysPassed += prevMonth.getDate(); monthsPassed -= 1; }
  }
  return { months: monthsPassed, days: daysPassed };
};

// ── Date validation ───────────────────────────────────────

function isStrictlyValidDate(dateString) {
  if (!dateString) return false;
  const [year, month, day] = dateString.split("-").map(Number);
  if (!year || !month || !day) return false;
  if (month < 1 || month > 12) return false;
  if (day < 1) return false;
  const lastDay = new Date(year, month, 0).getDate();
  if (day > lastDay) return false;
  const parsed = new Date(dateString);
  if (isNaN(parsed)) return false;
  if (parsed.getFullYear() !== year || parsed.getMonth() + 1 !== month || parsed.getDate() !== day) return false;
  return true;
}

function setFieldError(inputEl, msg) {
  inputEl.classList.add("input-error");
  const wrap = inputEl.closest(".field") || inputEl.parentElement;
  let hint = wrap.querySelector(".field-hint");
  if (!hint) {
    hint = document.createElement("span");
    hint.className = "field-hint error-hint";
    const afterEl = inputEl.closest(".input-wrap") || inputEl;
    afterEl.insertAdjacentElement("afterend", hint);
  }
  hint.textContent = msg;
  hint.className = "field-hint error-hint";
}

function clearFieldError(inputEl) {
  inputEl.classList.remove("input-error");
  const wrap = inputEl.closest(".field") || inputEl.parentElement;
  const hint = wrap.querySelector(".field-hint");
  if (hint) hint.remove();
}

function validateDates() {
  const sv = startInput.value, ev = endInput.value;
  let startOk = true, endOk = true;
  if (sv && !isStrictlyValidDate(sv)) { setFieldError(startInput, "Invalid date — e.g. Nov has only 30 days."); startOk = false; } else { clearFieldError(startInput); }
  if (ev && !isStrictlyValidDate(ev)) { setFieldError(endInput, "Invalid date — e.g. Nov has only 30 days."); endOk = false; } else { clearFieldError(endInput); }
  if (startOk && endOk && sv && ev) {
    if (new Date(sv) >= new Date(ev)) { setFieldError(endInput, "End date must be after start date."); return false; }
    else clearFieldError(endInput);
  }
  return startOk && endOk;
}

// ── Helpers ──────────────────────────────────────────────

function formatINR(value) {
  return "₹\u00A0" + value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function termToYears({ months, days }) { return months / 12 + days / 365; }

function formatTermLabel({ months, days }) {
  const yrs = Math.floor(months / 12), mons = months % 12;
  const parts = [];
  if (yrs  > 0) parts.push(`${yrs} yr${yrs  > 1 ? "s" : ""}`);
  if (mons > 0) parts.push(`${mons} mo${mons > 1 ? "s" : ""}`);
  if (days > 0) parts.push(`${days} day${days > 1 ? "s" : ""}`);
  return parts.length ? parts.join(" ") : "0 mos";
}

function manualToDateStrings(value, unit) {
  const anchor = new Date(2000, 0, 1);
  if (unit === "months") {
    const totalMonths = Math.round(value);
    if (value !== totalMonths) { const end = new Date(anchor); end.setDate(end.getDate() + Math.round(value * 30.4375)); return [toDateString(anchor), toDateString(end)]; }
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + totalMonths, anchor.getDate());
    return [toDateString(anchor), toDateString(end)];
  } else if (unit === "years") {
    const end = new Date(anchor.getFullYear(), anchor.getMonth() + Math.round(value * 12), anchor.getDate());
    return [toDateString(anchor), toDateString(end)];
  } else {
    const end = new Date(anchor); end.setDate(end.getDate() + Math.round(value));
    return [toDateString(anchor), toDateString(end)];
  }
}

function toDateString(dateObj) {
  const y = dateObj.getFullYear(), m = String(dateObj.getMonth() + 1).padStart(2, "0"), d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// ── Date ↔ Manual sync ───────────────────────────────────

const startInput = document.getElementById("startDate");
const endInput   = document.getElementById("endDate");
const tInput     = document.getElementById("t");
const unitSelect = document.getElementById("unit");

function syncDatesToManual() {
  if (!startInput.value || !endInput.value) return;
  if (!isStrictlyValidDate(startInput.value) || !isStrictlyValidDate(endInput.value)) return;
  if (new Date(startInput.value) >= new Date(endInput.value)) return;
  const term = calculateTermPeriod(startInput.value, endInput.value);
  if (typeof term === "string") return;
  if (unitSelect.value === "months") tInput.value = (term.months + term.days / 30.4375).toFixed(2);
  else if (unitSelect.value === "years") tInput.value = termToYears(term).toFixed(4);
  else tInput.value = Math.round((new Date(endInput.value) - new Date(startInput.value)) / (1000 * 60 * 60 * 24));
}

startInput.addEventListener("change", () => { validateDates(); syncDatesToManual(); });
startInput.addEventListener("blur",   () => { if (startInput.value) validateDates(); });
endInput.addEventListener("change",   () => { validateDates(); syncDatesToManual(); });
endInput.addEventListener("blur",     () => { if (endInput.value) validateDates(); });
unitSelect.addEventListener("change", syncDatesToManual);
startInput.addEventListener("input",  () => { if (!startInput.value) clearFieldError(startInput); });
endInput.addEventListener("input",    () => { if (!endInput.value) clearFieldError(endInput); });

// ── UI helpers ───────────────────────────────────────────

function showError(msg) {
  const box = document.getElementById("errorBox");
  box.textContent = "⚠️  " + msg;
  box.classList.remove("hidden");
  document.getElementById("result").classList.add("hidden");
}
function hideError() { document.getElementById("errorBox").classList.add("hidden"); }

function showResult({ roi, gain, durationLabel, growthPct }) {
  document.getElementById("roiVal").textContent      = roi.toFixed(15) + "%";
  document.getElementById("gainVal").textContent     = formatINR(gain);
  document.getElementById("durationVal").textContent = durationLabel;
  document.getElementById("growthVal").textContent   = growthPct.toFixed(2) + "%";
  const resultEl = document.getElementById("result");
  resultEl.classList.remove("hidden");
  resultEl.style.animation = "none"; void resultEl.offsetHeight; resultEl.style.animation = "";
}

// ── Shared input validation (used by both buttons) ───────

function getValidatedInputs() {
  const P = parseFloat(document.getElementById("P").value);
  const A = parseFloat(document.getElementById("A").value);
  if (isNaN(P) || P <= 0) { showError("Enter a valid Principal amount."); return null; }
  if (isNaN(A) || A <= 0) { showError("Enter a valid Maturity amount."); return null; }
  if (A <= P)             { showError("Maturity Amount must be greater than Principal."); return null; }

  let tYears, durationLabel, startStr, endStr;
  const hasStartEnd = startInput.value || endInput.value;

  if (hasStartEnd) {
    if (!startInput.value) { showError("Please enter a Start Date."); return null; }
    if (!endInput.value)   { showError("Please enter an End Date."); return null; }
    if (!isStrictlyValidDate(startInput.value)) { setFieldError(startInput, "Invalid date."); showError("Start date is invalid."); return null; }
    if (!isStrictlyValidDate(endInput.value))   { setFieldError(endInput, "Invalid date."); showError("End date is invalid."); return null; }
    if (new Date(startInput.value) >= new Date(endInput.value)) { setFieldError(endInput, "End date must be after start date."); showError("End Date must be after Start Date."); return null; }
    const term = calculateTermPeriod(startInput.value, endInput.value);
    if (typeof term === "string") { showError(term); return null; }
    tYears = termToYears(term);
    durationLabel = formatTermLabel(term);
    startStr = startInput.value;
    endStr   = endInput.value;
  } else {
    const t = parseFloat(tInput.value), unit = unitSelect.value;
    if (isNaN(t) || t <= 0) { showError("Enter a valid time period (or pick start & end dates)."); return null; }
    const [d1, d2] = manualToDateStrings(t, unit);
    const term = calculateTermPeriod(d1, d2);
    if (typeof term === "string") { showError(term); return null; }
    tYears = termToYears(term);
    durationLabel = formatTermLabel(term);
    if (tYears <= 0) { tYears = unit === "days" ? t/365 : unit === "months" ? t/12 : t; durationLabel = t + " " + unit; }
    startStr = d1;
    endStr   = d2;
  }

  if (tYears <= 0) { showError("Time period must be greater than zero."); return null; }
  return { P, A, tYears, durationLabel, startStr, endStr };
}

// ── ROI Calculation ───────────────────────────────────────

function calculateROI() {
  hideError();
  const inputs = getValidatedInputs();
  if (!inputs) return;
  const { P, A, tYears, durationLabel } = inputs;
  const roi = (Math.exp(Math.log(A / P) / tYears) - 1) * 100;
  const gain = A - P, growthPct = (gain / P) * 100;
  showResult({ roi, gain, durationLabel, growthPct });
}

// ── FY Breakdown trigger ─────────────────────────────────

function calculateFYBreakdown() {
  hideError();
  const inputs = getValidatedInputs();
  if (!inputs) return;
  const { P, A, startStr, endStr } = inputs;

  // FY breakdown requires actual dates
  if (!startInput.value || !endInput.value) {
    showError("Please enter both Start Date and End Date to generate the FY interest table.");
    return;
  }

  // Also show the ROI summary
  const { tYears, durationLabel } = inputs;
  const roi = (Math.exp(Math.log(A / P) / tYears) - 1) * 100;
  showResult({ roi, gain: A - P, durationLabel, growthPct: ((A - P) / P) * 100 });

  renderFYTable(P, A, startStr, endStr);
}