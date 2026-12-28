# Liebreich EU Compliance & E-Rechnung 2027 X-Ray (Chrome · Edge · Firefox MV3)

> **100% Local, Zero-Egress Browser Extension** for **BFSG / WCAG 2.2 AA**, **DSGVO / § 25 TDDDG / § 5 DDG Impressum**, **EU AI Act Art. 50**, **NIS2 / DMARC / SPF / MTA-STS / CAA DNS**, and **Offline XRechnung 3.0 & ZUGFeRD 2.3 (EN 16931) XML + PDF/A-3 Validation** — ready ahead of Germany's **01.01.2027** B2B e-invoicing mandate.

![Website X-Ray Side Panel](store-assets/screenshot-1-website-xray-1280x800.png)

## Why This Extension Exists

DACH web agencies, Steuerberater, CFOs, and engineering teams inspect dozens of websites and e-invoices every week across four active European compliance deadlines:

1. **01.01.2027 German B2B E-Rechnung Mandate (§ 14 UStG):** Plain PDF invoices no longer qualify — invoices must conform to **EN 16931** (**XRechnung 3.0** UBL/CII or **ZUGFeRD 2.3 / Factur-X** Comfort/Extended PDF/A-3).
2. **BFSG / EU EAA (active since 28.06.2025):** Real WCAG 2.2 AA HTML/ARIA/contrast remediation (overlay widgets do not protect against enforcement).
3. **DSGVO / § 25 TDDDG / § 5 DDG & EU AI Act Art. 50:** Self-hosted fonts, pre-consent tracker hygiene, updated § 5 DDG legal imprint, and visible AI-chatbot disclosures.
4. **NIS2 (§ 30 BSIG) & Email Security:** Enforced DMARC (`p=quarantine`/`p=reject`), valid SPF, MTA-STS, SMTP TLS-RPT, CAA, and DNSSEC.

**Zero Egress Guarantee:** All DOM checks and all XRechnung / ZUGFeRD PDF/A-3 invoice checks execute **100% locally in browser memory — 0 bytes leave your device**. Only the audited public domain name is queried read-only via Cloudflare DoH (`cloudflare-dns.com/dns-query`) for public DNS security records.

![Offline XRechnung 3.0 & ZUGFeRD 2.3 Validator](store-assets/screenshot-2-xrechnung-validator-1280x800.png)

## What It Checks

### 1. Live Website X-Ray (BFSG / WCAG 2.2 AA · DSGVO · § 5 DDG · EU AI Act)
- **14 WCAG 2.2 AA / § 14 BFSG rules:** `<html lang>`, `<title>`, viewport zoom lock (`user-scalable=no`), visible `<img>` missing `alt` & filename alt text, unlabeled form controls, empty icon-only buttons/links, **real sRGB computed-style contrast ratios** (`4.5:1` / `3.0:1`), heading hierarchy, `<main>` landmark & skip link, positive `tabindex`, unlabeled `<iframe>`, `24×24px` target sizes, § 14 BFSG Accessibility Statement link, and **Accessibility Overlay Widget anti-pattern detection**.
- **8 Privacy, Legal & AI Act rules:** External Google Fonts (`fonts.googleapis.com` / `gstatic`), active third-party analytics/ad scripts & tracking cookies, § 5 DDG Impressum link & outdated `§ 5 TMG` notice detection, Privacy Policy link, HTTPS/mixed content, and **EU AI Act Art. 50** AI-chat transparency check.
- **On-Page Visual Highlighting & Export:** Batched `requestAnimationFrame` DOM outlines on failing elements + 1-click **standalone HTML Audit Report** and **JSON export**.

### 2. NIS2 & Email Security DNS Inspector (Zero Backend)
- Live read-only Cloudflare DoH evaluation of **SPF** (RFC 7208: missing, multiple PermError, `+all`, >10 lookups), **DMARC** (`p=none` vs `quarantine`/`reject` + `rua=`), **MTA-STS**, **SMTP TLS-RPT**, **CAA**, **DNSSEC (`AD` flag)**, and **MX provider fingerprinting**.

### 3. 100% Offline XRechnung 3.0 / ZUGFeRD 2.3 (EN 16931) Validator
- Drag & drop **UBL 2.1 XML**, **UN/CEFACT CII XML**, or **ZUGFeRD / Factur-X PDF/A-3** (supports both raw and zlib `FlateDecode` compressed embedded XML streams in pure browser JavaScript!).
- Validates **BT-24** profile (rejects non-compliant ZUGFeRD `MINIMUM` / `BASIC WL`), **BR-CO-10/13/14/15/16** & **BR-S-08** exact integer-cent math, **BR-DE-15** Leitweg-ID / Buyer Reference, **BR-DE-2** seller contact, **BR-DE-1** payment means, **ISO 13616 IBAN Mod-97** checksum, **§ 19 UStG** Category `E` exemption handling, and XXE/DOCTYPE blocking.

## Quick Install (Zero Cost — Chrome, Edge & Firefox)

Download the pre-built release bundles from [Releases v1.0.1](https://github.com/Liebreich-Software/eu-compliance-xray-extension/releases/tag/v1.0.1):

- **Chrome / Microsoft Edge / Brave (MV3):** Download `liebreich-eu-compliance-xray-chrome-edge-v1.0.1.zip`, unzip, open `chrome://extensions` (or `edge://extensions`), enable **Developer Mode**, and click **Load unpacked**.
- **Mozilla Firefox 121+ (MV3):** Download `liebreich-eu-compliance-xray-firefox-v1.0.1.zip`, open `about:debugging#/runtime/this-firefox` -> **Load Temporary Add-on** (or install once published on Firefox AMO).
- **Bonus Postman Collection (20 Live REST/MCP Endpoints):** Import `liebreich-compliance-api.postman_collection.json` directly into Postman.

## Turnkey Self-Serve Remediation (Liebreich Software — Zero Sales Calls)

Need deterministic engineering remediation with a SHA-256 / Ed25519 verification report instead of manual guesswork?

| Package | Scope | Final Price (§ 19 UStG) | Self-Serve Checkout |
|---|---|---|---|
| **KoSIT Validator Report (`XRechnung 3.0.2`, Open-Source KoSIT Validator)** | 3 Open-Source KoSIT v1.6.3 Validator runs (HTML/PDF + XML + Ed25519 seal, RAM-only) | **19 € Endpreis** | [Online Validator & Report →](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/) |
| **360° Website Legal & Security Pack** | Up to 250 pages (WCAG/BFSG, DSGVO, Impressum, DMARC/TLS + code fixes) | **199 € Endpreis** | [Order Online →](https://liebreichsoftware.com/tools/de/audit-beauftragen/?paket=bundle-360-199) |
| **DMARC / MTA-STS Instant Audit** | Ready-to-apply DNS zone hardening + live re-check (24–48h) | **290 € Endpreis** | [Order Online →](https://liebreichsoftware.com/tools/de/audit-beauftragen/?paket=dmarc-befund-290) |
| **XRechnung / ZUGFeRD 48h Fix Pack** | Fix BR-CO-10/15, BR-DE-15 & PDF/A-3 sample invoice to 0 KoSIT errors | **390 € Endpreis** | [Order Online →](https://liebreichsoftware.com/tools/de/audit-beauftragen/?paket=erechnung-fix-390) |
| **48h Complete Remediation Sprint** | Full code/DNS/E-Invoice fix (50% deposit, 50% after green re-test) | **2.900 € Endpreis** | [View Sprint →](https://liebreichsoftware.com/de/e-rechnung-48h-fix/) |

*Alle Preise sind Endpreise gemäß § 19 UStG (keine Umsatzsteuer ausgewiesen). Live Privacy Policy: [liebreichsoftware.com/privacy.html](https://liebreichsoftware.com/privacy.html).*

## KoSIT-Validator-Prüfbericht (`19 €`), `36` Error Guides, CI Release Gate (`199 €/Mo`), JetBrains `v2027.1.1` & Atlassian (`19/19`)

- **Kostenloser Online-XRechnung-/ZUGFeRD-Prüfer + KoSIT-Validator-Prüfbericht (`19 €` Endpreis gemäß § 19 UStG):** 3 Prüfläufe mit Open-Source-KoSIT-Validator v1.6.3, HTML/PDF-Protokoll, rohem KoSIT-XML & Ed25519-Siegel — **100 % RAM-only, Zero-Storage** -> [Online-Prüfer](https://liebreichsoftware.com/tools/de/xrechnung-zugferd-pruefen/) ([19 € direkt](https://liebreichsoftware.com/tools/de/audit-beauftragen/?paket=kosit-pruefbericht-19)) · [36 German Error & ERP Guides](https://liebreichsoftware.com/tools/de/xrechnung-fehler/) · [Zero-Storage CI Release Gate (`99 €` / `199 €` / mo)](https://liebreichsoftware.com/de/e-rechnung-release-gate/)
- **JetBrains Marketplace IDE Plugins (`v2027.1.1` · 7 Live · 100 % Offline, Zero-Egress — IntelliJ / PhpStorm / WebStorm / Rider / PyCharm):**
  - [XRechnung Lite (Gratis · #37588)](https://plugins.jetbrains.com/plugin/37588-xrechnung-3-0--zugferd-validator-lite) · [XRechnung Pro (#37131)](https://plugins.jetbrains.com/plugin/37131-xrechnung-3-0--zugferd-en-16931-live-validator) · [ZeroLeak Lite (#37739)](https://plugins.jetbrains.com/plugin/37739-zeroleak-secret--pii-guard-lite) · [ZeroLeak Pro (#37129)](https://plugins.jetbrains.com/plugin/37129-zeroleak-secret--pii-guard) · [BFSG Lite (#37740)](https://plugins.jetbrains.com/plugin/37740-bfsg--wcag-2-2-aa-guard-lite) · [BFSG Pro (#37130)](https://plugins.jetbrains.com/plugin/37130-bfsg--wcag-2-2-aa-live-guard) · [NIS2 & DORA Guard (#37721)](https://plugins.jetbrains.com/plugin/37721-nis2--dora-live-compliance-guard) · [Alle Plugins](https://liebreichsoftware.com/apps/jetbrains/)
- **Atlassian `Runs on Atlassian` Connect-EOS `31.01.2027` Suite (`19/19` Live Forge Apps · `19/19` No-Login Sandboxes · `20%` Partner Margin):**
  - [Connect-EOS `31.01.2027` Guide](https://liebreichsoftware.com/apps/connect-eos-2027-forge-migration/) · [20 % Partner Calculator](https://liebreichsoftware.com/partner/atlassian/#partner-rechner) · [Bilingual DE|EN A4 CISO Sheet](https://liebreichsoftware.com/de/atlassian-freigabe/) · [VPAT 2.5](https://liebreichsoftware.com/trust/vpat/) · [Status](https://liebreichsoftware.com/status/) · [Trust Center](https://liebreichsoftware.com/trust/) · [DORA Resilience Copilot](https://liebreichsoftware.com/apps/dora-resilience/)

## Build & Verify Locally

```bash
# Run deterministic unit + Cheater-RED + static contract tests (Node 22+)
node --test tests/unit_tests.mjs

# Build clean Chrome/Edge + Firefox MV3 release ZIPs
bash eu-compliance-xray-extension/package-extension.sh
```

## License

MIT License — © 2026 Liebreich Software (`https://liebreichsoftware.com`).
