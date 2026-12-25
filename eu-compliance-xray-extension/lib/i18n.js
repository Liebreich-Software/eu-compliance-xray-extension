/**
 * Bilingual DE/EN editorial copy for Liebreich EU Compliance & E-Rechnung 2027 X-Ray.
 * Strictly § 19 UStG final EUR prices (Endpreise, keine Umsatzsteuer ausgewiesen).
 */

export const COPY = {
  de: {
    brandSub: "EU Compliance & E-Rechnung 2027 X-Ray",
    zeroEgressBadge: "100 % lokal · Zero-Egress",
    tabWebsite: "Website X-Ray",
    tabErechnung: "E-Rechnung 2027",
    tabFixPacks: "Fix-Pakete",
    scanNow: "Aktiven Tab prüfen",
    rescan: "Neu prüfen",
    openSidePanel: "Side Panel & E-Rechnung-Prüfer öffnen →",
    highlightToggleOn: "Fehler auf Seite markieren",
    highlightToggleOff: "Markierungen entfernen",
    exportHtml: "HTML-Prüfbericht",
    exportJson: "JSON-Export",
    enableMultiTab: "Side-Panel-Scan für alle Tabs freischalten",
    scanning: "Analysiere DOM, Kontraste, Tracker & DNS…",
    restrictedPage: "Browser-Systemseiten (chrome://, edge://, Store) können nicht direkt geprüft werden. Öffnen Sie eine Website oder nutzen Sie den lokalen E-Rechnung-Prüfer.",
    noScanYet: "Klicken Sie auf „Aktiven Tab prüfen“ oder das Erweiterungssymbol auf einer beliebigen Website.",
    scoreLabel: "Compliance-Index",
    p0Label: "Kritisch (P0)",
    p1Label: "Hoch (P1)",
    p2Label: "Hinweis (P2)",
    passedLabel: "Bestanden",
    catBfsg: "BFSG / WCAG 2.2 AA",
    catLegal: "DSGVO · § 5 DDG · AI Act",
    catDns: "NIS2 · DMARC / SPF / TLS",
    catErechnung: "XRechnung 3.0 / ZUGFeRD 2.3",
    dnsPending: "DNS-Prüfung läuft über Cloudflare DoH…",
    dnsUnavailable: "Kein öffentlicher Hostname (lokale Seite / Datei).",
    copyFix: "Fix kopieren",
    copied: "Kopiert",
    dropTitle: "XRechnung XML oder ZUGFeRD PDF/A-3 hier ablegen",
    dropSub: "100 % lokal im Browser — 0 Bytes verlassen Ihr Gerät. Unterstützt UBL 2.1, UN/CEFACT CII & eingebettete PDF/A-3-Rechnungen.",
    pickFile: "XML / PDF auswählen",
    demoValid: "Demo: Gültige XRechnung 3.0",
    demoBroken: "Demo: Fehlerhafte Rechnung (BR-CO-15 & BR-DE-15)",
    invoiceValid: "EN 16931 / XRechnung-Prüfung bestanden (0 Fehler)",
    invoiceInvalid: "Konformitätsfehler gefunden — Abweisung ab 01.01.2027 wahrscheinlich",
    invoiceSummary: "Rechnungs-Metadaten",
    fieldProfile: "Profil / CIUS",
    fieldSyntax: "Syntax",
    fieldNumber: "Rechnungsnr. (BT-1)",
    fieldDate: "Datum (BT-2)",
    fieldSeller: "Verkäufer (BT-27)",
    fieldBuyer: "Käufer (BT-44)",
    fieldTotal: "Brutto / Zahlbetrag",
    fieldLeitweg: "Leitweg-ID / Ref. (BT-10)",
    ustgNote: "Alle Preise sind Endpreise gemäß § 19 UStG (keine Umsatzsteuer ausgewiesen). Sofortiger Self-Serve-Checkout per Stripe oder B2B-Rechnung — ohne Verkaufsgespräche.",
    ctaRecommended: "Empfohlenes Sofort-Fixpaket",
    openCheckout: "Direkt zum Self-Serve-Checkout →",
    privacyNote: "Zero-Egress-Architektur: DOM- und XRechnung-Prüfungen laufen vollständig lokal im Browser. Nur für die DNS-Sicherheitsprüfung (SPF/DMARC/MTA-STS/CAA) wird der geprüfte Domainname lesend über Cloudflare DoH abgefragt.",
    deadlineBanner: "Frist 01.01.2027: B2B-E-Rechnungspflicht (UStG) · BFSG aktiv seit 28.06.2025 · NIS2 aktiv"
  },
  en: {
    brandSub: "EU Compliance & E-Invoice 2027 X-Ray",
    zeroEgressBadge: "100% Local · Zero-Egress",
    tabWebsite: "Website X-Ray",
    tabErechnung: "E-Invoice 2027",
    tabFixPacks: "Fix Packs",
    scanNow: "Scan Active Tab",
    rescan: "Re-scan",
    openSidePanel: "Open Side Panel & XML Validator →",
    highlightToggleOn: "Highlight Issues on Page",
    highlightToggleOff: "Clear Highlights",
    exportHtml: "HTML Report",
    exportJson: "JSON Export",
    enableMultiTab: "Enable Side-Panel Scanning on All Sites",
    scanning: "Analyzing DOM, contrast, trackers & DNS…",
    restrictedPage: "Browser system pages (chrome://, edge://, Web Store) cannot be inspected. Open any website or use the local E-Invoice XML validator.",
    noScanYet: "Click 'Scan Active Tab' or the toolbar icon on any website to run a deterministic audit.",
    scoreLabel: "Compliance Index",
    p0Label: "Critical (P0)",
    p1Label: "High (P1)",
    p2Label: "Advisory (P2)",
    passedLabel: "Passed",
    catBfsg: "EAA / BFSG · WCAG 2.2 AA",
    catLegal: "GDPR · § 5 DDG · AI Act",
    catDns: "NIS2 · DMARC / SPF / TLS",
    catErechnung: "XRechnung 3.0 / ZUGFeRD 2.3",
    dnsPending: "Checking DNS via Cloudflare DoH…",
    dnsUnavailable: "No public hostname (local page or file).",
    copyFix: "Copy fix",
    copied: "Copied",
    dropTitle: "Drop XRechnung XML or ZUGFeRD PDF/A-3 here",
    dropSub: "100% local in-browser validation — 0 bytes leave your machine. Supports UBL 2.1, UN/CEFACT CII & embedded PDF/A-3 invoices.",
    pickFile: "Choose XML / PDF",
    demoValid: "Demo: Valid XRechnung 3.0",
    demoBroken: "Demo: Broken Invoice (BR-CO-15 & BR-DE-15)",
    invoiceValid: "EN 16931 / XRechnung check passed (0 errors)",
    invoiceInvalid: "Compliance failures found — likely rejected under 2027 mandate",
    invoiceSummary: "Invoice Metadata",
    fieldProfile: "Profile / CIUS",
    fieldSyntax: "Syntax",
    fieldNumber: "Invoice No. (BT-1)",
    fieldDate: "Issue Date (BT-2)",
    fieldSeller: "Seller (BT-27)",
    fieldBuyer: "Buyer (BT-44)",
    fieldTotal: "Gross / Payable",
    fieldLeitweg: "Buyer Ref / Leitweg (BT-10)",
    ustgNote: "All prices are final EUR prices (VAT-exempt under German § 19 UStG). Instant self-serve Stripe checkout or German B2B invoice — zero sales calls.",
    ctaRecommended: "Recommended Self-Serve Fix Pack",
    openCheckout: "Open Self-Serve Checkout →",
    privacyNote: "Zero-Egress architecture: DOM and XRechnung checks run 100% locally in your browser. Only the audited domain name is queried read-only via Cloudflare DoH for SPF/DMARC/MTA-STS/CAA records.",
    deadlineBanner: "Deadline 01.01.2027: German B2B E-Invoice Mandate · EAA/BFSG active · NIS2 active"
  }
};

export function detectDefaultLang() {
  try {
    const uiLang = (globalThis.chrome?.i18n?.getUILanguage?.() || globalThis.navigator?.language || "de").toLowerCase();
    return uiLang.startsWith("de") ? "de" : "en";
  } catch {
    return "de";
  }
}

export function t(lang, key) {
  const dict = COPY[lang] || COPY.de;
  return dict[key] || COPY.de[key] || key;
}
