import {
  DEMO_BROKEN_XRECHNUNG_UBL,
  DEMO_VALID_XRECHNUNG_UBL,
  extractXmlFromPdfBytes,
  validateErechnungXml
} from "../lib/erechnung-validator.js";
import { detectDefaultLang, t } from "../lib/i18n.js";
import {
  FIX_PACKS,
  buildCheckoutUrl,
  generateHtmlAuditReport,
  recommendFixPack
} from "../lib/scoring.js";

let currentLang = detectDefaultLang();
let currentWebsiteScan = null;
let currentInvoiceResult = null;
let activeFilter = "all";
let highlightsActive = false;

const els = {
  brandSub: document.getElementById("brand-sub"),
  langBtn: document.getElementById("lang-btn"),
  deadlineStrip: document.getElementById("deadline-strip"),
  tabWebsite: document.getElementById("tab-website"),
  tabErechnung: document.getElementById("tab-erechnung"),
  tabFixpacks: document.getElementById("tab-fixpacks"),
  panelWebsite: document.getElementById("panel-website"),
  panelErechnung: document.getElementById("panel-erechnung"),
  panelFixpacks: document.getElementById("panel-fixpacks"),

  spScanBtn: document.getElementById("sp-scan-btn"),
  spHighlightBtn: document.getElementById("sp-highlight-btn"),
  spExportHtmlBtn: document.getElementById("sp-export-html-btn"),
  spExportJsonBtn: document.getElementById("sp-export-json-btn"),
  permBanner: document.getElementById("perm-banner"),
  grantHostBtn: document.getElementById("grant-host-btn"),
  spStatus: document.getElementById("sp-status"),
  spScoreCard: document.getElementById("sp-score-card"),
  spGradeOrb: document.getElementById("sp-grade-orb"),
  spGradeLetter: document.getElementById("sp-grade-letter"),
  spGradeScore: document.getElementById("sp-grade-score"),
  spTargetHost: document.getElementById("sp-target-host"),
  spTargetSub: document.getElementById("sp-target-sub"),
  spKpiP0: document.getElementById("sp-kpi-p0"),
  spKpiP1: document.getElementById("sp-kpi-p1"),
  spKpiP2: document.getElementById("sp-kpi-p2"),
  spKpiPass: document.getElementById("sp-kpi-pass"),
  spLblP0: document.getElementById("sp-lbl-p0"),
  spLblP1: document.getElementById("sp-lbl-p1"),
  spLblP2: document.getElementById("sp-lbl-p2"),
  spLblPass: document.getElementById("sp-lbl-pass"),
  spFilterRow: document.getElementById("sp-filter-row"),
  spFindingsList: document.getElementById("sp-findings-list"),
  spPassedCard: document.getElementById("sp-passed-card"),
  spPassedHeading: document.getElementById("sp-passed-heading"),
  spPassedList: document.getElementById("sp-passed-list"),
  spCtaCard: document.getElementById("sp-cta-card"),
  spCtaTitle: document.getElementById("sp-cta-title"),
  spCtaPrice: document.getElementById("sp-cta-price"),
  spCtaDesc: document.getElementById("sp-cta-desc"),
  spCtaLink: document.getElementById("sp-cta-link"),

  dropzone: document.getElementById("dropzone"),
  dropTitle: document.getElementById("drop-title"),
  dropSub: document.getElementById("drop-sub"),
  pickFileBtn: document.getElementById("pick-file-btn"),
  fileInput: document.getElementById("file-input"),
  demoValidBtn: document.getElementById("demo-valid-btn"),
  demoBrokenBtn: document.getElementById("demo-broken-btn"),
  invExportHtmlBtn: document.getElementById("inv-export-html-btn"),
  invStatus: document.getElementById("inv-status"),
  invMetaCard: document.getElementById("inv-meta-card"),
  invMetaTitle: document.getElementById("inv-meta-title"),
  invMetaGrid: document.getElementById("inv-meta-grid"),
  invFindingsList: document.getElementById("inv-findings-list"),
  invPassedCard: document.getElementById("inv-passed-card"),
  invPassedHeading: document.getElementById("inv-passed-heading"),
  invPassedList: document.getElementById("inv-passed-list"),
  invCtaCard: document.getElementById("inv-cta-card"),
  invCtaTitle: document.getElementById("inv-cta-title"),
  invCtaPrice: document.getElementById("inv-cta-price"),
  invCtaDesc: document.getElementById("inv-cta-desc"),
  invCtaLink: document.getElementById("inv-cta-link"),

  ustgBanner: document.getElementById("ustg-banner"),
  packsList: document.getElementById("packs-list"),
  privacyDetail: document.getElementById("privacy-detail")
};

function switchTab(tabName) {
  const map = {
    website: [els.tabWebsite, els.panelWebsite],
    erechnung: [els.tabErechnung, els.panelErechnung],
    fixpacks: [els.tabFixpacks, els.panelFixpacks]
  };
  for (const [key, [btn, panel]] of Object.entries(map)) {
    const active = key === tabName;
    btn.setAttribute("aria-selected", active ? "true" : "false");
    panel.classList.toggle("hidden", !active);
  }
}

function applyLabels() {
  document.documentElement.lang = currentLang;
  els.brandSub.textContent = t(currentLang, "brandSub");
  els.langBtn.textContent = currentLang === "de" ? "EN" : "DE";
  els.deadlineStrip.textContent = t(currentLang, "deadlineBanner");
  els.tabWebsite.textContent = t(currentLang, "tabWebsite");
  els.tabErechnung.textContent = t(currentLang, "tabErechnung");
  els.tabFixpacks.textContent = t(currentLang, "tabFixPacks");

  els.spScanBtn.textContent = t(currentLang, "scanNow");
  els.spHighlightBtn.textContent = highlightsActive
    ? t(currentLang, "highlightToggleOff")
    : t(currentLang, "highlightToggleOn");
  els.spExportHtmlBtn.textContent = t(currentLang, "exportHtml");
  els.spExportJsonBtn.textContent = t(currentLang, "exportJson");
  els.grantHostBtn.textContent = t(currentLang, "enableMultiTab");
  els.spLblP0.textContent = t(currentLang, "p0Label");
  els.spLblP1.textContent = t(currentLang, "p1Label");
  els.spLblP2.textContent = t(currentLang, "p2Label");
  els.spLblPass.textContent = t(currentLang, "passedLabel");
  els.spPassedHeading.textContent = t(currentLang, "passedLabel");

  els.dropTitle.textContent = t(currentLang, "dropTitle");
  els.dropSub.textContent = t(currentLang, "dropSub");
  els.pickFileBtn.textContent = t(currentLang, "pickFile");
  els.demoValidBtn.textContent = t(currentLang, "demoValid");
  els.demoBrokenBtn.textContent = t(currentLang, "demoBroken");
  els.invExportHtmlBtn.textContent = t(currentLang, "exportHtml");
  els.invMetaTitle.textContent = t(currentLang, "invoiceSummary");
  els.invPassedHeading.textContent = t(currentLang, "passedLabel");

  els.ustgBanner.textContent = t(currentLang, "ustgNote");
  els.privacyDetail.textContent = t(currentLang, "privacyNote");
  renderFixPacksCatalog();
}

function buildFindingCard(f) {
  const item = document.createElement("article");
  item.className = `finding-item sev-${(f.severity || "P2").toLowerCase()}`;

  const head = document.createElement("div");
  head.className = "finding-head";
  const pill = document.createElement("span");
  pill.className = `sev-pill ${(f.severity || "P2").toLowerCase()}`;
  pill.textContent = `${f.severity} · ${f.id}`;
  const law = document.createElement("span");
  law.className = "finding-law";
  law.textContent = f.law || "";
  head.append(pill, law);

  const title = document.createElement("h3");
  title.className = "finding-title";
  title.textContent = currentLang === "de" ? f.titleDe : f.titleEn;

  const detail = document.createElement("p");
  detail.className = "finding-detail";
  detail.textContent = currentLang === "de" ? f.detailDe : f.detailEn;

  item.append(head, title, detail);

  if (f.fix) {
    const fixBox = document.createElement("div");
    fixBox.className = "fix-box";
    const code = document.createElement("pre");
    code.className = "fix-code";
    code.textContent = f.fix;
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary btn-sm";
    copyBtn.textContent = t(currentLang, "copyFix");
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(f.fix);
        copyBtn.textContent = t(currentLang, "copied");
        setTimeout(() => { copyBtn.textContent = t(currentLang, "copyFix"); }, 1400);
      } catch {
        // Clipboard permission unavailable in isolated test contexts
      }
    });
    fixBox.append(code, copyBtn);
    item.append(fixBox);
  }

  return item;
}

function renderWebsiteScan(scan) {
  currentWebsiteScan = scan;
  if (!scan || !scan.ok) {
    els.spScoreCard.classList.add("hidden");
    els.spFilterRow.classList.add("hidden");
    els.spFindingsList.classList.add("hidden");
    els.spPassedCard.classList.add("hidden");
    els.spCtaCard.classList.add("hidden");
    els.spHighlightBtn.classList.add("hidden");
    els.spExportHtmlBtn.classList.add("hidden");
    els.spExportJsonBtn.classList.add("hidden");
    els.spStatus.classList.remove("hidden");
    els.spStatus.className = scan?.error === "permission_or_injection_failed" ? "status-banner is-error" : "status-banner";
    els.spStatus.textContent = scan?.error === "restricted_page"
      ? t(currentLang, "restrictedPage")
      : (scan?.message || t(currentLang, "noScanYet"));
    if (scan?.error === "permission_or_injection_failed") {
      els.permBanner.classList.remove("hidden");
    }
    return;
  }

  els.spStatus.classList.add("hidden");
  els.permBanner.classList.add("hidden");
  els.spScoreCard.classList.remove("hidden");
  els.spFilterRow.classList.remove("hidden");
  els.spExportHtmlBtn.classList.remove("hidden");
  els.spExportJsonBtn.classList.remove("hidden");
  els.spHighlightBtn.classList.toggle("hidden", !(scan.highlightSelectors && scan.highlightSelectors.length > 0));

  const { score, grade, tone, counts } = scan.summary;
  els.spGradeOrb.className = `grade-orb tone-${tone}`;
  els.spGradeLetter.textContent = grade;
  els.spGradeScore.textContent = `${score}/100`;
  els.spTargetHost.textContent = scan.hostname || scan.url;
  els.spTargetSub.textContent = scan.dns?.skipped
    ? `${scan.metrics?.imagesTotal ?? 0} imgs · ${scan.metrics?.inputsTotal ?? 0} inputs · ${t(currentLang, "dnsUnavailable")}`
    : `MX: ${scan.dns.mxProvider} · DNSSEC: ${scan.dns.dnssecValid ? "OK" : "Off"} · ${scan.metrics?.contrastSampled ?? 0} contrast checks`;

  els.spKpiP0.textContent = String(counts.p0);
  els.spKpiP1.textContent = String(counts.p1);
  els.spKpiP2.textContent = String(counts.p2);
  els.spKpiPass.textContent = String((scan.passed || []).length);

  renderFilteredFindings();

  els.spPassedList.replaceChildren();
  const passed = scan.passed || [];
  if (passed.length > 0) {
    els.spPassedCard.classList.remove("hidden");
    for (const p of passed) {
      const div = document.createElement("div");
      div.className = "passed-item";
      div.textContent = `✓ ${currentLang === "de" ? p.labelDe : p.labelEn}`;
      els.spPassedList.append(div);
    }
  } else {
    els.spPassedCard.classList.add("hidden");
  }

  const rec = recommendFixPack(scan.findings, "website");
  els.spCtaCard.classList.remove("hidden");
  els.spCtaTitle.textContent = currentLang === "de" ? rec.titleDe : rec.titleEn;
  els.spCtaPrice.textContent = currentLang === "de" ? rec.priceLabelDe : rec.priceLabelEn;
  els.spCtaDesc.textContent = currentLang === "de" ? rec.descDe : rec.descEn;
  els.spCtaLink.href = buildCheckoutUrl(rec.id, scan.domain || scan.hostname, currentLang);
  els.spCtaLink.textContent = t(currentLang, "openCheckout");
  renderFixPacksCatalog();
}

function renderFilteredFindings() {
  if (!currentWebsiteScan?.ok) return;
  els.spFindingsList.replaceChildren();
  const list = (currentWebsiteScan.findings || []).filter((f) => activeFilter === "all" || f.category === activeFilter);
  if (list.length === 0) {
    els.spFindingsList.classList.add("hidden");
    return;
  }
  els.spFindingsList.classList.remove("hidden");
  for (const f of list) {
    els.spFindingsList.append(buildFindingCard(f));
  }
}

function renderInvoiceResult(result) {
  currentInvoiceResult = result;
  els.invStatus.classList.remove("hidden");
  els.invStatus.className = result.ok ? "status-banner is-good" : "status-banner is-error";
  els.invStatus.textContent = `${result.filename}: ${result.ok ? t(currentLang, "invoiceValid") : t(currentLang, "invoiceInvalid")}`;
  els.invExportHtmlBtn.classList.remove("hidden");

  if (result.metadata) {
    els.invMetaCard.classList.remove("hidden");
    els.invMetaGrid.replaceChildren();
    const pairs = [
      [t(currentLang, "fieldSyntax"), result.syntax],
      [t(currentLang, "fieldProfile"), result.profile.split(":").slice(-2).join(":") || result.profile],
      [t(currentLang, "fieldNumber"), result.metadata.invoiceNumber],
      [t(currentLang, "fieldDate"), result.metadata.issueDate],
      [t(currentLang, "fieldSeller"), result.metadata.sellerName],
      [t(currentLang, "fieldBuyer"), result.metadata.buyerName],
      [t(currentLang, "fieldLeitweg"), result.metadata.buyerReference],
      [t(currentLang, "fieldTotal"), result.metadata.payableFormatted]
    ];
    for (const [label, value] of pairs) {
      const cell = document.createElement("div");
      cell.className = "meta-cell";
      const sp = document.createElement("span");
      sp.textContent = label;
      const st = document.createElement("strong");
      st.textContent = value || "—";
      cell.append(sp, st);
      els.invMetaGrid.append(cell);
    }
  } else {
    els.invMetaCard.classList.add("hidden");
  }

  els.invFindingsList.replaceChildren();
  if (result.findings.length > 0) {
    els.invFindingsList.classList.remove("hidden");
    for (const f of result.findings) {
      els.invFindingsList.append(buildFindingCard(f));
    }
  } else {
    els.invFindingsList.classList.add("hidden");
  }

  els.invPassedList.replaceChildren();
  if (result.passed.length > 0) {
    els.invPassedCard.classList.remove("hidden");
    for (const p of result.passed) {
      const div = document.createElement("div");
      div.className = "passed-item";
      div.textContent = `✓ ${currentLang === "de" ? p.labelDe : p.labelEn}`;
      els.invPassedList.append(div);
    }
  } else {
    els.invPassedCard.classList.add("hidden");
  }

  const pack = recommendFixPack(result.findings, "erechnung");
  els.invCtaCard.classList.remove("hidden");
  els.invCtaTitle.textContent = currentLang === "de" ? pack.titleDe : pack.titleEn;
  els.invCtaPrice.textContent = currentLang === "de" ? pack.priceLabelDe : pack.priceLabelEn;
  els.invCtaDesc.textContent = currentLang === "de" ? pack.descDe : pack.descEn;
  els.invCtaLink.href = buildCheckoutUrl(pack.id, currentWebsiteScan?.domain || "", currentLang);
  els.invCtaLink.textContent = t(currentLang, "openCheckout");
}

async function handleInvoiceFile(file) {
  if (!file) return;
  const lower = file.name.toLowerCase();
  try {
    if (lower.endsWith(".pdf") || file.type === "application/pdf") {
      const buf = await file.arrayBuffer();
      const xml = await extractXmlFromPdfBytes(new Uint8Array(buf));
      if (!xml) {
        renderInvoiceResult({
          ok: false,
          filename: file.name,
          syntax: "PDF (No Embedded EN 16931 XML)",
          profile: "None",
          metadata: null,
          findings: [
            {
              id: "PDF-NO-EMBEDDED-XML",
              category: "erechnung",
              severity: "P0",
              law: "§ 14 UStG ab 01.01.2027 / ZUGFeRD 2.3",
              titleDe: "Kein eingebettetes ZUGFeRD-/Factur-X-XML in dieser PDF-Datei gefunden",
              titleEn: "No embedded ZUGFeRD/Factur-X XML found inside this PDF",
              detailDe: "Eine reine Bild-/Text-PDF-Rechnung gilt ab 01.01.2027 im deutschen B2B nicht mehr als E-Rechnung!",
              detailEn: "A plain visual PDF without embedded EN 16931 XML does NOT qualify as a German B2B e-invoice from 01.01.2027.",
              fix: "Configure your ERP/billing software to emit ZUGFeRD 2.3 (EN 16931 / Comfort) PDF/A-3 or XRechnung 3.0 XML."
            }
          ],
          passed: []
        });
        return;
      }
      renderInvoiceResult(validateErechnungXml(xml, `${file.name} (PDF/A-3 XML)`));
    } else {
      const text = await file.text();
      renderInvoiceResult(validateErechnungXml(text, file.name));
    }
  } catch (err) {
    renderInvoiceResult({
      ok: false,
      filename: file.name,
      syntax: "Read Error",
      profile: "—",
      metadata: null,
      findings: [
        {
          id: "FILE-READ-ERROR",
          category: "erechnung",
          severity: "P0",
          law: "Local File Parser",
          titleDe: "Datei konnte nicht gelesen werden",
          titleEn: "Could not read file",
          detailDe: err?.message || String(err),
          detailEn: err?.message || String(err),
          fix: "Upload a valid XRechnung .xml or ZUGFeRD PDF/A-3 .pdf file."
        }
      ],
      passed: []
    });
  }
}

function renderFixPacksCatalog() {
  els.packsList.replaceChildren();
  const domain = currentWebsiteScan?.domain || currentWebsiteScan?.hostname || "";
  for (const pack of FIX_PACKS) {
    const card = document.createElement("article");
    card.className = "card pack-card";
    const head = document.createElement("div");
    head.className = "pack-head";
    const title = document.createElement("strong");
    title.textContent = currentLang === "de" ? pack.titleDe : pack.titleEn;
    const price = document.createElement("span");
    price.className = "pack-price";
    price.textContent = currentLang === "de" ? pack.priceLabelDe : pack.priceLabelEn;
    head.append(title, price);

    const desc = document.createElement("p");
    desc.className = "finding-detail";
    desc.textContent = currentLang === "de" ? pack.descDe : pack.descEn;

    const link = document.createElement("a");
    link.className = "btn btn-primary btn-sm";
    link.href = buildCheckoutUrl(pack.id, domain, currentLang);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = t(currentLang, "openCheckout");

    card.append(head, desc, link);
    els.packsList.append(card);
  }
}

function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function triggerScan() {
  els.spStatus.classList.remove("hidden");
  els.spStatus.className = "status-banner";
  els.spStatus.textContent = t(currentLang, "scanning");
  highlightsActive = false;
  try {
    const resp = await chrome.runtime.sendMessage({ type: "SCAN_ACTIVE_TAB" });
    renderWebsiteScan(resp);
  } catch (err) {
    renderWebsiteScan({ ok: false, message: err?.message || "Scan error" });
  }
}

// Event bindings (100% external JS, zero inline handlers)
els.tabWebsite.addEventListener("click", () => switchTab("website"));
els.tabErechnung.addEventListener("click", () => switchTab("erechnung"));
els.tabFixpacks.addEventListener("click", () => switchTab("fixpacks"));

els.langBtn.addEventListener("click", async () => {
  currentLang = currentLang === "de" ? "en" : "de";
  try { await chrome.storage.local.set({ uiLang: currentLang }); } catch {}
  applyLabels();
  if (currentWebsiteScan) renderWebsiteScan(currentWebsiteScan);
  if (currentInvoiceResult) renderInvoiceResult(currentInvoiceResult);
});

els.spScanBtn.addEventListener("click", async () => {
  await triggerScan();
});

// Rule #20: invoke chrome.permissions.request synchronously BEFORE awaiting to preserve user gesture
els.grantHostBtn.addEventListener("click", async () => {
  try {
    const reqPromise = chrome.permissions.request({ origins: ["https://*/*", "http://*/*"] });
    const granted = await reqPromise;
    if (granted) {
      els.permBanner.classList.add("hidden");
      await triggerScan();
    }
  } catch {
    // Permission request dismissed or unsupported
  }
});

els.spHighlightBtn.addEventListener("click", async () => {
  if (!currentWebsiteScan?.ok) return;
  highlightsActive = !highlightsActive;
  await chrome.runtime.sendMessage({
    type: "TOGGLE_HIGHLIGHTS",
    selectors: currentWebsiteScan.highlightSelectors || [],
    enable: highlightsActive
  });
  els.spHighlightBtn.textContent = highlightsActive
    ? t(currentLang, "highlightToggleOff")
    : t(currentLang, "highlightToggleOn");
});

els.spExportHtmlBtn.addEventListener("click", () => {
  if (!currentWebsiteScan?.ok) return;
  const html = generateHtmlAuditReport(currentWebsiteScan, currentLang);
  const safeHost = (currentWebsiteScan.hostname || "website").replace(/[^a-z0-9.-]/gi, "_");
  triggerDownload(`liebreich-xray-${safeHost}.html`, html, "text/html;charset=utf-8");
});

els.spExportJsonBtn.addEventListener("click", () => {
  if (!currentWebsiteScan?.ok) return;
  const safeHost = (currentWebsiteScan.hostname || "website").replace(/[^a-z0-9.-]/gi, "_");
  triggerDownload(`liebreich-xray-${safeHost}.json`, JSON.stringify(currentWebsiteScan, null, 2), "application/json;charset=utf-8");
});

els.spFilterRow.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-filter]");
  if (!btn) return;
  activeFilter = btn.getAttribute("data-filter") || "all";
  els.spFilterRow.querySelectorAll("button[data-filter]").forEach((b) => {
    b.classList.toggle("is-active", b === btn);
  });
  renderFilteredFindings();
});

els.pickFileBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  els.fileInput.click();
});

els.dropzone.addEventListener("click", () => els.fileInput.click());
els.dropzone.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    els.fileInput.click();
  }
});

els.dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  els.dropzone.classList.add("is-dragover");
});
els.dropzone.addEventListener("dragleave", () => {
  els.dropzone.classList.remove("is-dragover");
});
els.dropzone.addEventListener("drop", async (e) => {
  e.preventDefault();
  els.dropzone.classList.remove("is-dragover");
  const file = e.dataTransfer?.files?.[0];
  if (file) await handleInvoiceFile(file);
});

els.fileInput.addEventListener("change", async () => {
  const file = els.fileInput.files?.[0];
  if (file) await handleInvoiceFile(file);
  els.fileInput.value = "";
});

els.demoValidBtn.addEventListener("click", () => {
  renderInvoiceResult(validateErechnungXml(DEMO_VALID_XRECHNUNG_UBL, "demo-valid-xrechnung-3.0.xml"));
});

els.demoBrokenBtn.addEventListener("click", () => {
  renderInvoiceResult(validateErechnungXml(DEMO_BROKEN_XRECHNUNG_UBL, "demo-broken-erp-export.xml"));
});

els.invExportHtmlBtn.addEventListener("click", () => {
  if (!currentInvoiceResult) return;
  const html = generateHtmlAuditReport({
    mode: "erechnung",
    targetLabel: currentInvoiceResult.filename,
    scannedAt: new Date().toISOString(),
    findings: currentInvoiceResult.findings,
    passed: currentInvoiceResult.passed
  }, currentLang);
  triggerDownload("liebreich-xrechnung-report.html", html, "text/html;charset=utf-8");
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "session" && changes.lastWebsiteScan?.newValue) {
    renderWebsiteScan(changes.lastWebsiteScan.newValue);
  }
});

async function init() {
  try {
    const local = await chrome.storage.local.get("uiLang");
    if (local.uiLang === "de" || local.uiLang === "en") {
      currentLang = local.uiLang;
    }
  } catch {}
  applyLabels();

  try {
    const session = await chrome.storage.session.get("lastWebsiteScan");
    if (session.lastWebsiteScan) {
      renderWebsiteScan(session.lastWebsiteScan);
    }
  } catch {}
}

init();
