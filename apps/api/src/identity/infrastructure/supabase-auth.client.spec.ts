import { getSupabaseUser } from './supabase-auth.client';

jest.mock('../../config/env', () => ({
  env: {
    supabaseUrl: 'https://zion.example.invalid',
    supabasePublishableKey: 'publishable-test-key',
  },
}));

describe('Supabase platform account status enforcement', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.resetAllMocks();
  });

  it('returns an active account after the self-status RPC confirms access', async () => {
    const user = { id: 'member-1', app_metadata: {} };
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => user })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ is_founder: false, status: 'active', suspended_until: null }) }) as any;

    await expect(getSupabaseUser('valid-token')).resolves.toEqual(user);
    expect(global.fetch).toHaveBeenCalledTimes(2);
    expect(String((global.fetch as jest.Mock).mock.calls[1][0])).toContain('/rpc/platform_account_access_state');
  });

  it('rejects a globally suspended account', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'member-2', app_metadata: {} }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ is_founder: false, status: 'suspended', suspended_until: null }) }) as any;

    await expect(getSupabaseUser('suspended-token')).resolves.toBeNull();
  });

  it('rejects a globally disabled account', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'member-3', app_metadata: {} }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ is_founder: false, status: 'disabled', suspended_until: null }) }) as any;

    await expect(getSupabaseUser('disabled-token')).resolves.toBeNull();
  });

  it('preserves the verified founder Super Admin even if an inconsistent status row exists', async () => {
    const founder = {
      id: 'founder-1',
      app_metadata: { zion_global_role: 'global_admin', zion_verified: true },
    };
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => founder })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ is_founder: true, status: 'disabled', suspended_until: null }) }) as any;

    await expect(getSupabaseUser('founder-token')).resolves.toEqual(founder);
  });

  it('treats a database-level account restriction as an unauthorized session', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'member-5', app_metadata: {} }) })
      .mockResolvedValueOnce({ ok: false, status: 403 }) as any;

    await expect(getSupabaseUser('restricted-token')).resolves.toBeNull();
  });

  it('fails closed if the database cannot verify the account state', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 'member-4', app_metadata: {} }) })
      .mockResolvedValueOnce({ ok: false, status: 503 }) as any;

    await expect(getSupabaseUser('unknown-state-token')).rejects.toThrow('Unable to verify global platform account status');
  });
});
