/**
 * Request-host settings for running the Angular SSR Express server behind App Service Builder.
 *
 * Builder's internal proxy sends an internal Host header and the public host only in
 * X-Forwarded-Host. Angular SSR validates both against `allowedHosts`, so the server
 * replaces Host with the trusted X-Forwarded-Host before Angular validates it. Only public
 * host names then need to be allowed.
 */
export const DEFAULT_ALLOWED_HOSTS: readonly string[] = ['localhost', '127.0.0.1', '*.builderapps.dev'];
export const DEFAULT_TRUSTED_PROXY_HEADERS: readonly string[] = ['x-forwarded-host', 'x-forwarded-proto'];

export function listFromEnv(value: string | undefined): string[] | undefined {
  if (!value) {
    return undefined;
  }
  const items = value
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
  return items.length > 0 ? items : undefined;
}

export function firstHeaderValue(value: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const first = raw?.split(',', 1)[0]?.trim();
  return first ? first : undefined;
}

/**
 * Returns true only when the Origin header is present and its host (including port)
 * equals the public request host.
 */
export function isSameOriginRequest(origin: string | undefined, publicHost: string | undefined): boolean {
  if (!origin || !publicHost || !URL.canParse(origin)) {
    return false;
  }
  return new URL(origin).host.toLowerCase() === publicHost.toLowerCase();
}

export function validateName(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length >= 1 && trimmed.length <= 40 ? trimmed : undefined;
}
