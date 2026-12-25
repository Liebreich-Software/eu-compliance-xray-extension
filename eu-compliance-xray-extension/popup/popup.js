import { detectDefaultLang, t } from "../lib/i18n.js";
import { buildCheckoutUrl, recommendFixPack } from "../lib/scoring.js";

const els = {
  brandSub: document.getElementById("brand-sub"),
  langBtn: document.getElementById("lang-btn"),
  deadlineStrip: document.getElementById("deadline-strip"),
  statusBox: document.getElementById("status-box"),
  resultCard: document.getElementById("result-card"),
  gradeOrb: document.getElementById("grade-orb"),
  gradeLetter: document.getElementById("grade-letter"),
  gradeScore: document.getElementById("grade-score"),
  targetHost: document.getElementById("target-host"),
  targetSub: document.getElementById("target-sub"),
  kpiP0: document.getElementById("kpi-p0"),
  kpiP1: document.getElementById("kpi-p1"),
  kpiP2: document.getElementById("kpi-p2"),
  kpiPass: document.getElementById("kpi-pass"),
  lblP0: document.getElementById("lbl-p0"),
  lblP1: document.getElementById("lbl-p1"),
  lblP2: document.getElementById("lbl-p2"),
  lblPass: document.getElementById("lbl-pass"),
  topFindingsWrap: document.getElementById("top-findings-wrap"),
  ctaCard: document.getElementById("cta-card"),
  ctaTitle: document.getElementById("cta-title"),
  ctaPrice: document.getElementById("cta-price"),
  ctaDesc: document.getElementById("cta-desc"),
  ctaLink: document.getElementById("cta-link"),
  openSidepanelBtn: document.getElementById("open-sidepanel-btn"),
  rescanBtn: document.getElementById("rescan-btn"),
  privacyFoot: document.getElementById("privacy-foot")
};

let currentLang = detectDefaultLang();
let lastScan = null;
let cachedWindowId = null;

function applyStaticLabels() {
  document.documentElement.lang = currentLang;
  els.brandSub.textContent = t(currentLang, "brandSub");
  els.langBtn.textContent = currentLang === "de" ? "EN" : "DE";
  els.deadlineStrip.textContent = t(currentLang, "deadlineBanner");
  els.lblP0.textContent = t(currentLang, "p0Label");
  els.lblP1.textContent = t(currentLang, "p1Label");
  els.lblP2.textContent = t(currentLang, "p2Label");
  els.lblPass.textContent = t(currentLang, "passedLabel");
  els.openSidepanelBtn.textContent = t(currentLang, "openSidePanel");
  els.rescanBtn.textContent = t(currentLang, "rescan");
  els.privacyFoot.textContent = `${t(currentLang, "zeroEgressBadge")} · ${t(currentLang, "ustgNote")}`;
}

function renderScan(scan) {
  lastScan = scan;
  if (!scan || !scan.ok) {
    els.resultCard.classList.add("hidden");
    els.topFindingsWrap.classList.add("hidden");
    els.ctaCard.classList.add("hidden");
    els.statusBox.classList.remove("hidden");
    els.statusBox.className = "status-banner";
    els.statusBox.textContent = scan?.error === "restricted_page"
      ? t(currentLang, "restrictedPage")
      : (scan?.message || t(currentLang, "noScanYet"));
    return;
  }

  els.statusBox.classList.add("hidden");
  els.resultCard.classList.remove("hidden");

  const { score, grade, tone, counts } = scan.summary;
  els.gradeOrb.className = `grade-orb tone-${tone}`;
  els.gradeLetter.textContent = grade;
  els.gradeScore.textContent = `${score}/100`;
  els.targetHost.textContent = scan.hostname || scan.url;
  els.targetSub.textContent = scan.dns?.skipped
    ? t(currentLang, "dnsUnavailable")
    : `MX: ${scan.dns.mxProvider || "—"} · DMARC: ${scan.dns.dmarc ? "OK/Set" : "Missing"}`;

  els.kpiP0.textContent = String(counts.p0);
  els.kpiP1.textContent = String(counts.p1);
  els.kpiP2.textContent = String(counts.p2);
  els.kpiPass.textContent = String((scan.passed || []).length);

  els.topFindingsWrap.replaceChildren();
  const topThree = (scan.findings || []).slice(0, 3);
  if (topThree.length > 0) {
    els.topFindingsWrap.classList.remove("hidden");
    for (const f of topThree) {
      const item = document.createElement("article");
      item.className = `finding-item sev-${(f.severity || "P2").toLowerCase()}`;

      const head = document.createElement("div");
      head.className = "finding-head";
      const pill = document.createElement("span");
      pill.className = `sev-pill ${(f.severity || "P2").toLowerCase()}`;
      pill.textContent = f.severity;
      const law = document.createElement("span");
      law.className = "finding-law";
      law.textContent = f.id;
      head.append(pill, law);

      const title = document.createElement("h2");
      title.className = "finding-title";
      title.textContent = currentLang === "de" ? f.titleDe : f.titleEn;

      item.append(head, title);
      els.topFindingsWrap.append(item);
    }
  } else {
    els.topFindingsWrap.classList.add("hidden");
  }

  const rec = recommendFixPack(scan.findings, "website");
  els.ctaCard.classList.remove("hidden");
  els.ctaTitle.textContent = currentLang === "de" ? rec.titleDe : rec.titleEn;
  els.ctaPrice.textContent = currentLang === "de" ? rec.priceLabelDe : rec.priceLabelEn;
  els.ctaDesc.textContent = currentLang === "de" ? rec.descDe : rec.descEn;
  els.ctaLink.href = buildCheckoutUrl(rec.id, scan.domain || scan.hostname, currentLang);
  els.ctaLink.textContent = t(currentLang, "openCheckout");
}

async function runPopupScan() {
  els.statusBox.classList.remove("hidden");
  els.statusBox.className = "status-banner";
  els.statusBox.textContent = t(currentLang, "scanning");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && typeof tab.windowId === "number") {
      cachedWindowId = tab.windowId;
    }
    const resp = await chrome.runtime.sendMessage({
      type: "SCAN_ACTIVE_TAB",
      tabId: tab?.id
    });
    renderScan(resp);
  } catch (err) {
    renderScan({ ok: false, message: err?.message || "Scan failed" });
  }
}

els.openSidepanelBtn.addEventListener("click", async () => {
  try {
    // Cross-browser: Chrome/Edge sidePanel API OR Firefox sidebarAction API (called BEFORE first await!)
    if (chrome.sidePanel?.open) {
      if (typeof cachedWindowId === "number") {
        const openOp = chrome.sidePanel.open({ windowId: cachedWindowId });
        await openOp;
        window.close();
        return;
      }
      const win = await chrome.windows.getCurrent();
      if (win?.id) {
        await chrome.sidePanel.open({ windowId: win.id });
        window.close();
      }
      return;
    }
    if (globalThis.browser?.sidebarAction?.open) {
      const openOp = globalThis.browser.sidebarAction.open();
      await openOp;
      window.close();
    }
  } catch {
    // Side panel API unavailable in standalone tab preview
  }
});

els.rescanBtn.addEventListener("click", async () => {
  await runPopupScan();
});

els.langBtn.addEventListener("click", async () => {
  currentLang = currentLang === "de" ? "en" : "de";
  await chrome.storage.local.set({ uiLang: currentLang });
  applyStaticLabels();
  if (lastScan) renderScan(lastScan);
});

async function init() {
  try {
    const stored = await chrome.storage.local.get("uiLang");
    if (stored.uiLang === "de" || stored.uiLang === "en") {
      currentLang = stored.uiLang;
    }
  } catch {
    // fallback to browser language
  }
  applyStaticLabels();
  await runPopupScan();
}

init();
