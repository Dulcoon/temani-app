
export interface LinkAnalysisResult {
  originalUrl: string;
  expandedUrl?: string;
  isShortened: boolean;
  domain?: string;
  domainAgeDays?: number;
  safeBrowsingMatch?: boolean;
  safeBrowsingThreats?: string[];
}

const SHORTENER_DOMAINS = [
  "bit.ly", "tinyurl.com", "shorturl.at", "goo.gl", "ow.ly",
  "s.id", "rb.gy", "short.link", "cutt.ly", "shorte.st",
  "is.gd", "buff.ly", "tiny.cc", "bl.ink", "tr.im",
];

const URL_REGEX = /https?:\/\/[^\s<>"']+/gi;

export function extractUrls(text: string): string[] {
  const matches = text.match(URL_REGEX);
  if (!matches) return [];
  return matches.filter((u, i, arr) => arr.indexOf(u) === i);
}

function extractDomain(url: string): string | undefined {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

function isShortened(domain: string): boolean {
  return SHORTENER_DOMAINS.some((d) => domain.includes(d));
}

async function expandUrl(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(5000),
    });
    return res.url;
  } catch {
    return url;
  }
}

async function checkSafeBrowsing(
  url: string
): Promise<{ isThreat: boolean; threats: string[] }> {
  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  if (!apiKey) return { isThreat: false, threats: [] };

  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v5/urls:search?key=${apiKey}&urls=${encodeURIComponent(url)}`,
      { signal: AbortSignal.timeout(5000) }
    );

    if (!res.ok) return { isThreat: false, threats: [] };

    const data = await res.json() as {
      threats?: { threatTypes?: string[] }[];
    };
    if (data.threats && data.threats.length > 0) {
      return {
        isThreat: true,
        threats: data.threats.flatMap((t) => t.threatTypes || []),
      };
    }
    return { isThreat: false, threats: [] };
  } catch {
    return { isThreat: false, threats: [] };
  }
}

async function checkDomainAge(
  domain: string
): Promise<{ ageDays?: number }> {
  try {
    const res = await fetch(`https://rdap.org/domain/${domain}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return {};

    const data = await res.json() as {
      events?: { eventAction?: string; eventDate?: string }[];
    };
    const events = data.events || [];
    const reg = events.find((e) => e.eventAction === "registration");
    if (reg?.eventDate) {
      const created = new Date(reg.eventDate).getTime();
      const ageDays = Math.floor((Date.now() - created) / 86400000);
      return { ageDays };
    }
    return {};
  } catch {
    return {};
  }
}

export async function analyzeLink(url: string): Promise<LinkAnalysisResult> {
  const domain = extractDomain(url);
  const result: LinkAnalysisResult = {
    originalUrl: url,
    isShortened: !!(domain && isShortened(domain)),
    domain,
  };

  if (result.isShortened) {
    const expanded = await expandUrl(url);
    if (expanded !== url) {
      result.expandedUrl = expanded;
      const d = extractDomain(expanded);
      if (d) result.domain = d;
    }
  }

  const [age, sb] = await Promise.all([
    result.domain ? checkDomainAge(result.domain) : Promise.resolve({} as { ageDays?: number }),
    checkSafeBrowsing(result.expandedUrl || url),
  ]);

  result.domainAgeDays = age.ageDays;
  result.safeBrowsingMatch = sb.isThreat;
  result.safeBrowsingThreats = sb.threats;

  return result;
}

export function buildLinkContext(result: LinkAnalysisResult): string {
  const lines: string[] = ["HASIL ANALISIS LINK:"];

  lines.push(`URL: ${result.originalUrl}`);
  if (result.expandedUrl && result.expandedUrl !== result.originalUrl) {
    lines.push(`URL asli setelah redirect: ${result.expandedUrl}`);
  }
  if (result.domain) lines.push(`Domain: ${result.domain}`);
  if (result.domainAgeDays !== undefined) {
    lines.push(`Umur domain: ${result.domainAgeDays} hari`);
    if (result.domainAgeDays < 30) {
      lines.push(
        `⚠️ Domain masih sangat baru (< 30 hari), ciri khas situs penipuan.`
      );
    }
  }
  if (result.safeBrowsingMatch) {
    lines.push(`🚨 Google Safe Browsing: TERDETEKSI BERBAHAYA!`);
    lines.push(
      `Ancaman: ${result.safeBrowsingThreats?.join(", ") || "-"}`
    );
  } else {
    lines.push(`✅ Google Safe Browsing: Tidak terdeteksi berbahaya.`);
  }

  return lines.join("\n");
}
