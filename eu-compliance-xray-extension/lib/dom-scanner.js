/**
 * Live Page Read-Only DOM Compliance Scanner (injected via chrome.scripting.executeScript).
 * Checks:
 *   - 14 BFSG / WCAG 2.2 AA rules (incl. real sRGB computed-style contrast + target size + overlay anti-pattern detector)
 *   - 8 DSGVO / § 25 TDDDG / § 5 DDG Impressum / EU AI Act Art. 50 checks
 * Zero network calls, zero mutations during scan. Optional rAF-batched visual highlight toggle.
 */

export async function runLiveDomComplianceAudit() {
  const findings = [];
  const passed = [];
  const highlightSelectors = [];

  const doc = document;
  const htmlEl = doc.documentElement;
  const url = location.href;
  const hostname = location.hostname;
  const isHttps = location.protocol === "https:";

  function cssPath(el) {
    if (!el || el.nodeType !== 1) return "";
    if (el.id) return `#${CSS.escape(el.id)}`;
    const tag = el.tagName.toLowerCase();
    const cls = typeof el.className === "string"
      ? el.className.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((c) => `.${CSS.escape(c)}`).join("")
      : "";
    return `${tag}${cls}`;
  }

  function isVisible(el) {
    if (!el || el.nodeType !== 1) return false;
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function parseRgba(str) {
    if (!str) return null;
    const m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/i);
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
  }

  function relLuminance({ r, g, b }) {
    const ch = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }

  function contrastRatio(fg, bg) {
    const l1 = relLuminance(fg);
    const l2 = relLuminance(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }

  function resolveEffectiveBg(el) {
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const c = parseRgba(getComputedStyle(cur).backgroundColor);
      if (c && c.a > 0.15) return c;
      cur = cur.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  }

  // ==================== 1. BFSG / WCAG 2.2 AA ====================

  // 1.1 <html lang>
  const langAttr = (htmlEl.getAttribute("lang") || "").trim();
  if (!langAttr || !/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(langAttr)) {
    findings.push({
      id: "WCAG-3.1.1-LANG",
      category: "bfsg",
      severity: "P0",
      law: "WCAG 2.2 AA (3.1.1) / § 14 BFSG",
      titleDe: "Fehlendes oder ungültiges lang-Attribut im <html>-Tag",
      titleEn: "Missing or invalid lang attribute on <html>",
      detailDe: "Screenreader können ohne lang=\"de\" keine korrekte Aussprache wählen.",
      detailEn: "Screen readers cannot determine language pronunciation without a valid lang attribute.",
      fix: '<html lang="de">'
    });
  } else {
    passed.push({ id: "WCAG-LANG-OK", category: "bfsg", labelDe: `Dokumentsprache gesetzt (lang="${langAttr}")`, labelEn: `Document language set (lang="${langAttr}")` });
  }

  // 1.2 <title>
  const pageTitle = (doc.title || "").trim();
  if (!pageTitle) {
    findings.push({
      id: "WCAG-2.4.2-TITLE",
      category: "bfsg",
      severity: "P1",
      law: "WCAG 2.2 AA (2.4.2)",
      titleDe: "Seitentitel (<title>) fehlt oder ist leer",
      titleEn: "Missing or empty document <title>",
      detailDe: "Jede Seite benötigt einen aussagekräftigen Titel für Screenreader und Tabs.",
      detailEn: "Every page requires a descriptive <title> for assistive technologies.",
      fix: "<title>Startseite — Firmenname</title>"
    });
  } else {
    passed.push({ id: "WCAG-TITLE-OK", category: "bfsg", labelDe: "Aussagekräftiger Seitentitel vorhanden", labelEn: "Page <title> present" });
  }

  // 1.3 Viewport Zoom Lock
  const vpMeta = doc.querySelector('meta[name="viewport"]')?.getAttribute("content") || "";
  if (/user-scalable\s*=\s*(no|0)/i.test(vpMeta) || /maximum-scale\s*=\s*(1(?:\.0+)?|0?\.\d+)(?:[,\s]|$)/i.test(vpMeta)) {
    findings.push({
      id: "WCAG-1.4.4-ZOOM",
      category: "bfsg",
      severity: "P0",
      law: "WCAG 2.2 AA (1.4.4) / BFSG",
      titleDe: "Zoom auf Mobilgeräten gesperrt (user-scalable=no / maximum-scale=1)",
      titleEn: "Pinch-to-zoom disabled in viewport meta tag",
      detailDe: `Gefundene Viewport-Direktive: ${vpMeta}`,
      detailEn: `Found viewport meta: ${vpMeta}`,
      fix: '<meta name="viewport" content="width=device-width, initial-scale=1">'
    });
  } else {
    passed.push({ id: "WCAG-ZOOM-OK", category: "bfsg", labelDe: "Browser-Zoom bis 200 % erlaubt", labelEn: "Browser zoom not blocked" });
  }

  // 1.4 Images missing alt
  const imgs = Array.from(doc.querySelectorAll("img")).filter(isVisible);
  const missingAlt = imgs.filter((img) => !img.hasAttribute("alt"));
  const badFilenameAlt = imgs.filter((img) => {
    const a = (img.getAttribute("alt") || "").trim();
    return /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(a) || /^IMG[_-]?\d+/i.test(a);
  });
  if (missingAlt.length > 0) {
    missingAlt.slice(0, 8).forEach((el) => highlightSelectors.push({ sel: cssPath(el), reason: "WCAG 1.1.1: missing alt" }));
    findings.push({
      id: "WCAG-1.1.1-ALT",
      category: "bfsg",
      severity: "P0",
      law: "WCAG 2.2 AA (1.1.1) / § 14 BFSG",
      titleDe: `${missingAlt.length} sichtbare Bilder ohne alt-Attribut`,
      titleEn: `${missingAlt.length} visible images missing alt attribute`,
      detailDe: `Betroffen u. a.: ${missingAlt.slice(0, 3).map((i) => i.getAttribute("src") || cssPath(i)).join(", ")}`,
      detailEn: `Examples: ${missingAlt.slice(0, 3).map((i) => i.getAttribute("src") || cssPath(i)).join(", ")}`,
      fix: '<img src="produkt.webp" alt="Beschreibender Alternativtext">'
    });
  } else if (badFilenameAlt.length > 0) {
    findings.push({
      id: "WCAG-1.1.1-ALT-FILENAME",
      category: "bfsg",
      severity: "P2",
      law: "WCAG 2.2 AA (1.1.1)",
      titleDe: `${badFilenameAlt.length} Bilder nutzen Dateinamen als Alt-Text`,
      titleEn: `${badFilenameAlt.length} images use raw filenames as alt text`,
      detailDe: `Beispiel: alt="${badFilenameAlt[0].getAttribute("alt")}"`,
      detailEn: `Example: alt="${badFilenameAlt[0].getAttribute("alt")}"`,
      fix: "Replace filename alt text with meaningful human description (or alt=\"\" if purely decorative)."
    });
  } else if (imgs.length > 0) {
    passed.push({ id: "WCAG-ALT-OK", category: "bfsg", labelDe: `Alle ${imgs.length} sichtbaren Bilder besitzen alt-Attribute`, labelEn: `All ${imgs.length} visible images carry alt attributes` });
  }

  // 1.5 Unlabeled form inputs
  const inputs = Array.from(doc.querySelectorAll("input, select, textarea")).filter((el) => {
    const type = (el.getAttribute("type") || "text").toLowerCase();
    return !["hidden", "submit", "button", "reset", "image"].includes(type) && isVisible(el);
  });
  const unlabeledInputs = inputs.filter((el) => {
    if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title")) return false;
    if (el.closest("label")) return false;
    if (el.id && doc.querySelector(`label[for="${CSS.escape(el.id)}"]`)) return false;
    return true;
  });
  if (unlabeledInputs.length > 0) {
    unlabeledInputs.slice(0, 6).forEach((el) => highlightSelectors.push({ sel: cssPath(el), reason: "WCAG 3.3.2: unlabeled input" }));
    findings.push({
      id: "WCAG-3.3.2-LABEL",
      category: "bfsg",
      severity: "P0",
      law: "WCAG 2.2 AA (1.3.1 / 3.3.2) / BFSG",
      titleDe: `${unlabeledInputs.length} Formularfelder ohne zugängliches <label>`,
      titleEn: `${unlabeledInputs.length} form inputs missing accessible <label>`,
      detailDe: "Placeholder allein reicht laut WCAG 2.2 AA nicht als Label aus.",
      detailEn: "Placeholders alone do not satisfy WCAG 2.2 AA labeling requirements.",
      fix: '<label for="email">E-Mail-Adresse</label>\n<input id="email" type="email" autocomplete="email">'
    });
  } else if (inputs.length > 0) {
    passed.push({ id: "WCAG-LABELS-OK", category: "bfsg", labelDe: `Alle ${inputs.length} Formularfelder korrekt beschriftet`, labelEn: `All ${inputs.length} form fields properly labeled` });
  }

  // 1.6 Empty buttons & links
  const interactive = Array.from(doc.querySelectorAll("a[href], button")).filter(isVisible);
  const emptyControls = interactive.filter((el) => {
    const text = (el.innerText || el.textContent || "").trim();
    const aria = (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || "").trim();
    const imgAlt = el.querySelector("img[alt]")?.getAttribute("alt")?.trim() || "";
    const svgTitle = el.querySelector("svg title")?.textContent?.trim() || "";
    return !text && !aria && !imgAlt && !svgTitle;
  });
  if (emptyControls.length > 0) {
    emptyControls.slice(0, 6).forEach((el) => highlightSelectors.push({ sel: cssPath(el), reason: "WCAG 4.1.2: empty button/link" }));
    findings.push({
      id: "WCAG-4.1.2-NAME",
      category: "bfsg",
      severity: "P0",
      law: "WCAG 2.2 AA (4.1.2) / BFSG",
      titleDe: `${emptyControls.length} Buttons/Links ohne zugänglichen Namen (Icon-only ohne aria-label)`,
      titleEn: `${emptyControls.length} buttons/links lack an accessible name`,
      detailDe: `Beispiele: ${emptyControls.slice(0, 3).map(cssPath).join(", ")}`,
      detailEn: `Examples: ${emptyControls.slice(0, 3).map(cssPath).join(", ")}`,
      fix: '<button type="button" aria-label="Menü öffnen">…</button>'
    });
  }

  // 1.7 Real Computed-Style WCAG 2.2 AA Contrast Audit (sampled across headings, buttons, links, paragraphs)
  const contrastCandidates = Array.from(doc.querySelectorAll("h1, h2, h3, p, a, button, label, li"))
    .filter((el) => isVisible(el) && (el.innerText || "").trim().length >= 2)
    .slice(0, 90);

  const contrastFails = [];
  for (const el of contrastCandidates) {
    const st = getComputedStyle(el);
    const fg = parseRgba(st.color);
    const bg = resolveEffectiveBg(el);
    if (!fg || !bg) continue;
    const fontSize = parseFloat(st.fontSize) || 16;
    const fontWeight = parseInt(st.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const threshold = isLarge ? 3.0 : 4.5;
    const ratio = contrastRatio(fg, bg);
    if (ratio < threshold) {
      contrastFails.push({
        sel: cssPath(el),
        ratio: Number(ratio.toFixed(2)),
        required: threshold,
        sample: (el.innerText || "").trim().slice(0, 32)
      });
    }
  }
  if (contrastFails.length > 0) {
    contrastFails.slice(0, 6).forEach((c) => highlightSelectors.push({ sel: c.sel, reason: `Contrast ${c.ratio}:1 < ${c.required}:1` }));
    findings.push({
      id: "WCAG-1.4.3-CONTRAST",
      category: "bfsg",
      severity: "P0",
      law: "WCAG 2.2 AA (1.4.3) / § 14 BFSG",
      titleDe: `${contrastFails.length} Elemente unterschreiten den Mindestkontrast (4,5:1 / 3:1)`,
      titleEn: `${contrastFails.length} elements fail WCAG 2.2 AA color contrast (4.5:1 / 3:1)`,
      detailDe: `Schlechtester Wert: ${contrastFails[0].ratio}:1 (erforderlich ${contrastFails[0].required}:1) bei „${contrastFails[0].sample}“ (${contrastFails[0].sel}).`,
      detailEn: `Lowest ratio: ${contrastFails[0].ratio}:1 (required ${contrastFails[0].required}:1) on "${contrastFails[0].sample}" (${contrastFails[0].sel}).`,
      fix: "Darken text color (e.g., #111315 on light backgrounds or #F8FAFC on dark) to reach >= 4.5:1."
    });
  } else if (contrastCandidates.length > 0) {
    passed.push({ id: "WCAG-CONTRAST-OK", category: "bfsg", labelDe: `Stichprobe (${contrastCandidates.length} Elemente) erfüllt WCAG 2.2 Kontrastwerte`, labelEn: `Sample (${contrastCandidates.length} elements) passes WCAG 2.2 contrast` });
  }

  // 1.8 Heading Hierarchy
  const headings = Array.from(doc.querySelectorAll("h1, h2, h3, h4, h5, h6")).filter(isVisible);
  const h1Count = headings.filter((h) => h.tagName === "H1").length;
  let skippedLevels = 0;
  let prevLevel = 0;
  for (const h of headings) {
    const lvl = Number(h.tagName[1]);
    if (prevLevel > 0 && lvl - prevLevel > 1) skippedLevels += 1;
    prevLevel = lvl;
  }
  if (h1Count === 0) {
    findings.push({
      id: "WCAG-1.3.1-NO-H1",
      category: "bfsg",
      severity: "P1",
      law: "WCAG 2.2 AA (1.3.1 / 2.4.6)",
      titleDe: "Keine Hauptüberschrift (<h1>) gefunden",
      titleEn: "No main <h1> heading found",
      detailDe: "Tastatur- und Screenreader-Nutzer orientieren sich an genau einer klaren <h1>.",
      detailEn: "Assistive technology users rely on a clear primary <h1> heading.",
      fix: "<h1>Aussagekräftiger Haupttitel der Seite</h1>"
    });
  } else if (skippedLevels > 0) {
    findings.push({
      id: "WCAG-1.3.1-HEADING-SKIP",
      category: "bfsg",
      severity: "P2",
      law: "WCAG 2.2 AA (1.3.1)",
      titleDe: `Überschriften-Ebenen übersprungen (${skippedLevels}× z. B. H1 → H3)`,
      titleEn: `Heading levels skipped (${skippedLevels}× e.g., H1 → H3)`,
      detailDe: "Halten Sie die logische Reihenfolge h1 → h2 → h3 ohne Sprünge ein.",
      detailEn: "Keep semantic heading hierarchy sequential (h1 → h2 → h3).",
      fix: "Use sequential heading tags and adjust visual size via CSS classes."
    });
  } else {
    passed.push({ id: "WCAG-HEADINGS-OK", category: "bfsg", labelDe: "Überschriften-Hierarchie sauber strukturiert", labelEn: "Heading hierarchy clean" });
  }

  // 1.9 Landmarks & Skip Link
  const hasMain = Boolean(doc.querySelector("main, [role='main']"));
  const hasSkipLink = Boolean(doc.querySelector('a[href^="#main"], a[href^="#content"], a.skip-link, a[class*="skip"]'));
  if (!hasMain) {
    findings.push({
      id: "WCAG-2.4.1-MAIN",
      category: "bfsg",
      severity: "P1",
      law: "WCAG 2.2 AA (1.3.1 / 2.4.1)",
      titleDe: "Fehlendes <main>-Landmark-Element",
      titleEn: "Missing <main> landmark element",
      detailDe: "Screenreader nutzen <main>, um direkt zum Hauptinhalt zu springen.",
      detailEn: "Screen readers rely on <main> to bypass repeated navigation.",
      fix: '<main id="main-content">…</main>'
    });
  } else {
    passed.push({ id: "WCAG-MAIN-OK", category: "bfsg", labelDe: `<main>-Landmark${hasSkipLink ? " + Skip-Link" : ""} vorhanden`, labelEn: `<main> landmark${hasSkipLink ? " + skip link" : ""} present` });
  }

  // 1.10 Positive tabindex & unlabeled iframes
  const positiveTab = doc.querySelectorAll('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])');
  const badTab = Array.from(positiveTab).filter((el) => parseInt(el.getAttribute("tabindex") || "0", 10) > 0);
  if (badTab.length > 0) {
    findings.push({
      id: "WCAG-2.4.3-TABINDEX",
      category: "bfsg",
      severity: "P1",
      law: "WCAG 2.2 AA (2.4.3)",
      titleDe: `${badTab.length} Elemente mit positivem tabindex > 0 stören Tastaturfokus`,
      titleEn: `${badTab.length} elements use positive tabindex > 0 (breaks keyboard order)`,
      detailDe: "Positiver tabindex zerstört die natürliche Fokus-Reihenfolge.",
      detailEn: "Positive tabindex values disrupt natural keyboard navigation order.",
      fix: 'Replace positive tabindex values with tabindex="0" or native DOM order.'
    });
  }

  const unlabeledIframes = Array.from(doc.querySelectorAll("iframe")).filter(
    (f) => isVisible(f) && !(f.getAttribute("title") || f.getAttribute("aria-label") || "").trim()
  );
  if (unlabeledIframes.length > 0) {
    findings.push({
      id: "WCAG-4.1.2-IFRAME",
      category: "bfsg",
      severity: "P1",
      law: "WCAG 2.2 AA (4.1.2)",
      titleDe: `${unlabeledIframes.length} sichtbare <iframe> ohne title-Attribut`,
      titleEn: `${unlabeledIframes.length} visible <iframe> elements missing title`,
      detailDe: "Eingebettete Inhalte (Karten, Videos, Formulare) brauchen ein beschreibendes title-Attribut.",
      detailEn: "Embedded frames require a descriptive title attribute for screen readers.",
      fix: '<iframe src="…" title="Interaktive Standortkarte"></iframe>'
    });
  }

  // 1.11 WCAG 2.5.8 Target Size (>= 24x24px)
  const smallTargets = interactive.slice(0, 60).filter((el) => {
    const r = el.getBoundingClientRect();
    const isInlineLink = el.tagName === "A" && getComputedStyle(el).display === "inline";
    return !isInlineLink && r.width > 0 && r.height > 0 && (r.width < 24 || r.height < 24);
  });
  if (smallTargets.length > 0) {
    findings.push({
      id: "WCAG-2.5.8-TARGET",
      category: "bfsg",
      severity: "P2",
      law: "WCAG 2.2 AA (2.5.8 Zielgröße)",
      titleDe: `${smallTargets.length} Klickziele kleiner als 24×24 px (WCAG 2.2)`,
      titleEn: `${smallTargets.length} clickable controls smaller than 24×24px (WCAG 2.2)`,
      detailDe: "Zu kleine Buttons erschweren Touch- und motorische Bedienung.",
      detailEn: "Undersized interactive controls fail WCAG 2.2 Minimum Target Size.",
      fix: "button, .icon-btn { min-width: 24px; min-height: 24px; }"
    });
  }

  // 1.12 § 14 BFSG Accessibility Statement link
  const allLinks = Array.from(doc.querySelectorAll("a[href]"));
  const hasA11yStatement = allLinks.some((a) => {
    const txt = `${a.textContent || ""} ${a.getAttribute("href") || ""}`.toLowerCase();
    return /barrierefreiheit|accessibility|erkl.{0,3}rung.{0,12}barriere/i.test(txt);
  });
  if (!hasA11yStatement) {
    findings.push({
      id: "BFSG-14-STATEMENT",
      category: "bfsg",
      severity: "P1",
      law: "§ 14 BFSG / Anlage 3 BFSG",
      titleDe: "Kein Link zur Barrierefreiheitserklärung (§ 14 BFSG) gefunden",
      titleEn: "No Accessibility Statement link (§ 14 BFSG / EU EAA) detected",
      detailDe: "Verbraucher-Shops und digitale B2C-Dienste müssen eine leicht auffindbare Barrierefreiheitserklärung verlinken.",
      detailEn: "EU EAA / German BFSG mandates a prominent link to an Accessibility Statement.",
      fix: '<a href="/barrierefreiheit/">Erklärung zur Barrierefreiheit</a>'
    });
  } else {
    passed.push({ id: "BFSG-STATEMENT-OK", category: "bfsg", labelDe: "Barrierefreiheitserklärung verlinkt (§ 14 BFSG)", labelEn: "Accessibility Statement link found" });
  }

  // 1.13 Accessibility Overlay Anti-Pattern Detector
  const scriptsAndLinks = [
    ...Array.from(doc.querySelectorAll("script[src]")).map((s) => s.getAttribute("src") || ""),
    ...Array.from(doc.querySelectorAll("link[href]")).map((l) => l.getAttribute("href") || "")
  ];
  const overlayVendor = scriptsAndLinks.find((u) =>
    /acsbapp\.com|accessibe|userway\.org|eye-able|equalweb|audioeye|digiaccel|allyable/i.test(u)
  );
  if (overlayVendor) {
    findings.push({
      id: "BFSG-OVERLAY-RISK",
      category: "bfsg",
      severity: "P0",
      law: "§ 14 BFSG / EU-Kommission & BFIT-Bund Warnung",
      titleDe: "Rechtlich angreifbares Accessibility-Overlay-Widget erkannt!",
      titleEn: "Legally risky Accessibility Overlay widget detected!",
      detailDe: `Erkanntes Overlay-Skript: ${overlayVendor.slice(0, 80)}. Overlays beheben keine strukturellen HTML-/ARIA-Fehler und schützen nicht vor BFSG-Abmahnungen.`,
      detailEn: `Detected overlay script: ${overlayVendor.slice(0, 80)}. Overlays do not fix underlying DOM/ARIA violations under EU EAA/BFSG.`,
      fix: "Remove third-party overlay widget and apply deterministic HTML/CSS/ARIA fixes in templates."
    });
  }

  // ==================== 2. DSGVO · § 25 TDDDG · § 5 DDG · EU AI ACT ====================

  // 2.1 External Google Fonts (LG München I 3 O 17493/20)
  const googleFonts = scriptsAndLinks.filter((u) => /fonts\.googleapis\.com|fonts\.gstatic\.com/i.test(u));
  if (googleFonts.length > 0) {
    findings.push({
      id: "DSGVO-GOOGLE-FONTS",
      category: "legal",
      severity: "P0",
      law: "DSGVO Art. 6 / LG München I (3 O 17493/20)",
      titleDe: `Externe Google Fonts ohne Self-Hosting aktiv (${googleFonts.length} Einbindung(en))`,
      titleEn: `External Google Fonts loaded directly (${googleFonts.length} asset(s))`,
      detailDe: "Beim Seitenaufruf wird die Besucher-IP direkt an Google-Server übertragen — klassischer DSGVO-Abmahngrund in Deutschland.",
      detailEn: "Visitor IP addresses are transmitted directly to Google servers prior to consent.",
      fix: "Download .woff2 fonts locally into /assets/fonts/ and serve via @font-face with font-src 'self'."
    });
  } else {
    passed.push({ id: "DSGVO-FONTS-OK", category: "legal", labelDe: "Keine externen Google Fonts geladen", labelEn: "No external Google Fonts detected" });
  }

  // 2.2 Third-party trackers active pre-consent
  const trackerPatterns = [
    { name: "Google Tag Manager", re: /googletagmanager\.com/i },
    { name: "Google Analytics", re: /google-analytics\.com|gtag\/js/i },
    { name: "Meta Pixel", re: /connect\.facebook\.net/i },
    { name: "Microsoft Clarity", re: /clarity\.ms/i },
    { name: "Hotjar", re: /static\.hotjar\.com/i },
    { name: "TikTok Pixel", re: /analytics\.tiktok\.com/i },
    { name: "LinkedIn Insight", re: /snap\.licdn\.com/i },
    { name: "DoubleClick / Ads", re: /doubleclick\.net|googlesyndication\.com/i }
  ];
  const detectedTrackers = [];
  for (const tp of trackerPatterns) {
    if (scriptsAndLinks.some((u) => tp.re.test(u))) {
      detectedTrackers.push(tp.name);
    }
  }
  const trackingCookies = (doc.cookie || "")
    .split(";")
    .map((c) => c.trim().split("=")[0])
    .filter((k) => /^(_ga|_gid|_gat|_fbp|_fbc|_gcl_au|_clck|_hjSession|_tt_enable)/i.test(k));

  if (detectedTrackers.length > 0 || trackingCookies.length > 0) {
    findings.push({
      id: "TDDDG-25-TRACKERS",
      category: "legal",
      severity: "P1",
      law: "§ 25 TDDDG / DSGVO Art. 6 Abs. 1 lit. a",
      titleDe: `Aktive Drittanbieter-Tracker/Cookies erkannt (${detectedTrackers.length} Skripte, ${trackingCookies.length} Tracking-Cookies)`,
      titleEn: `Active third-party trackers/cookies detected (${detectedTrackers.length} scripts, ${trackingCookies.length} cookies)`,
      detailDe: `Skripte: ${detectedTrackers.join(", ") || "keine"} · Cookies: ${trackingCookies.join(", ") || "keine"}. Prüfen Sie, ob vor Einwilligung wirklich blockiert wird.`,
      detailEn: `Scripts: ${detectedTrackers.join(", ") || "none"} · Cookies: ${trackingCookies.join(", ") || "none"}. Verify strict pre-consent blocking.`,
      fix: "Gate analytics/marketing tags strictly behind explicit opt-in consent (CMP) or remove unnecessary trackers."
    });
  } else {
    passed.push({ id: "TDDDG-TRACKERS-OK", category: "legal", labelDe: "Keine aktiven Drittanbieter-Tracker/Tracking-Cookies", labelEn: "No active third-party trackers or tracking cookies" });
  }

  // 2.3 § 5 DDG Impressum link & outdated § 5 TMG check
  const hasImpressum = allLinks.some((a) => /impressum|imprint|legal-notice|anbieterkennzeichnung/i.test(`${a.textContent || ""} ${a.getAttribute("href") || ""}`));
  if (!hasImpressum) {
    findings.push({
      id: "DDG-5-IMPRESSUM",
      category: "legal",
      severity: "P0",
      law: "§ 5 DDG (ehem. § 5 TMG)",
      titleDe: "Kein Impressum-Link auf der Seite gefunden",
      titleEn: "No Legal Imprint (Impressum / § 5 DDG) link found",
      detailDe: "Geschäftsmäßige Websites im DACH-Raum müssen das Impressum mit max. 2 Klicks leicht erkennbar verlinken.",
      detailEn: "Commercial websites targeting Germany/DACH must prominently link a Legal Imprint (§ 5 DDG).",
      fix: '<a href="/impressum.html">Impressum</a>'
    });
  } else {
    passed.push({ id: "DDG-IMPRESSUM-OK", category: "legal", labelDe: "Impressum-Link vorhanden (§ 5 DDG)", labelEn: "Imprint link found (§ 5 DDG)" });
  }

  const bodyTextSample = (doc.body?.innerText || "").slice(0, 12000);
  if (/§\s*5\s*TMG\b/i.test(bodyTextSample)) {
    findings.push({
      id: "DDG-OUTDATED-TMG",
      category: "legal",
      severity: "P2",
      law: "§ 5 DDG (seit 14.05.2024)",
      titleDe: "Veralteter Verweis auf „§ 5 TMG“ gefunden (seit 2024 ersetzt durch § 5 DDG)",
      titleEn: "Outdated legal reference '§ 5 TMG' detected (replaced by § 5 DDG)",
      detailDe: "Das Telemediengesetz (TMG) wurde durch das Digitale-Dienste-Gesetz (DDG) abgelöst.",
      detailEn: "Germany's TMG was replaced by the Digital Services Act (§ 5 DDG) in May 2024.",
      fix: "Replace 'Angaben gemäß § 5 TMG' with 'Angaben gemäß § 5 DDG'."
    });
  }

  // 2.4 Datenschutzerklärung link
  const hasPrivacy = allLinks.some((a) => /datenschutz|privacy/i.test(`${a.textContent || ""} ${a.getAttribute("href") || ""}`));
  if (!hasPrivacy) {
    findings.push({
      id: "DSGVO-13-PRIVACY",
      category: "legal",
      severity: "P0",
      law: "DSGVO Art. 13",
      titleDe: "Kein Link zur Datenschutzerklärung gefunden",
      titleEn: "No Privacy Policy (Datenschutzerklärung) link detected",
      detailDe: "Informationspflichten nach Art. 13 DSGVO müssen direkt verlinkt sein.",
      detailEn: "GDPR Art. 13 requires a directly accessible Privacy Policy link.",
      fix: '<a href="/datenschutz/">Datenschutzerklärung</a>'
    });
  } else {
    passed.push({ id: "DSGVO-PRIVACY-OK", category: "legal", labelDe: "Datenschutzerklärung verlinkt (Art. 13 DSGVO)", labelEn: "Privacy Policy link present (GDPR Art. 13)" });
  }

  // 2.5 HTTPS & Mixed Content
  if (!isHttps && hostname !== "localhost" && hostname !== "127.0.0.1") {
    findings.push({
      id: "SEC-NO-HTTPS",
      category: "legal",
      severity: "P0",
      law: "DSGVO Art. 32 / NIS2",
      titleDe: "Seite läuft unverschlüsselt über HTTP",
      titleEn: "Page served over unencrypted HTTP",
      detailDe: "Übertragene Formulardaten und Sitzungen sind ungeschützt.",
      detailEn: "Form submissions and sessions are transmitted without TLS encryption.",
      fix: "Enforce HTTPS 301 redirect and HSTS header."
    });
  } else {
    const mixed = scriptsAndLinks.filter((u) => /^http:\/\//i.test(u));
    if (isHttps && mixed.length > 0) {
      findings.push({
        id: "SEC-MIXED-CONTENT",
        category: "legal",
        severity: "P1",
        law: "DSGVO Art. 32",
        titleDe: `${mixed.length} unsichere HTTP-Ressourcen auf HTTPS-Seite (Mixed Content)`,
        titleEn: `${mixed.length} insecure HTTP assets on HTTPS page (Mixed Content)`,
        detailDe: `Beispiel: ${mixed[0].slice(0, 80)}`,
        detailEn: `Example: ${mixed[0].slice(0, 80)}`,
        fix: "Switch all asset URLs to HTTPS or relative same-origin paths."
      });
    } else if (isHttps) {
      passed.push({ id: "SEC-HTTPS-OK", category: "legal", labelDe: "HTTPS aktiv, kein Mixed Content", labelEn: "HTTPS active, zero mixed content" });
    }
  }

  // 2.6 EU AI Act Art. 50 Chatbot / AI Disclosure Check
  const aiWidgetHit = scriptsAndLinks.find((u) =>
    /intercom|drift\.com|tidio|crisp\.chat|chatbase|botpress|voiceflow|zendesk.*web_widget|hubspot.*conversations/i.test(u)
  ) || (doc.querySelector('[class*="chatbot"], [id*="chatbot"], [aria-label*="AI Assistant"], [aria-label*="KI-Assistent"]') ? "DOM-Chat-Widget" : null);

  if (aiWidgetHit) {
    const hasAiDisclosure = /ki-assistent|künstliche intelligenz|ai assistant|artificial intelligence|eu ai act|art\.\s*50/i.test(bodyTextSample);
    if (!hasAiDisclosure) {
      findings.push({
        id: "AI-ACT-ART50",
        category: "legal",
        severity: "P1",
        law: "EU AI Act Art. 50 (Transparenzpflicht ab 08/2026)",
        titleDe: "Chat-/KI-Widget ohne sichtbaren Art.-50-KI-Transparenzhinweis erkannt",
        titleEn: "Chat/AI widget detected without visible EU AI Act Art. 50 disclosure",
        detailDe: `Erkanntes Widget: ${aiWidgetHit.slice(0, 60)}. Nutzer müssen klar informiert werden, wenn sie mit einem KI-System interagieren.`,
        detailEn: `Detected widget: ${aiWidgetHit.slice(0, 60)}. Users must be informed clearly when interacting with an AI system.`,
        fix: "Add visible disclosure in chat header: 'Hinweis gem. Art. 50 EU AI Act: Sie chatten mit einem KI-Assistenten.'"
      });
    } else {
      passed.push({ id: "AI-ACT-OK", category: "legal", labelDe: "KI-Widget mit sichtbarem Transparenzhinweis (Art. 50)", labelEn: "AI widget includes Art. 50 disclosure" });
    }
  }

  return {
    url,
    hostname,
    title: pageTitle || hostname || url,
    scannedAt: new Date().toISOString(),
    metrics: {
      imagesTotal: imgs.length,
      inputsTotal: inputs.length,
      linksTotal: allLinks.length,
      contrastSampled: contrastCandidates.length,
      cookiesActive: doc.cookie ? doc.cookie.split(";").filter(Boolean).length : 0
    },
    findings,
    passed,
    highlightSelectors: highlightSelectors.slice(0, 20)
  };
}

/**
 * Toggle non-destructive rAF-batched visual outlines on offending elements on the inspected page.
 * (Follows chrome-extensions Rule #6: batch DOM updates with requestAnimationFrame).
 */
export async function togglePageHighlights(selectors, enable) {
  const ATTR = "data-liebreich-xray-hl";
  const STYLE_ID = "liebreich-xray-highlight-style";

  const existing = Array.from(document.querySelectorAll(`[${ATTR}]`));
  if (!enable) {
    const BATCH = 20;
    for (let i = 0; i < existing.length; i += BATCH) {
      await new Promise((resolve) => requestAnimationFrame(() => {
        existing.slice(i, i + BATCH).forEach((el) => {
          el.removeAttribute(ATTR);
          el.removeAttribute("data-liebreich-xray-reason");
        });
        resolve();
      }));
    }
    document.getElementById(STYLE_ID)?.remove();
    return { highlighted: 0, active: false };
  }

  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `[${ATTR}="1"]{outline:3px solid #d92d20 !important;outline-offset:2px !important;box-shadow:0 0 0 4px rgba(217,45,32,0.22) !important;}`;
    (document.head || document.documentElement).appendChild(style);
  }

  const targets = [];
  for (const item of selectors || []) {
    if (!item?.sel) continue;
    try {
      const el = document.querySelector(item.sel);
      if (el) targets.push({ el, reason: item.reason || "Compliance issue" });
    } catch {
      // ignore invalid selector
    }
  }

  const BATCH = 20;
  for (let i = 0; i < targets.length; i += BATCH) {
    await new Promise((resolve) => requestAnimationFrame(() => {
      targets.slice(i, i + BATCH).forEach(({ el, reason }) => {
        el.setAttribute(ATTR, "1");
        el.setAttribute("data-liebreich-xray-reason", reason);
      });
      resolve();
    }));
  }

  return { highlighted: targets.length, active: true };
}

/**
 * Show a sleek non-intrusive toast confirmation after a context-menu action (Rule #9).
 */
export function showPageToast(message) {
  const ID = "liebreich-xray-toast";
  document.getElementById(ID)?.remove();
  const el = document.createElement("div");
  el.id = ID;
  el.setAttribute("role", "status");
  el.textContent = message;
  Object.assign(el.style, {
    position: "fixed",
    bottom: "20px",
    right: "20px",
    zIndex: "2147483647",
    background: "#181a1f",
    color: "#f8fafc",
    padding: "10px 16px",
    borderRadius: "10px",
    border: "1px solid rgba(255,255,255,0.22)",
    boxShadow: "0 12px 32px rgba(0,0,0,0.35)",
    fontFamily: "system-ui, -apple-system, sans-serif",
    fontSize: "13px",
    fontWeight: "600"
  });
  document.body?.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}
