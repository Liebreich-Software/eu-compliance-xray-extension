import { auditDomainDns } from "../lib/dns-engine.js";
import { runLiveDomComplianceAudit, showPageToast, togglePageHighlights } from "../lib/dom-scanner.js";
import { computeScore } from "../lib/scoring.js";

const MENU_SCAN_PAGE = "liebreich-xray-scan-page";
const STORAGE_LAST_SCAN_KEY = "lastWebsiteScan";

function isInspectableUrl(url) {
  if (!url || typeof url !== "string") return false;
  return url.startsWith("https://") || url.startsWith("http://");
}

async function updateBadgeForScan(tabId, findings) {
  try {
    const { grade, tone } = computeScore(findings);
    const colors = {
      good: "#067647",
      ok: "#1849a9",
      warn: "#b54708",
      critical: "#b42318"
    };
    await chrome.action.setBadgeText({ tabId, text: grade });
    await chrome.action.setBadgeBackgroundColor({ tabId, color: colors[tone] || "#1849a9" });
  } catch {
    // Tab may have closed before badge update completed
  }
}

async function executeFullTabScan(tab) {
  if (!tab || typeof tab.id !== "number") {
    return { ok: false, error: "no_active_tab" };
  }
  if (!isInspectableUrl(tab.url)) {
    return { ok: false, error: "restricted_page", url: tab.url || "" };
  }

  let domResult;
  try {
    const injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: runLiveDomComplianceAudit
    });
    domResult = injected?.[0]?.result;
  } catch (err) {
    return {
      ok: false,
      error: "permission_or_injection_failed",
      message: err?.message || "Could not inspect this tab."
    };
  }

  if (!domResult) {
    return { ok: false, error: "empty_scan_result" };
  }

  const dnsResult = await auditDomainDns(domResult.hostname);

  const combinedFindings = [...(domResult.findings || []), ...(dnsResult.findings || [])];
  const combinedPassed = [...(domResult.passed || []), ...(dnsResult.passed || [])];
  const summary = computeScore(combinedFindings);

  const payload = {
    ok: true,
    mode: "website",
    tabId: tab.id,
    url: domResult.url,
    hostname: domResult.hostname,
    domain: dnsResult.domain || domResult.hostname,
    title: domResult.title,
    targetLabel: domResult.hostname || domResult.url,
    scannedAt: domResult.scannedAt,
    metrics: domResult.metrics,
    dns: {
      skipped: Boolean(dnsResult.skipped),
      reason: dnsResult.reason || null,
      mxProvider: dnsResult.mxProvider || null,
      dnssecValid: Boolean(dnsResult.dnssecValid),
      spf: dnsResult.spf || null,
      dmarc: dnsResult.dmarc || null,
      mtaSts: dnsResult.mtaSts || null,
      tlsRpt: dnsResult.tlsRpt || null,
      caaCount: dnsResult.caaCount || 0
    },
    findings: combinedFindings,
    passed: combinedPassed,
    highlightSelectors: domResult.highlightSelectors || [],
    summary
  };

  await chrome.storage.session.set({ [STORAGE_LAST_SCAN_KEY]: payload });
  await updateBadgeForScan(tab.id, combinedFindings);
  return payload;
}

chrome.runtime.onInstalled.addListener(async () => {
  try {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: MENU_SCAN_PAGE,
      title: "Liebreich EU Compliance X-Ray (BFSG · DSGVO · DMARC)",
      contexts: ["page"]
    });
  } catch (err) {
    console.error("Failed to register context menu:", err);
  }
});

async function openPanelSafely(windowId) {
  try {
    if (chrome.sidePanel?.open) {
      await chrome.sidePanel.open({ windowId });
    } else if (globalThis.browser?.sidebarAction?.open) {
      await globalThis.browser.sidebarAction.open();
    }
  } catch {
    // Ignore if browser window closed
  }
}

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_SCAN_PAGE || !tab) return;
  // Open Side Panel immediately inside user-gesture turn (before any await)
  if (typeof tab.windowId === "number") {
    void openPanelSafely(tab.windowId);
  }
  (async () => {
    const result = await executeFullTabScan(tab);
    if (result.ok && typeof tab.id === "number") {
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: showPageToast,
          args: [`Liebreich X-Ray: Note ${result.summary.grade} (${result.summary.score}/100) · ${result.summary.counts.p0} P0`]
        });
      } catch {
        // Ignore toast errors on restricted frames
      }
    }
  })();
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== "string") return false;

  if (message.type === "SCAN_ACTIVE_TAB") {
    (async () => {
      try {
        let targetTab = null;
        if (typeof message.tabId === "number") {
          targetTab = await chrome.tabs.get(message.tabId);
        } else {
          const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
          targetTab = active || null;
        }
        const result = await executeFullTabScan(targetTab);
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: "scan_exception", message: err?.message || String(err) });
      }
    })();
    return true;
  }

  if (message.type === "TOGGLE_HIGHLIGHTS") {
    (async () => {
      try {
        const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!active || typeof active.id !== "number") {
          sendResponse({ ok: false, error: "no_active_tab" });
          return;
        }
        const res = await chrome.scripting.executeScript({
          target: { tabId: active.id },
          func: togglePageHighlights,
          args: [message.selectors || [], Boolean(message.enable)]
        });
        sendResponse({ ok: true, ...(res?.[0]?.result || {}) });
      } catch (err) {
        sendResponse({ ok: false, error: "highlight_failed", message: err?.message || String(err) });
      }
    })();
    return true;
  }

  if (message.type === "AUDIT_DNS_HOST") {
    (async () => {
      try {
        const dns = await auditDomainDns(message.host || "");
        sendResponse({ ok: true, dns });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || String(err) });
      }
    })();
    return true;
  }

  return false;
});
