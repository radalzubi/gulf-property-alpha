import { SAMPLE_PAYMENT_PLANS } from "@/db/seed/paymentPlans";
import { describe, it, expect } from "vitest";
import { irr, npv, monthlyMortgagePayment, amortizationSchedule, dscr, breakEvenOccupancy, paybackPeriodYears, analyzePaymentPlan } from "@/lib/finance";

describe("finance: npv & irr", () => {
  it("npv discounts correctly", () => {
    expect(npv(0.1, [-1000, 1100])).toBeCloseTo(0, 6);
    expect(npv(0, [-100, 50, 50, 50])).toBe(50);
  });

  it("irr solves a simple stream", () => {
    const r = irr([-1000, 100, 100, 1100]);
    expect(r).not.toBeNull();
    expect(r!).toBeCloseTo(0.1, 3);
  });

  it("irr returns null for all-positive cashflows", () => {
    expect(irr([100, 100, 100])).toBeNull();
  });
});

describe("finance: mortgage & coverage", () => {
  it("computes a standard amortizing payment", () => {
    const pay = monthlyMortgagePayment(1_000_000, 5, 25);
    expect(pay).toBeGreaterThan(5800);
    expect(pay).toBeLessThan(5900);
  });

  it("amortization fully repays the loan", () => {
    const rows = amortizationSchedule(500_000, 4, 20);
    expect(rows.length).toBe(240);
    expect(rows[rows.length - 1].balance).toBeCloseTo(0, 2);
  });

  it("dscr & break-even", () => {
    expect(dscr(100_000, 50_000)).toBe(2);
    expect(dscr(100_000, 0)).toBeNull();
    expect(breakEvenOccupancy(100_000, 30_000, 20_000)).toBeCloseTo(0.5, 6);
    expect(paybackPeriodYears(200_000, 40_000)).toBe(5);
  });
});

describe("finance: payment plan analysis", () => {
  it("splits cash exposure across milestones", () => {
    const schedule = [
      { monthOffset: 0, percent: 20, milestone: "booking" },
      { monthOffset: 12, percent: 30, milestone: "construction" },
      { monthOffset: 24, percent: 50, milestone: "handover" },
    ];
    const a = analyzePaymentPlan(1_000_000, schedule, 24);
    expect(a.totalBeforeHandoverPct).toBe(50); // 20 + 30 before handover (m24)
    expect(a.totalBeforeHandoverAed).toBe(500_000);
    expect(a.handoverExposureAed).toBe(500_000);
    expect(a.deferralBenefitPct).not.toBeNull();
    expect(a.deferralBenefitPct!).toBeGreaterThan(0); // deferring has positive PV
  });
});

describe("booking cash and schedule reconciliation", () => {
  it("conserves the purchase price even when installments need rounding", () => {
    for (const plan of SAMPLE_PAYMENT_PLANS) {
      const result = analyzePaymentPlan(1_000_000, plan.schedule, plan.handoverMonths!);
      expect(result.scheduledPct).toBeCloseTo(100, 8);
      expect(result.monthlySeries.reduce((a, b) => a + b, 0)).toBeCloseTo(-1_000_000, 2);
      expect(result.deferralBenefitPct).not.toBeNull();
    }
  });

  it("includes all month-zero installments and discounts a year exactly once", () => {
    const analysis = analyzePaymentPlan(1_000_000, [
      { monthOffset: 0, percent: 15 },
      { monthOffset: 0, percent: 5 },
      { monthOffset: 12, percent: 30 },
      { monthOffset: 24, percent: 50 },
    ], 24);
    expect(analysis.bookingCashAed).toBe(200_000);
    expect(analysis.totalBeforeHandoverAed).toBe(500_000);
    expect(analysis.handoverExposureAed).toBe(500_000);
    expect(analysis.deferralBenefitPct).toBeCloseTo(100 - 20 - 30 / 1.06 - 50 / 1.06 ** 2, 8);
  });

  it.each([80, 105])("does not treat a %i%% schedule as a savings estimate", percent => {
    const result = analyzePaymentPlan(1_000_000, [{ monthOffset: 12, percent }], 12);
    expect(result.deferralBenefitPct).toBeNull();
  });
});
