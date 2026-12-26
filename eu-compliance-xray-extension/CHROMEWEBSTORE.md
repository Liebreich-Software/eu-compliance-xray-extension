# Chrome Web Store & Microsoft Edge Add-ons Listing — Liebreich EU Compliance & E-Rechnung 2027 X-Ray

> Last Updated: 2026-12-26
> **Zero-Cost Fast Track:** Identical MV3 ZIP (`dist/liebreich-eu-compliance-xray-v1.0.1.zip`) publishes to **Microsoft Edge Add-ons (`$0` developer registration)** and **Chrome Web Store** (`$5` one-time developer registration if not already created).

## Store Listing

**Extension Name** [REQUIRED]
Liebreich EU Compliance & E-Rechnung 2027 X-Ray

**Short Description** [REQUIRED]
Zero-egress 1-click BFSG/WCAG 2.2, DSGVO/Impressum, EU AI Act, DMARC/NIS2 DNS & local XRechnung 3.0 / ZUGFeRD 2.3 XML inspector.

**Detailed Description** [REQUIRED]
Inspect any website for EU accessibility (BFSG / EAA / WCAG 2.2 AA), privacy (GDPR / German TDDDG & DDG imprint), AI transparency (EU AI Act Art. 50), and email security (NIS2 / SPF / DMARC / MTA-STS / CAA) in one click — and validate XRechnung 3.0 and ZUGFeRD 2.3 e-invoices completely offline inside your browser ahead of Germany's 01.01.2027 B2B e-invoicing mandate.

Key Features:
- Live Website Accessibility Check (BFSG / EAA / WCAG 2.2 AA): Checks document language, viewport zoom locks, missing image alt text, unlabeled form controls, empty buttons and links, real color contrast ratios (4.5:1 / 3:1), heading order, landmarks, target sizes, accessibility statement links, and flags legally risky overlay widgets.
- Privacy, Imprint & EU AI Act Check: Detects direct external Google Fonts, active third-party analytics and advertising scripts, tracking cookies, missing German legal imprint (§ 5 DDG) or outdated § 5 TMG notices, missing privacy policies, mixed content, and AI chat widgets lacking visible Art. 50 disclosures.
- NIS2 & Email Security DNS Inspector: Verifies SPF, DMARC policy enforcement (none vs. quarantine/reject), MTA-STS, SMTP TLS-RPT, CAA certificate limits, DNSSEC, and mail provider setup for the domain you are viewing.
- 100% Local XRechnung 3.0 & ZUGFeRD 2.3 Validator: Drag and drop UBL 2.1 XML, UN/CEFACT CII XML, or ZUGFeRD / Factur-X PDF/A-3 files directly into the side panel. Validates mandatory EN 16931 and German CIUS rules including line sums (BR-CO-10), tax calculations (BR-S-08, BR-CO-14), gross totals (BR-CO-15), payable amounts (BR-CO-16), Leitweg-ID (BR-DE-15), seller contact (BR-DE-2), IBAN checksums, and German small-business (§ 19 UStG) exemptions — with zero bytes uploaded anywhere.
- Visual Highlighting & Shareable Audit Reports: Highlight failing elements directly on the page, copy ready-to-use code and DNS fixes, and export a standalone HTML or JSON compliance report for clients or internal teams.
- Bilingual Interface: Switch instantly between German (DE) and English (EN).

How to Use:
1. Open any webpage and click the Liebreich X-Ray toolbar icon (or right-click the page and choose "Liebreich EU Compliance X-Ray").
2. Review your Compliance Index (Grade A–F), prioritized critical findings (P0/P1/P2), and copy-paste remediation snippets.
3. Open the Side Panel for full filtering, on-page issue highlighting, standalone HTML/JSON report export, and the offline XRechnung / ZUGFeRD invoice dropzone.

Privacy & Zero-Egress Guarantee:
All webpage checks and all XRechnung / ZUGFeRD invoice validations run 100% locally on your device. No invoice contents, page text, cookies, or personal data are ever transmitted to Liebreich Software or any third party. Only the public domain name of the webpage you actively choose to audit is queried read-only against Cloudflare's public DNS-over-HTTPS resolver to check public SPF, DMARC, MTA-STS, TLS-RPT, CAA, and MX records.

Support & Feedback:
Questions, bug reports, or enterprise compliance inquiries: support@liebreichsoftware.com · https://liebreichsoftware.com/tools/

**Category** [REQUIRED]
Developer Tools

**Single Purpose** [REQUIRED]
Audits the active webpage for EU accessibility, privacy, AI transparency, and DNS security compliance and validates local XRechnung/ZUGFeRD e-invoices offline in the browser.

**Primary Language** [REQUIRED]
German (Germany) / English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `eu-compliance-xray-extension/icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-1-website-xray-1280x800.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-2-xrechnung-validator-1280x800.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `store-assets/promo-small-440x280.png` |

### Screenshot Notes
- Screenshot 1: Side Panel showing a real live Website X-Ray audit with Grade F orb, P0/P1/P2 KPI counts, WCAG contrast/alt/overlay/Google Fonts/Impressum/AI Act findings, and copy-paste fixes.
- Screenshot 2: Side Panel E-Rechnung 2027 tab showing local XRechnung 3.0 XML / ZUGFeRD PDF/A-3 validation catching BR-CO-10, BR-CO-15, BR-DE-15 Leitweg-ID, BR-DE-2, and IBAN Mod-97 errors offline.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | Grants temporary read-only access to the currently open webpage strictly when the user clicks the extension icon or context menu to run a compliance audit. Avoids broad permanent access to browsing history. |
| `scripting` | permissions | Injects the local read-only accessibility, privacy, and legal compliance audit checks into the active tab upon user click, and toggles temporary visual outlines on failing elements when the user clicks "Highlight Issues on Page". |
| `storage` | permissions | Persists the user's chosen interface language (DE/EN) locally and keeps the most recent tab scan result in temporary browser session storage so the Popup and Side Panel stay synchronized. |
| `sidePanel` | permissions | Provides the persistent side panel workspace where users inspect full audit findings, export HTML/JSON reports, and drag-and-drop local XRechnung XML or ZUGFeRD PDF/A-3 invoices. |
| `contextMenus` | permissions | Adds a single right-click context menu action ("Liebreich EU Compliance X-Ray") allowing users to launch a compliance scan directly on the current page. |
| `https://cloudflare-dns.com/*` | host_permissions | Performs read-only DNS-over-HTTPS queries strictly for the public hostname of the page being audited so the extension can evaluate public SPF, DMARC, MTA-STS, TLS-RPT, CAA, DNSSEC, and MX records without routing through any private backend. |
| `https://*/*`, `http://*/*` | optional_host_permissions | Optional permission requested only if the user explicitly clicks "Enable Side-Panel Scanning on All Sites" so they can re-scan directly from the open Side Panel after switching browser tabs without clicking the toolbar icon again. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

| Data Type | Collected? | Transmitted Off-Device? | Purpose | Shared with Third Parties? |
|-----------|-----------|------------------------|---------|---------------------------|
| Personally identifiable info | No | No | N/A | No |
| Health info | No | No | N/A | No |
| Financial info | No | No | N/A (e-invoices validated 100% locally in RAM) | No |
| Authentication info | No | No | N/A | No |
| Personal communications | No | No | N/A | No |
| Location | No | No | N/A | No |
| Web history | No | No | N/A | No |
| User activity | No | No | N/A | No |
| Website content | No | No | Inspected strictly in local browser memory only when user clicks Scan | No |

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://liebreichsoftware.com/privacy.html (Verified live HTTP/2 200 on 2026-12-25)

## Distribution

**Visibility**: Public
**Regions**: All regions (Primary focus: DACH & EU — Germany, Austria, Switzerland, EU-27)

## Developer Info

**Publisher Name** [REQUIRED]
Liebreich Software

**Contact Email** [REQUIRED]
support@liebreichsoftware.com

**Support URL / Email** [RECOMMENDED]
https://liebreichsoftware.com/support.html

**Homepage URL** [RECOMMENDED]
https://liebreichsoftware.com/tools/

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.1 | 2026-12-26 | Synced 2027 ecosystem funnels (36 German E-Rechnung & ERP rescue guides, 19/19 Atlassian Forge sandboxes, bilingual DE\|EN A4 CISO sheet, 20% Partner Margin Calculator, 199 EUR/mo CI Release Gate, 7/7 JetBrains v2027.1.1). | Ready for Store Upload |
| 1.0.0 | 2026-12-25 | Initial public release: 14 BFSG/WCAG 2.2 AA checks, 8 DSGVO/DDG/AI Act checks, live Cloudflare DoH NIS2/DMARC/SPF/MTA-STS/CAA DNS inspector, 100% local XRechnung 3.0 / ZUGFeRD 2.3 XML & PDF/A-3 validator, standalone HTML/JSON report export, DE/EN UI. | Superseded by 1.0.1 |

## Review Notes

### Known Issues / Limitations
- Browser internal URLs (`chrome://`, `edge://`, `about:`, Chrome Web Store) cannot be scripted by browser security design; the UI displays an explicit notice and keeps the offline E-Invoice validator usable on any tab.
- Optional all-sites host permission is never requested at install time; it is only requested on explicit user click inside the Side Panel.
