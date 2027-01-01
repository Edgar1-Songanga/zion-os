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

  // The founder Super Admin is protected from global account restrictions.
  // All other authenticated API requests are checked against the DB-backed platform state.
  if (user.app_metadata?.zion_global_role === 'global_admin' && user.app_metadata?.zion_verified === true) {
    const identityResponse = await fetch(
      `${env.supabaseUrl.replace(/\\/$/, '')}/rest/v1/account_identity_status?select=is_founder&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
      {
        headers: {
          apikey: env.supabasePublishableKey,
          Authorization: `Bearer ${accessToken}`,
        },
        cache: 'no-store',
      },
    );
    if (!identityResponse.ok) throw new Error('Unable to verify platform administrator protection status');
    const identityRows = await identityResponse.json() as Array<{ is_founder?: boolean }>;
    if (identityRows[0]?.is_founder === true) return user;
  }

  const statusResponse = await fetch(
    `${env.supabaseUrl.replace(/\\/$/, '')}/rest/v1/platform_account_status?select=status,suspended_until&user_id=eq.${encodeURIComponent(user.id)}&limit=1`,
    {
      headers: {
        apikey: env.supabasePublishableKey,
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
    },
  );
  if (!statusResponse.ok) throw new Error('Unable to verify global platform account status');
  const statusRows = await statusResponse.json() as Array<{ status: 'active'|'suspended'|'disabled'; suspended_until: string | null }>;
  const accountStatus = statusRows[0];
  if (accountStatus?.status === 'disabled') return null;
  if (accountStatus?.status === 'suspended' && (!accountStatus.suspended_until || Date.parse(accountStatus.suspended_until) > Date.now())) {
    return null;
  }

  return user;
}
