"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { fontStack } from "@/config/fonts";
import { computeTotals, effectiveStatus, formatDate, formatMoney, formatPercent, formatQuantity, type EffectiveStatus } from "../domain/calc";
import { templateSpec, type InvoiceTemplateSpec } from "../domain/templates";
import { DOC_TYPES, PAYMENT_TERMS, todayIso, type InvoiceDocument, type Party } from "../schemas/invoice";

/*
 * The printable A4 sheet. Always rendered light (it's paper), sized in mm
 * so print and screen match, and driven entirely by a template spec
 * (see domain/templates.ts) plus the document's accent colour and logo.
 * Text is real text, so the exported PDF stays selectable and searchable.
 */

export function useQrDataUrl(value: string, enabled: boolean): string | null {
  const [state, setState] = useState<{ key: string; url: string | null }>({ key: "", url: null });
  const key = enabled ? value.trim() : "";
  useEffect(() => {
    if (!key) return;
    let live = true;
    void import("qrcode")
      .then((QR) => QR.toDataURL(key, { margin: 0, width: 240, errorCorrectionLevel: "M", color: { dark: "#0f172a", light: "#ffffff" } }))
      .then((url) => live && setState({ key, url }))
      .catch(() => live && setState({ key, url: null }));
    return () => {
      live = false;
    };
  }, [key]);
  return key && state.key === key ? state.url : null;
}

const STAMP: Partial<Record<EffectiveStatus, { label: string; color: string }>> = {
  paid: { label: "Paid", color: "#16a34a" },
  overdue: { label: "Overdue", color: "#dc2626" },
  void: { label: "Void", color: "#64748b" },
  accepted: { label: "Accepted", color: "#16a34a" },
  expired: { label: "Expired", color: "#d97706" },
};

const LOGO_BOX = { sm: { h: "10mm", w: "38mm" }, md: { h: "15mm", w: "52mm" }, lg: { h: "22mm", w: "72mm" } } as const;

/** Accent tint helper: `mix(12)` → 12 % accent on white. */
const mix = (pct: number, base = "white") => `color-mix(in oklab, var(--inv-accent) ${pct}%, ${base})`;

function Multiline({ text, className }: { text: string; className?: string }) {
  if (!text.trim()) return null;
  return <p className={`whitespace-pre-line break-words ${className ?? ""}`}>{text.trim()}</p>;
}

function PartyBlock({ party, label, labelClass, nameClass, invert = false }: { party: Party; label: string; labelClass: string; nameClass: string; invert?: boolean }) {
  const contact = [party.email, party.phone, party.website].filter((v) => v.trim());
  const sub = invert ? "text-white/75" : "text-slate-600";
  return (
    <div className="min-w-0">
      <p className={labelClass}>{label}</p>
      <p className={nameClass}>{party.name.trim() || <span className={invert ? "text-white/40" : "text-slate-300"}>Name</span>}</p>
      <Multiline text={party.address} className={`mt-1 text-[11px] leading-relaxed ${sub}`} />
      {contact.length > 0 && <p className={`mt-1 break-words text-[11px] leading-relaxed ${sub}`}>{contact.join(" · ")}</p>}
      {party.taxId.trim() && <p className={`mt-1 text-[11px] ${invert ? "text-white/60" : "text-slate-500"}`}>Tax ID: {party.taxId.trim()}</p>}
    </div>
  );
}

export function InvoicePaper({ doc, today = todayIso(), className, style }: { doc: InvoiceDocument; today?: string; className?: string; style?: CSSProperties }) {
  const spec: InvoiceTemplateSpec = templateSpec(doc.branding.template);
  const totals = computeTotals(doc);
  const status = effectiveStatus(doc, totals, today);
  const meta = DOC_TYPES[doc.docType];
  const money = (n: number) => formatMoney(n, doc.currency);
  const qr = useQrDataUrl(doc.payment.link, doc.payment.showQr && doc.docType !== "receipt");
  const hasLineDiscount = doc.items.some((i) => i.discountPct > 0);
  const hasTax = doc.items.some((i) => i.taxPct > 0);
  const stamp = STAMP[status];
  const isReceipt = doc.docType === "receipt";
  const amountLabel = isReceipt ? "Amount received" : doc.docType === "quote" ? "Quote total" : "Amount due";
  const headline = isReceipt || doc.docType === "quote" ? totals.total : totals.balance;
  const H: CSSProperties = { fontFamily: fontStack(spec.heading) };
  const h = spec.header;
  const sidebar = h === "sidebar";
  const pad = h === "minimal" || h === "centered" ? "px-[18mm]" : h === "frame" ? "px-[17mm]" : sidebar ? "px-[10mm]" : "px-[14mm]";
  const businessName = doc.sender.name || "Your business";
  const contactLine = [doc.sender.email, doc.sender.phone, doc.sender.website].filter((v) => v.trim());

  const box = LOGO_BOX[doc.branding.logoSize];
  const logo = (extra = "") =>
    doc.branding.logo ? (
      <img src={doc.branding.logo} alt={`${businessName} logo`} className={`object-contain ${extra}`} style={{ maxHeight: box.h, maxWidth: box.w }} />
    ) : null;

  const label = {
    panel: "text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[color:var(--inv-accent)]",
    plain: "text-[9.5px] font-semibold uppercase tracking-[0.16em] text-slate-500",
    cards: "text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--inv-accent)]",
    lines: "border-t-2 pt-2 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-500",
  }[spec.parties];
  const nameClass = "mt-1.5 text-[13.5px] font-semibold text-slate-900";
  const metaRows: Array<[string, string]> = [
    ["Issue date", formatDate(doc.issueDate)],
    ...(doc.dueDate && !isReceipt ? ([[meta.dueLabel, formatDate(doc.dueDate)]] as Array<[string, string]>) : []),
    ...(doc.docType === "invoice" && doc.terms !== "custom" ? ([["Terms", PAYMENT_TERMS[doc.terms].label]] as Array<[string, string]>) : []),
    ...(doc.reference.trim() ? ([["Reference", doc.reference.trim()]] as Array<[string, string]>) : []),
  ];
  const metaBlock = (invert = false) => (
    <dl className="grid shrink-0 gap-1.5 text-[11px]">
      {metaRows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-6">
          <dt className={invert ? "text-white/65" : "text-slate-500"}>{k}</dt>
          <dd className={`font-medium tabular-nums ${invert ? "text-white" : "text-slate-900"}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
  const amountBlock = (invert = false, size = "text-[20px]") => (
    <div>
      <p className={invert ? "text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/70" : label.replace("border-t-2 pt-2 ", "")}>{amountLabel}</p>
      <p className={`mt-1 font-extrabold tabular-nums ${size} ${invert ? "text-white" : "text-slate-900"}`} style={H}>
        {money(headline)}
      </p>
    </div>
  );
  const numberPill = (
    <span className="mt-2 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold" style={{ background: mix(10), color: "var(--inv-accent)" }}>
      {doc.number || "—"}
    </span>
  );

  /* ---------------------------------- Header --------------------------------- */
  const headers: Record<Exclude<typeof h, "sidebar">, ReactNode> = {
    band: (
      <>
        <div className="h-[5px]" style={{ background: `linear-gradient(90deg, var(--inv-accent), ${mix(45, "#f472b6")})` }} />
        <div className={`flex items-start justify-between gap-6 ${pad} pt-[12mm]`}>
          <div className="min-w-0">
            {logo("mb-3")}
            <p className="text-[16px] font-bold tracking-tight text-slate-900" style={H}>{businessName}</p>
          </div>
          <div className="text-right">
            <p className="text-[30px] font-extrabold uppercase leading-none tracking-tight" style={{ ...H, color: "var(--inv-accent)" }}>{meta.label}</p>
            {numberPill}
          </div>
        </div>
      </>
    ),
    classic: (
      <div className={`${pad} pt-[14mm]`}>
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            {logo("mb-3")}
            <p className="text-[17px] font-bold text-slate-900" style={H}>{businessName}</p>
          </div>
          <div className="text-right">
            <p className="text-[30px] font-normal uppercase tracking-[0.18em] text-slate-900" style={H}>{meta.label}</p>
            <p className="mt-1 text-[12px] text-slate-600">No. {doc.number || "—"}</p>
          </div>
        </div>
        <div className="mt-5 border-y-[3px] border-double py-0.5" style={{ borderColor: "var(--inv-accent)" }} />
      </div>
    ),
    minimal: (
      <div className={`${pad} pt-[18mm]`}>
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">{logo() ?? <p className="text-[15px] font-semibold tracking-tight text-slate-900" style={H}>{businessName}</p>}</div>
          <div className="text-right">
            <p className="text-[26px] font-light tracking-tight text-slate-900" style={H}>{meta.label}</p>
            <p className="mt-1 text-[11px] tracking-wide text-slate-400">{doc.number || "—"}</p>
          </div>
        </div>
      </div>
    ),
    bold: (
      <div className="relative overflow-hidden px-[14mm] pb-[10mm] pt-[12mm] text-white" style={{ background: `linear-gradient(135deg, var(--inv-accent), ${mix(62, "#0f172a")})` }}>
        <div aria-hidden className="absolute -right-16 -top-20 size-64 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -bottom-24 right-24 size-48 rounded-full bg-white/[0.06]" />
        <div className="relative flex items-start justify-between gap-6">
          <div className="min-w-0">
            {logo("mb-4 rounded-lg bg-white p-1.5")}
            <p className="text-[34px] font-extrabold uppercase leading-none tracking-tight" style={H}>{meta.label}</p>
            <p className="mt-2 text-[12px] font-medium text-white/80">{doc.number || "—"}</p>
          </div>
          <div className="text-right">
            {amountBlock(true, "text-[28px]")}
            {doc.dueDate && !isReceipt && <p className="mt-2 text-[11px] text-white/80">{meta.dueLabel} {formatDate(doc.dueDate)}</p>}
          </div>
        </div>
      </div>
    ),
    letterhead: (
      <div className={`${pad} pt-[12mm]`}>
        <div className="flex items-center justify-between gap-6 pb-4" style={{ borderBottom: "2px solid var(--inv-accent)" }}>
          <div className="flex min-w-0 items-center gap-4">
            {logo()}
            <p className="text-[18px] font-semibold text-slate-900" style={H}>{businessName}</p>
          </div>
          <div className="text-right text-[10px] leading-relaxed text-slate-500">
            <Multiline text={doc.sender.address} />
            {contactLine.length > 0 && <p>{contactLine.join(" · ")}</p>}
          </div>
        </div>
        <div className="mt-7 flex items-end justify-between gap-6">
          <p className="text-[34px] leading-none text-slate-900" style={H}>{meta.label}</p>
          <p className="text-[12px] font-medium tracking-wide" style={{ color: "var(--inv-accent)" }}>{doc.number || "—"}</p>
        </div>
      </div>
    ),
    stripes: (
      <>
        <div className="h-[7px]" style={{ background: "var(--inv-accent)" }} />
        <div className="mt-[3px] h-[3px]" style={{ background: mix(45) }} />
        <div className={`flex items-start justify-between gap-6 ${pad} pt-[10mm]`}>
          <div className="min-w-0">
            {logo("mb-3")}
            <p className="text-[16px] font-bold uppercase tracking-wide text-slate-900" style={H}>{businessName}</p>
          </div>
          <div className="text-right">
            <p className="text-[28px] font-bold uppercase leading-none tracking-[0.06em] text-slate-900" style={H}>{meta.label}</p>
            <p className="mt-2 text-[11.5px] font-semibold" style={{ color: "var(--inv-accent)" }}># {doc.number || "—"}</p>
          </div>
        </div>
      </>
    ),
    centered: (
      <div className={`${pad} pt-[14mm] text-center`}>
        {logo("mx-auto mb-3")}
        <p className="text-[14px] font-semibold uppercase tracking-[0.25em] text-slate-700">{businessName}</p>
        <p className="mt-6 text-[36px] leading-none text-slate-900" style={H}>{meta.label}</p>
        <div className="mx-auto mt-4 h-[2px] w-14" style={{ background: "var(--inv-accent)" }} />
        <p className="mt-3 text-[11px] tracking-[0.2em] text-slate-500">{doc.number || "—"}</p>
      </div>
    ),
    corner: (
      <div className={`relative ${pad} pt-[13mm]`}>
        <div aria-hidden className="absolute -right-[26mm] -top-[30mm] size-[80mm] rounded-full" style={{ background: mix(14) }} />
        <div aria-hidden className="absolute right-[18mm] top-[10mm] size-[18mm] rounded-full" style={{ background: "var(--inv-accent)" }} />
        <div aria-hidden className="absolute right-[8mm] top-[30mm] size-[9mm] rotate-45 rounded-[2mm]" style={{ background: mix(40) }} />
        <div className="relative max-w-[60%]">
          {logo("mb-4")}
          <p className="text-[40px] font-bold leading-[0.95] tracking-tight text-slate-900" style={H}>{meta.label}</p>
          <p className="mt-3 text-[12px] font-medium text-slate-500">
            {businessName} · <span style={{ color: "var(--inv-accent)" }}>{doc.number || "—"}</span>
          </p>
        </div>
      </div>
    ),
    split: (
      <div className="grid grid-cols-2">
        <div className="px-[14mm] pb-[9mm] pt-[13mm]">
          {logo("mb-3")}
          <p className="text-[17px] font-bold tracking-tight text-slate-900" style={H}>{businessName}</p>
          {contactLine.length > 0 && <p className="mt-1 text-[10.5px] leading-relaxed text-slate-500">{contactLine.join(" · ")}</p>}
        </div>
        <div className="flex flex-col justify-between px-[12mm] pb-[9mm] pt-[13mm] text-white" style={{ background: `linear-gradient(160deg, var(--inv-accent), ${mix(70, "#111827")})` }}>
          <div>
            <p className="text-[30px] font-extrabold uppercase leading-none" style={H}>{meta.label}</p>
            <p className="mt-2 text-[11px] text-white/80">{doc.number || "—"}</p>
          </div>
          <div className="mt-6">{amountBlock(true, "text-[24px]")}</div>
        </div>
      </div>
    ),
    aurora: (
      <div className={`relative overflow-hidden ${pad} pb-[8mm] pt-[13mm]`} style={{ background: `radial-gradient(ellipse 70% 120% at 100% 0%, ${mix(28)}, transparent 60%), radial-gradient(ellipse 60% 100% at 0% 0%, color-mix(in oklab, #f9a8d4 30%, white), transparent 60%), linear-gradient(180deg, ${mix(6)}, white)` }}>
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">
            {logo("mb-3")}
            <p className="text-[16px] font-bold text-slate-900" style={H}>{businessName}</p>
          </div>
          <div className="text-right">
            <p className="text-[32px] font-extrabold leading-none tracking-tight text-slate-900" style={H}>{meta.label}</p>
            {numberPill}
          </div>
        </div>
      </div>
    ),
    midnight: (
      <div className="relative overflow-hidden bg-[#0b1120] px-[14mm] pb-[10mm] pt-[13mm] text-white">
        <div aria-hidden className="absolute -right-10 -top-24 size-72 rounded-full opacity-40 blur-2xl" style={{ background: "var(--inv-accent)" }} />
        <div className="relative flex items-start justify-between gap-6">
          <div className="min-w-0">
            {logo("mb-4 rounded-lg bg-white p-1.5")}
            <p className="text-[15px] font-semibold text-white/90" style={H}>{businessName}</p>
            <p className="mt-5 text-[38px] font-bold uppercase leading-none tracking-tight" style={{ ...H, color: "var(--inv-accent)" }}>{meta.label}</p>
            <p className="mt-2 font-mono text-[11px] text-white/60">{doc.number || "—"}</p>
          </div>
          <div className="text-right">{amountBlock(true, "text-[26px]")}</div>
        </div>
        <div className="relative mt-7 h-px" style={{ background: "linear-gradient(90deg, var(--inv-accent), transparent)" }} />
      </div>
    ),
    frame: (
      <div className={`${pad} pt-[18mm] text-center`}>
        {logo("mx-auto mb-3")}
        <p className="text-[13px] uppercase tracking-[0.3em] text-slate-600">{businessName}</p>
        <div className="mt-5 flex items-center justify-center gap-3" style={{ color: "var(--inv-accent)" }}>
          <span className="h-px w-16" style={{ background: "var(--inv-accent)" }} />
          <span className="text-[12px]">✦</span>
          <span className="h-px w-16" style={{ background: "var(--inv-accent)" }} />
        </div>
        <p className="mt-4 text-[36px] leading-none text-slate-900" style={H}>{meta.label}</p>
        <p className="mt-3 text-[11px] italic text-slate-500">No. {doc.number || "—"}</p>
      </div>
    ),
    swiss: (
      <div className={`${pad} pt-[13mm]`}>
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0">{logo() ?? <p className="text-[14px] font-bold text-slate-900" style={H}>{businessName}</p>}</div>
          <p className="font-mono text-[11px] text-slate-500">{doc.number || "—"}</p>
        </div>
        <div className="mt-8 flex items-stretch gap-4">
          <span className="w-[3.5mm] shrink-0" style={{ background: "var(--inv-accent)" }} />
          <p className="text-[58px] font-bold lowercase leading-[0.85] tracking-[-0.04em] text-slate-900" style={H}>{meta.label}.</p>
        </div>
      </div>
    ),
  };

  /* --------------------------------- Parties --------------------------------- */
  const fromBlock = <PartyBlock party={doc.sender} label="From" labelClass={label} nameClass={nameClass} />;
  const toBlock = <PartyBlock party={doc.client} label={meta.partyLabel} labelClass={label} nameClass={nameClass} />;
  const lineStyle: CSSProperties | undefined = spec.parties === "lines" ? { borderColor: "var(--inv-accent)" } : undefined;
  const showAmountInParties = !["bold", "split", "midnight"].includes(h);
  let parties: ReactNode;
  if (spec.parties === "panel") {
    parties = (
      <div className="grid grid-cols-[1fr_1fr_auto] gap-6 rounded-2xl p-5" style={{ background: mix(6) }}>
        {fromBlock}
        {toBlock}
        <div className="flex flex-col justify-between gap-4 text-right">
          {metaBlock()}
          {showAmountInParties && amountBlock()}
        </div>
      </div>
    );
  } else if (spec.parties === "cards") {
    parties = (
      <div className="grid grid-cols-[1fr_1fr_0.9fr] gap-3">
        {[fromBlock, toBlock].map((b, i) => (
          <div key={i} className="rounded-xl border border-slate-200 p-4">
            {b}
          </div>
        ))}
        <div className="flex flex-col justify-between gap-3 rounded-xl p-4" style={{ background: mix(8) }}>
          {metaBlock()}
          {showAmountInParties && amountBlock(false, "text-[18px]")}
        </div>
      </div>
    );
  } else {
    parties = (
      <div className="grid grid-cols-[1fr_1fr_auto] gap-8">
        <div style={lineStyle} className="[&>div>p:first-child]:[border-color:inherit]">
          {fromBlock}
        </div>
        <div style={lineStyle} className="[&>div>p:first-child]:[border-color:inherit]">
          {toBlock}
        </div>
        <div className="flex flex-col gap-4">
          {metaBlock()}
          {showAmountInParties && spec.parties === "lines" && <div className="text-right">{amountBlock(false, "text-[18px]")}</div>}
        </div>
      </div>
    );
  }

  /* ---------------------------------- Items ---------------------------------- */
  const t = spec.table;
  const th = {
    tinted: "py-2.5 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-600 first:rounded-l-lg last:rounded-r-lg",
    ruled: "border-y border-slate-800 py-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-700",
    hairline: "border-b border-slate-200 pb-3 text-[9px] font-medium uppercase tracking-[0.2em] text-slate-400",
    dark: "py-2.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-white",
    zebra: "border-b-2 py-2.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-700",
    boxed: "border border-slate-300 bg-slate-50 py-2 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-slate-700",
    accent: "py-2.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-white",
  }[t];
  const theadStyle: CSSProperties | undefined = t === "tinted" ? { background: mix(9) } : t === "dark" ? { background: "#0f172a" } : t === "accent" ? { background: "var(--inv-accent)" } : t === "zebra" ? { borderColor: "var(--inv-accent)" } : undefined;
  const cell = `px-3 align-top ${t === "boxed" ? "border-x border-slate-300" : ""}`;
  const rowClass = () => `${t === "ruled" ? "border-b border-slate-300" : t === "boxed" ? "border-b border-slate-300" : "border-b border-slate-100"} break-inside-avoid`;
  const rowStyle = (i: number): CSSProperties | undefined => (t === "zebra" && i % 2 === 1 ? { background: mix(5) } : undefined);

  const items = (
    <table className="w-full border-collapse text-[11.5px]">
      <thead>
        <tr style={theadStyle}>
          <th className={`${th} ${cell} w-8 text-left [border-color:inherit]`}>#</th>
          <th className={`${th} ${cell} text-left [border-color:inherit]`}>Description</th>
          <th className={`${th} ${cell} w-14 text-right [border-color:inherit]`}>Qty</th>
          <th className={`${th} ${cell} w-24 text-right [border-color:inherit]`}>Rate</th>
          {hasLineDiscount && <th className={`${th} ${cell} w-14 text-right [border-color:inherit]`}>Disc.</th>}
          {hasTax && <th className={`${th} ${cell} w-14 text-right [border-color:inherit]`}>Tax</th>}
          <th className={`${th} ${cell} w-28 text-right [border-color:inherit]`}>Amount</th>
        </tr>
      </thead>
      <tbody>
        {doc.items.map((item, i) => (
          <tr key={item.id} className={rowClass()} style={rowStyle(i)}>
            <td className={`${cell} py-3 tabular-nums text-slate-400`}>{String(i + 1).padStart(2, "0")}</td>
            <td className={`${cell} py-3`}>
              <p className="font-medium text-slate-900">{item.description.trim() || <span className="text-slate-300">Item description</span>}</p>
              <Multiline text={item.details} className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500" />
            </td>
            <td className={`${cell} py-3 text-right tabular-nums text-slate-700`}>{formatQuantity(item.quantity)}</td>
            <td className={`${cell} py-3 text-right tabular-nums text-slate-700`}>{money(item.unitPrice)}</td>
            {hasLineDiscount && <td className={`${cell} py-3 text-right tabular-nums text-slate-500`}>{item.discountPct ? formatPercent(item.discountPct) : "—"}</td>}
            {hasTax && <td className={`${cell} py-3 text-right tabular-nums text-slate-500`}>{item.taxPct ? formatPercent(item.taxPct) : "—"}</td>}
            <td className={`${cell} py-3 text-right font-semibold tabular-nums text-slate-900`}>{money(totals.lines[i]?.amount ?? 0)}</td>
          </tr>
        ))}
        {doc.items.length === 0 && (
          <tr>
            <td colSpan={7} className="py-8 text-center text-slate-300">
              Add line items to see them here
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );

  /* ---------------------------------- Totals --------------------------------- */
  const row = (k: string, v: string, strong = false) => (
    <div key={k} className={`flex justify-between gap-8 py-1 ${strong ? "font-semibold text-slate-900" : "text-slate-600"}`}>
      <span>{k}</span>
      <span className="tabular-nums">{v}</span>
    </div>
  );
  const s = spec.totals;
  const totalLine =
    s === "pill" || s === "dark" ? (
      <div className="mt-2 flex items-center justify-between gap-8 rounded-xl px-4 py-3 text-white" style={{ background: s === "dark" ? "#0f172a" : "var(--inv-accent)" }}>
        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/80">Total</span>
        <span className="text-[17px] font-bold tabular-nums" style={H}>{money(totals.total)}</span>
      </div>
    ) : s === "bar" ? (
      <div className="mt-2 flex items-center justify-between gap-8 border-l-4 py-2 pl-3" style={{ borderColor: "var(--inv-accent)", background: mix(7) }}>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-700">Total</span>
        <span className="pr-3 text-[18px] font-bold tabular-nums text-slate-900" style={H}>{money(totals.total)}</span>
      </div>
    ) : s === "boxed" ? (
      <div className="mt-2 flex items-center justify-between gap-8 rounded-lg border-2 px-4 py-2.5" style={{ borderColor: "var(--inv-accent)" }}>
        <span className="text-[11px] font-bold uppercase tracking-[0.12em]" style={{ color: "var(--inv-accent)" }}>Total</span>
        <span className="text-[17px] font-bold tabular-nums text-slate-900" style={H}>{money(totals.total)}</span>
      </div>
    ) : (
      <div className="mt-2 flex items-baseline justify-between gap-8 border-t border-slate-800 pt-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-900">Total</span>
        <span className="border-b-[3px] border-double text-[18px] font-bold tabular-nums" style={{ ...H, color: "var(--inv-accent)", borderColor: "var(--inv-accent)" }}>
          {money(totals.total)}
        </span>
      </div>
    );
  const totalsBlock = (
    <div className="flex justify-end break-inside-avoid">
      <div className="w-[78mm] text-[11.5px]">
        {row("Subtotal", money(totals.subtotal))}
        {totals.lineDiscounts > 0 && row("Item discounts", `−${money(totals.lineDiscounts)}`)}
        {totals.invoiceDiscount > 0 && row(doc.discount.type === "percent" ? `Discount (${formatPercent(doc.discount.value)})` : "Discount", `−${money(totals.invoiceDiscount)}`)}
        {totals.taxes.map((tx) => row(`Tax ${formatPercent(tx.rate)}`, money(tx.amount)))}
        {totals.shipping > 0 && row("Shipping", money(totals.shipping))}
        {totalLine}
        {totals.paid > 0 && !isReceipt && (
          <div className="mt-2">
            {row("Paid to date", `−${money(totals.paid)}`)}
            {row("Balance due", money(totals.balance), true)}
          </div>
        )}
      </div>
    </div>
  );

  /* ---------------------------------- Footer --------------------------------- */
  const footLabel = label.replace("border-t-2 pt-2 ", "");
  const hasPayment = (doc.payment.instructions.trim() || qr) && !isReceipt;
  const footer = (
    <div className="grid grid-cols-[1fr_auto] gap-8 break-inside-avoid">
      <div className="min-w-0 space-y-5">
        {hasPayment && doc.payment.instructions.trim() && (
          <div>
            <p className={footLabel}>{doc.docType === "quote" ? "Payment options" : "How to pay"}</p>
            <Multiline text={doc.payment.instructions} className="mt-1.5 text-[11px] leading-relaxed text-slate-700" />
          </div>
        )}
        {doc.notes.trim() && (
          <div>
            <p className={footLabel}>Notes</p>
            <Multiline text={doc.notes} className="mt-1.5 text-[11px] leading-relaxed text-slate-700" />
          </div>
        )}
        {doc.termsText.trim() && (
          <div>
            <p className={footLabel}>Terms</p>
            <Multiline text={doc.termsText} className="mt-1.5 text-[10.5px] leading-relaxed text-slate-500" />
          </div>
        )}
      </div>
      <div className="flex flex-col items-end gap-5">
        {qr && !isReceipt && (
          <div className="flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2.5">
            <img src={qr} alt="Payment QR code" className="size-[26mm]" />
            <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">Scan to pay</span>
          </div>
        )}
        {(doc.signature.image || doc.signature.name.trim()) && (
          <div className="w-[52mm] text-center">
            {doc.signature.image && (
              <img src={doc.signature.image} alt="Signature" className="mx-auto h-[16mm] max-w-full object-contain" />
            )}
            <div className="mt-1 border-t border-slate-300 pt-1.5 text-[10px] text-slate-500">{doc.signature.name.trim() || "Authorised signature"}</div>
          </div>
        )}
      </div>
    </div>
  );

  const stampEl = stamp && (
    <div
      aria-hidden
      className="pointer-events-none absolute right-[16mm] top-[62mm] rotate-[-14deg] rounded-xl border-[3px] px-5 py-1.5 text-[26px] font-black uppercase tracking-[0.2em] opacity-80"
      style={{ color: stamp.color, borderColor: stamp.color, fontFamily: "ui-sans-serif, system-ui, sans-serif", mixBlendMode: "multiply" }}
    >
      {stamp.label}
    </div>
  );

  const pageStyle: CSSProperties = { "--inv-accent": doc.branding.accent, fontFamily: fontStack(spec.font), ...style } as CSSProperties;
  const article = (children: ReactNode) => (
    <article className={`invoice-paper relative flex min-h-[297mm] w-[210mm] flex-col overflow-hidden bg-white text-slate-900 ${className ?? ""}`} style={pageStyle} aria-label={`${meta.label} ${doc.number}`} data-template={spec.id}>
      {spec.frame && <div aria-hidden className={`pointer-events-none absolute inset-[7mm] ${spec.frame === "double" ? "border-[3px] border-double" : "border"}`} style={{ borderColor: "var(--inv-accent)" }} />}
      {children}
      {stampEl}
    </article>
  );

  /* ---------------------------- Sidebar layout ----------------------------- */
  if (sidebar) {
    return article(
      <div className="grid min-h-[297mm] flex-1 grid-cols-[64mm_1fr]">
        <aside className="flex flex-col gap-7 px-[8mm] py-[14mm] text-white" style={{ background: `linear-gradient(180deg, var(--inv-accent), ${mix(72, "#0f172a")})` }}>
          <div>
            {logo("mb-4 rounded-lg bg-white p-1.5")}
            <p className="text-[16px] font-bold leading-snug" style={H}>{businessName}</p>
          </div>
          <PartyBlock party={{ ...doc.sender, name: "" }} label="Contact" labelClass="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-white/60" nameClass="hidden" invert />
          {metaBlock(true)}
          <div className="mt-auto">{amountBlock(true, "text-[24px]")}</div>
        </aside>
        <div className="flex min-w-0 flex-col px-[10mm] py-[14mm]">
          <p className="text-[34px] font-extrabold uppercase leading-none tracking-tight" style={{ ...H, color: "var(--inv-accent)" }}>{meta.label}</p>
          <p className="mt-2 text-[11.5px] font-medium text-slate-500">{doc.number || "—"}</p>
          <div className="mt-8">{toBlock}</div>
          <div className="mt-8">{items}</div>
          <div className="mt-6">{totalsBlock}</div>
          <div className="mt-10">{footer}</div>
        </div>
      </div>,
    );
  }

  return article(
    <>
      {headers[h]}
      <div className={`${pad} ${h === "minimal" || h === "centered" || h === "frame" ? "mt-12" : "mt-8"}`}>{parties}</div>
      <div className={`${pad} mt-8`}>{items}</div>
      <div className={`${pad} mt-6`}>{totalsBlock}</div>
      <div className={`${pad} mt-10`}>{footer}</div>
      <div className="flex-1" />
      <div className={`${pad} ${spec.frame ? "pb-[13mm]" : "pb-[10mm]"} pt-8 text-center text-[9px] tracking-wide text-slate-400`}>{[doc.sender.name, doc.sender.email, doc.sender.website].filter((v) => v.trim()).join("  ·  ")}</div>
      {h === "stripes" && (
        <>
          <div className="h-[3px]" style={{ background: mix(45) }} />
          <div className="mt-[3px] h-[7px]" style={{ background: "var(--inv-accent)" }} />
        </>
      )}
    </>,
  );
}
