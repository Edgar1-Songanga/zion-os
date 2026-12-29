import { createClient } from "@/lib/supabase/client";
import type { Session } from "@supabase/supabase-js";

type AccessContext = { supabase: ReturnType<typeof createClient>; session: Session };
let accessContextInFlight: Promise<AccessContext> | null = null;
let refreshInFlight: ReturnType<ReturnType<typeof createClient>["auth"]["refreshSession"]> | null = null;

async function refreshAccessContext(supabase: ReturnType<typeof createClient>): Promise<Session> {
  if (!refreshInFlight) refreshInFlight = supabase.auth.refreshSession();
  const current = refreshInFlight;
  try {
    const result = await current;
    if (result.error) {
      throw new Error("A sessão ZION expirou. Entre novamente para continuar.");
    }
    const session = result.data.session;
    if (!session?.access_token) {
      throw new Error("A sessão ZION expirou. Entre novamente para continuar.");
    }
    return session;
  } finally {
    if (refreshInFlight === current) refreshInFlight = null;
  }
}

async function readAccessContext(): Promise<AccessContext> {
  const supabase = createClient();
  const { data, error } = await supabase.auth.getSession();

  if (error) throw new Error("Não foi possível validar a sessão RESA.");

  let session = data.session;
  if (!session?.access_token) throw new Error("Sessão ZION não encontrada.");

  // Refresh shortly before expiry so parallel RESA panels do not send a token
  // that is already expiring while the API validates it.
  if (session.expires_at && session.expires_at * 1000 <= Date.now() + 60_000) {
    session = await refreshAccessContext(supabase);
  }

  return { supabase, session };
}

async function getAccessContext(): Promise<AccessContext> {
  // RESA opens several independent panels at once. Share the session lookup
  // while it is in flight instead of making every panel read auth storage again.
  if (!accessContextInFlight) {
    accessContextInFlight = readAccessContext();
  }
  const current = accessContextInFlight;
  try {
    return await current;
  } finally {
    if (accessContextInFlight === current) accessContextInFlight = null;
  }
}

export class ResaApiError extends Error {
  readonly status: number;
  readonly payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.name = "ResaApiError";
    this.status = status;
    this.payload = payload;
  }
}

export async function resaRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const request = async (token: string) => {
    try {
      return await fetch(`/api/resa${normalizedPath}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(init.headers ?? {}),
        },
        cache: "no-store",
      });
    } catch {
      throw new Error("Não foi possível comunicar com o serviço RESA. Verifique a ligação à API.");
    }
  };

  const { supabase, session } = await getAccessContext();
  let response = await request(session.access_token);

  // Refresh and retry once only when the server rejects the current token.
  if (response.status === 401) {
    const refreshed = await refreshAccessContext(supabase);
    response = await request(refreshed.access_token);
  }

  const raw = await response.text();
  let payload: unknown = null;
  if (raw) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = { message: raw };
    }
  }

  if (!response.ok) {
    const message = typeof payload === "object" && payload && "message" in payload
      ? String(payload.message)
      : "Falha ao comunicar com o RESA.";
    throw new ResaApiError(message, response.status, payload);
  }

  return payload as T;
}
