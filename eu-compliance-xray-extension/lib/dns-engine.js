/**
 * Deterministic NIS2 (§ 30 BSIG) & Email Security DNS X-Ray Engine.
 * Queries Cloudflare DNS-over-HTTPS (https://cloudflare-dns.com/dns-query) read-only.
 * Zero custom backend required -> true zero-egress architecture.
 */

const DOH_ENDPOINT = "https://cloudflare-dns.com/dns-query";

/**
 * Extract apex/registrable-like domain cleanly (handles common multi-label ccSLDs).
 */
export function normalizeAuditDomain(rawHost) {
  if (!rawHost || typeof rawHost !== "string") return null;
  let host = rawHost.trim().toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || /^[0-9.]+$/.test(host) || host.includes(":")) {
    return null;
  }
  if (host.startsWith("www.")) {
    host = host.slice(4);
  }
  const parts = host.split(".").filter(Boolean);
  if (parts.length < 2) return null;

  const multiTlds = new Set([
    "co.uk", "org.uk", "ac.uk", "co.at", "or.at", "com.au", "co.nz", "com.br", "co.jp", "com.tr"
  ]);
  const lastTwo = parts.slice(-2).join(".");
  if (parts.length >= 3 && multiTlds.has(lastTwo)) {
    return parts.slice(-3).join(".");
  }
  return lastTwo;
}

/**
 * Strip enclosing quotes from DNS TXT RDATA strings returned by Cloudflare DoH.
 */
export function unquoteTxt(raw) {
  if (typeof raw !== "string") return "";
  // Cloudflare DoH splits long TXT records as `"part1" "part2"`
  const matches = raw.match(/"((?:\\.|[^"\\])*)"/g);
  if (matches && matches.length > 0) {
    return matches.map((seg) => seg.slice(1, -1).replace(/\\"/g, '"')).join("");
  }
  return raw.replace(/^"|"$/g, "");
}

/**
 * Detect well-known MX mail providers for actionable remediation tips.
 */
export function fingerprintMxProvider(mxRecords) {
  const joined = (mxRecords || []).join(" ").toLowerCase();
  if (!joined) return "none";
  if (joined.includes("mail.protection.outlook.com")) return "Microsoft 365";
  if (joined.includes("google.com") || joined.includes("googlemail.com")) return "Google Workspace";
  if (joined.includes("kundenserver.de") || joined.includes("ionos")) return "IONOS";
  if (joined.includes("strato.de") || joined.includes("rzone.de")) return "STRATO";
  if (joined.includes("hetzner") || joined.includes("your-server.de")) return "Hetzner";
  if (joined.includes("pphosted.com")) return "Proofpoint";
  if (joined.includes("mimecast.com")) return "Mimecast";
  if (joined.includes("hornetsecurity.com")) return "Hornetsecurity";
  return "Custom / Self-hosted";
}

/**
 * Pure deterministic evaluator over raw DNS records.
 * Separated from network fetch so unit tests can verify every edge case offline.
 */
export function evaluateDnsRecords(domain, records) {
  const findings = [];
  const passed = [];

  const rootTxt = (records.rootTxt || []).map(unquoteTxt);
  const dmarcTxt = (records.dmarcTxt || []).map(unquoteTxt);
  const mtaStsTxt = (records.mtaStsTxt || []).map(unquoteTxt);
  const tlsRptTxt = (records.tlsRptTxt || []).map(unquoteTxt);
  const caaRecords = records.caa || [];
  const mxRecords = records.mx || [];
  const dnssecValid = Boolean(records.dnssecAd);

  // 1. SPF Analysis (RFC 7208)
  const spfRecords = rootTxt.filter((r) => /^v=spf1(\s|$)/i.test(r.trim()));
  if (spfRecords.length === 0) {
    findings.push({
      id: "DNS-SPF-MISSING",
      category: "dns",
      severity: "P0",
      law: "NIS2 § 30 BSIG / BSI TR-03108",
      titleDe: "Kein SPF-Record (v=spf1) vorhanden",
      titleEn: "Missing SPF record (v=spf1)",
      detailDe: `Für ${domain} existiert kein SPF-Eintrag. Angreifer können leichter Absenderadressen Ihrer Domain fälschen.`,
      detailEn: `No SPF record found for ${domain}. Spoofed sender emails are not restricted by DNS policy.`,
      fix: `${domain}. 3600 IN TXT "v=spf1 include:_spf.your-provider.example ~all"`
    });
  } else if (spfRecords.length > 1) {
    findings.push({
      id: "DNS-SPF-MULTIPLE",
      category: "dns",
      severity: "P0",
      law: "RFC 7208 § 3.2 (PermError)",
      titleDe: `Ungültig: ${spfRecords.length} SPF-Records gleichzeitig`,
      titleEn: `Invalid: ${spfRecords.length} concurrent SPF records`,
      detailDe: "Mehr als ein v=spf1 TXT-Eintrag erzeugt laut RFC 7208 zwingend einen PermError und macht SPF wirkungslos.",
      detailEn: "Multiple v=spf1 TXT records trigger RFC 7208 PermError and invalidate SPF checks.",
      fix: `Merge all mechanisms into a single TXT record on ${domain}.`
    });
  } else {
    const spf = spfRecords[0];
    const lookupTokens = spf.match(/\b(include:|a(?::|\/|\s|$)|mx(?::|\/|\s|$)|ptr\b|exists:|redirect=)/gi) || [];
    if (/\+all\b/i.test(spf)) {
      findings.push({
        id: "DNS-SPF-PLUS-ALL",
        category: "dns",
        severity: "P0",
        law: "NIS2 § 30 BSIG",
        titleDe: "Gefährlicher SPF-Eintrag (+all erlaubt jeden Server weltweit)",
        titleEn: "Dangerous SPF record (+all authorizes any server globally)",
        detailDe: `Aktueller Eintrag: ${spf}`,
        detailEn: `Current record: ${spf}`,
        fix: spf.replace(/\+all\b/i, "-all")
      });
    } else if (/\?all\b/i.test(spf) || !/[-~]all\b/i.test(spf)) {
      findings.push({
        id: "DNS-SPF-WEAK",
        category: "dns",
        severity: "P1",
        law: "NIS2 § 30 BSIG",
        titleDe: "SPF ohne strikten Abschluss (~all oder -all fehlt)",
        titleEn: "SPF lacks strict enforcement (~all or -all)",
        detailDe: `Gefundener SPF-Record: ${spf}`,
        detailEn: `Found SPF record: ${spf}`,
        fix: `${domain}. 3600 IN TXT "${spf.replace(/\?all\b/i, "").trim()} ~all"`
      });
    } else if (lookupTokens.length > 10) {
      findings.push({
        id: "DNS-SPF-LOOKUPS",
        category: "dns",
        severity: "P1",
        law: "RFC 7208 § 4.6.4 (Max 10 Lookups)",
        titleDe: `SPF überschreitet 10 DNS-Lookups (${lookupTokens.length} Mechanismen)`,
        titleEn: `SPF exceeds 10 DNS lookup limit (${lookupTokens.length} mechanisms)`,
        detailDe: "Zu viele include/a/mx-Lookups führen bei Empfängern zu SPF-PermError.",
        detailEn: "Exceeding 10 DNS lookups causes receiving servers to fail SPF with PermError.",
        fix: "Flatten unused SPF include: entries to stay at <= 10 DNS lookups."
      });
    } else {
      passed.push({
        id: "DNS-SPF-OK",
        category: "dns",
        labelDe: `SPF aktiv (${/\-all/i.test(spf) ? "-all Hardfail" : "~all Softfail"})`,
        labelEn: `SPF active (${/\-all/i.test(spf) ? "-all Hardfail" : "~all Softfail"})`
      });
    }
  }

  // 2. DMARC Analysis (RFC 7489)
  const dmarcRecords = dmarcTxt.filter((r) => /^v=DMARC1\b/i.test(r.trim()));
  if (dmarcRecords.length === 0) {
    findings.push({
      id: "DNS-DMARC-MISSING",
      category: "dns",
      severity: "P0",
      law: "NIS2 § 30 BSIG / BSI TR-03108",
      titleDe: "Kein DMARC-Record (_dmarc) vorhanden — voller Phishing-/Spoofing-Risikozustand",
      titleEn: "Missing DMARC record (_dmarc) — domain unprotected against spoofing",
      detailDe: `_dmarc.${domain} liefert keinen v=DMARC1-Eintrag. Rechnungsbetrug (BEC) im Namen Ihrer Domain wird nicht blockiert.`,
      detailEn: `_dmarc.${domain} has no v=DMARC1 policy. Brand spoofing and BEC invoice fraud are unmitigated.`,
      fix: `_dmarc.${domain}. 3600 IN TXT "v=DMARC1; p=quarantine; pct=100; rua=mailto:dmarc@${domain}; adkim=r; aspf=r"`
    });
  } else {
    const dmarc = dmarcRecords[0];
    const pMatch = dmarc.match(/(?:^|;\s*)p=(none|quarantine|reject)\b/i);
    const policy = pMatch ? pMatch[1].toLowerCase() : "missing";
    const hasRua = /(?:^|;\s*)rua=mailto:/i.test(dmarc);

    if (policy === "none" || policy === "missing") {
      findings.push({
        id: "DNS-DMARC-NONE",
        category: "dns",
        severity: "P0",
        law: "NIS2 § 30 BSIG / DORA Art. 9",
        titleDe: `DMARC steht nur auf p=${policy} (keine aktive Abwehr)`,
        titleEn: `DMARC is only set to p=${policy} (monitoring only, zero blocking)`,
        detailDe: `Aktueller Eintrag: ${dmarc}. Gefälschte Mails werden weiter zugestellt.`,
        detailEn: `Current policy: ${dmarc}. Spoofed emails are still delivered to recipients.`,
        fix: `_dmarc.${domain}. 3600 IN TXT "${dmarc.replace(/p=none/i, "p=quarantine")}"`
      });
    } else if (policy === "quarantine") {
      passed.push({
        id: "DNS-DMARC-QUARANTINE",
        category: "dns",
        labelDe: `DMARC aktiv (p=quarantine${hasRua ? " + rua" : ""})`,
        labelEn: `DMARC enforced (p=quarantine${hasRua ? " + rua" : ""})`
      });
      if (!hasRua) {
        findings.push({
          id: "DNS-DMARC-NO-RUA",
          category: "dns",
          severity: "P2",
          law: "RFC 7489",
          titleDe: "DMARC ohne Monitoring-Adresse (rua= fehlt)",
          titleEn: "DMARC missing aggregate reporting address (rua=)",
          detailDe: "Ohne rua= erhalten Sie keine Berichte über Zustellprobleme oder Spoofing-Versuche.",
          detailEn: "Without rua=, you receive zero visibility into spoofing attempts or mail failures.",
          fix: `_dmarc.${domain}. 3600 IN TXT "${dmarc}; rua=mailto:dmarc@${domain}"`
        });
      }
    } else {
      passed.push({
        id: "DNS-DMARC-REJECT",
        category: "dns",
        labelDe: `DMARC strikt durchgesetzt (p=reject${hasRua ? " + rua" : ""})`,
        labelEn: `DMARC strictly enforced (p=reject${hasRua ? " + rua" : ""})`
      });
    }
  }

  // 3. MTA-STS (RFC 8461)
  const hasMtaSts = mtaStsTxt.some((r) => /^v=STSv1\b/i.test(r.trim()));
  if (!hasMtaSts) {
    findings.push({
      id: "DNS-MTASTS-MISSING",
      category: "dns",
      severity: "P1",
      law: "BSI TR-03108 / NIS2 Transportverschlüsselung",
      titleDe: "Kein MTA-STS (_mta-sts) konfiguriert",
      titleEn: "No MTA-STS (_mta-sts) policy found",
      detailDe: "Ohne MTA-STS kann SMTP-STARTTLS durch Man-in-the-Middle-Angriffe auf Klartext herabgestuft werden.",
      detailEn: "Without MTA-STS, SMTP STARTTLS connections remain vulnerable to downgrade attacks.",
      fix: `_mta-sts.${domain}. 3600 IN TXT "v=STSv1; id=2026122501"`
    });
  } else {
    passed.push({
      id: "DNS-MTASTS-OK",
      category: "dns",
      labelDe: "MTA-STS Transport-Policy aktiv",
      labelEn: "MTA-STS transport policy active"
    });
  }

  // 4. TLS-RPT (RFC 8460)
  const hasTlsRpt = tlsRptTxt.some((r) => /^v=TLSRPTv1\b/i.test(r.trim()));
  if (!hasTlsRpt) {
    findings.push({
      id: "DNS-TLSRPT-MISSING",
      category: "dns",
      severity: "P2",
      law: "RFC 8460 / BSI TR-03108",
      titleDe: "Kein SMTP TLS-RPT (_smtp._tls) konfiguriert",
      titleEn: "No SMTP TLS-RPT (_smtp._tls) configured",
      detailDe: "Zustellfehler bei verschlüsseltem Mail-Transport werden nicht automatisch gemeldet.",
      detailEn: "TLS negotiation failures on inbound mail are not reported.",
      fix: `_smtp._tls.${domain}. 3600 IN TXT "v=TLSRPTv1; rua=mailto:tls-reports@${domain}"`
    });
  } else {
    passed.push({
      id: "DNS-TLSRPT-OK",
      category: "dns",
      labelDe: "SMTP TLS-RPT Reporting aktiv",
      labelEn: "SMTP TLS-RPT reporting active"
    });
  }

  // 5. CAA (RFC 8659)
  if (caaRecords.length === 0) {
    findings.push({
      id: "DNS-CAA-MISSING",
      category: "dns",
      severity: "P2",
      law: "NIS2 / Zertifikats-Härtung",
      titleDe: "Kein CAA-Record gesetzt",
      titleEn: "No CAA record configured",
      detailDe: "Jede beliebige Zertifizierungsstelle weltweit darf TLS-Zertifikate für diese Domain ausstellen.",
      detailEn: "Any public Certificate Authority can issue TLS certificates for this domain.",
      fix: `${domain}. 3600 IN CAA 0 issue "letsencrypt.org"`
    });
  } else {
    passed.push({
      id: "DNS-CAA-OK",
      category: "dns",
      labelDe: `CAA Zertifikats-Schutz aktiv (${caaRecords.length} Eintrag/Einträge)`,
      labelEn: `CAA certificate restriction active (${caaRecords.length} record(s))`
    });
  }

  // 6. DNSSEC
  if (dnssecValid) {
    passed.push({
      id: "DNS-DNSSEC-OK",
      category: "dns",
      labelDe: "DNSSEC validiert (AD-Flag)",
      labelEn: "DNSSEC validated (AD flag)"
    });
  } else {
    findings.push({
      id: "DNS-DNSSEC-NONE",
      category: "dns",
      severity: "P2",
      law: "NIS2 / BSI DNS-Sicherheit",
      titleDe: "DNSSEC nicht signiert/validiert",
      titleEn: "DNSSEC not signed/validated",
      detailDe: "DNS-Antworten sind nicht kryptografisch gegen Cache-Poisoning signiert.",
      detailEn: "DNS answers are not cryptographically signed against spoofing/poisoning.",
      fix: "Enable DNSSEC signing at your domain registrar and publish DS records."
    });
  }

  return {
    domain,
    mxProvider: fingerprintMxProvider(mxRecords),
    mxCount: mxRecords.length,
    dnssecValid,
    spf: spfRecords[0] || null,
    dmarc: dmarcRecords[0] || null,
    mtaSts: mtaStsTxt.find((r) => /^v=STSv1\b/i.test(r.trim())) || null,
    tlsRpt: tlsRptTxt.find((r) => /^v=TLSRPTv1\b/i.test(r.trim())) || null,
    caaCount: caaRecords.length,
    findings,
    passed
  };
}

async function queryDoh(name, type) {
  const url = `${DOH_ENDPOINT}?name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/dns-json" },
      signal: controller.signal
    });
    if (!res.ok) return { answers: [], ad: false, status: res.status };
    const data = await res.json();
    const answers = Array.isArray(data.Answer) ? data.Answer.map((a) => String(a.data || "")) : [];
    return { answers, ad: Boolean(data.AD), status: data.Status ?? 0 };
  } catch {
    return { answers: [], ad: false, status: -1 };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Run live parallel Cloudflare DoH lookup for the audited hostname.
 */
export async function auditDomainDns(rawHost) {
  const domain = normalizeAuditDomain(rawHost);
  if (!domain) {
    return { skipped: true, reason: "non_public_host", findings: [], passed: [] };
  }

  const [rootTxt, dmarcTxt, mtaStsTxt, tlsRptTxt, caa, mx] = await Promise.all([
    queryDoh(domain, "TXT"),
    queryDoh(`_dmarc.${domain}`, "TXT"),
    queryDoh(`_mta-sts.${domain}`, "TXT"),
    queryDoh(`_smtp._tls.${domain}`, "TXT"),
    queryDoh(domain, "CAA"),
    queryDoh(domain, "MX")
  ]);

  if (rootTxt.status === -1 && dmarcTxt.status === -1) {
    return { skipped: true, reason: "network_offline", domain, findings: [], passed: [] };
  }

  return {
    skipped: false,
    ...evaluateDnsRecords(domain, {
      rootTxt: rootTxt.answers,
      dmarcTxt: dmarcTxt.answers,
      mtaStsTxt: mtaStsTxt.answers,
      tlsRptTxt: tlsRptTxt.answers,
      caa: caa.answers,
      mx: mx.answers,
      dnssecAd: rootTxt.ad
    })
  };
}
