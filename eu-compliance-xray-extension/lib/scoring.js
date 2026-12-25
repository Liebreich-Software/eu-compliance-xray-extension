/**
 * Deterministic Compliance Risk Scoring, Contextual Liebreich § 19 UStG Fix-Pack Routing,
 * and Standalone Shareable HTML Audit Report Generator.
 *
 * STRICT COMPLIANCE INVARIANT:
 *   - All EUR prices are final prices under § 19 UStG (Endpreise, keine Umsatzsteuer, keine Steuernummer).
 *   - Deep-links match live https://liebreichsoftware.com/assets/order-form.js query params (?paket=...&domain=...).
 */

export const FIX_PACKS = [
  {
    id: "bundle-360-199",
    priceEur: 199,
    tagDe: "Meistgewählt · 360°-Paket",
    tagEn: "Flagship · 360° Pack",
    titleDe: "360° Website-Rechtssicherheit & Security Paket",
    titleEn: "360° Website Legal & Security Pack",
    priceLabelDe: "199 € Endpreis (§ 19 UStG)",
    priceLabelEn: "€199 final (§ 19 UStG)",
    descDe: "Bis zu 250 Unterseiten: WCAG 2.2 AA / BFSG, DSGVO-Fonts & Tracker, Impressum, DMARC/TLS + Copy-Paste-Code-Fixes & SHA-256-Siegel. 100 % anrechenbar auf das 48h-Fixpaket.",
    descEn: "Up to 250 pages: WCAG 2.2 AA / EAA, GDPR fonts & trackers, legal imprint, DMARC/TLS + copy-paste fixes & SHA-256 seal. 100% credited toward 48h Fix Sprint.",
    categories: ["bfsg", "legal"]
  },
  {
    id: "dmarc-befund-290",
    priceEur: 290,
    tagDe: "E-Mail & NIS2 · 24–48h",
    tagEn: "Email & NIS2 · 24–48h",
    titleDe: "DMARC / MTA-STS Sofort-Audit & DNS-Härtung",
    titleEn: "DMARC / MTA-STS Instant Audit & DNS Hardening",
    priceLabelDe: "290 € Endpreis (§ 19 UStG)",
    priceLabelEn: "€290 final (§ 19 UStG)",
    descDe: "Fertige Copy-Paste DNS-Records (SPF, DMARC p=quarantine/reject, MTA-STS, TLS-RPT, CAA) ohne Zustellungsausfall inkl. Live-Nachmessung in 24–48h.",
    descEn: "Copy-paste DNS zone records (SPF, DMARC p=quarantine/reject, MTA-STS, TLS-RPT, CAA) with zero-disruption rollout + live re-check in 24–48h.",
    categories: ["dns"]
  },
  {
    id: "erechnung-fix-390",
    priceEur: 390,
    tagDe: "Frist 01.01.2027 · 48h Fix",
    tagEn: "Deadline 01.01.2027 · 48h Fix",
    titleDe: "XRechnung / ZUGFeRD 48h-Fixpaket (EN 16931)",
    titleEn: "XRechnung / ZUGFeRD 48h Fix Pack (EN 16931)",
    priceLabelDe: "390 € Endpreis (§ 19 UStG)",
    priceLabelEn: "€390 final (§ 19 UStG)",
    descDe: "Behebung Ihrer BR-CO-10/15-, BR-DE-15-Leitweg-ID- & PDF/A-3-Fehler an Ihrem Musterbeleg auf 0 KoSIT-Fehler inkl. Ursachenliste & Prüfbericht binnen 48h.",
    descEn: "Fixes BR-CO-10/15 math, BR-DE-15 Leitweg-ID & PDF/A-3 issues on your sample invoice to 0 KoSIT failures with root-cause report within 48h.",
    categories: ["erechnung"]
  },
  {
    id: "bfsg-149",
    priceEur: 149,
    tagDe: "EU EAA / § 14 BFSG",
    tagEn: "EU EAA / § 14 BFSG",
    titleDe: "BFSG / WCAG 2.2 AA Komplett-Audit",
    titleEn: "EAA / WCAG 2.2 AA Full-Site Audit",
    priceLabelDe: "149 € Endpreis (§ 19 UStG)",
    priceLabelEn: "€149 final (§ 19 UStG)",
    descDe: "Deterministischer Crawl (bis 250 Seiten) mit exakten CSS-Selektoren, HTML/ARIA-Patches und Entwurf der § 14 BFSG Barrierefreiheitserklärung.",
    descEn: "Deterministic crawl (up to 250 pages) with exact CSS selectors, HTML/ARIA patches & Annex 3 accessibility statement draft.",
    categories: ["bfsg"]
  },
  {
    id: "sprint-48h-2900",
    priceEur: 2900,
    tagDe: "Turnkey 48h-Umsetzung",
    tagEn: "Turnkey 48h Remediation",
    titleDe: "48h BFSG, NIS2, DMARC & E-Rechnung Komplett-Fixpaket",
    titleEn: "48h Full BFSG, NIS2, DMARC & E-Invoice Remediation",
    priceLabelDe: "2.900 € Endpreis (§ 19 UStG · 50/50 Risiko-Teilung)",
    priceLabelEn: "€2,900 final (§ 19 UStG · 50/50 split)",
    descDe: "Direkte technische Umsetzung statt Overlay-Widget: 1.450 € Anzahlung, restliche 1.450 € erst nach Abnahme & grünem Nachmessungsbericht.",
    descEn: "Direct code remediation (no risky overlays): €1,450 kickoff deposit, remaining €1,450 only after green re-verification report.",
    directUrlDe: "https://liebreichsoftware.com/de/fixpaket-48h.html",
    directUrlEn: "https://liebreichsoftware.com/de/fixpaket-48h.html",
    categories: ["bfsg", "legal", "dns", "erechnung"]
  }
];

export function buildCheckoutUrl(packId, domain, lang = "de") {
  const pack = FIX_PACKS.find((p) => p.id === packId) || FIX_PACKS[0];
  if (pack.directUrlDe) {
    return lang === "en" ? pack.directUrlEn : pack.directUrlDe;
  }
  const base = lang === "en"
    ? "https://liebreichsoftware.com/pricing/"
    : "https://liebreichsoftware.com/tools/de/audit-beauftragen/";
  const params = new URLSearchParams();
  params.set(lang === "en" ? "plan" : "paket", pack.id);
  if (domain && typeof domain === "string" && domain.includes(".")) {
    params.set("domain", domain.trim().toLowerCase());
  }
  return `${base}?${params.toString()}`;
}

/**
 * Compute deterministic 0–100 score and A–F grade from findings + passed checks.
 */
export function computeScore(findings) {
  const list = Array.isArray(findings) ? findings : [];
  let penalty = 0;
  let p0 = 0;
  let p1 = 0;
  let p2 = 0;

  for (const f of list) {
    if (f.severity === "P0") {
      p0 += 1;
      penalty += 18;
    } else if (f.severity === "P1") {
      p1 += 1;
      penalty += 8;
    } else {
      p2 += 1;
      penalty += 3;
    }
  }

  const score = Math.max(0, Math.min(100, 100 - penalty));
  let grade = "A";
  let tone = "good";
  if (score < 40 || p0 >= 3) {
    grade = "F";
    tone = "critical";
  } else if (score < 58 || p0 >= 2) {
    grade = "D";
    tone = "critical";
  } else if (score < 74 || p0 >= 1) {
    grade = "C";
    tone = "warn";
  } else if (score < 90 || p1 >= 1) {
    grade = "B";
    tone = "ok";
  }

  return { score, grade, tone, counts: { p0, p1, p2, total: list.length } };
}

/**
 * Pick the highest-relevance self-serve Fix Pack based on actual detected findings.
 */
export function recommendFixPack(findings, context = "website") {
  if (context === "erechnung") {
    return FIX_PACKS.find((p) => p.id === "erechnung-fix-390");
  }
  const list = Array.isArray(findings) ? findings : [];
  const dnsCritical = list.filter((f) => f.category === "dns" && (f.severity === "P0" || f.severity === "P1")).length;
  const webCritical = list.filter((f) => (f.category === "bfsg" || f.category === "legal") && (f.severity === "P0" || f.severity === "P1")).length;

  if (dnsCritical > 0 && webCritical === 0) {
    return FIX_PACKS.find((p) => p.id === "dmarc-befund-290");
  }
  if (webCritical > 0 && dnsCritical === 0 && list.every((f) => f.category === "bfsg")) {
    return FIX_PACKS.find((p) => p.id === "bfsg-149");
  }
  return FIX_PACKS.find((p) => p.id === "bundle-360-199");
}

function escapeHtml(val) {
  return String(val ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

/**
 * Generate a self-contained, zero-CDN standalone HTML compliance report ready to share with clients or auditors.
 */
export function generateHtmlAuditReport(reportData, lang = "de") {
  const isDe = lang !== "en";
  const allFindings = reportData.findings || [];
  const allPassed = reportData.passed || [];
  const summary = computeScore(allFindings);
  const recPack = recommendFixPack(allFindings, reportData.mode || "website");
  const checkoutUrl = buildCheckoutUrl(recPack.id, reportData.domain || "", lang);

  const findingRows = allFindings.map((f) => `
    <tr>
      <td><span class="sev sev-${escapeHtml((f.severity || "P2").toLowerCase())}">${escapeHtml(f.severity)}</span></td>
      <td><code>${escapeHtml(f.id)}</code><br><small>${escapeHtml(f.law || "")}</small></td>
      <td><strong>${escapeHtml(isDe ? f.titleDe : f.titleEn)}</strong><br><span class="muted">${escapeHtml(isDe ? f.detailDe : f.detailEn)}</span></td>
      <td><pre>${escapeHtml(f.fix || "")}</pre></td>
    </tr>`).join("");

  const passedRows = allPassed.map((p) => `<li>${escapeHtml(isDe ? p.labelDe : p.labelEn)}</li>`).join("");

  return `<!doctype html>
<html lang="${isDe ? "de" : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(isDe ? "EU-Compliance-Prüfbericht" : "EU Compliance Audit Report")} — ${escapeHtml(reportData.targetLabel || reportData.domain || "Report")}</title>
<style>
  body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:#f4f5f7;color:#111315;margin:0;padding:32px;line-height:1.5}
  .wrap{max-width:980px;margin:0 auto;background:#fff;border:1px solid #d9dee7;border-radius:16px;padding:32px;box-shadow:0 12px 32px rgba(17,19,21,.08)}
  .head{display:flex;justify-content:space-between;align-items:center;gap:16px;border-bottom:1px solid #e5e8ef;padding-bottom:20px;margin-bottom:24px}
  .grade{width:76px;height:76px;border-radius:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-weight:700;background:#1849a9}
  .grade.critical{background:#b42318}.grade.warn{background:#b54708}.grade.ok{background:#1849a9}.grade.good{background:#067647}
  .grade span{font-size:28px;line-height:1}.grade small{font-size:11px;opacity:.9}
  h1{margin:0 0 6px;font-size:22px}.meta{color:#505662;font-size:13px}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:20px 0 28px}
  .kpi{background:#f8f9fb;border:1px solid #e4e7ec;border-radius:10px;padding:12px 14px}
  .kpi strong{display:block;font-size:20px}.kpi span{font-size:12px;color:#505662}
  table{width:100%;border-collapse:collapse;font-size:13px;margin-top:12px}
  th,td{text-align:left;padding:10px;border-bottom:1px solid #e4e7ec;vertical-align:top}
  th{background:#f8f9fb;font-weight:600}
  .sev{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:700}
  .sev-p0{background:#fee4e2;color:#912018}.sev-p1{background:#fef0c7;color:#93370d}.sev-p2{background:#eef3fc;color:#1849a9}
  pre{margin:0;white-space:pre-wrap;word-break:break-word;background:#181a1f;color:#f8fafc;padding:8px;border-radius:8px;font-size:11.5px;max-width:300px}
  .muted{color:#505662}
  .cta{margin-top:28px;padding:18px 20px;border-radius:12px;background:#eef3fc;border:1px solid #c7d7f8;display:flex;justify-content:space-between;align-items:center;gap:16px}
  .cta a{background:#1849a9;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:600;white-space:nowrap}
  footer{margin-top:24px;font-size:12px;color:#505662;border-top:1px solid #e4e7ec;padding-top:14px}
</style>
</head>
<body>
<div class="wrap">
  <div class="head">
    <div>
      <h1>${escapeHtml(isDe ? "Liebreich EU Compliance X-Ray — Prüfbericht" : "Liebreich EU Compliance X-Ray — Audit Report")}</h1>
      <div class="meta">${escapeHtml(reportData.targetLabel || reportData.url || "Local File")} · ${escapeHtml(reportData.scannedAt || new Date().toISOString())} · 100 % lokal geprüft</div>
    </div>
    <div class="grade ${escapeHtml(summary.tone)}"><span>${escapeHtml(summary.grade)}</span><small>${summary.score}/100</small></div>
  </div>
  <div class="kpis">
    <div class="kpi"><strong>${summary.counts.p0}</strong><span>${isDe ? "Kritisch (P0)" : "Critical (P0)"}</span></div>
    <div class="kpi"><strong>${summary.counts.p1}</strong><span>${isDe ? "Hoch (P1)" : "High (P1)"}</span></div>
    <div class="kpi"><strong>${summary.counts.p2}</strong><span>${isDe ? "Hinweise (P2)" : "Advisory (P2)"}</span></div>
    <div class="kpi"><strong>${allPassed.length}</strong><span>${isDe ? "Bestanden" : "Passed"}</span></div>
  </div>
  <h2>${isDe ? "Festgestellte Befunde & Korrekturhinweise" : "Findings & Remediation"}</h2>
  ${allFindings.length > 0
    ? `<table><thead><tr><th>Priorität</th><th>Regel</th><th>Befund</th><th>Korrektur-Snippet</th></tr></thead><tbody>${findingRows}</tbody></table>`
    : `<p>${isDe ? "Keine offenen Verstöße in dieser Prüfung gefunden." : "No open violations detected in this scan."}</p>`}
  <h2>${isDe ? "Bestandene Prüfungen" : "Passed Checks"}</h2>
  <ul>${passedRows || `<li>${isDe ? "Keine Einträge" : "None"}</li>`}</ul>
  <div class="cta">
    <div>
      <strong>${escapeHtml(isDe ? recPack.titleDe : recPack.titleEn)} — ${escapeHtml(isDe ? recPack.priceLabelDe : recPack.priceLabelEn)}</strong><br>
      <span class="muted">${escapeHtml(isDe ? recPack.descDe : recPack.descEn)}</span>
    </div>
    <a href="${escapeHtml(checkoutUrl)}" target="_blank" rel="noopener noreferrer">${isDe ? "Fixpaket ansehen →" : "View Fix Pack →"}</a>
  </div>
  <footer>
    ${isDe
      ? "Erstellt mit Liebreich EU Compliance & E-Rechnung 2027 X-Ray (liebreichsoftware.com). Technische Erstprüfung — ersetzt keine Rechtsberatung. Alle Preise sind Endpreise gemäß § 19 UStG."
      : "Generated by Liebreich EU Compliance & E-Invoice 2027 X-Ray (liebreichsoftware.com). Technical pre-audit — not legal advice. Final EUR prices under German § 19 UStG."}
  </footer>
</div>
</body>
</html>`;
}
