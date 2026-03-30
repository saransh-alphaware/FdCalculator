// ── FD Financial Year Interest Breakdown ─────────────────
//
// Compounding logic:
//
//   For WHOLE years (y = 1 to wholeYears):
//     principalY = principalY-1 × (1 + r)
//     monthlyInterest = principalY-1 × r / 12   (same for all 12 months of that year)
//
//   For FRACTIONAL remainder year (fracYears > 0):
//     targetEnd      = principalWholeYears × (1 + r)^fracYears
//     fracInterest   = targetEnd − principalWholeYears
//     fracMonths     = round(fracYears × 12)
//     monthlyInterest = fracInterest / fracMonths   ← KEY FIX
//
//   This ensures P×(1+r)^wholeYears × (1+r)^fracYears = A exactly,
//   and monthly interest slices sum to A precisely.

function fmtINR(n) {
  return "₹\u00A0" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtDate(d) {
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function fyLabel(date) {
  const y = date.getFullYear(), m = date.getMonth();
  const fyStart = m >= 3 ? y : y - 1;
  return `FY ${fyStart}-${String(fyStart + 1).slice(-2)}`;
}
function fyStartDate(date) {
  const y = date.getFullYear(), m = date.getMonth();
  return new Date(m >= 3 ? y : y - 1, 3, 1);
}
function fyEndDate(date) {
  const y = date.getFullYear(), m = date.getMonth();
  return new Date((m >= 3 ? y : y - 1) + 1, 2, 31);
}

// ── Build per-month schedule with correct compounding ─────

function buildMonthSchedule(P, A, roi, startDate, endDate) {
  const msDay   = 24 * 60 * 60 * 1000;

  // Exact term
  const term      = calculateTermPeriod(
    toDateStr(startDate), toDateStr(endDate)
  );
  const totalMonths = term.months;          // e.g. 66
  const extraDays   = term.days;            // e.g. 0
  const tYears      = term.months / 12 + term.days / 365;

  const wholeYears  = Math.floor(tYears);                        // e.g. 5
  const fracYears   = tYears - wholeYears;                       // e.g. 0.5
  const fracMonths  = Math.round(fracYears * 12);                // e.g. 6
  const wholeMonths = wholeYears * 12;                           // e.g. 60

  // Build principal & monthly-interest per calendar year (1-indexed)
  // yearData[y] = { principal (at start of year y), monthlyInterest }
  const yearData = [];
  let runningPrincipal = P;

  for (let y = 1; y <= wholeYears; y++) {
    const mi = runningPrincipal * roi / 100 / 12;
    yearData.push({ year: y, principal: runningPrincipal, monthlyInterest: mi });
    runningPrincipal = runningPrincipal + mi * 12;   // compound at end of year
  }

  // Fractional year (if any)
  if (fracMonths > 0) {
    const targetEnd    = runningPrincipal * Math.pow(1 + roi / 100, fracYears);
    const fracInterest = targetEnd - runningPrincipal;
    const miFrac       = fracInterest / fracMonths;
    yearData.push({ year: wholeYears + 1, principal: runningPrincipal, monthlyInterest: miFrac, isFractional: true });
  }

  // Build month-by-month list
  const months = [];
  let periodStart = new Date(startDate);
  let monthNum    = 0;

  while (periodStart < endDate) {
    monthNum++;

    // Which compounding year does this month belong to? (1-indexed)
    const yearIdx  = Math.min(Math.ceil(monthNum / 12), yearData.length);
    const yd       = yearData[yearIdx - 1];

    let periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + 1);
    periodEnd.setDate(periodEnd.getDate() - 1);
    if (periodEnd >= endDate) periodEnd = new Date(endDate);

    const periodDays = Math.round((periodEnd - periodStart) / msDay) + 1;

    months.push({
      monthNum,
      periodStart:     new Date(periodStart),
      periodEnd:       new Date(periodEnd),
      monthlyInterest: yd.monthlyInterest,
      principal:       yd.principal,
      periodDays,
      isFractionalYear: !!yd.isFractional,
    });

    periodStart = new Date(periodEnd);
    periodStart.setDate(periodStart.getDate() + 1);
    if (periodStart >= endDate) break;
  }

  return { months, yearData, wholeYears, fracYears, fracMonths };
}

function toDateStr(d) {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
}

// ── Core engine ───────────────────────────────────────────

function generateFYBreakdown(P, A, startStr, endStr) {
  const startDate = new Date(startStr);
  const endDate   = new Date(endStr);
  const msDay     = 24 * 60 * 60 * 1000;

  // ROI: annual compounding with exact term
  const term   = calculateTermPeriod(startStr, endStr);
  const tYears = term.months / 12 + term.days / 365;
  const roi    = (Math.pow(A / P, 1 / tYears) - 1) * 100;

  // Build month schedule with corrected fractional-year compounding
  const { months } = buildMonthSchedule(P, A, roi, startDate, endDate);

  // ── Assign months to Financial Years ─────────────────
  const fyMap = {};

  function ensureFY(label, refDate) {
    if (!fyMap[label]) {
      fyMap[label] = {
        label,
        fyFrom:  new Date(fyStartDate(refDate)),
        fyTo:    new Date(fyEndDate(refDate)),
        entries: [],
        total:   0,
      };
    }
  }

  for (const m of months) {
    const fyS = fyLabel(m.periodStart);
    const fyE = fyLabel(m.periodEnd);
    ensureFY(fyS, m.periodStart);

    if (fyS === fyE) {
      // Whole period in one FY
      fyMap[fyS].entries.push({
        from: m.periodStart, to: m.periodEnd,
        monthNum: m.monthNum, type: "full",
        interest: m.monthlyInterest,
        periodDays: m.periodDays,
        monthlyInterest: m.monthlyInterest,
      });
      fyMap[fyS].total += m.monthlyInterest;

    } else {
      // Straddles FY boundary — split at 31 Mar / 1 Apr
      const boundaryEnd   = fyEndDate(m.periodStart);      // 31 Mar
      const boundaryStart = new Date(boundaryEnd);
      boundaryStart.setDate(boundaryStart.getDate() + 1);  // 1 Apr

      const dCurr = Math.round((boundaryEnd   - m.periodStart) / msDay) + 1;
      const dNext = Math.round((m.periodEnd   - boundaryStart)  / msDay) + 1;

      // Split proportionally by period days (matches Excel formula)
      const ppd   = m.monthlyInterest / m.periodDays;
      const iCurr = ppd * dCurr;
      const iNext = ppd * dNext;

      ensureFY(fyS, m.periodStart);
      fyMap[fyS].entries.push({
        from: m.periodStart, to: boundaryEnd,
        monthNum: m.monthNum, type: "partial-end",
        days: dCurr, periodDays: m.periodDays,
        monthlyInterest: m.monthlyInterest, interest: iCurr,
      });
      fyMap[fyS].total += iCurr;

      ensureFY(fyE, boundaryStart);
      fyMap[fyE].entries.push({
        from: boundaryStart, to: m.periodEnd,
        monthNum: m.monthNum, type: "partial-start",
        days: dNext, periodDays: m.periodDays,
        monthlyInterest: m.monthlyInterest, interest: iNext,
      });
      fyMap[fyE].total += iNext;
    }
  }

  const fyRows = Object.values(fyMap).sort((a, b) => a.fyFrom - b.fyFrom);
  return { fyRows, roi, tYears, term };
}

// ── Render into DOM ───────────────────────────────────────

function renderFYTable(P, A, startStr, endStr) {
  const container = document.getElementById("fyTableWrap");
  container.innerHTML = "";

  let result;
  try {
    result = generateFYBreakdown(P, A, startStr, endStr);
  } catch (e) {
    container.innerHTML = `<p class="tbl-error">⚠️ Error: ${e.message}</p>`;
    return;
  }

  const { fyRows, roi } = result;
  const grandTotal = fyRows.reduce((s, r) => s + r.total, 0);

  // ── Summary strip ──
  const summary = document.createElement("div");
  summary.className = "fy-summary";
  summary.innerHTML = `
    <div class="fy-sum-item"><span>Principal</span><strong>${fmtINR(P)}</strong></div>
    <div class="fy-sum-item"><span>Maturity Amount</span><strong>${fmtINR(A)}</strong></div>
    <div class="fy-sum-item"><span>Total Interest</span><strong>${fmtINR(A - P)}</strong></div>
    <div class="fy-sum-item"><span>Annual ROI</span><strong>${roi.toFixed(10)}%</strong></div>
  `;
  container.appendChild(summary);

  // ── Per-FY blocks ──
  fyRows.forEach(fy => {
    const block = document.createElement("div");
    block.className = "fy-block";

    block.innerHTML = `
      <div class="fy-block-header">
        <div class="fy-title">
          <span class="fy-tag">${fy.label}</span>
          <span class="fy-dates">${fmtDate(fy.fyFrom)} &nbsp;→&nbsp; ${fmtDate(fy.fyTo)}</span>
        </div>
        <div class="fy-total-badge">${fmtINR(fy.total)}</div>
      </div>
    `;

    const tbl = document.createElement("table");
    tbl.className = "fy-tbl";
    tbl.innerHTML = `
      <thead>
        <tr>
          <th class="sr-col">Sr.</th>
          <th>Period (From → To)</th>
          <th>Duration</th>
          <th class="calc-col">Calculation</th>
          <th class="amt-col">Interest (₹)</th>
        </tr>
      </thead>
    `;

    const tbody = document.createElement("tbody");
    let srNo = 0;

    fy.entries.forEach(e => {
      const tr = document.createElement("tr");
      let srCell, durationStr, calcStr;

      if (e.type === "full") {
        srNo++;
        srCell      = srNo;
        durationStr = "1 Month";
        calcStr     = `(${fmtINR(e.monthlyInterest).replace("₹\u00A0", "")} × ${roi.toFixed(4)}%) ÷ 12`;
      } else if (e.type === "partial-end") {
        tr.classList.add("row-partial", "row-partial-end");
        srCell      = "↳";
        durationStr = `${e.days} Day${e.days !== 1 ? "s" : ""}`;
        calcStr     = `(${fmtINR(e.monthlyInterest).replace("₹\u00A0", "")} ÷ ${e.periodDays}) × ${e.days}`;
      } else {
        tr.classList.add("row-partial", "row-partial-start");
        srCell      = "↳";
        durationStr = `${e.days} Day${e.days !== 1 ? "s" : ""}`;
        calcStr     = `(${fmtINR(e.monthlyInterest).replace("₹\u00A0", "")} ÷ ${e.periodDays}) × ${e.days}`;
      }

      tr.innerHTML = `
        <td class="sr-col">${srCell}</td>
        <td>${fmtDate(e.from)} &nbsp;→&nbsp; ${fmtDate(e.to)}</td>
        <td class="days-col">${durationStr}</td>
        <td class="calc-col">${calcStr}</td>
        <td class="amt-col">${fmtINR(e.interest)}</td>
      `;
      tbody.appendChild(tr);
    });

    // FY total row
    const totalTr = document.createElement("tr");
    totalTr.className = "fy-total-row";
    totalTr.innerHTML = `
      <td colspan="4" class="total-label">Total Interest — ${fy.label}</td>
      <td class="amt-col">${fmtINR(fy.total)}</td>
    `;
    tbody.appendChild(totalTr);

    tbl.appendChild(tbody);
    block.appendChild(tbl);
    container.appendChild(block);
  });

  // ── Grand total ──
  const gt = document.createElement("div");
  gt.className = "grand-total";
  gt.innerHTML = `<span>Grand Total Interest</span><strong>${fmtINR(grandTotal)}</strong>`;
  container.appendChild(gt);

  container.scrollIntoView({ behavior: "smooth", block: "start" });
}
