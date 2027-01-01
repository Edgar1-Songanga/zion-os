import { env } from '../../config/env';

export interface SupabaseAuthUser {
  id: string;
  email?: string;
  phone?: string;
  // Supabase Auth returns app_metadata from the server-managed user record.
  // Never read authorization decisions from user_metadata, which the user can edit.
  app_metadata?: {
    zion_global_role?: string;
    zion_verified?: boolean;
  };
}

export async function getSupabaseUser(accessToken: string): Promise<SupabaseAuthUser | null> {
  if (!env.supabaseUrl || !env.supabasePublishableKey || !accessToken) return null;

  const response = await fetch(
    `${env.supabaseUrl.replace(/\/$/, '')}/auth/v1/user`,
    {
      headers: {
        apikey: env.supabasePublishableKey,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    },
  );

  if (!response.ok) return null;
  const user = (await response.json()) as SupabaseAuthUser;

  // This self-only RPC is explicitly exempted by the database pre-request guard.
  // It is the sole authenticated Data API route available to a globally restricted account.
  const statusResponse = await fetch(
    `${env.supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/platform_account_access_state`,
    {
      method: 'POST',
      headers: {
        apikey: env.supabasePublishableKey,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      cache: 'no-store',
    },
  );
  if (statusResponse.status === 403) return null;
  if (!statusResponse.ok) throw new Error('Unable to verify global platform account status');
  const accountState = await statusResponse.json() as {
    is_founder?: boolean;
    status?: 'active'|'suspended'|'disabled';
    suspended_until?: string | null;
  };

  // The founder marker is server-managed in the database and is the final
  // protection boundary for the platform Super Admin, independent of JWT freshness.
  if (accountState.is_founder === true) return user;

  if (accountState.status === 'disabled') return null;
  if (accountState.status === 'suspended' && (!accountState.suspended_until || Date.parse(accountState.suspended_until) > Date.now())) {
    return null;
  }

  return user;
}
