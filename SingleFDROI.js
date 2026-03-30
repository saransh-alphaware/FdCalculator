// ============================================================
//  FD ROI & Financial Year Interest Breakdown — Pure Logic
// ============================================================
//
//  SINGLE ENTRY POINT:
//    calculateFD(principalAmount, maturityAmount, startDate, endDate)
//
//  EXAMPLE:
//    const result = calculateFD(50000, 100000, "2026-03-22", "2031-09-21");
//    console.log(result);
//
//  RETURNS:
//  {
//    principalAmount   : 50000,
//    maturityAmount    : 100000,
//    startDate         : "2026-03-22",
//    endDate           : "2031-09-21",
//    roi               : "13.431252219546263",   // annual compounding rate %
//    term              : 66,                     // total months
//    totalInterest     : 50000,
//    interestFinancial : [
//      { fromDate: "2026-04-01", toDate: "2027-03-31", interest: 6739.87 },
//      ...
//    ]
//  }
//
// ============================================================
//
//  COMPOUNDING LOGIC (mirrors the original fd-table.js exactly):
//
//  Step 1 — Derive ROI from P, A, and the exact term:
//    tYears = term.months / 12  +  term.days / 365
//    roi    = ( (A / P) ^ (1 / tYears) - 1 ) * 100          [annual, % ]
//
//  Step 2 — Build a "yearData" table (one entry per compounding year):
//
//    For each WHOLE year  y = 1 … wholeYears:
//      monthlyInterest_y  = runningPrincipal  ×  roi/100  / 12
//      runningPrincipal  += monthlyInterest_y × 12          (compound at year end)
//
//    For the FRACTIONAL remainder year (fracYears > 0):
//      targetEnd     = runningPrincipal × (1 + roi/100) ^ fracYears
//      fracInterest  = targetEnd − runningPrincipal
//      fracMonths    = round(fracYears × 12)
//      monthlyInterest_frac = fracInterest / fracMonths
//
//    This guarantees: sum of all monthly slices = A − P  (exactly).
//
//  Step 3 — Build a calendar month-by-month list, assigning each month
//            the monthlyInterest from its compounding year bucket.
//
//  Step 4 — Map each month to its Indian Financial Year (Apr 1 – Mar 31).
//            If a period straddles the FY boundary (31 Mar / 1 Apr),
//            split it proportionally by days:
//              perDayInterest = monthlyInterest / periodDays
//              iCurr = perDayInterest × daysInCurrentFY
//              iNext = perDayInterest × daysInNextFY
//
//  Step 5 — Sum interest per FY → interestFinancial array.
//
// ============================================================


// ── 1. Term calculator (ported 1-to-1 from script.js) ────────────────────────

/**
 * Calculates the exact term between two date strings.
 * Returns { months: number, days: number }
 *
 * Rules (identical to the original calculateTermPeriod):
 *  • If end is last day of month AND start is 1st → whole-month count.
 *  • 30–31 day diff → treated as exactly 1 month.
 *  • Otherwise → months + leftover days.
 */
function calculateTermPeriod(date1String, date2String) {
  const date1 = new Date(date1String);
  const date2 = new Date(date2String);

  if (isNaN(date1) || isNaN(date2)) {
    throw new Error("Invalid date(s) provided: " + date1String + " / " + date2String);
  }

  let startDate = new Date(date1);
  let endDate   = new Date(date2);

  // Always work start → end
  if (startDate > endDate) {
    [startDate, endDate] = [endDate, startDate];
  }

  const isEndOfMonth =
    endDate.getDate() ===
    new Date(endDate.getFullYear(), endDate.getMonth() + 1, 0).getDate();

  // Special case: Jan 1 → Feb 28/29 of same year = 2 months
  if (
    startDate.getDate() === 1 &&
    startDate.getMonth() === 0 &&
    endDate.getMonth() === 1 &&
    isEndOfMonth &&
    startDate.getFullYear() === endDate.getFullYear()
  ) {
    return { months: 2, days: 0 };
  }

  // Whole-month rule: start on 1st, end on last day of some later month
  if (isEndOfMonth && startDate.getDate() === 1) {
    const monthsPassed =
      endDate.getMonth() -
      startDate.getMonth() +
      (endDate.getFullYear() - startDate.getFullYear()) * 12 +
      1;
    return { months: monthsPassed, days: 0 };
  }

  // 30–31 day diff → 1 month exactly
  const timeDiff = endDate - startDate;
  const daysDiff = Math.ceil(timeDiff / (1000 * 60 * 60 * 24));
  if (daysDiff >= 30 && daysDiff <= 31) {
    return { months: 1, days: 0 };
  }

  // General case
  let monthsPassed =
    endDate.getMonth() -
    startDate.getMonth() +
    (endDate.getFullYear() - startDate.getFullYear()) * 12;

  let daysPassed = endDate.getDate() - startDate.getDate() + 1;

  if (daysPassed <= 1) {
    const expectedEndDate = new Date(
      startDate.getFullYear(),
      startDate.getMonth() + monthsPassed,
      startDate.getDate()
    );
    const diffDays = (endDate - expectedEndDate) / (1000 * 60 * 60 * 24);

    if (diffDays >= -1 && diffDays <= 0) {
      daysPassed = 0;
    } else if (daysPassed <= 0) {
      const prevMonth = new Date(endDate.getFullYear(), endDate.getMonth(), 0);
      daysPassed  += prevMonth.getDate();
      monthsPassed -= 1;
    }
  }

  return { months: monthsPassed, days: daysPassed };
}


// ── 2. Financial Year helpers ──────────────────────────────────────────────────

/**
 * Returns a date string "YYYY-MM-DD" from a Date object.
 */
function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/**
 * Indian FY label for a given date.
 * April 2026 → March 2027  →  "FY 2026-27"
 * Month index 3 = April (0-indexed).
 */
function fyLabel(date) {
  const y  = date.getFullYear();
  const m  = date.getMonth(); // 0-indexed; 3 = April
  const fyStart = m >= 3 ? y : y - 1;
  return `FY ${fyStart}-${String(fyStart + 1).slice(-2)}`;
}

/**
 * First day of the Indian FY that contains `date` (April 1).
 */
function fyStartDate(date) {
  const y = date.getFullYear();
  const m = date.getMonth();
  return new Date(m >= 3 ? y : y - 1, 3, 1); // month 3 = April
}

/**
 * Last day of the Indian FY that contains `date` (March 31).
 */
function fyEndDate(date) {
  const y = date.getFullYear();
  const m = date.getMonth();
  // FY ends on March 31 of (fyStartYear + 1)
  return new Date((m >= 3 ? y : y - 1) + 1, 2, 31); // month 2 = March
}


// ── 3. Month-by-month schedule builder ────────────────────────────────────────

function buildMonthSchedule(P, A, roi, startDate, endDate) {
  const MS_DAY = 24 * 60 * 60 * 1000;

  // Recalculate the exact term from dates (same as original)
  const term       = calculateTermPeriod(toDateStr(startDate), toDateStr(endDate));
  const tYears     = term.months / 12 + term.days / 365;

  const wholeYears = Math.floor(tYears);
  const fracYears  = tYears - wholeYears;
  const fracMonths = Math.round(fracYears * 12);

  // ── Build yearData: one entry per compounding year ──────────────────────
  //
  //  Each entry holds:
  //    principal       – balance at the START of that compounding year
  //    monthlyInterest – equal monthly slice for every month in that year
  //
  const yearData = [];
  let runningPrincipal = P;

  // Whole years: simple annual compounding, same monthly interest for 12 months
  for (let y = 1; y <= wholeYears; y++) {
    const mi = runningPrincipal * roi / 100 / 12;
    yearData.push({
      year:            y,
      principal:       runningPrincipal,
      monthlyInterest: mi,
      isFractional:    false,
    });
    // Compound at the end of this year
    runningPrincipal = runningPrincipal + mi * 12;
  }

  // Fractional year (if any remaining months after whole years)
  if (fracMonths > 0) {
    // Target value at end of fractional period
    const targetEnd    = runningPrincipal * Math.pow(1 + roi / 100, fracYears);
    const fracInterest = targetEnd - runningPrincipal;
    const miFrac       = fracInterest / fracMonths;

    yearData.push({
      year:            wholeYears + 1,
      principal:       runningPrincipal,
      monthlyInterest: miFrac,
      isFractional:    true,
    });
  }

  // ── Build month-by-month list ────────────────────────────────────────────
  //
  //  Walk forward one calendar month at a time from startDate to endDate.
  //  Each month belongs to a compounding-year bucket (1-indexed).
  //
  const months = [];
  let periodStart = new Date(startDate);
  let monthNum    = 0;

  while (periodStart < endDate) {
    monthNum++;

    // Map this sequential month number → compounding year index (1-indexed)
    // Months 1-12  → yearData[0]
    // Months 13-24 → yearData[1]  etc.
    // The Math.min clamp handles the fractional year bucket.
    const yearIdx = Math.min(Math.ceil(monthNum / 12), yearData.length);
    const yd      = yearData[yearIdx - 1];

    // Period end = (periodStart + 1 month) − 1 day
    let periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + 1);
    periodEnd.setDate(periodEnd.getDate() - 1);

    // Clamp to FD end date
    if (periodEnd >= endDate) {
      periodEnd = new Date(endDate);
    }

    const periodDays = Math.round((periodEnd - periodStart) / MS_DAY) + 1;

    months.push({
      monthNum,
      periodStart:      new Date(periodStart),
      periodEnd:        new Date(periodEnd),
      monthlyInterest:  yd.monthlyInterest,
      principal:        yd.principal,
      periodDays,
      isFractionalYear: yd.isFractional,
    });

    // Advance to next period
    periodStart = new Date(periodEnd);
    periodStart.setDate(periodStart.getDate() + 1);
    if (periodStart >= endDate) break;
  }

  return { months, yearData, wholeYears, fracYears, fracMonths };
}


// ── 4. Core FY breakdown engine ───────────────────────────────────────────────

function generateFYBreakdown(P, A, startStr, endStr) {
  const startDate = new Date(startStr);
  const endDate   = new Date(endStr);
  const MS_DAY    = 24 * 60 * 60 * 1000;

  // ── Derive annual ROI from P, A, and the exact term ──────────────────────
  //
  //  Formula: roi = ( (A/P)^(1/tYears) - 1 ) × 100
  //
  const term   = calculateTermPeriod(startStr, endStr);
  const tYears = term.months / 12 + term.days / 365;
  const roi    = (Math.pow(A / P, 1 / tYears) - 1) * 100;

  // ── Build the monthly schedule ────────────────────────────────────────────
  const { months } = buildMonthSchedule(P, A, roi, startDate, endDate);

  // ── Assign each month to its Indian Financial Year ────────────────────────
  //
  //  Indian FY: April 1 → March 31.
  //
  //  Case A – month fits entirely within one FY:
  //    Assign the full monthlyInterest to that FY.
  //
  //  Case B – month straddles the FY boundary (Mar → Apr):
  //    Split proportionally by days:
  //      perDayInterest = monthlyInterest / totalPeriodDays
  //      iCurr = perDayInterest × daysUpToMar31   (goes into current FY)
  //      iNext = perDayInterest × daysFromApr1    (goes into next FY)
  //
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
      // ── Case A: entire period within one FY ──────────────────────────
      fyMap[fyS].entries.push({
        from:            m.periodStart,
        to:              m.periodEnd,
        monthNum:        m.monthNum,
        type:            "full",
        interest:        m.monthlyInterest,
        periodDays:      m.periodDays,
        monthlyInterest: m.monthlyInterest,
      });
      fyMap[fyS].total += m.monthlyInterest;

    } else {
      // ── Case B: period straddles FY boundary ─────────────────────────
      //   boundaryEnd   = Mar 31 of the current FY
      //   boundaryStart = Apr  1 of the next FY
      const boundaryEnd   = fyEndDate(m.periodStart);       // Mar 31
      const boundaryStart = new Date(boundaryEnd);
      boundaryStart.setDate(boundaryStart.getDate() + 1);   // Apr  1

      // Days in each split
      const dCurr = Math.round((boundaryEnd   - m.periodStart) / MS_DAY) + 1;
      const dNext = Math.round((m.periodEnd   - boundaryStart) / MS_DAY) + 1;

      // Proportional split
      const ppd   = m.monthlyInterest / m.periodDays;
      const iCurr = ppd * dCurr;
      const iNext = ppd * dNext;

      // Partial-end entry (goes into current FY, up to Mar 31)
      ensureFY(fyS, m.periodStart);
      fyMap[fyS].entries.push({
        from:            m.periodStart,
        to:              boundaryEnd,
        monthNum:        m.monthNum,
        type:            "partial-end",
        days:            dCurr,
        periodDays:      m.periodDays,
        monthlyInterest: m.monthlyInterest,
        interest:        iCurr,
      });
      fyMap[fyS].total += iCurr;

      // Partial-start entry (goes into next FY, from Apr 1)
      ensureFY(fyE, boundaryStart);
      fyMap[fyE].entries.push({
        from:            boundaryStart,
        to:              m.periodEnd,
        monthNum:        m.monthNum,
        type:            "partial-start",
        days:            dNext,
        periodDays:      m.periodDays,
        monthlyInterest: m.monthlyInterest,
        interest:        iNext,
      });
      fyMap[fyE].total += iNext;
    }
  }

  // Sort FY rows chronologically
  const fyRows = Object.values(fyMap).sort((a, b) => a.fyFrom - b.fyFrom);

  return { fyRows, roi, tYears, term };
}


function calculateFD(principalAmount, maturityAmount, startDate, endDate) {

  // ── Input validation ────────────────────────────────────────────────────
  if (typeof principalAmount !== "number" || principalAmount <= 0) {
    throw new Error("principalAmount must be a positive number.");
  }
  if (typeof maturityAmount !== "number" || maturityAmount <= 0) {
    throw new Error("maturityAmount must be a positive number.");
  }
  if (maturityAmount <= principalAmount) {
    throw new Error("maturityAmount must be greater than principalAmount.");
  }
  if (!startDate || !endDate) {
    throw new Error("Both startDate and endDate are required (YYYY-MM-DD).");
  }
  const sdObj = new Date(startDate);
  const edObj = new Date(endDate);
  if (isNaN(sdObj) || isNaN(edObj)) {
    throw new Error("Invalid date format. Use YYYY-MM-DD.");
  }
  if (sdObj >= edObj) {
    throw new Error("startDate must be before endDate.");
  }

  // ── Core computation ────────────────────────────────────────────────────
  const { fyRows, roi, term } = generateFYBreakdown(
    principalAmount,
    maturityAmount,
    startDate,
    endDate
  );

  // ── Map fyRows → clean output format ───────────────────────────────────
  //
  //  Each FY entry exposes:
  //    fromDate : "YYYY-MM-DD"  (April 1 of that FY)
  //    toDate   : "YYYY-MM-DD"  (March 31 of that FY)
  //    interest : rounded to 2 decimal places
  //
  const interestFinancial = fyRows.map((fy) => ({
    fromDate: toDateStr(fy.fyFrom),
    toDate:   toDateStr(fy.fyTo),
    interest: Math.round(fy.total * 100) / 100,
  }));

  return {
    principalAmount,
    maturityAmount,
    startDate,
    endDate,
    roi:               String(roi),          // full precision string
    term:              term.months,           // total months (e.g. 66)
    totalInterest:     maturityAmount - principalAmount,
    interestFinancial,
  };
}


// ── Export for Node.js / CommonJS environments ────────────────────────────────
if (typeof module !== "undefined" && module.exports) {
  module.exports = { calculateFD };
}


const result = calculateFD(5000, 6105, "2026-03-25", "2028-03-24");
console.log('result :>> ', result);