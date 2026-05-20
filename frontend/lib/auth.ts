import { api, TokenPair, User } from "./api";

const ACCESS = "uk_access_token";
const REFRESH = "uk_refresh_token";

export function saveTokens(t: TokenPair) {
  localStorage.setItem(ACCESS, t.access_token);
  localStorage.setItem(REFRESH, t.refresh_token);
}
export function clearTokens() {
  localStorage.removeItem(ACCESS);
  localStorage.removeItem(REFRESH);
}
export function getAccess(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS);
}

export async function login(email: string, password: string): Promise<TokenPair> {
  const tokens = await api<TokenPair>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  saveTokens(tokens);
  return tokens;
}

export async function me(): Promise<User> {
  return api<User>("/api/auth/me");
}

export function logout() {
  clearTokens();
  if (typeof window !== "undefined") window.location.href = "/login";
}
