export function parseOrigins(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function normalizeOrigin(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error("origin cannot be empty");
  }

  const parsed = new URL(trimmed);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`origin must use http or https: ${value}`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`origin cannot include credentials: ${value}`);
  }
  if (parsed.pathname !== "/" || parsed.search || parsed.hash) {
    throw new Error(`origin cannot include a path, query, or hash: ${value}`);
  }
  if (parsed.hostname.includes("*")) {
    throw new Error(`wildcard origins are not allowed: ${value}`);
  }

  return parsed.origin;
}

export function parseOriginList(value: string): string[] {
  const entries = parseOrigins(value);
  if (entries.length === 0) {
    throw new Error("expected at least one origin");
  }
  return [...new Set(entries.map(normalizeOrigin))];
}

export function isValidOriginList(value: string): boolean {
  try {
    parseOriginList(value);
    return true;
  } catch {
    return false;
  }
}

export function resolveAllowedOrigins(frontendUrl: string, extraOrigins?: string): string[] {
  const primary = parseOriginList(frontendUrl);
  const extra = extraOrigins?.trim() ? parseOriginList(extraOrigins) : [];
  return [...new Set([...primary, ...extra])];
}

export function isValidCookieDomain(value: string): boolean {
  try {
    normalizeCookieDomain(value);
    return true;
  } catch {
    return false;
  }
}

export function normalizeCookieDomain(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) {
    throw new Error("cookie domain cannot be empty");
  }

  const hostname = trimmed.startsWith(".") ? trimmed.slice(1) : trimmed;
  if (hostname.length > 253) {
    throw new Error("cookie domain is too long");
  }

  const labels = hostname.split(".");
  if (labels.length < 2) {
    throw new Error("cookie domain must contain at least two labels");
  }

  for (const label of labels) {
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) {
      throw new Error(`invalid cookie domain: ${value}`);
    }
  }

  return `.${hostname}`;
}
