interface OwnerPreviewConfig {
  EF_OWNER_PREVIEW?: unknown;
  PUBLIC_ORIGIN?: unknown;
  EF_PREVIEW_SESSION_SECRET?: unknown;
  DISCORD_CLIENT_SECRET?: unknown;
}

export function isOwnerPreview(env: OwnerPreviewConfig | null | undefined): boolean {
  return env?.EF_OWNER_PREVIEW === "true" || env?.EF_OWNER_PREVIEW === true;
}

export function getOwnerPreviewSessionSecret(env: OwnerPreviewConfig): string {
  const secret = env.EF_PREVIEW_SESSION_SECRET;
  const discord = env.DISCORD_CLIENT_SECRET;
  if (typeof secret !== "string" || secret !== secret.trim() ||
      new TextEncoder().encode(secret).byteLength < 32 ||
      (typeof discord === "string" && secret === discord.trim())) return "";
  return secret;
}

export function acceptsOwnerPreviewOrigin(env: OwnerPreviewConfig, requestUrl: URL): boolean {
  if (!isOwnerPreview(env)) return true;
  if (typeof env.PUBLIC_ORIGIN !== "string" || env.PUBLIC_ORIGIN !== env.PUBLIC_ORIGIN.trim()) return false;
  try {
    const configured = new URL(env.PUBLIC_ORIGIN);
    // This is a host boundary, not a proxy/auth header check. Route and query
    // parameters are allowed in requests, not in the configured origin.
    return configured.protocol === "https:" && configured.pathname === "/" &&
      !configured.username && !configured.password && !configured.search && !configured.hash &&
      (env.PUBLIC_ORIGIN === configured.origin || env.PUBLIC_ORIGIN === configured.origin + "/") &&
      requestUrl.origin === configured.origin;
  } catch {
    return false;
  }
}
