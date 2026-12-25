import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

import {
  DEMO_BROKEN_XRECHNUNG_UBL,
  DEMO_VALID_XRECHNUNG_UBL,
  extractXmlFromPdfBytes,
  isValidIban,
  parseCents,
  validateErechnungXml
} from "../eu-compliance-xray-extension/lib/erechnung-validator.js";
import {
  evaluateDnsRecords,
  fingerprintMxProvider,
  normalizeAuditDomain,
  unquoteTxt
} from "../eu-compliance-xray-extension/lib/dns-engine.js";
import {
  FIX_PACKS,
  buildCheckoutUrl,
  computeScore,
  generateHtmlAuditReport,
  recommendFixPack
} from "../eu-compliance-xray-extension/lib/scoring.js";

const EXT_DIR = path.resolve(import.meta.dirname, "../eu-compliance-xray-extension");

const SAMPLE_VALID_CII_ZUGFERD = `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter>
      <ram:ID>urn:cen.eu:en16931:2017#conformant#urn:factur-x.eu:1p0:extended</ram:ID>
    </ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>ZF-2026-8801</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">20261225</udt:DateTimeString></ram:IssueDateTime>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:Name>Compliance Audit</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:CategoryCode>E</ram:CategoryCode><ram:RateApplicablePercent>0</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>199.00</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>PO-2026-42</ram:BuyerReference>
      <ram:SellerTradeParty>
        <ram:Name>Liebreich Software</ram:Name>
        <ram:DefinedTradeContact>
          <ram:PersonName>Support</ram:PersonName>
          <ram:TelephoneUniversalCommunication><ram:CompleteNumber>+49 2553 0000</ram:CompleteNumber></ram:TelephoneUniversalCommunication>
          <ram:EmailURIUniversalCommunication><ram:URIID>support@liebreichsoftware.com</ram:URIID></ram:EmailURIUniversalCommunication>
        </ram:DefinedTradeContact>
        <ram:PostalTradeAddress><ram:PostcodeCode>48607</ram:PostcodeCode><ram:CityName>Ochtrup</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE123456789</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>
      <ram:BuyerTradeParty>
        <ram:Name>Beispiel Kunde GmbH</ram:Name>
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
      <ram:SpecifiedTradePaymentTerms><ram:Description>Zahlbar binnen 14 Tagen</ram:Description></ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>199.00</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>199.00</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount>0.00</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>199.00</ram:GrandTotalAmount>
        <ram:DuePayableAmount>199.00</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>`;

test("parseCents exact integer cent arithmetic avoids float bugs", () => {
  assert.equal(parseCents("19.99"), 1999);
  assert.equal(parseCents("0.10") + parseCents("0.20"), 30);
  assert.equal(parseCents("-1428.00"), -142800);
  assert.equal(parseCents("not-a-number"), null);
});

test("IBAN Mod-97 checksum accepts valid German IBAN and rejects mutated check digits", () => {
  assert.equal(isValidIban("DE89 3704 0044 0532 0130 00"), true);
  assert.equal(isValidIban("DE00370400440532013000"), false);
  assert.equal(isValidIban("INVALID"), false);
});

test("XRechnung 3.0 valid UBL 2.1 passes with 0 findings", () => {
  const res = validateErechnungXml(DEMO_VALID_XRECHNUNG_UBL, "valid.xml");
  assert.equal(res.ok, true);
  assert.equal(res.findings.length, 0);
  assert.equal(res.metadata.invoiceNumber, "RE-2026-1042");
  assert.equal(res.metadata.buyerReference, "991-12345-67");
});

test("CHEATER-RED: Broken XRechnung UBL catches BR-CO-10, BR-CO-15, BR-DE-15, BR-DE-2, BR-IBAN-MOD97", () => {
  const res = validateErechnungXml(DEMO_BROKEN_XRECHNUNG_UBL, "broken.xml");
  assert.equal(res.ok, false);
  const ids = new Set(res.findings.map((f) => f.id));
  assert.ok(ids.has("BR-CO-10"), "must catch BR-CO-10 line sum mismatch");
  assert.ok(ids.has("BR-CO-15"), "must catch BR-CO-15 gross sum mismatch");
  assert.ok(ids.has("BR-DE-15"), "must catch missing Leitweg-ID / BuyerReference");
  assert.ok(ids.has("BR-DE-2"), "must catch missing Seller Contact");
  assert.ok(ids.has("BR-IBAN-MOD97"), "must catch bad IBAN Mod-97 checksum");
});

test("ZUGFeRD 2.3 CII § 19 UStG Category E invoice passes cleanly and detects § 19 exemption", () => {
  const res = validateErechnungXml(SAMPLE_VALID_CII_ZUGFERD, "zugferd-cii.xml");
  assert.equal(res.ok, true, `unexpected errors: ${JSON.stringify(res.findings)}`);
  assert.equal(res.kleinunternehmer19Detected, true);
  assert.equal(res.syntax, "UN/CEFACT CII (CrossIndustryInvoice)");
});

test("CHEATER-RED: ZUGFeRD MINIMUM profile is rejected as non-compliant for 2027 UStG", () => {
  const minimumCii = SAMPLE_VALID_CII_ZUGFERD.replace("urn:factur-x.eu:1p0:extended", "urn:factur-x.eu:1p0:minimum");
  const res = validateErechnungXml(minimumCii, "minimum.xml");
  assert.equal(res.ok, false);
  assert.ok(res.findings.some((f) => f.id === "USTG-14-PROFILE"));
});

test("CHEATER-RED: XXE / DOCTYPE injection is blocked immediately", () => {
  const xxe = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><Invoice>&xxe;</Invoice>`;
  const res = validateErechnungXml(xxe, "xxe.xml");
  assert.equal(res.ok, false);
  assert.equal(res.findings[0].id, "XML-SYNTAX-FATAL");
});

test("PDF/A-3 ZUGFeRD extractor extracts both plain and zlib FlateDecode compressed embedded XML", async () => {
  const plainPdf = Buffer.from(`%PDF-1.7\n1 0 obj\n<< /Length ${SAMPLE_VALID_CII_ZUGFERD.length} >>\nstream\n${SAMPLE_VALID_CII_ZUGFERD}\nendstream\nendobj\n%%EOF`, "latin1");
  const extractedPlain = await extractXmlFromPdfBytes(new Uint8Array(plainPdf));
  assert.ok(extractedPlain && extractedPlain.includes("ZF-2026-8801"));

  const compressed = zlib.deflateSync(Buffer.from(SAMPLE_VALID_CII_ZUGFERD, "utf8"));
  const header = Buffer.from(`%PDF-1.7\n2 0 obj\n<< /Filter /FlateDecode /Length ${compressed.length} >>\nstream\n`, "latin1");
  const footer = Buffer.from("\nendstream\nendobj\n%%EOF", "latin1");
  const zlibPdf = Buffer.concat([header, compressed, footer]);
  const extractedZlib = await extractXmlFromPdfBytes(new Uint8Array(zlibPdf));
  assert.ok(extractedZlib && extractedZlib.includes("ZF-2026-8801"));
  const validated = validateErechnungXml(extractedZlib, "compressed-zugferd.pdf");
  assert.equal(validated.ok, true);

  // CHEATER-RED: plain PDF with no embedded XML returns null
  const noXmlPdf = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nstream\nHello visual invoice\nendstream\n%%EOF", "latin1");
  const none = await extractXmlFromPdfBytes(new Uint8Array(noXmlPdf));
  assert.equal(none, null);
});

test("DNS engine flags missing SPF/DMARC/MTA-STS as P0/P1 and passes hardened domain", () => {
  assert.equal(normalizeAuditDomain("www.Sub.Example.de"), "example.de");
  assert.equal(normalizeAuditDomain("127.0.0.1"), null);
  assert.equal(unquoteTxt('"v=spf1 " "include:_spf.google.com -all"'), "v=spf1 include:_spf.google.com -all");
  assert.equal(fingerprintMxProvider(["10 example-de.mail.protection.outlook.com."]), "Microsoft 365");

  const brokenDns = evaluateDnsRecords("broken.example", {
    rootTxt: ['"v=spf1 +all"'],
    dmarcTxt: ['"v=DMARC1; p=none;"'],
    mtaStsTxt: [],
    tlsRptTxt: [],
    caa: [],
    mx: [],
    dnssecAd: false
  });
  const brokenIds = new Set(brokenDns.findings.map((f) => f.id));
  assert.ok(brokenIds.has("DNS-SPF-PLUS-ALL"));
  assert.ok(brokenIds.has("DNS-DMARC-NONE"));
  assert.ok(brokenIds.has("DNS-MTASTS-MISSING"));

  const hardenedDns = evaluateDnsRecords("secure.example", {
    rootTxt: ['"v=spf1 include:_spf.google.com -all"'],
    dmarcTxt: ['"v=DMARC1; p=reject; pct=100; rua=mailto:dmarc@secure.example"'],
    mtaStsTxt: ['"v=STSv1; id=20261225"'],
    tlsRptTxt: ['"v=TLSRPTv1; rua=mailto:tls@secure.example"'],
    caa: ['0 issue "letsencrypt.org"'],
    mx: ["10 aspmx.l.google.com."],
    dnssecAd: true
  });
  assert.equal(hardenedDns.findings.length, 0);
  assert.equal(hardenedDns.passed.length, 6);
});

test("Scoring, contextual Fix-Pack routing, deep-link params, and XSS-safe HTML report", () => {
  assert.equal(computeScore([]).grade, "A");
  assert.equal(computeScore([{ severity: "P0" }, { severity: "P0" }, { severity: "P0" }]).grade, "F");

  const dnsPack = recommendFixPack([{ category: "dns", severity: "P0" }], "website");
  assert.equal(dnsPack.id, "dmarc-befund-290");

  const erechPack = recommendFixPack([], "erechnung");
  assert.equal(erechPack.id, "erechnung-fix-390");

  const urlDe = buildCheckoutUrl("bundle-360-199", "kunde.de", "de");
  assert.equal(urlDe, "https://liebreichsoftware.com/tools/de/audit-beauftragen/?paket=bundle-360-199&domain=kunde.de");

  const report = generateHtmlAuditReport({
    mode: "website",
    targetLabel: '<script>alert("xss")</script>.de',
    domain: "example.de",
    findings: [{ id: "T1", severity: "P0", law: "BFSG", titleDe: "<b>Test</b>", detailDe: "Detail", fix: "<img alt>" }],
    passed: []
  }, "de");
  assert.ok(!report.includes('<script>alert("xss")</script>'), "HTML report must escape script injection");
  assert.ok(report.includes("§ 19 UStG"), "HTML report must state § 19 UStG final prices");
});

test("STATIC CONTRACT GUARD: Zero § 19 UStG violations, zero inline JS, zero .then() chains, real PNG icons", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf8"));
  assert.equal(manifest.manifest_version, 3);
  assert.ok(manifest.description.length <= 132, `manifest description > 132 chars (${manifest.description.length})`);

  // Verify every declared icon exists as a non-empty PNG file
  for (const [, relPath] of Object.entries(manifest.icons)) {
    const abs = path.join(EXT_DIR, relPath);
    assert.ok(fs.existsSync(abs), `missing declared icon: ${relPath}`);
    const sig = fs.readFileSync(abs).subarray(0, 8);
    assert.deepEqual([...sig], [137, 80, 78, 71, 13, 10, 26, 10], `${relPath} must be valid PNG`);
  }

  // Walk extension files and enforce strict § 19 UStG, zero eval, zero .then(, zero inline handlers
  const files = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|html|css|json|md)$/i.test(entry.name)) files.push(full);
    }
  }
  walk(EXT_DIR);

  const forbiddenPriceRe = /\b(zzgl\.|netto)\b/i;
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    const rel = path.relative(EXT_DIR, file);
    assert.ok(!forbiddenPriceRe.test(text), `Forbidden § 19 UStG price wording found in ${rel}`);
    if (file.endsWith(".js")) {
      assert.ok(!/\.then\s*\(/.test(text), `Promise .then() chain forbidden (Rule #5) in ${rel}`);
      assert.ok(!/\beval\s*\(/.test(text), `eval() forbidden in MV3 (${rel})`);
    }
    if (file.endsWith(".html")) {
      assert.ok(!/\son[a-z]+\s*=/i.test(text), `Inline HTML event handler forbidden in MV3 (${rel})`);
      assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(text), `Inline <script> forbidden in MV3 (${rel})`);
    }
  }

  // Verify FIX_PACKS all mention § 19 UStG and have no zzgl./netto
  for (const pack of FIX_PACKS) {
    assert.ok(pack.priceLabelDe.includes("§ 19 UStG"));
    assert.ok(!forbiddenPriceRe.test(pack.priceLabelDe));
    assert.ok(!forbiddenPriceRe.test(pack.descDe));
  }
});
