import { lookup } from "dns/promises";
import net from "net";

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const norm = ip.toLowerCase();
  if (norm === "::1" || norm === "::") return true;
  if (norm.startsWith("fe80:") || norm.startsWith("fc") || norm.startsWith("fd")) return true;
  if (norm.startsWith("::ffff:")) {
    return isPrivateIpv4(norm.slice(7));
  }
  return false;
}

export function normalizeTargetUrl(raw: string): URL {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("Please enter a website URL.");
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(withProtocol);
  } catch {
    throw new Error("That does not look like a valid URL. Example: pristren.com");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS URLs are supported.");
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost") ||
    !host.includes(".")
  ) {
    throw new Error("Private or local network URLs cannot be audited.");
  }

  if (net.isIPv4(host) && isPrivateIpv4(host)) {
    throw new Error("Private IP addresses cannot be audited.");
  }
  if (net.isIPv6(host) && isPrivateIpv6(host)) {
    throw new Error("Private IPv6 addresses cannot be audited.");
  }

  return parsed;
}

export async function assertSafePublicHost(url: URL): Promise<void> {
  const host = url.hostname.toLowerCase();
  if (net.isIP(host)) {
    if ((net.isIPv4(host) && isPrivateIpv4(host)) || (net.isIPv6(host) && isPrivateIpv6(host))) {
      throw new Error("Private IP addresses cannot be audited.");
    }
    return;
  }

  try {
    const records = await lookup(host, { all: true });
    if (!records.length) {
      throw new Error(`Could not resolve DNS for ${host}.`);
    }
    for (const rec of records) {
      if (rec.family === 4 && isPrivateIpv4(rec.address)) {
        throw new Error("Target host resolves to a private IP address.");
      }
      if (rec.family === 6 && isPrivateIpv6(rec.address)) {
        throw new Error("Target host resolves to a private IPv6 address.");
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("private")) throw err;
    throw new Error(`Could not resolve domain "${host}". Please check the spelling.`);
  }
}
