import { analyzePaymentPlan } from "../src/lib/finance";

const price = 1_000_000;
const schedule = [
  { monthOffset: 0, percent: 20 },
  { monthOffset: 12, percent: 30 },
  { monthOffset: 24, percent: 50 },
];
const result = analyzePaymentPlan(price, schedule, 24, 0.06);
const partial = analyzePaymentPlan(price, schedule.slice(0, 2), 24, 0.06);
const round = (n: number) => Math.round(n * 100) / 100;
console.log(JSON.stringify({
  scenario: "Synthetic payment schedule, amounts in AED",
  price,
  annualDiscountRate: 0.06,
  schedule,
  dueAtBooking: result.bookingCashAed,
  totalBeforeHandover: result.totalBeforeHandoverAed,
  dueAtHandover: result.handoverExposureAed,
  totalScheduled: round(-result.monthlySeries.reduce((sum, cash) => sum + cash, 0)),
  presentValue: round(price * (1 - result.deferralBenefitPct! / 100)),
  presentValueBenefitPct: round(result.deferralBenefitPct!),
  benefitPctIfLastPaymentMissing: partial.deferralBenefitPct,
}, null, 2));
