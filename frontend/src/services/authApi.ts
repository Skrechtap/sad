import { http } from "@/services/http";

export type AuthSession = {
  authenticated: boolean;
  user: {
    username: string;
    email: string | null;
    groups: string[];
  };
};

export async function fetchAuthSession(): Promise<AuthSession> {
  return http.getJson<AuthSession>("/auth/me");
}
