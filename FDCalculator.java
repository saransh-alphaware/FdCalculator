import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

public class FDCalculator {

    public static class TermPeriod {
        public final int months;
        public final int days;

        public TermPeriod(int months, int days) {
            this.months = months;
            this.days   = days;
        }

        @Override
        public String toString() {
            return "TermPeriod{months=" + months + ", days=" + days + "}";
        }
    }

    public static class YearData {
        public final int     year;
        public final double  principal;
        public final double  monthlyInterest;
        public final boolean isFractional;

        public YearData(int year, double principal, double monthlyInterest, boolean isFractional) {
            this.year            = year;
            this.principal       = principal;
            this.monthlyInterest = monthlyInterest;
            this.isFractional    = isFractional;
        }
    }

    public static class MonthEntry {
        public final int       monthNum;
        public final LocalDate periodStart;
        public final LocalDate periodEnd;
        public final double    monthlyInterest;
        public final double    principal;
        public final int       periodDays;
        public final boolean   isFractionalYear;

        public MonthEntry(int monthNum, LocalDate periodStart, LocalDate periodEnd,
                          double monthlyInterest, double principal,
                          int periodDays, boolean isFractionalYear) {
            this.monthNum        = monthNum;
            this.periodStart     = periodStart;
            this.periodEnd       = periodEnd;
            this.monthlyInterest = monthlyInterest;
            this.principal       = principal;
            this.periodDays      = periodDays;
            this.isFractionalYear = isFractionalYear;
        }
    }

    public static class FYEntry {
        public final String     label;
        public final LocalDate  fyFrom;
        public final LocalDate  fyTo;
        public final List<FYEntryDetail> entries;
        public double total;

        public FYEntry(String label, LocalDate fyFrom, LocalDate fyTo) {
            this.label   = label;
            this.fyFrom  = fyFrom;
            this.fyTo    = fyTo;
            this.entries = new ArrayList<>();
            this.total   = 0.0;
        }
    }

    public static class FYEntryDetail {
        public final LocalDate from;
        public final LocalDate to;
        public final int       monthNum;
        public final String    type;        // "full", "partial-end", "partial-start"
        public final double    interest;
        public final int       periodDays;
        public final double    monthlyInterest;
        public final Integer   days;        // only set for partial types

        // Constructor for "full" type
        public FYEntryDetail(LocalDate from, LocalDate to, int monthNum,
                              double interest, int periodDays, double monthlyInterest) {
            this.from            = from;
            this.to              = to;
            this.monthNum        = monthNum;
            this.type            = "full";
            this.interest        = interest;
            this.periodDays      = periodDays;
            this.monthlyInterest = monthlyInterest;
            this.days            = null;
        }

        // Constructor for partial types
        public FYEntryDetail(LocalDate from, LocalDate to, int monthNum, String type,
                              int days, int periodDays, double monthlyInterest, double interest) {
            this.from            = from;
            this.to              = to;
            this.monthNum        = monthNum;
            this.type            = type;
            this.days            = days;
            this.periodDays      = periodDays;
            this.monthlyInterest = monthlyInterest;
            this.interest        = interest;
        }
    }

    public static class InterestByFY {
        public final String fromDate;
        public final String toDate;
        public final double interest;

        public InterestByFY(String fromDate, String toDate, double interest) {
            this.fromDate = fromDate;
            this.toDate   = toDate;
            this.interest = interest;
        }

        @Override
        public String toString() {
            return "{ fromDate='" + fromDate + "', toDate='" + toDate + "', interest=" + interest + " }";
        }
    }

    public static class MonthScheduleResult {
        public final List<MonthEntry> months;
        public final List<YearData>   yearData;
        public final int              wholeYears;
        public final double           fracYears;
        public final int              fracMonths;

        public MonthScheduleResult(List<MonthEntry> months, List<YearData> yearData,
                                   int wholeYears, double fracYears, int fracMonths) {
            this.months     = months;
            this.yearData   = yearData;
            this.wholeYears = wholeYears;
            this.fracYears  = fracYears;
            this.fracMonths = fracMonths;
        }
    }

    public static class FYBreakdownResult {
        public final List<FYEntry> fyRows;
        public final double        roi;
        public final double        tYears;
        public final TermPeriod    term;

        public FYBreakdownResult(List<FYEntry> fyRows, double roi, double tYears, TermPeriod term) {
            this.fyRows = fyRows;
            this.roi    = roi;
            this.tYears = tYears;
            this.term   = term;
        }
    }

    public static class FDResult {
        public final double             principalAmount;
        public final double             maturityAmount;
        public final String             startDate;
        public final String             endDate;
        public final String             roi;            // full precision string
        public final int                term;           // total months
        public final double             totalInterest;
        public final List<InterestByFY> interestFinancial;

        public FDResult(double principalAmount, double maturityAmount,
                        String startDate, String endDate,
                        String roi, int term, double totalInterest,
                        List<InterestByFY> interestFinancial) {
            this.principalAmount    = principalAmount;
            this.maturityAmount     = maturityAmount;
            this.startDate          = startDate;
            this.endDate            = endDate;
            this.roi                = roi;
            this.term               = term;
            this.totalInterest      = totalInterest;
            this.interestFinancial  = interestFinancial;
        }

        @Override
        public String toString() {
            StringBuilder sb = new StringBuilder();
            sb.append("FDResult {\n");
            sb.append("  principalAmount   : ").append(principalAmount).append("\n");
            sb.append("  maturityAmount    : ").append(maturityAmount).append("\n");
            sb.append("  startDate         : ").append(startDate).append("\n");
            sb.append("  endDate           : ").append(endDate).append("\n");
            sb.append("  roi               : ").append(roi).append("\n");
            sb.append("  term              : ").append(term).append("\n");
            sb.append("  totalInterest     : ").append(totalInterest).append("\n");
            sb.append("  interestFinancial : [\n");
            for (InterestByFY fy : interestFinancial) {
                sb.append("    ").append(fy).append("\n");
            }
            sb.append("  ]\n}");
            return sb.toString();
        }
    }

    public static TermPeriod calculateTermPeriod(String date1String, String date2String) {
        LocalDate date1 = LocalDate.parse(date1String);
        LocalDate date2 = LocalDate.parse(date2String);

        LocalDate startDate = date1.isBefore(date2) ? date1 : date2;
        LocalDate endDate   = date1.isBefore(date2) ? date2 : date1;

        // Is endDate the last day of its month?
        boolean isEndOfMonth = endDate.getDayOfMonth() == endDate.lengthOfMonth();

        // Special case: Jan 1 → Feb 28/29 of same year = 2 months
        if (startDate.getDayOfMonth() == 1
                && startDate.getMonthValue() == 1
                && endDate.getMonthValue() == 2
                && isEndOfMonth
                && startDate.getYear() == endDate.getYear()) {
            return new TermPeriod(2, 0);
        }

        // Whole-month rule: start on 1st, end on last day of some later month
        if (isEndOfMonth && startDate.getDayOfMonth() == 1) {
            int monthsPassed =
                    (endDate.getYear() - startDate.getYear()) * 12
                    + (endDate.getMonthValue() - startDate.getMonthValue())
                    + 1;
            return new TermPeriod(monthsPassed, 0);
        }

        // 30–31 day diff → 1 month exactly
        long daysDiff = ChronoUnit.DAYS.between(startDate, endDate);
        // JS uses Math.ceil(timeDiff / msPerDay); between two LocalDates this is exact
        if (daysDiff >= 30 && daysDiff <= 31) {
            return new TermPeriod(1, 0);
        }

        // General case
        int monthsPassed =
                (endDate.getYear() - startDate.getYear()) * 12
                + (endDate.getMonthValue() - startDate.getMonthValue());

        int daysPassed = endDate.getDayOfMonth() - startDate.getDayOfMonth() + 1;

        if (daysPassed <= 1) {
            LocalDate expectedEndDate = startDate.plusMonths(monthsPassed);
            long diffDays = ChronoUnit.DAYS.between(expectedEndDate, endDate);

            if (diffDays >= -1 && diffDays <= 0) {
                daysPassed = 0;
            } else if (daysPassed <= 0) {
                // Go back one month and add its length
                LocalDate prevMonthEnd = endDate.withDayOfMonth(1).minusDays(1);
                daysPassed  += prevMonthEnd.getDayOfMonth();
                monthsPassed -= 1;
            }
        }

        return new TermPeriod(monthsPassed, daysPassed);
    }


    public static String fyLabel(LocalDate date) {
        int month   = date.getMonthValue(); // 1-indexed; April = 4
        int year    = date.getYear();
        int fyStart = (month >= 4) ? year : year - 1;
        String shortEnd = String.valueOf(fyStart + 1).substring(2); // last 2 digits
        return "FY " + fyStart + "-" + shortEnd;
    }

    /**
     * First day of the Indian FY that contains date (April 1).
     */
    public static LocalDate fyStartDate(LocalDate date) {
        int month   = date.getMonthValue();
        int year    = date.getYear();
        int fyStart = (month >= 4) ? year : year - 1;
        return LocalDate.of(fyStart, 4, 1);
    }

    /**
     * Last day of the Indian FY that contains date (March 31).
     */
    public static LocalDate fyEndDate(LocalDate date) {
        int month   = date.getMonthValue();
        int year    = date.getYear();
        int fyStart = (month >= 4) ? year : year - 1;
        return LocalDate.of(fyStart + 1, 3, 31);
    }


    public static MonthScheduleResult buildMonthSchedule(
            double P, double A, double roi,
            LocalDate startDate, LocalDate endDate) {

        // Recalculate exact term from dates (same as original)
        TermPeriod term    = calculateTermPeriod(startDate.toString(), endDate.toString());
        double     tYears  = term.months / 12.0 + term.days / 365.0;

        int    wholeYears = (int) Math.floor(tYears);
        double fracYears  = tYears - wholeYears;
        int    fracMonths = (int) Math.round(fracYears * 12);

        // ── Build yearData: one entry per compounding year ──────────────────
        List<YearData> yearData         = new ArrayList<>();
        double         runningPrincipal = P;

        // Whole years: simple annual compounding, same monthly interest for 12 months
        for (int y = 1; y <= wholeYears; y++) {
            double mi = runningPrincipal * roi / 100.0 / 12.0;
            yearData.add(new YearData(y, runningPrincipal, mi, false));
            // Compound at the end of this year
            runningPrincipal = runningPrincipal + mi * 12;
        }

        // Fractional year (if any remaining months after whole years)
        if (fracMonths > 0) {
            double targetEnd    = runningPrincipal * Math.pow(1 + roi / 100.0, fracYears);
            double fracInterest = targetEnd - runningPrincipal;
            double miFrac       = fracInterest / fracMonths;
            yearData.add(new YearData(wholeYears + 1, runningPrincipal, miFrac, true));
        }

        // ── Build month-by-month list ────────────────────────────────────────
        List<MonthEntry> months      = new ArrayList<>();
        LocalDate        periodStart = startDate;
        int              monthNum    = 0;

        while (periodStart.isBefore(endDate)) {
            monthNum++;

            // Map sequential month number → compounding year index (1-indexed)
            // Months 1-12 → yearData[0], 13-24 → yearData[1], etc.
            int yearIdx = Math.min((int) Math.ceil(monthNum / 12.0), yearData.size());
            YearData yd = yearData.get(yearIdx - 1);

            // Period end = (periodStart + 1 month) − 1 day
            LocalDate periodEnd = periodStart.plusMonths(1).minusDays(1);

            // Clamp to FD end date
            if (!periodEnd.isBefore(endDate)) {
                periodEnd = endDate;
            }

            int periodDays = (int) ChronoUnit.DAYS.between(periodStart, periodEnd) + 1;

            months.add(new MonthEntry(
                    monthNum,
                    periodStart,
                    periodEnd,
                    yd.monthlyInterest,
                    yd.principal,
                    periodDays,
                    yd.isFractional
            ));

            // Advance to next period
            periodStart = periodEnd.plusDays(1);
            if (!periodStart.isBefore(endDate)) break;
        }

        return new MonthScheduleResult(months, yearData, wholeYears, fracYears, fracMonths);
    }


    public static FYBreakdownResult generateFYBreakdown(
            double P, double A, String startStr, String endStr) {

        LocalDate startDate = LocalDate.parse(startStr);
        LocalDate endDate   = LocalDate.parse(endStr);

        // ── Derive annual ROI from P, A, and the exact term ──────────────────
        //  Formula: roi = ( (A/P)^(1/tYears) - 1 ) × 100
        TermPeriod term   = calculateTermPeriod(startStr, endStr);
        double     tYears = term.months / 12.0 + term.days / 365.0;
        double     roi    = (Math.pow(A / P, 1.0 / tYears) - 1) * 100.0;

        // ── Build the monthly schedule ─────────────────────────────────────────
        MonthScheduleResult schedule = buildMonthSchedule(P, A, roi, startDate, endDate);
        List<MonthEntry>    months   = schedule.months;

        Map<String, FYEntry> fyMap = new LinkedHashMap<>();

        for (MonthEntry m : months) {
            String fyS = fyLabel(m.periodStart);
            String fyE = fyLabel(m.periodEnd);
            ensureFY(fyMap, fyS, m.periodStart);

            if (fyS.equals(fyE)) {
                // ── Case A: entire period within one FY ──────────────────────────
                fyMap.get(fyS).entries.add(new FYEntryDetail(
                        m.periodStart, m.periodEnd, m.monthNum,
                        m.monthlyInterest, m.periodDays, m.monthlyInterest
                ));
                fyMap.get(fyS).total += m.monthlyInterest;

            } else {
                // ── Case B: period straddles FY boundary ─────────────────────────
                //   boundaryEnd   = Mar 31 of the current FY
                //   boundaryStart = Apr  1 of the next FY
                LocalDate boundaryEnd   = fyEndDate(m.periodStart);       // Mar 31
                LocalDate boundaryStart = boundaryEnd.plusDays(1);        // Apr  1

                // Days in each split
                int dCurr = (int) ChronoUnit.DAYS.between(m.periodStart, boundaryEnd)   + 1;
                int dNext = (int) ChronoUnit.DAYS.between(boundaryStart, m.periodEnd)   + 1;

                // Proportional split
                double ppd   = m.monthlyInterest / m.periodDays;
                double iCurr = ppd * dCurr;
                double iNext = ppd * dNext;

                // Partial-end entry (goes into current FY, up to Mar 31)
                ensureFY(fyMap, fyS, m.periodStart);
                fyMap.get(fyS).entries.add(new FYEntryDetail(
                        m.periodStart, boundaryEnd, m.monthNum,
                        "partial-end", dCurr, m.periodDays, m.monthlyInterest, iCurr
                ));
                fyMap.get(fyS).total += iCurr;

                // Partial-start entry (goes into next FY, from Apr 1)
                ensureFY(fyMap, fyE, boundaryStart);
                fyMap.get(fyE).entries.add(new FYEntryDetail(
                        boundaryStart, m.periodEnd, m.monthNum,
                        "partial-start", dNext, m.periodDays, m.monthlyInterest, iNext
                ));
                fyMap.get(fyE).total += iNext;
            }
        }

        // Sort FY rows chronologically by fyFrom
        List<FYEntry> fyRows = new ArrayList<>(fyMap.values());
        fyRows.sort(Comparator.comparing(fy -> fy.fyFrom));

        return new FYBreakdownResult(fyRows, roi, tYears, term);
    }

    /**
     * Helper: initialise an FYEntry in the map if it doesn't exist yet.
     */
    private static void ensureFY(Map<String, FYEntry> fyMap, String label, LocalDate refDate) {
        if (!fyMap.containsKey(label)) {
            fyMap.put(label, new FYEntry(label, fyStartDate(refDate), fyEndDate(refDate)));
        }
    }


    // =========================================================
    //  5. PUBLIC ENTRY POINT
    // =========================================================

    public static FDResult calculateFD(double principalAmount, double maturityAmount,
                                       String startDate, String endDate) {

        // ── Input validation ────────────────────────────────────────────────
        if (principalAmount <= 0) {
            throw new IllegalArgumentException("principalAmount must be a positive number.");
        }
        if (maturityAmount <= 0) {
            throw new IllegalArgumentException("maturityAmount must be a positive number.");
        }
        if (maturityAmount <= principalAmount) {
            throw new IllegalArgumentException("maturityAmount must be greater than principalAmount.");
        }
        if (startDate == null || endDate == null) {
            throw new IllegalArgumentException("Both startDate and endDate are required (YYYY-MM-DD).");
        }

        LocalDate sdObj = LocalDate.parse(startDate);
        LocalDate edObj = LocalDate.parse(endDate);

        if (!sdObj.isBefore(edObj)) {
            throw new IllegalArgumentException("startDate must be before endDate.");
        }

        // ── Core computation ─────────────────────────────────────────────────
        FYBreakdownResult breakdown = generateFYBreakdown(
                principalAmount, maturityAmount, startDate, endDate);

        // ── Map fyRows → clean output format ─────────────────────────────────
        //  Each FY entry exposes:
        //    fromDate : "YYYY-MM-DD"  (April 1 of that FY)
        //    toDate   : "YYYY-MM-DD"  (March 31 of that FY)
        //    interest : rounded to 2 decimal places
        List<InterestByFY> interestFinancial = new ArrayList<>();
        for (FYEntry fy : breakdown.fyRows) {
            double rounded = Math.round(fy.total * 100.0) / 100.0;
            interestFinancial.add(new InterestByFY(
                    fy.fyFrom.toString(),
                    fy.fyTo.toString(),
                    rounded
            ));
        }

        return new FDResult(
                principalAmount,
                maturityAmount,
                startDate,
                endDate,
                String.valueOf(breakdown.roi),          // full precision string
                breakdown.term.months,                  // total months (e.g. 66)
                maturityAmount - principalAmount,
                interestFinancial
        );
    }

    public static void main(String[] args) {
        // Test 1 — same as the JS document's inline test
        FDResult result = calculateFD(5000, 6105, "2026-03-25", "2028-03-24");
        System.out.println("result :>> " + result);

        System.out.println();

        // Test 2 — the header-comment example in the original JS
        FDResult result2 = calculateFD(50000, 100000, "2026-03-22", "2031-09-21");
        System.out.println("result2 :>> " + result2);
    }
}