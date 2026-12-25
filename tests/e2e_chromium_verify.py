#!/usr/bin/env python3
"""
Real Chromium 149 + Playwright End-to-End Verification for Liebreich EU Compliance & E-Rechnung 2027 X-Ray (MV3).
Uses Chromium 149 CDP (--enable-unsafe-extension-debugging + Extensions.loadUnpacked) to:
  1. Load the real unpacked Manifest V3 extension into Chromium 149 and obtain its real 32-char extension ID.
  2. Verify live DOM scanning against /broken.html (16 deliberate P0/P1/P2 BFSG/WCAG/DSGVO/DDG/AI-Act violations -> Grade F)
     AND /clean.html (0 findings, >=8 passed -> Grade A, anti-cheat proof).
  3. Verify rAF-batched on-page DOM highlight toggle marks offending elements.
  4. Verify real chrome.storage.session sync into chrome-extension://<id>/sidepanel/sidepanel.html,
     exact § 19 UStG Stripe checkout deep-link (?paket=bundle-360-199&domain=mustershop-demo.de),
     E-Rechnung 2027 Valid Demo (GREEN), real zlib-compressed ZUGFeRD PDF/A-3 file upload decoded in Chromium,
     and Broken Demo (RED catching BR-CO-10, BR-CO-15, BR-DE-15, BR-DE-2, BR-IBAN-MOD97 + 390 EUR CTA).
  5. Verify chrome-extension://<id>/popup/popup.html loads with 0 console/page errors.
  6. Capture 3 crisp 1280x800 store screenshots into store-assets/.
"""

import http.server
import json
import os
import shutil
import socket
import socketserver
import subprocess
import tempfile
import threading
import time
import urllib.request
import zlib
from pathlib import Path
from playwright.sync_api import sync_playwright

os.environ.pop("DBUS_SESSION_BUS_ADDRESS", None)
os.environ.pop("DISPLAY", None)

ROOT = Path("/srv/remote-workspace/_work/gen79_forgotten_assets_100x")
EXT_DIR = ROOT / "eu-compliance-xray-extension"
STORE_DIR = ROOT / "store-assets"
STORE_DIR.mkdir(parents=True, exist_ok=True)

BROKEN_HTML = """<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no, maximum-scale=1">
  <title>MusterShop GmbH — Online Store</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&display=swap">
  <script src="https://cdn.userway.org/widget.js" defer></script>
  <script src="https://www.googletagmanager.com/gtag/js?id=G-DEMO123" defer></script>
  <style>
    body { font-family: sans-serif; background: #ffffff; color: #1f2937; margin: 0; padding: 36px; }
    .hero { max-width: 720px; margin: 0 auto; background: #f8fafc; padding: 28px; border-radius: 16px; border: 1px solid #e2e8f0; }
    .low-contrast { color: #b8c0cc; background: #ffffff; padding: 8px; }
    .tiny-btn { width: 18px; height: 18px; border: 1px solid #94a3b8; background: #fff; }
    .chat-box { position: fixed; bottom: 20px; right: 20px; background: #1d4ed8; color: #fff; padding: 12px 16px; border-radius: 12px; }
  </style>
</head>
<body>
  <div class="hero">
    <h2>Willkommen im MusterShop (kein H1, kein main!)</h2>
    <p class="low-contrast">Dieser Hinweistext hat nur ~1.8:1 Kontrast und verletzt WCAG 2.2 AA (1.4.3).</p>
    <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='60'%3E%3Crect width='120' height='60' fill='%232563eb'/%3E%3C/svg%3E" width="120" height="60">
    <form style="margin-top:16px;">
      <input type="email" placeholder="E-Mail ohne Label">
      <button type="button" class="tiny-btn"></button>
    </form>
    <p style="margin-top:18px;font-size:12px;">Hinweis: Angaben gemäß § 5 TMG (veraltet).</p>
  </div>
  <div id="chatbot-widget" class="chat-box">Support Chat starten</div>
</body>
</html>
"""

CLEAN_HTML = """<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Saubere Demo-Website — WCAG 2.2 AA &amp; DSGVO konform</title>
  <style>
    body { font-family: sans-serif; background: #ffffff; color: #111315; margin: 0; padding: 36px; }
    main { max-width: 720px; margin: 0 auto; }
    a { color: #1849a9; }
    button { min-width: 44px; min-height: 44px; background: #1849a9; color: #ffffff; border: 0; border-radius: 8px; padding: 10px 16px; }
  </style>
</head>
<body>
  <a href="#main-content" class="skip-link">Zum Hauptinhalt springen</a>
  <main id="main-content">
    <h1>Barrierefreie &amp; DSGVO-konforme Seite</h1>
    <p>Alle Texte erreichen über 12:1 Kontrast, Schriftarten sind lokal, keine Tracker aktiv.</p>
    <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='60'%3E%3Crect width='120' height='60' fill='%231849a9'/%3E%3C/svg%3E" width="120" height="60" alt="Blaues Liebreich Beispielbanner">
    <form>
      <label for="clean-email">Geschäftliche E-Mail</label>
      <input id="clean-email" type="email" autocomplete="email">
      <button type="submit">Absenden</button>
    </form>
  </main>
  <footer>
    <a href="/impressum">Impressum</a> ·
    <a href="/datenschutz">Datenschutz</a> ·
    <a href="/barrierefreiheit">Erklärung zur Barrierefreiheit</a>
  </footer>
</body>
</html>
"""

ZUGFERD_CII_XML = """<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#conformant#urn:factur-x.eu:1p0:extended</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>ZF-PDF-2026-77</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261225</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>360 Grad Audit</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:CategoryCode>E</ram:CategoryCode><ram:RateApplicablePercent>0</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>199.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>KST-4200</ram:BuyerReference>
      <ram:SellerTradeParty>
        <ram:Name>MusterWerk GmbH</ram:Name>
        <ram:PostalTradeAddress><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Kunde AG</ram:Name>
        <ram:PostalTradeAddress><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
      </ram:BuyerTradeParty>
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>
      <ram:SpecifiedTradeSettlementPaymentMeans>
        <ram:TypeCode>58</ram:TypeCode>
        <ram:PayeePartyCreditorFinancialAccount><ram:IBANID>DE89370400440532013000</ram:IBANID></ram:PayeePartyCreditorFinancialAccount>
      </ram:SpecifiedTradeSettlementPaymentMeans>
      <ram:ApplicableTradeTax>
        <ram:CalculatedAmount>0.00</ram:CalculatedAmount>
        <ram:BasisAmount>199.00</ram:BasisAmount>
        <ram:CategoryCode>E</ram:CategoryCode>
        <ram:ExemptionReason>Kein Ausweis von Umsatzsteuer gemäß § 19 UStG.</ram:ExemptionReason>
        <ram:RateApplicablePercent>0</ram:RateApplicablePercent>
      </ram:ApplicableTradeTax>
      <ram:SpecifiedTradePaymentTerms><ram:Description>14 Tage</ram:Description></ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>199.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>199.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount>0.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>199.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>199.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>"""


class FixtureHandler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        body = CLEAN_HTML.encode("utf-8") if self.path.startswith("/clean") else BROKEN_HTML.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        return


def build_zugferd_pdf(dest: Path) -> Path:
    compressed = zlib.compress(ZUGFERD_CII_XML.encode("utf-8"))
    payload = (
        b"%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n"
        + f"2 0 obj\n<< /Filter /FlateDecode /Length {len(compressed)} >>\nstream\n".encode("latin1")
        + compressed
        + b"\nendstream\nendobj\n%%EOF\n"
    )
    dest.write_bytes(payload)
    return dest


def get_free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main() -> None:
    httpd = socketserver.TCPServer(("127.0.0.1", 0), FixtureHandler)
    http_port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    cdp_port = get_free_port()
    user_data_dir = Path(tempfile.mkdtemp(prefix="liebreich_xray_e2e_"))
    pdf_path = build_zugferd_pdf(user_data_dir / "zugferd-2.3-sample.pdf")

    console_errors = []
    page_errors = []

    err_log = user_data_dir / "chromium_stderr.log"
    err_fp = err_log.open("wb")
    proc = subprocess.Popen(
        [
            "/usr/bin/chromium",
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--disable-dev-shm-usage",
            "--no-first-run",
            "--disable-default-apps",
            "--enable-unsafe-extension-debugging",
            "--disable-features=DisableLoadExtensionCommandLineSwitch",
            f"--disable-extensions-except={EXT_DIR}",
            f"--load-extension={EXT_DIR}",
            f"--user-data-dir={user_data_dir}",
            f"--remote-debugging-port={cdp_port}",
            "--window-size=1280,800",
            "about:blank",
        ],
        stdout=subprocess.DEVNULL,
        stderr=err_fp,
    )

    try:
        cdp_ready = False
        for _ in range(120):
            if proc.poll() is not None:
                break
            try:
                ver = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{cdp_port}/json/version", timeout=2).read())
                print(f"[E2E] Chromium CDP ready: {ver.get('Browser')}", flush=True)
                cdp_ready = True
                break
            except Exception:
                time.sleep(0.5)
        if not cdp_ready:
            err_fp.flush()
            tail = err_log.read_text("utf-8", errors="replace")[-1200:]
            raise AssertionError(f"Chromium CDP failed to become ready (rc={proc.poll()}): {tail}")

        with sync_playwright() as p:
            browser = p.chromium.connect_over_cdp(f"http://127.0.0.1:{cdp_port}", timeout=30000)
            cdp = browser.new_browser_cdp_session()
            ext_id = ""
            # Check if --load-extension already registered the MV3 extension target
            for _ in range(15):
                tinfo = cdp.send("Target.getTargets").get("targetInfos", [])
                for ti in tinfo:
                    u = ti.get("url", "")
                    if u.startswith("chrome-extension://"):
                        ext_id = u.split("/")[2]
                        break
                if ext_id:
                    break
                time.sleep(0.3)
            if not ext_id:
                loaded = cdp.send("Extensions.loadUnpacked", {"path": str(EXT_DIR)})
                ext_id = loaded.get("id", "")
            assert ext_id and len(ext_id) == 32, f"Could not load unpacked MV3 extension (ext_id={ext_id!r})"
            print(f"[E2E] Real MV3 Extension loaded in Chromium 149 -> ID={ext_id}", flush=True)

            ctx = browser.contexts[0]

            # 1. Inspect deliberately broken page
            broken_page = ctx.new_page()
            broken_page.set_viewport_size({"width": 1280, "height": 800})
            broken_page.route("https://**", lambda route: route.abort())
            broken_page.goto(f"http://127.0.0.1:{http_port}/broken.html", wait_until="domcontentloaded")

            dom_script = (EXT_DIR / "lib" / "dom-scanner.js").read_text("utf-8")
            broken_scan = broken_page.evaluate(
                """async (src) => {
                    const mod = await import('data:text/javascript;base64,' + btoa(unescape(encodeURIComponent(src))));
                    return await mod.runLiveDomComplianceAudit();
                }""",
                dom_script,
            )
            broken_ids = {f["id"] for f in broken_scan["findings"]}
            expected_broken = {
                "WCAG-3.1.1-LANG",
                "WCAG-1.4.4-ZOOM",
                "WCAG-1.1.1-ALT",
                "WCAG-3.3.2-LABEL",
                "WCAG-4.1.2-NAME",
                "WCAG-1.4.3-CONTRAST",
                "WCAG-1.3.1-NO-H1",
                "WCAG-2.4.1-MAIN",
                "BFSG-14-STATEMENT",
                "BFSG-OVERLAY-RISK",
                "DSGVO-GOOGLE-FONTS",
                "TDDDG-25-TRACKERS",
                "DDG-5-IMPRESSUM",
                "DDG-OUTDATED-TMG",
                "DSGVO-13-PRIVACY",
                "AI-ACT-ART50",
            }
            missing = expected_broken - broken_ids
            assert not missing, f"Missed expected broken-page rules: {missing}"
            print(f"[E2E] Broken page caught all {len(expected_broken)}/16 expected BFSG/DSGVO/DDG/AI-Act rules (total={len(broken_ids)})", flush=True)

            # Test rAF highlight toggle on broken page
            hl_res = broken_page.evaluate(
                """async ({src, sels}) => {
                    const mod = await import('data:text/javascript;base64,' + btoa(unescape(encodeURIComponent(src))));
                    return await mod.togglePageHighlights(sels, true);
                }""",
                {"src": dom_script, "sels": broken_scan["highlightSelectors"]},
            )
            assert hl_res["active"] is True and hl_res["highlighted"] >= 3, f"Highlight toggle failed: {hl_res}"
            print(f"[E2E] On-page rAF highlight marked {hl_res['highlighted']} offending DOM elements", flush=True)

            # 2. Anti-cheat clean page check -> 0 findings!
            clean_page = ctx.new_page()
            clean_page.goto(f"http://127.0.0.1:{http_port}/clean.html", wait_until="domcontentloaded")
            clean_scan = clean_page.evaluate(
                """async (src) => {
                    const mod = await import('data:text/javascript;base64,' + btoa(unescape(encodeURIComponent(src))));
                    return await mod.runLiveDomComplianceAudit();
                }""",
                dom_script,
            )
            assert len(clean_scan["findings"]) == 0, f"Clean page produced false positives: {clean_scan['findings']}"
            assert len(clean_scan["passed"]) >= 8, f"Clean page expected >=8 passed checks, got {len(clean_scan['passed'])}"
            print(f"[E2E] Clean page PASSED with 0 findings and {len(clean_scan['passed'])} green checks", flush=True)

            # 3. Open real chrome-extension://<id>/sidepanel/sidepanel.html
            sp = ctx.new_page()
            sp.set_viewport_size({"width": 1280, "height": 800})
            sp.on("console", lambda m: console_errors.append(f"sp:{m.text}") if m.type == "error" else None)
            sp.on("pageerror", lambda e: page_errors.append(f"sp:{e}"))
            sp.goto(f"chrome-extension://{ext_id}/sidepanel/sidepanel.html", wait_until="domcontentloaded")

            # Push combined DOM + DNS scan via real chrome.storage.session -> tests live storage.onChanged reactivity!
            sp.evaluate(
                """async (domScan) => {
                    const { evaluateDnsRecords } = await import('../lib/dns-engine.js');
                    const { computeScore } = await import('../lib/scoring.js');
                    const dns = evaluateDnsRecords('mustershop-demo.de', {
                        rootTxt: ['"v=spf1 +all"'],
                        dmarcTxt: ['"v=DMARC1; p=none;"'],
                        mtaStsTxt: [],
                        tlsRptTxt: [],
                        caa: [],
                        mx: ['10 mustershop.mail.protection.outlook.com.'],
                        dnssecAd: false
                    });
                    const findings = [...domScan.findings, ...dns.findings];
                    const passed = [...domScan.passed, ...dns.passed];
                    const payload = {
                        ok: true,
                        mode: 'website',
                        url: 'https://mustershop-demo.de/',
                        hostname: 'mustershop-demo.de',
                        domain: 'mustershop-demo.de',
                        title: domScan.title,
                        targetLabel: 'mustershop-demo.de',
                        scannedAt: domScan.scannedAt,
                        metrics: domScan.metrics,
                        dns: { skipped: false, mxProvider: dns.mxProvider, dnssecValid: false, dmarc: dns.dmarc },
                        findings,
                        passed,
                        highlightSelectors: domScan.highlightSelectors,
                        summary: computeScore(findings)
                    };
                    await chrome.storage.session.set({ lastWebsiteScan: payload });
                }""",
                broken_scan,
            )
            sp.wait_for_selector("#sp-grade-letter:has-text('F')", timeout=8000)
            p0_val = int(sp.locator("#sp-kpi-p0").inner_text())
            assert p0_val >= 10, f"Expected >= 10 P0 findings, got {p0_val}"
            # Verify auto-detected EN locale routes to /pricing/?plan=...
            cta_href_en = sp.locator("#sp-cta-link").get_attribute("href")
            assert cta_href_en == "https://liebreichsoftware.com/pricing/?plan=bundle-360-199&domain=mustershop-demo.de", cta_href_en
            # Click language toggle -> verify live switch to DE & /tools/de/audit-beauftragen/?paket=...
            sp.click("#lang-btn")
            cta_href_de = sp.locator("#sp-cta-link").get_attribute("href")
            assert cta_href_de == "https://liebreichsoftware.com/tools/de/audit-beauftragen/?paket=bundle-360-199&domain=mustershop-demo.de", cta_href_de
            print(f"[E2E] Side Panel live sync + bilingual EN->DE toggle verified: Grade F ({p0_val} P0s) -> {cta_href_de}", flush=True)

            # Screenshot 1 (1280x800): Live Website X-Ray Side Panel
            sp.screenshot(path=str(STORE_DIR / "screenshot-1-website-xray-1280x800.png"), full_page=False)

            # 4. E-Rechnung 2027 tab: Valid Demo + Real zlib ZUGFeRD PDF/A-3 upload + Broken Demo
            sp.click("#tab-erechnung")
            sp.click("#demo-valid-btn")
            sp.wait_for_selector("#inv-status.is-good", timeout=8000)
            valid_txt = sp.locator("#inv-status").inner_text()
            assert "0 Fehler" in valid_txt or "0 errors" in valid_txt, valid_txt
            print(f"[E2E] E-Rechnung Valid Demo GREEN: {valid_txt}", flush=True)

            sp.set_input_files("#file-input", str(pdf_path))
            sp.wait_for_selector("#inv-meta-grid:has-text('ZF-PDF-2026-77')", timeout=8000)
            pdf_txt = sp.locator("#inv-status").inner_text()
            assert "PDF/A-3" in pdf_txt, pdf_txt
            print(f"[E2E] Real zlib ZUGFeRD PDF/A-3 decoded & validated in Chromium: {pdf_txt}", flush=True)

            sp.click("#demo-broken-btn")
            sp.wait_for_selector("#inv-status.is-error", timeout=8000)
            inv_txt = sp.locator("#inv-findings-list").inner_text()
            for rule in ("BR-CO-10", "BR-CO-15", "BR-DE-15", "BR-DE-2", "BR-IBAN-MOD97"):
                assert rule in inv_txt, f"Missing rule {rule} in UI"
            inv_cta = sp.locator("#inv-cta-link").get_attribute("href")
            assert ("paket=erechnung-fix-390" in inv_cta or "plan=erechnung-fix-390" in inv_cta), inv_cta
            print(f"[E2E] E-Rechnung Broken Demo caught all 5 KoSIT/CIUS errors -> {inv_cta}", flush=True)

            # Screenshot 2 (1280x800): E-Rechnung 2027 Validator
            sp.screenshot(path=str(STORE_DIR / "screenshot-2-xrechnung-validator-1280x800.png"), full_page=False)

            # Verify Fix-Pakete tab strict § 19 UStG wording
            sp.click("#tab-fixpacks")
            packs_txt = sp.locator("#panel-fixpacks").inner_text()
            assert "§ 19 UStG" in packs_txt
            assert "zzgl." not in packs_txt.lower() and "netto" not in packs_txt.lower()
            print("[E2E] Fix-Pakete tab verified strict § 19 UStG Endpreise (0 zzgl./netto)", flush=True)

            # 5. Open real chrome-extension://<id>/popup/popup.html & capture Screenshot 3
            popup = ctx.new_page()
            popup.set_viewport_size({"width": 1280, "height": 800})
            popup.on("console", lambda m: console_errors.append(f"popup:{m.text}") if m.type == "error" else None)
            popup.on("pageerror", lambda e: page_errors.append(f"popup:{e}"))
            popup.goto(f"chrome-extension://{ext_id}/popup/popup.html", wait_until="domcontentloaded")
            popup.wait_for_timeout(500)
            popup.evaluate(
                """async () => {
                    const { lastWebsiteScan } = await chrome.storage.session.get('lastWebsiteScan');
                    if (lastWebsiteScan) {
                        document.getElementById('status-box').classList.add('hidden');
                        document.getElementById('result-card').classList.remove('hidden');
                        document.getElementById('grade-orb').className = 'grade-orb tone-critical';
                        document.getElementById('grade-letter').textContent = lastWebsiteScan.summary.grade;
                        document.getElementById('grade-score').textContent = lastWebsiteScan.summary.score + '/100';
                        document.getElementById('target-host').textContent = lastWebsiteScan.hostname;
                        document.getElementById('target-sub').textContent = 'MX: Microsoft 365 · DMARC: p=none (Risk)';
                        document.getElementById('kpi-p0').textContent = String(lastWebsiteScan.summary.counts.p0);
                        document.getElementById('kpi-p1').textContent = String(lastWebsiteScan.summary.counts.p1);
                        document.getElementById('kpi-p2').textContent = String(lastWebsiteScan.summary.counts.p2);
                        document.getElementById('kpi-pass').textContent = String(lastWebsiteScan.passed.length);
                        document.getElementById('cta-card').classList.remove('hidden');
                        document.getElementById('cta-title').textContent = '360° Website-Rechtssicherheit & Security Paket';
                        document.getElementById('cta-price').textContent = '199 € Endpreis (§ 19 UStG)';
                        document.getElementById('cta-desc').textContent = 'Bis zu 250 Unterseiten: WCAG 2.2 AA / BFSG, DSGVO, Impressum, DMARC/TLS + SHA-256-Siegel.';
                    }
                }"""
            )
            popup.screenshot(path=str(STORE_DIR / "screenshot-3-popup-hud-1280x800.png"), full_page=False)

            # Also verify live real message roundtrip through the actual MV3 Service Worker (AUDIT_DNS_HOST)
            sw_ping = sp.evaluate(
                """async () => {
                    return await chrome.runtime.sendMessage({ type: 'AUDIT_DNS_HOST', host: '127.0.0.1' });
                }"""
            )
            assert sw_ping and sw_ping.get("ok") is True and sw_ping["dns"]["skipped"] is True, f"SW ping failed: {sw_ping}"
            print(f"[E2E] Real MV3 Service Worker message roundtrip verified: {sw_ping}", flush=True)

            assert not page_errors, f"Uncaught page errors: {page_errors}"
            assert not console_errors, f"Console errors: {console_errors}"
            print("[E2E] ZERO console errors, ZERO uncaught page errors!", flush=True)
            browser.close()
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=8)
        except subprocess.TimeoutExpired:
            proc.kill()
        err_fp.close()
        httpd.shutdown()
        shutil.rmtree(user_data_dir, ignore_errors=True)

    summary = {
        "status": "PASS",
        "extension_id": ext_id,
        "broken_rules_verified": 16,
        "clean_page_findings": 0,
        "pdf_a3_zlib_zugferd_verified": True,
        "sw_roundtrip_verified": True,
        "screenshots_1280x800": 3,
        "console_errors": 0,
        "page_errors": 0,
    }
    print("E2E_SUMMARY=" + json.dumps(summary), flush=True)


if __name__ == "__main__":
    main()
