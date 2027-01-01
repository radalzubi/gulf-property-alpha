"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import type { ScoredListing } from "@/types/domain";
import { apiGet } from "@/lib/client";
import { Panel, PanelHeader, Select, Field, Stat, EmptyState, Tag } from "@/components/ui";
import { PaymentPlanTimeline } from "@/components/PaymentPlanTimeline";
import { analyzePaymentPlan } from "@/lib/finance";
import { fmtAED, fmtPct } from "@/lib/utils";

type ListingsResp = { items: ScoredListing[] };

export function PaymentPlanAnalyzer() {
  const sp = useSearchParams();
  const initial = sp.get("listing") ?? "";
  const [id, setId] = React.useState(initial);

  const plans = useQuery({ queryKey: ["pp-listings"], queryFn: () => apiGet<ListingsResp>("/api/listings?hasPaymentPlan=true&hideDuplicates=true&limit=100") });
  const items = plans.data?.items ?? [];
  const selectedId = id || items[0]?.id;
  const l = items.find((x) => x.id === selectedId);

  if (plans.isLoading) return <Panel className="p-6"><EmptyState title="Loading payment-plan listings…" /></Panel>;
  if (items.length === 0) return <Panel className="p-6"><EmptyState title="No payment-plan listings" hint="Off-plan / developer listings with plans will appear here." /></Panel>;

  return (
    <div className="space-y-4">
      <div className="max-w-md">
        <Field label="Select an off-plan / payment-plan listing">
          <Select value={selectedId} onChange={(e) => setId(e.target.value)}>
            {items.map((it) => (
              <option key={it.id} value={it.id}>{it.title} — {it.areaName} ({fmtAED(it.askingPriceAed, { compact: true })})</option>
            ))}
          </Select>
        </Field>
      </div>
      {l && l.paymentPlan && l.askingPriceAed ? <PlanDetail listing={l} /> : <Panel className="p-6"><EmptyState title="No plan data for this listing" /></Panel>}
    </div>
  );
}

function PlanDetail({ listing }: { listing: ScoredListing }) {
  const price = listing.askingPriceAed!;
  const plan = listing.paymentPlan!;
  const handoverMonths = plan.handoverMonths ?? 24;
  const a = analyzePaymentPlan(price, plan.schedule, handoverMonths);

  // Like-for-like day-zero cash: apply the same assumed transaction costs to both.
  const mortgageUpfront = price * (0.2 + 0.06);
  const planUpfront = a.bookingCashAed + price * 0.06;
  const upfrontSaving = mortgageUpfront - planUpfront;

  const aggressive = (plan.postHandoverPercent ?? 0) >= 50 || handoverMonths > 30;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Cash price" value={fmtAED(price, { compact: true })} />
        <Stat label="Down payment" value={`${plan.downPaymentPercent ?? 0}%`} />
        <Stat label="Before handover" value={fmtAED(a.totalBeforeHandoverAed, { compact: true })} sub={`${a.totalBeforeHandoverPct.toFixed(0)}%`} />
        <Stat label="Post-handover" value={fmtAED(a.postHandoverObligationAed, { compact: true })} sub={`${plan.postHandoverPercent ?? 0}%`} />
        <Stat label="Payment-plan score" value={`${listing.score.breakdown.paymentPlanScore}/100`} tone={listing.score.breakdown.paymentPlanScore >= 65 ? "good" : "caution"} />
      </div>

      <Panel>
        <PanelHeader title="Payment schedule & timeline" subtitle={plan.planName} right={aggressive ? <Tag tone="caution">Aggressive plan</Tag> : <Tag tone="good">Standard plan</Tag>} />
        <div className="p-4"><PaymentPlanTimeline plan={plan} totalPriceAed={price} /></div>
      </Panel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Plan vs full-cash purchase" subtitle="Present value at a 6% effective annual discount rate" />
          <div className="space-y-1.5 p-4 text-2xs">
            <KV label="PV deferral benefit" v={a.deferralBenefitPct != null ? fmtPct(a.deferralBenefitPct) : "—"} strong />
            <KV label="Effective embedded premium/discount" v={listing.score.valueGapPercent != null ? `${listing.score.valueGapPercent > 0 ? "+" : ""}${listing.score.valueGapPercent.toFixed(1)}% vs comps` : "—"} />
            <p className="pt-1 text-terminal-muted">{a.deferralBenefitPct === null ? "The installments do not reconcile to 100%. Check the schedule before comparing prices." : "This percentage compares the present value of all installments with the cash price. Delivery delays and rental income are excluded."}</p>
          </div>
        </Panel>
        <Panel>
          <PanelHeader title="Plan vs ready-property mortgage" subtitle="Cash due at booking, assuming 6% costs on both purchases" />
          <div className="space-y-1.5 p-4 text-2xs">
            <KV label="Ready (20% down + 6% costs) upfront" v={fmtAED(mortgageUpfront, { compact: true })} />
            <KV label="Off-plan booking + 6% costs" v={fmtAED(planUpfront, { compact: true })} />
            <KV label="Booking difference vs ready" v={`${upfrontSaving >= 0 ? "−" : "+"}${fmtAED(Math.abs(upfrontSaving), { compact: true })}`} strong />
            <p className="pt-1 text-terminal-muted">{upfrontSaving >= 0 ? "Booking requires no more cash than the ready purchase. Later installments are shown separately above." : "The plan requires more cash at booking."}</p>
          </div>
        </Panel>
      </div>
    </>
  );
}

function KV({ label, v, strong }: { label: string; v: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-terminal-muted">{label}</span>
      <span className={strong ? "font-semibold text-terminal-textHi" : "text-terminal-text"}>{v}</span>
    </div>
  );
}
