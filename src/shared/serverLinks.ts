export function setupServerId(value: unknown): string | undefined {
  return typeof value === "string" && /^[1-9]\d{16,19}$/.test(value) ? value : undefined;
}

export function serverSettingsPath(id: string) {
  if (!setupServerId(id)) throw new Error("Invalid Discord server ID.");
  return `/dashboard/servers/${id}/settings` as const;
}

export function serverFromPath(path: unknown) {
  if (typeof path !== "string") return undefined;
  return setupServerId(/^\/dashboard\/servers\/(\d+)\/settings\/?$/.exec(path)?.[1]);
}
