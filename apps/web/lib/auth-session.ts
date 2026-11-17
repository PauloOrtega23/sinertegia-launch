export const ACCESS_COOKIE_NAME = "sinertegia_access";
export const REFRESH_COOKIE_NAME = "sinertegia_refresh";

export function accessCookieOptions(production: boolean) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 900,
  };
}

export function refreshCookieOptions(production: boolean) {
  return {
    httpOnly: true,
    secure: production,
    sameSite: "strict" as const,
    path: "/",
    maxAge: 1_209_600,
  };
}

export type InternalAuthTokens = {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
};

export function isInternalAuthTokens(value: unknown): value is InternalAuthTokens {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.accessToken === "string" && typeof candidate.refreshToken === "string";
}
