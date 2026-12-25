/**
 * Deterministic 100% Local EN 16931 / XRechnung 3.0.2 / ZUGFeRD 2.3 (Factur-X) Validator.
 * Supports:
 *   - UBL 2.1 Invoice & CreditNote XML
 *   - UN/CEFACT CII CrossIndustryInvoice XML
 *   - Embedded ZUGFeRD / Factur-X / XRechnung XML inside PDF/A-3 (uncompressed & FlateDecode zlib streams!)
 * Zero external network calls -> 0 bytes leave the user's browser.
 */

const VALID_TYPE_CODES = new Set(["380", "381", "384", "389", "326", "386", "751", "875", "876", "877"]);
const NON_COMPLIANT_ZUGFERD_PROFILES = ["minimum", "basicwl"];

/**
 * Parse decimal monetary string into exact integer cents (eliminates IEEE-754 float drift).
 * Returns null if invalid.
 */
export function parseCents(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!/^-?\d+(?:\.\d{1,4})?$/.test(s)) return null;
  const neg = s.startsWith("-");
  const clean = neg ? s.slice(1) : s;
  const [whole, frac = ""] = clean.split(".");
  const padded = (frac + "00").slice(0, 2);
  // Handle 3rd/4th decimal rounding deterministically (half away from zero)
  let extra = 0;
  if (frac.length > 2 && Number(frac[2]) >= 5) extra = 1;
  const cents = Number(whole) * 100 + Number(padded) + extra;
  return neg ? -cents : cents;
}

export function formatEurCents(cents, currency = "EUR") {
  if (cents === null || cents === undefined || Number.isNaN(cents)) return "—";
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const dec = String(abs % 100).padStart(2, "0");
  return `${sign}${whole.toLocaleString("de-DE")},${dec} ${currency}`;
}

/**
 * ISO 13616 IBAN Mod-97 checksum validation (pure BigInt/string chunk arithmetic).
 */
export function isValidIban(raw) {
  if (!raw || typeof raw !== "string") return false;
  const clean = raw.replace(/\s+/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(clean)) return false;
  const rearranged = clean.slice(4) + clean.slice(0, 4);
  let expanded = "";
  for (let i = 0; i < rearranged.length; i += 1) {
    const code = rearranged.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      expanded += String(code - 55);
    } else {
      expanded += rearranged[i];
    }
  }
  let remainder = 0;
  for (let i = 0; i < expanded.length; i += 1) {
    remainder = (remainder * 10 + (expanded.charCodeAt(i) - 48)) % 97;
  }
  return remainder === 1;
}

/**
 * Lightweight namespace-agnostic XML tree parser (works identically in Browser, SW, and Node 22 without DOM dependencies!).
 * Rejects XXE / DOCTYPE entities defensively.
 */
export function parseXmlLite(xmlText) {
  if (typeof xmlText !== "string" || !xmlText.trim()) {
    throw new Error("Empty XML input");
  }
  if (/<!DOCTYPE\b|<!ENTITY\b/i.test(xmlText)) {
    throw new Error("Security violation: DOCTYPE / ENTITY declarations are prohibited in EN 16931 invoices");
  }

  // Strip BOM, XML declaration, comments, processing instructions
  const src = xmlText
    .replace(/^\uFEFF/, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .trim();

  const root = { tag: "__root__", local: "__root__", attrs: {}, children: [], text: "" };
  const stack = [root];
  const tokenRe = /<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([A-Za-z_][\w.:-]*)((?:\s+[A-Za-z_][\w.:-]*\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;

  let match;
  let lastIndex = 0;
  while ((match = tokenRe.exec(src)) !== null) {
    if (match.index !== lastIndex) {
      const unexpected = src.slice(lastIndex, match.index).trim();
      if (unexpected) {
        throw new Error(`Malformed XML near: ${unexpected.slice(0, 40)}`);
      }
    }
    lastIndex = tokenRe.lastIndex;

    const [, cdata, closing, rawTag, rawAttrs, selfClosing, textChunk] = match;
    const parent = stack[stack.length - 1];

    if (cdata !== undefined) {
      parent.text += cdata;
    } else if (textChunk !== undefined) {
      parent.text += decodeXmlEntities(textChunk);
    } else if (closing) {
      if (stack.length <= 1 || parent.tag !== rawTag) {
        throw new Error(`Mismatched closing tag </${rawTag}> (expected </${parent.tag}>)`);
      }
      stack.pop();
    } else if (rawTag) {
      const attrs = {};
      if (rawAttrs) {
        const attrRe = /([A-Za-z_][\w.:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
        let am;
        while ((am = attrRe.exec(rawAttrs)) !== null) {
          attrs[am[1]] = decodeXmlEntities(am[2] ?? am[3] ?? "");
        }
      }
      const local = rawTag.includes(":") ? rawTag.split(":").pop() : rawTag;
      const node = { tag: rawTag, local, attrs, children: [], text: "" };
      parent.children.push(node);
      if (!selfClosing) {
        stack.push(node);
      }
    }
  }

  if (stack.length !== 1) {
    throw new Error(`Unclosed XML element <${stack[stack.length - 1].tag}>`);
  }
  if (root.children.length === 0) {
    throw new Error("No root XML element found");
  }
  return root.children[0];
}

function decodeXmlEntities(str) {
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function child(node, localName) {
  if (!node) return null;
  return node.children.find((c) => c.local === localName) || null;
}

function children(node, localName) {
  if (!node) return [];
  return node.children.filter((c) => c.local === localName);
}

function pathNode(node, parts) {
  let cur = node;
  for (const p of parts) {
    cur = child(cur, p);
    if (!cur) return null;
  }
  return cur;
}

function pathText(node, parts) {
  const n = pathNode(node, parts);
  return n ? n.text.trim() : "";
}

function allByPath(node, parts) {
  let current = node ? [node] : [];
  for (const p of parts) {
    const next = [];
    for (const item of current) {
      for (const c of item.children) {
        if (c.local === p) next.push(c);
      }
    }
    current = next;
  }
  return current;
}

/**
 * Pure-JS PDF/A-3 embedded XML extractor (supports both plain streams & FlateDecode zlib streams via Web DecompressionStream).
 */
export async function extractXmlFromPdfBytes(uint8) {
  if (!(uint8 instanceof Uint8Array)) {
    throw new Error("Expected Uint8Array for PDF input");
  }
  const latin1 = bytesToLatin1(uint8);
  if (!latin1.startsWith("%PDF-")) {
    throw new Error("Not a valid PDF file (missing %PDF- header)");
  }

  // First quick check: uncompressed XML embedded directly in PDF stream
  const directMatch = latin1.match(/<(?:[a-z0-9_-]+:)?(?:CrossIndustryInvoice|Invoice|CreditNote)\b[\s\S]*?<\/(?:[a-z0-9_-]+:)?(?:CrossIndustryInvoice|Invoice|CreditNote)>/i);
  if (directMatch) {
    return directMatch[0];
  }

  // Scan all PDF streams and attempt zlib inflate using standard Web DecompressionStream (available in Chrome 80+ & Node 18+)
  if (typeof globalThis.DecompressionStream !== "function") {
    return null;
  }

  let cursor = 0;
  while (cursor < latin1.length) {
    const streamIdx = latin1.indexOf("stream", cursor);
    if (streamIdx === -1) break;
    let start = streamIdx + 6;
    if (latin1[start] === "\r" && latin1[start + 1] === "\n") start += 2;
    else if (latin1[start] === "\n" || latin1[start] === "\r") start += 1;

    const endIdx = latin1.indexOf("endstream", start);
    if (endIdx === -1) break;

    let end = endIdx;
    while (end > start && (uint8[end - 1] === 10 || uint8[end - 1] === 13)) {
      end -= 1;
    }

    const slice = uint8.subarray(start, end);
    // Check zlib header (0x78 0x01 / 0x5E / 0x9C / 0xDA)
    if (slice.length > 20 && slice[0] === 0x78) {
      const inflated = await tryInflate(slice);
      if (inflated && (inflated.includes("CrossIndustryInvoice") || inflated.includes(":Invoice") || inflated.includes("<Invoice"))) {
        const xmlStart = inflated.indexOf("<");
        if (xmlStart >= 0) {
          return inflated.slice(xmlStart).trim();
        }
      }
    }
    cursor = endIdx + 9;
  }

  return null;
}

function bytesToLatin1(uint8) {
  const chunks = [];
  const step = 32768;
  for (let i = 0; i < uint8.length; i += step) {
    chunks.push(String.fromCharCode(...uint8.subarray(i, i + step)));
  }
  return chunks.join("");
}

async function writeAndClose(writer, bytes) {
  await writer.write(bytes);
  await writer.close();
}

async function tryInflate(bytes) {
  try {
    const ds = new globalThis.DecompressionStream("deflate");
    const writer = ds.writable.getWriter();
    const writePromise = writeAndClose(writer, bytes);
    const reader = ds.readable.getReader();
    const out = [];
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      out.push(value);
    }
    await writePromise;
    const totalLen = out.reduce((acc, chunk) => acc + chunk.length, 0);
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const chunk of out) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(merged);
  } catch {
    return null;
  }
}

/**
 * Extract canonical EN 16931 data model from either UBL 2.1 or UN/CEFACT CII XML root.
 */
function extractModel(doc) {
  if (doc.local === "Invoice" || doc.local === "CreditNote") {
    return extractUbl(doc);
  }
  if (doc.local === "CrossIndustryInvoice") {
    return extractCii(doc);
  }
  throw new Error(`Unsupported XML root <${doc.tag}>. Expected UBL Invoice/CreditNote or CII CrossIndustryInvoice.`);
}

function extractUbl(doc) {
  const isCredit = doc.local === "CreditNote";
  const lineTag = isCredit ? "CreditNoteLine" : "InvoiceLine";
  const typeTag = isCredit ? "CreditNoteTypeCode" : "InvoiceTypeCode";

  const sellerParty = pathNode(doc, ["AccountingSupplierParty", "Party"]);
  const buyerParty = pathNode(doc, ["AccountingCustomerParty", "Party"]);
  const monetary = child(doc, "LegalMonetaryTotal");
  const paymentMeans = child(doc, "PaymentMeans");
  const paymentTerms = child(doc, "PaymentTerms");

  const lines = children(doc, lineTag).map((ln, idx) => ({
    id: pathText(ln, ["ID"]) || String(idx + 1),
    name: pathText(ln, ["Item", "Name"]),
    netCents: parseCents(pathText(ln, ["LineExtensionAmount"])),
    vatCategory: pathText(ln, ["Item", "ClassifiedTaxCategory", "ID"]),
    vatRate: pathText(ln, ["Item", "ClassifiedTaxCategory", "Percent"])
  }));

  const taxSubtotals = allByPath(doc, ["TaxTotal", "TaxSubtotal"]).map((st) => ({
    taxableCents: parseCents(pathText(st, ["TaxableAmount"])),
    taxCents: parseCents(pathText(st, ["TaxAmount"])),
    category: pathText(st, ["TaxCategory", "ID"]),
    rate: pathText(st, ["TaxCategory", "Percent"]),
    exemptionReason: pathText(st, ["TaxCategory", "TaxExemptionReason"]) || pathText(st, ["TaxCategory", "TaxExemptionReasonCode"])
  }));

  const sellerVat = allByPath(sellerParty, ["PartyTaxScheme"])
    .map((ts) => ({ id: pathText(ts, ["CompanyID"]), scheme: pathText(ts, ["TaxScheme", "ID"]) }));

  const iban = pathText(paymentMeans, ["PayeeFinancialAccount", "ID"]);

  return {
    syntax: isCredit ? "UBL 2.1 CreditNote" : "UBL 2.1 Invoice",
    profileId: pathText(doc, ["CustomizationID"]),
    invoiceNumber: pathText(doc, ["ID"]),
    issueDate: pathText(doc, ["IssueDate"]),
    dueDate: pathText(doc, ["DueDate"]),
    typeCode: pathText(doc, [typeTag]) || (isCredit ? "381" : ""),
    currency: pathText(doc, ["DocumentCurrencyCode"]),
    buyerReference: pathText(doc, ["BuyerReference"]),
    sellerName: pathText(sellerParty, ["PartyLegalEntity", "RegistrationName"]) || pathText(sellerParty, ["PartyName", "Name"]),
    sellerCountry: pathText(sellerParty, ["PostalAddress", "Country", "IdentificationCode"]),
    sellerCity: pathText(sellerParty, ["PostalAddress", "CityName"]),
    sellerPostal: pathText(sellerParty, ["PostalAddress", "PostalZone"]),
    sellerVatId: sellerVat.find((v) => v.scheme === "VAT")?.id || "",
    sellerTaxId: sellerVat.find((v) => v.scheme !== "VAT")?.id || "",
    sellerContactName: pathText(sellerParty, ["Contact", "Name"]),
    sellerContactPhone: pathText(sellerParty, ["Contact", "Telephone"]),
    sellerContactEmail: pathText(sellerParty, ["Contact", "ElectronicMail"]),
    buyerName: pathText(buyerParty, ["PartyLegalEntity", "RegistrationName"]) || pathText(buyerParty, ["PartyName", "Name"]),
    buyerCountry: pathText(buyerParty, ["PostalAddress", "Country", "IdentificationCode"]),
    paymentMeansCode: pathText(paymentMeans, ["PaymentMeansCode"]),
    iban,
    paymentTermsNote: pathText(paymentTerms, ["Note"]),
    lineTotalCents: parseCents(pathText(monetary, ["LineExtensionAmount"])),
    allowanceCents: parseCents(pathText(monetary, ["AllowanceTotalAmount"])) ?? 0,
    chargeCents: parseCents(pathText(monetary, ["ChargeTotalAmount"])) ?? 0,
    taxExclusiveCents: parseCents(pathText(monetary, ["TaxExclusiveAmount"])),
    taxTotalCents: parseCents(pathText(doc, ["TaxTotal", "TaxAmount"])),
    taxInclusiveCents: parseCents(pathText(monetary, ["TaxInclusiveAmount"])),
    prepaidCents: parseCents(pathText(monetary, ["PrepaidAmount"])) ?? 0,
    roundingCents: parseCents(pathText(monetary, ["PayableRoundingAmount"])) ?? 0,
    payableCents: parseCents(pathText(monetary, ["PayableAmount"])),
    lines,
    taxSubtotals
  };
}

function extractCii(doc) {
  const ctx = child(doc, "ExchangedDocumentContext");
  const header = child(doc, "ExchangedDocument");
  const tx = child(doc, "SupplyChainTradeTransaction");
  const agreement = child(tx, "ApplicableHeaderTradeAgreement");
  const settlement = child(tx, "ApplicableHeaderTradeSettlement");
  const seller = child(agreement, "SellerTradeParty");
  const buyer = child(agreement, "BuyerTradeParty");
  const monetary = child(settlement, "SpecifiedTradeSettlementHeaderMonetarySummation");
  const paymentMeans = child(settlement, "SpecifiedTradeSettlementPaymentMeans");
  const paymentTerms = child(settlement, "SpecifiedTradePaymentTerms");

  const lines = children(tx, "IncludedSupplyChainTradeLineItem").map((ln, idx) => ({
    id: pathText(ln, ["AssociatedDocumentLineDocument", "LineID"]) || String(idx + 1),
    name: pathText(ln, ["SpecifiedTradeProduct", "Name"]),
    netCents: parseCents(pathText(ln, ["SpecifiedLineTradeSettlement", "SpecifiedTradeSettlementLineMonetarySummation", "LineTotalAmount"])),
    vatCategory: pathText(ln, ["SpecifiedLineTradeSettlement", "ApplicableTradeTax", "CategoryCode"]),
    vatRate: pathText(ln, ["SpecifiedLineTradeSettlement", "ApplicableTradeTax", "RateApplicablePercent"])
  }));

  const taxSubtotals = children(settlement, "ApplicableTradeTax").map((st) => ({
    taxableCents: parseCents(pathText(st, ["BasisAmount"])),
    taxCents: parseCents(pathText(st, ["CalculatedAmount"])),
    category: pathText(st, ["CategoryCode"]),
    rate: pathText(st, ["RateApplicablePercent"]),
    exemptionReason: pathText(st, ["ExemptionReason"]) || pathText(st, ["ExemptionReasonCode"])
  }));

  const sellerRegs = children(seller, "SpecifiedTaxRegistration").map((r) => {
    const idNode = child(r, "ID");
    return { id: idNode ? idNode.text.trim() : "", scheme: idNode?.attrs?.schemeID || "" };
  });

  const issueRaw = pathText(header, ["IssueDateTime", "DateTimeString"]);
  const dueRaw = pathText(paymentTerms, ["DueDateDateTime", "DateTimeString"]);

  return {
    syntax: "UN/CEFACT CII (CrossIndustryInvoice)",
    profileId: pathText(ctx, ["GuidelineSpecifiedDocumentContextParameter", "ID"]),
    invoiceNumber: pathText(header, ["ID"]),
    issueDate: issueRaw,
    dueDate: dueRaw,
    typeCode: pathText(header, ["TypeCode"]),
    currency: pathText(settlement, ["InvoiceCurrencyCode"]),
    buyerReference: pathText(agreement, ["BuyerReference"]),
    sellerName: pathText(seller, ["Name"]),
    sellerCountry: pathText(seller, ["PostalTradeAddress", "CountryID"]),
    sellerCity: pathText(seller, ["PostalTradeAddress", "CityName"]),
    sellerPostal: pathText(seller, ["PostalTradeAddress", "PostcodeCode"]),
    sellerVatId: sellerRegs.find((r) => r.scheme === "VA")?.id || "",
    sellerTaxId: sellerRegs.find((r) => r.scheme === "FC")?.id || "",
    sellerContactName: pathText(seller, ["DefinedTradeContact", "PersonName"]) || pathText(seller, ["DefinedTradeContact", "DepartmentName"]),
    sellerContactPhone: pathText(seller, ["DefinedTradeContact", "TelephoneUniversalCommunication", "CompleteNumber"]),
    sellerContactEmail: pathText(seller, ["DefinedTradeContact", "EmailURIUniversalCommunication", "URIID"]),
    buyerName: pathText(buyer, ["Name"]),
    buyerCountry: pathText(buyer, ["PostalTradeAddress", "CountryID"]),
    paymentMeansCode: pathText(paymentMeans, ["TypeCode"]),
    iban: pathText(paymentMeans, ["PayeePartyCreditorFinancialAccount", "IBANID"]),
    paymentTermsNote: pathText(paymentTerms, ["Description"]),
    lineTotalCents: parseCents(pathText(monetary, ["LineTotalAmount"])),
    allowanceCents: parseCents(pathText(monetary, ["AllowanceTotalAmount"])) ?? 0,
    chargeCents: parseCents(pathText(monetary, ["ChargeTotalAmount"])) ?? 0,
    taxExclusiveCents: parseCents(pathText(monetary, ["TaxBasisTotalAmount"])),
    taxTotalCents: parseCents(pathText(monetary, ["TaxTotalAmount"])),
    taxInclusiveCents: parseCents(pathText(monetary, ["GrandTotalAmount"])),
    prepaidCents: parseCents(pathText(monetary, ["TotalPrepaidAmount"])) ?? 0,
    roundingCents: parseCents(pathText(monetary, ["RoundingAmount"])) ?? 0,
    payableCents: parseCents(pathText(monetary, ["DuePayableAmount"])),
    lines,
    taxSubtotals
  };
}

/**
 * Validate an EN 16931 / XRechnung 3.0 / ZUGFeRD 2.3 XML string deterministically.
 */
export function validateErechnungXml(xmlText, sourceFilename = "invoice.xml") {
  const findings = [];
  const passed = [];

  let doc;
  let model;
  try {
    doc = parseXmlLite(xmlText);
    model = extractModel(doc);
  } catch (err) {
    return {
      ok: false,
      filename: sourceFilename,
      syntax: "Invalid XML",
      profile: "Unknown",
      metadata: null,
      findings: [
        {
          id: "XML-SYNTAX-FATAL",
          category: "erechnung",
          severity: "P0",
          law: "EN 16931 / XML 1.0",
          titleDe: "XML-Strukturfehler — Datei nicht lesbar",
          titleEn: "Fatal XML syntax error — file cannot be parsed",
          detailDe: err.message,
          detailEn: err.message,
          fix: "Check root tag (<Invoice> or <CrossIndustryInvoice>) and ensure well-formed XML without DOCTYPE."
        }
      ],
      passed: []
    };
  }

  const isXRechnung = /xrechnung/i.test(model.profileId);
  const profileLower = model.profileId.toLowerCase();

  // 1. Profile / CIUS Check (BT-24)
  if (!model.profileId) {
    findings.push({
      id: "BR-01",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BT-24",
      titleDe: "Spezifikationskennung (BT-24 / CustomizationID) fehlt",
      titleEn: "Missing Specification Identifier (BT-24 / CustomizationID)",
      detailDe: "Ohne BT-24 kann kein Prüfportal (KoSIT/ELSTER/DATEV) die Rechnung als EN 16931 / XRechnung 3.0 anerkennen.",
      detailEn: "Without BT-24, German validation gateways reject the invoice.",
      fix: "<cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>"
    });
  } else if (NON_COMPLIANT_ZUGFERD_PROFILES.some((p) => profileLower.includes(p))) {
    findings.push({
      id: "USTG-14-PROFILE",
      category: "erechnung",
      severity: "P0",
      law: "§ 14 UStG ab 01.01.2027 (BMF-Schreiben)",
      titleDe: "ZUGFeRD-Profil MINIMUM / BASIC WL ist NICHT UStG-konform!",
      titleEn: "ZUGFeRD MINIMUM / BASIC WL profile does NOT satisfy German 2027 E-Invoice law!",
      detailDe: `Erkanntes Profil: ${model.profileId}. Laut BMF sind ab 01.01.2027 mindestens EN 16931 (Comfort) oder XRechnung erforderlich.`,
      detailEn: `Detected profile: ${model.profileId}. German BMF requires at least EN 16931 (Comfort) or XRechnung.`,
      fix: "Upgrade export profile to urn:cen.eu:en16931:2017 (ZUGFeRD Comfort / EN 16931) or XRechnung 3.0."
    });
  } else {
    passed.push({
      id: "BR-01-OK",
      category: "erechnung",
      labelDe: `Profil erkannt: ${model.profileId.split(":").slice(-2).join(":")}`,
      labelEn: `Profile recognized: ${model.profileId.split(":").slice(-2).join(":")}`
    });
  }

  // 2. Core Mandatory Fields (BT-1, BT-2, BT-3, BT-5)
  if (!model.invoiceNumber) {
    findings.push({
      id: "BR-02",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BT-1 / § 14 Abs. 4 UStG",
      titleDe: "Rechnungsnummer (BT-1) fehlt",
      titleEn: "Missing Invoice Number (BT-1)",
      detailDe: "Jede E-Rechnung muss eine eindeutige Rechnungsnummer (BT-1) tragen.",
      detailEn: "Every EN 16931 invoice requires a unique Invoice Number (BT-1).",
      fix: "<cbc:ID>RE-2026-0001</cbc:ID>"
    });
  } else {
    passed.push({ id: "BR-02-OK", category: "erechnung", labelDe: `Rechnungsnummer BT-1: ${model.invoiceNumber}`, labelEn: `Invoice ID BT-1: ${model.invoiceNumber}` });
  }

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(model.issueDate) || /^\d{8}$/.test(model.issueDate);
  if (!validDate) {
    findings.push({
      id: "BR-03",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BT-2",
      titleDe: "Ungültiges oder fehlendes Ausstellungsdatum (BT-2)",
      titleEn: "Missing or malformed Issue Date (BT-2)",
      detailDe: `Gefundener Wert: "${model.issueDate || "leer"}". Erwartet YYYY-MM-DD (UBL) oder YYYYMMDD (CII).`,
      detailEn: `Found "${model.issueDate || "empty"}". Expected YYYY-MM-DD (UBL) or YYYYMMDD (CII).`,
      fix: "<cbc:IssueDate>2026-12-25</cbc:IssueDate>"
    });
  }

  if (!VALID_TYPE_CODES.has(model.typeCode)) {
    findings.push({
      id: "BR-04",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BT-3",
      titleDe: `Ungültiger Rechnungstyp-Code BT-3 ("${model.typeCode || "leer"}")`,
      titleEn: `Invalid Invoice TypeCode BT-3 ("${model.typeCode || "empty"}")`,
      detailDe: "Standard-Rechnung = 380, Gutschrift = 381, Korrekturrechnung = 384.",
      detailEn: "Standard Commercial Invoice = 380, Credit Note = 381, Corrected Invoice = 384.",
      fix: "<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>"
    });
  }

  if (!/^[A-Z]{3}$/.test(model.currency)) {
    findings.push({
      id: "BR-05",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BT-5 (ISO 4217)",
      titleDe: "Währungscode (BT-5) fehlt oder ungültig",
      titleEn: "Missing or invalid Currency Code (BT-5)",
      detailDe: `Erwartet 3-stelliger ISO-4217-Code wie EUR, gefunden: "${model.currency || "leer"}".`,
      detailEn: `Expected 3-letter ISO 4217 code such as EUR, found "${model.currency || "empty"}".`,
      fix: "<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>"
    });
  }

  // 3. Seller & Buyer mandatory identification (BT-27, BT-31/32, BT-44)
  if (!model.sellerName || !model.sellerCountry) {
    findings.push({
      id: "BR-06",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BT-27 / BT-40",
      titleDe: "Verkäufername (BT-27) oder Land (BT-40) fehlt",
      titleEn: "Missing Seller Name (BT-27) or Country (BT-40)",
      detailDe: "Vollständige Verkäufer-Stammdaten inkl. ISO-Ländercode (z. B. DE) sind Pflicht.",
      detailEn: "Seller legal name and ISO country code (e.g., DE) are mandatory.",
      fix: "Populate Seller Name (BT-27) and PostalAddress Country IdentificationCode (BT-40 = DE)."
    });
  }

  if (!model.sellerVatId && !model.sellerTaxId) {
    findings.push({
      id: "BR-CO-09",
      category: "erechnung",
      severity: "P0",
      law: "§ 14 Abs. 4 Nr. 2 UStG / BT-31/32",
      titleDe: "Weder USt-IdNr. (BT-31) noch Steuernummer (BT-32) angegeben",
      titleEn: "Neither Seller VAT ID (BT-31) nor Tax Registration (BT-32) present",
      detailDe: "Nach deutschem UStG muss eine Rechnung die USt-IdNr. oder Steuernummer des Ausstellers im XML-Datenmodell enthalten.",
      detailEn: "German VAT law requires either Seller VAT ID (BT-31) or Tax ID (BT-32) in the invoice XML.",
      fix: "Add Seller PartyTaxScheme (BT-31 VAT ID or BT-32 FC Tax Number)."
    });
  } else {
    passed.push({ id: "BT-31-OK", category: "erechnung", labelDe: "Steuerkennung Verkäufer (BT-31/32) vorhanden", labelEn: "Seller tax identifier (BT-31/32) present" });
  }

  if (!model.buyerName || !model.buyerCountry) {
    findings.push({
      id: "BR-07",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BT-44 / BT-55",
      titleDe: "Käufername (BT-44) oder Käufer-Land (BT-55) fehlt",
      titleEn: "Missing Buyer Name (BT-44) or Country (BT-55)",
      detailDe: "Käufer-Stammdaten sind Pflichtfelder der EN 16931.",
      detailEn: "Buyer legal name and country code are required by EN 16931.",
      fix: "Populate Buyer Name (BT-44) and Country Code (BT-55)."
    });
  }

  // 4. German CIUS XRechnung Rules (BR-DE-15, BR-DE-2, BR-DE-1, BR-DE-17)
  if (!model.buyerReference) {
    findings.push({
      id: "BR-DE-15",
      category: "erechnung",
      severity: isXRechnung ? "P0" : "P1",
      law: "XRechnung 3.0 CIUS (BR-DE-15 / BT-10)",
      titleDe: "Leitweg-ID / Käuferreferenz (BT-10) fehlt (BR-DE-15)",
      titleEn: "Missing Buyer Reference / Leitweg-ID (BT-10 · BR-DE-15)",
      detailDe: "XRechnung 3.0 erzwingt BT-10 (z. B. Leitweg-ID für Behörden oder Kostenstelle/Kundenreferenz im B2B). Fehlt dies, lehnt der KoSIT-Validator die Datei hart ab.",
      detailEn: "XRechnung 3.0 strictly mandates BT-10 (Leitweg-ID or B2B buyer reference). KoSIT rejects files missing BR-DE-15.",
      fix: "<cbc:BuyerReference>991-12345-67</cbc:BuyerReference>"
    });
  } else {
    passed.push({ id: "BR-DE-15-OK", category: "erechnung", labelDe: `BR-DE-15 Leitweg-ID/Referenz gesetzt (${model.buyerReference})`, labelEn: `BR-DE-15 Buyer Reference set (${model.buyerReference})` });
  }

  if (isXRechnung && (!model.sellerContactName || !model.sellerContactPhone || !model.sellerContactEmail)) {
    findings.push({
      id: "BR-DE-2",
      category: "erechnung",
      severity: "P0",
      law: "XRechnung 3.0 CIUS (BR-DE-2 / BT-41..43)",
      titleDe: "Verkäufer-Ansprechpartner unvollständig (BR-DE-2: Name, Telefon & E-Mail Pflicht)",
      titleEn: "Incomplete Seller Contact (BR-DE-2 requires Name, Phone & Email)",
      detailDe: `Gefunden: Name="${model.sellerContactName || "—"}", Tel="${model.sellerContactPhone || "—"}", E-Mail="${model.sellerContactEmail || "—"}".`,
      detailEn: `Found: Name="${model.sellerContactName || "—"}", Phone="${model.sellerContactPhone || "—"}", Email="${model.sellerContactEmail || "—"}".`,
      fix: "<cac:Contact><cbc:Name>Buchhaltung</cbc:Name><cbc:Telephone>+49 30 000000</cbc:Telephone><cbc:ElectronicMail>billing@firma.de</cbc:ElectronicMail></cac:Contact>"
    });
  } else if (model.sellerContactName && model.sellerContactEmail) {
    passed.push({ id: "BR-DE-2-OK", category: "erechnung", labelDe: "BR-DE-2 Verkäufer-Kontakt vollständig", labelEn: "BR-DE-2 Seller contact complete" });
  }

  if (!model.paymentMeansCode) {
    findings.push({
      id: "BR-DE-1",
      category: "erechnung",
      severity: isXRechnung ? "P0" : "P1",
      law: "XRechnung 3.0 CIUS (BR-DE-1 / BT-81)",
      titleDe: "Zahlungsart-Code (BT-81 / PaymentMeansCode) fehlt (BR-DE-1)",
      titleEn: "Missing Payment Means Code (BT-81 · BR-DE-1)",
      detailDe: "Für SEPA-Überweisung Code 58 (oder 30 für Standard-Überweisung) angeben.",
      detailEn: "Specify UNTDID 4461 code (58 for SEPA credit transfer, 30 for wire transfer).",
      fix: "<cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode></cac:PaymentMeans>"
    });
  }

  if (model.iban) {
    if (!isValidIban(model.iban)) {
      findings.push({
        id: "BR-IBAN-MOD97",
        category: "erechnung",
        severity: "P0",
        law: "ISO 13616 / SEPA BT-84",
        titleDe: `Ungültige IBAN-Prüfziffer (BT-84): ${model.iban}`,
        titleEn: `Invalid IBAN Mod-97 checksum (BT-84): ${model.iban}`,
        detailDe: "Die angegebene IBAN besteht die ISO-13616 Mod-97-Prüfung nicht — automatische Bankverbuchung schlägt fehl.",
        detailEn: "The IBAN fails ISO 13616 Mod-97 validation — automated ERP payment runs will fail.",
        fix: "Verify IBAN digits in PayeeFinancialAccount / ID (BT-84)."
      });
    } else {
      passed.push({ id: "BT-84-OK", category: "erechnung", labelDe: "IBAN (BT-84) Mod-97 Prüfziffer gültig", labelEn: "IBAN (BT-84) Mod-97 checksum valid" });
    }
  }

  if (!model.dueDate && !model.paymentTermsNote) {
    findings.push({
      id: "BR-CO-25",
      category: "erechnung",
      severity: "P1",
      law: "EN 16931 BR-CO-25 (BT-9 / BT-20)",
      titleDe: "Weder Fälligkeitsdatum (BT-9) noch Zahlungsbedingungen (BT-20) angegeben",
      titleEn: "Neither Payment Due Date (BT-9) nor Payment Terms (BT-20) specified",
      detailDe: "Bei positivem Zahlbetrag verlangt EN 16931 mindestens BT-9 oder BT-20.",
      detailEn: "Positive payable amounts require either Due Date (BT-9) or Payment Terms (BT-20).",
      fix: "<cbc:DueDate>2027-01-14</cbc:DueDate>"
    });
  }

  // 5. Line Items & Exact Integer-Cent EN 16931 Arithmetic (BR-16, BR-CO-10, BR-CO-13, BR-CO-15, BR-CO-16, BR-S-08)
  if (model.lines.length === 0) {
    findings.push({
      id: "BR-16",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BR-16",
      titleDe: "Keine Rechnungspositionen (BG-25) enthalten",
      titleEn: "Zero invoice line items (BG-25) present",
      detailDe: "Eine E-Rechnung muss mindestens eine Position enthalten.",
      detailEn: "An invoice must contain at least one line item.",
      fix: "Add at least one InvoiceLine / IncludedSupplyChainTradeLineItem."
    });
  } else {
    const validLineCents = model.lines.every((l) => l.netCents !== null);
    if (validLineCents && model.lineTotalCents !== null) {
      const sumLines = model.lines.reduce((acc, l) => acc + l.netCents, 0);
      if (sumLines !== model.lineTotalCents) {
        findings.push({
          id: "BR-CO-10",
          category: "erechnung",
          severity: "P0",
          law: "EN 16931 BR-CO-10",
          titleDe: `Summenfehler BR-CO-10: Positionssumme (${formatEurCents(sumLines, model.currency)}) ≠ BT-106 (${formatEurCents(model.lineTotalCents, model.currency)})`,
          titleEn: `Math mismatch BR-CO-10: Sum of lines (${formatEurCents(sumLines, model.currency)}) ≠ BT-106 (${formatEurCents(model.lineTotalCents, model.currency)})`,
          detailDe: "Die Summe aller Positions-Beträge (BT-131) weicht von LineExtensionAmount (BT-106) ab — sofortige KoSIT-Abweisung!",
          detailEn: "Sum of line net amounts (BT-131) does not match LineExtensionAmount (BT-106) — hard KoSIT failure.",
          fix: `<cbc:LineExtensionAmount currencyID="${model.currency || "EUR"}">${(sumLines / 100).toFixed(2)}</cbc:LineExtensionAmount>`
        });
      } else {
        passed.push({
          id: "BR-CO-10-OK",
          category: "erechnung",
          labelDe: `BR-CO-10 Positionssumme exakt (${model.lines.length} Pos. = ${formatEurCents(sumLines, model.currency)})`,
          labelEn: `BR-CO-10 line sum exact (${model.lines.length} line(s) = ${formatEurCents(sumLines, model.currency)})`
        });
      }
    }
  }

  // BR-CO-13: BT-109 = BT-106 - BT-107 + BT-108
  if (model.lineTotalCents !== null && model.taxExclusiveCents !== null) {
    const expectedNet = model.lineTotalCents - model.allowanceCents + model.chargeCents;
    if (expectedNet !== model.taxExclusiveCents) {
      findings.push({
        id: "BR-CO-13",
        category: "erechnung",
        severity: "P0",
        law: "EN 16931 BR-CO-13",
        titleDe: `Summenfehler BR-CO-13 (Bemessungsgrundlage): erwartet ${formatEurCents(expectedNet, model.currency)}, XML meldet ${formatEurCents(model.taxExclusiveCents, model.currency)}`,
        titleEn: `Net total mismatch BR-CO-13: expected ${formatEurCents(expectedNet, model.currency)}, XML states ${formatEurCents(model.taxExclusiveCents, model.currency)}`,
        detailDe: "BT-109 (TaxExclusiveAmount) muss exakt BT-106 − Nachlässe + Zuschläge entsprechen.",
        detailEn: "BT-109 (TaxExclusiveAmount) must equal BT-106 − allowances + charges.",
        fix: `<cbc:TaxExclusiveAmount currencyID="${model.currency || "EUR"}">${(expectedNet / 100).toFixed(2)}</cbc:TaxExclusiveAmount>`
      });
    } else {
      passed.push({ id: "BR-CO-13-OK", category: "erechnung", labelDe: "BR-CO-13 Bemessungsgrundlage (BT-109) korrekt", labelEn: "BR-CO-13 tax-exclusive basis (BT-109) exact" });
    }
  }

  // VAT Breakdown + § 19 UStG Kleinunternehmer handling
  let hasExempt19 = false;
  if (model.taxSubtotals.length === 0) {
    findings.push({
      id: "BR-CO-18",
      category: "erechnung",
      severity: "P0",
      law: "EN 16931 BR-CO-18 (BG-23)",
      titleDe: "Steueraufschlüsselung (BG-23 / TaxSubtotal) fehlt",
      titleEn: "Missing VAT Breakdown (BG-23 / TaxSubtotal)",
      detailDe: "Mindestens eine Umsatzsteuer-Gruppe (z. B. Kategorie S 19% oder E 0% bei § 19 UStG) ist Pflicht.",
      detailEn: "At least one VAT breakdown block (e.g., S 19% or E 0% exempt) is mandatory.",
      fix: "Include at least one TaxSubtotal / ApplicableTradeTax group."
    });
  } else {
    let sumTaxCents = 0;
    for (const st of model.taxSubtotals) {
      if (st.category === "E") {
        hasExempt19 = true;
        if (!st.exemptionReason) {
          findings.push({
            id: "BR-E-10",
            category: "erechnung",
            severity: "P0",
            law: "EN 16931 BR-E-10 / § 19 UStG",
            titleDe: "Steuerbefreiungsgrund (BT-120 / BT-121) bei Kategorie E fehlt",
            titleEn: "Missing VAT exemption reason (BT-120/121) for Category E",
            detailDe: "Bei steuerfreien Rechnungen (z. B. Kleinunternehmer nach § 19 UStG) ist der Befreiungsgrund im XML Pflicht.",
            detailEn: "Exempt category E invoices must state TaxExemptionReason (e.g., § 19 UStG / VATEX-EU-O).",
            fix: "<cbc:TaxExemptionReason>Kein Ausweis von Umsatzsteuer, da Kleinunternehmer gemäß § 19 UStG.</cbc:TaxExemptionReason>"
          });
        }
      }
      if (st.taxableCents !== null && st.taxCents !== null && st.rate !== "") {
        const rateNum = Number(st.rate);
        if (!Number.isNaN(rateNum)) {
          const expectedTax = Math.round((st.taxableCents * rateNum) / 100);
          if (Math.abs(expectedTax - st.taxCents) > 1) {
            findings.push({
              id: "BR-S-08",
              category: "erechnung",
              severity: "P0",
              law: "EN 16931 BR-S-08 / BR-CO-14",
              titleDe: `Steuerberechnung falsch (${st.category} ${rateNum}%): erwartet ${formatEurCents(expectedTax, model.currency)}, XML meldet ${formatEurCents(st.taxCents, model.currency)}`,
              titleEn: `VAT math error (${st.category} ${rateNum}%): expected ${formatEurCents(expectedTax, model.currency)}, XML states ${formatEurCents(st.taxCents, model.currency)}`,
              detailDe: "Abweichung zwischen Bemessungsgrundlage × Steuersatz und ausgewiesener Steuer (> 0,01 € Toleranz).",
              detailEn: "VAT amount deviates from taxable basis × rate by more than 1 cent.",
              fix: `Adjust TaxAmount to ${(expectedTax / 100).toFixed(2)} ${model.currency || "EUR"}.`
            });
          }
        }
        sumTaxCents += st.taxCents;
      }
    }
    if (model.taxTotalCents !== null && Math.abs(sumTaxCents - model.taxTotalCents) > 1) {
      findings.push({
        id: "BR-CO-14",
        category: "erechnung",
        severity: "P0",
        law: "EN 16931 BR-CO-14",
        titleDe: `Steuersumme BR-CO-14 inkonsistent: Subtotals ${formatEurCents(sumTaxCents, model.currency)} ≠ BT-110 ${formatEurCents(model.taxTotalCents, model.currency)}`,
        titleEn: `VAT total BR-CO-14 mismatch: subtotals ${formatEurCents(sumTaxCents, model.currency)} ≠ BT-110 ${formatEurCents(model.taxTotalCents, model.currency)}`,
        detailDe: "Gesamtsteuer BT-110 stimmt nicht mit der Summe der Steuerkategorien überein.",
        detailEn: "Total tax (BT-110) does not equal sum of VAT breakdown subtotals.",
        fix: `Set TaxTotal / TaxAmount to ${(sumTaxCents / 100).toFixed(2)}.`
      });
    }
  }

  // BR-CO-15: BT-112 = BT-109 + BT-110
  if (model.taxExclusiveCents !== null && model.taxTotalCents !== null && model.taxInclusiveCents !== null) {
    const expectedGross = model.taxExclusiveCents + model.taxTotalCents;
    if (expectedGross !== model.taxInclusiveCents) {
      findings.push({
        id: "BR-CO-15",
        category: "erechnung",
        severity: "P0",
        law: "EN 16931 BR-CO-15",
        titleDe: `Brutto-Summenfehler BR-CO-15: ${formatEurCents(model.taxExclusiveCents, model.currency)} + ${formatEurCents(model.taxTotalCents, model.currency)} ≠ ${formatEurCents(model.taxInclusiveCents, model.currency)}`,
        titleEn: `Gross total mismatch BR-CO-15: ${formatEurCents(model.taxExclusiveCents, model.currency)} + ${formatEurCents(model.taxTotalCents, model.currency)} ≠ ${formatEurCents(model.taxInclusiveCents, model.currency)}`,
        detailDe: "BT-112 (TaxInclusiveAmount) muss exakt BT-109 + BT-110 entsprechen. Häufigster ERP-Exportfehler!",
        detailEn: "BT-112 (TaxInclusiveAmount) must equal BT-109 + BT-110. #1 ERP export failure in KoSIT.",
        fix: `<cbc:TaxInclusiveAmount currencyID="${model.currency || "EUR"}">${(expectedGross / 100).toFixed(2)}</cbc:TaxInclusiveAmount>`
      });
    } else {
      passed.push({
        id: "BR-CO-15-OK",
        category: "erechnung",
        labelDe: `BR-CO-15 Brutto-Summe exakt (${formatEurCents(model.taxInclusiveCents, model.currency)})`,
        labelEn: `BR-CO-15 gross total exact (${formatEurCents(model.taxInclusiveCents, model.currency)})`
      });
    }
  }

  // BR-CO-16: BT-115 = BT-112 - BT-113 + BT-114
  if (model.taxInclusiveCents !== null && model.payableCents !== null) {
    const expectedPayable = model.taxInclusiveCents - model.prepaidCents + model.roundingCents;
    if (expectedPayable !== model.payableCents) {
      findings.push({
        id: "BR-CO-16",
        category: "erechnung",
        severity: "P0",
        law: "EN 16931 BR-CO-16",
        titleDe: `Zahlbetrag BR-CO-16 falsch: erwartet ${formatEurCents(expectedPayable, model.currency)}, XML meldet ${formatEurCents(model.payableCents, model.currency)}`,
        titleEn: `Payable amount BR-CO-16 mismatch: expected ${formatEurCents(expectedPayable, model.currency)}, XML states ${formatEurCents(model.payableCents, model.currency)}`,
        detailDe: "BT-115 (PayableAmount) muss BT-112 − Anzahlungen + Rundung entsprechen.",
        detailEn: "BT-115 (PayableAmount) must equal BT-112 − prepaid + rounding.",
        fix: `<cbc:PayableAmount currencyID="${model.currency || "EUR"}">${(expectedPayable / 100).toFixed(2)}</cbc:PayableAmount>`
      });
    } else {
      passed.push({ id: "BR-CO-16-OK", category: "erechnung", labelDe: "BR-CO-16 Zahlbetrag (BT-115) exakt", labelEn: "BR-CO-16 payable amount (BT-115) exact" });
    }
  }

  const p0Count = findings.filter((f) => f.severity === "P0").length;
  return {
    ok: p0Count === 0,
    filename: sourceFilename,
    syntax: model.syntax,
    profile: model.profileId || "—",
    kleinunternehmer19Detected: hasExempt19,
    metadata: {
      invoiceNumber: model.invoiceNumber || "—",
      issueDate: model.issueDate || "—",
      sellerName: model.sellerName || "—",
      buyerName: model.buyerName || "—",
      buyerReference: model.buyerReference || "—",
      payableFormatted: formatEurCents(model.payableCents ?? model.taxInclusiveCents, model.currency || "EUR"),
      lineCount: model.lines.length
    },
    findings,
    passed
  };
}

/**
 * Built-in 1-click demo invoices (1 valid XRechnung 3.0 UBL + 1 realistic broken ERP export).
 */
export const DEMO_VALID_XRECHNUNG_UBL = `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>RE-2026-1042</cbc:ID>
  <cbc:IssueDate>2026-12-25</cbc:IssueDate>
  <cbc:DueDate>2027-01-08</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>991-12345-67</cbc:BuyerReference>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:CityName>Münster</cbc:CityName>
        <cbc:PostalZone>48143</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE123456789</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>MusterWerk Industrietechnik GmbH</cbc:RegistrationName>
      </cac:PartyLegalEntity>
      <cac:Contact>
        <cbc:Name>Klara Buchhaltung</cbc:Name>
        <cbc:Telephone>+49 251 5550199</cbc:Telephone>
        <cbc:ElectronicMail>rechnung@musterwerk.example</cbc:ElectronicMail>
      </cac:Contact>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:CityName>Hamburg</cbc:CityName>
        <cbc:PostalZone>20095</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>Hanseatische Handels GmbH</cbc:RegistrationName>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cac:PayeeFinancialAccount>
      <cbc:ID>DE89370400440532013000</cbc:ID>
    </cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">228.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">1200.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">228.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1200.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1200.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1428.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">1428.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">800.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>Wartungspaket Q4</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent></cac:ClassifiedTaxCategory>
    </cac:Item>
  </cac:InvoiceLine>
  <cac:InvoiceLine>
    <cbc:ID>2</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">400.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>Sensor-Ersatzmodul</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent></cac:ClassifiedTaxCategory>
    </cac:Item>
  </cac:InvoiceLine>
</ubl:Invoice>`;

export const DEMO_BROKEN_XRECHNUNG_UBL = `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ID>ERP-ERR-901</cbc:ID>
  <cbc:IssueDate>2026-12-25</cbc:IssueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:CityName>Köln</cbc:CityName>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>DE987654321</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>LegacyERP Export GmbH</cbc:RegistrationName>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PostalAddress>
        <cac:Country><cbc:IdentificationCode>DE</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>Kunde AG</cbc:RegistrationName>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cac:PayeeFinancialAccount>
      <cbc:ID>DE00370400440532013000</cbc:ID>
    </cac:PayeeFinancialAccount>
  </cac:PaymentMeans>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">1000.00</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">190.00</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>S</cbc:ID>
        <cbc:Percent>19</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">1000.00</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">1000.00</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">1195.00</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">1195.00</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:LineExtensionAmount currencyID="EUR">950.00</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>ERP-Export-Position (Rundungsfehler)</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>19</cbc:Percent></cac:ClassifiedTaxCategory>
    </cac:Item>
  </cac:InvoiceLine>
</ubl:Invoice>`;
