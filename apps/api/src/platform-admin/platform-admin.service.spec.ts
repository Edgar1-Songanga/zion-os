import { ForbiddenException } from '@nestjs/common';
import { PlatformAdminService } from './platform-admin.service';

describe('PlatformAdminService', () => {
  const identity = {
    requireGlobalAdmin: jest.fn(),
  };
  const db = {
    count: jest.fn(),
    get: jest.fn(),
    getRange: jest.fn(),
    rpc: jest.fn(),
  };
  let service: PlatformAdminService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new PlatformAdminService(identity as any, db as any);
  });

  it('rejects non-global administrators before reading platform data', async () => {
    identity.requireGlobalAdmin.mockRejectedValue(new ForbiddenException());
    await expect(service.overview('member-token')).rejects.toBeInstanceOf(ForbiddenException);
    expect(db.count).not.toHaveBeenCalled();
    expect(db.get).not.toHaveBeenCalled();
  });

  it('returns live aggregate metrics and a fourteen-day registration series', async () => {
    identity.requireGlobalAdmin.mockResolvedValue({ id: 'admin-1' });
    db.count
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);
    db.get
      .mockResolvedValueOnce([{ created_at: new Date().toISOString() }])
      .mockResolvedValueOnce([{ id: 'user-1', display_name: 'Member', first_name: null, last_name: null, created_at: new Date().toISOString() }])
      .mockResolvedValueOnce([]);

    const result = await service.overview('admin-token');
    expect(result.source).toBe('live_database');
    expect(result.metrics.total_users).toBe(6);
    expect(result.metrics.new_users_30d).toBe(2);
    expect(result.registrations_by_day).toHaveLength(14);
    expect(result.recent_registrations[0].display_name).toBe('Member');
    expect(result.telemetry.online_presence).toBe('not_instrumented');
  });

  it('preserves available overview metrics when an individual data source fails', async () => {
    identity.requireGlobalAdmin.mockResolvedValue({ id: 'admin-1' });
    db.count
      .mockResolvedValueOnce(6)
      .mockRejectedValueOnce(new Error('verification source unavailable'))
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(1);
    db.get
      .mockResolvedValueOnce([{ created_at: new Date().toISOString() }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.overview('admin-token');
    expect(result.source).toBe('partial_database');
    expect(result.metrics.total_users).toBe(6);
    expect(result.metrics.new_users_30d).toBeNull();
    expect(result.unavailable_sections).toContain('profiles.new_users_30d');
    expect(result.metrics.active_organizations).toBe(2);
  });

  it('returns user profiles with server-managed verification status', async () => {
    identity.requireGlobalAdmin.mockResolvedValue({ id: 'admin-1' });
    db.getRange.mockResolvedValueOnce({
      data: [{
        id: 'user-1',
        display_name: 'Member One',
        first_name: null,
        last_name: null,
        created_at: '2026-12-01T10:00:00.000Z',
      }],
      total: 201,
    });
    db.get
      .mockResolvedValueOnce([{
        user_id: 'user-1',
        verification_status: 'verified',
        verification_type: 'pastor',
        is_founder: false,
      }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ is_founder: true }]);

    const result = await service.users('admin-token', '20');
    expect(result.total_returned).toBe(1);
    expect(result.total_count).toBe(201);
    expect(result.has_more).toBe(true);
    expect(db.getRange).toHaveBeenCalledWith(
      'profiles',
      'admin-token',
      '?select=id,display_name,first_name,last_name,created_at&order=created_at.desc,id.asc',
      0,
      20,
    );
    expect(result.users[0]).toMatchObject({
      id: 'user-1',
      display_name: 'Member One',
      full_name: null,
      verification_status: 'verified',
      verification_type: 'pastor',
      is_founder: false,
      platform_status: 'active',
      platform_status_reason: null,
      platform_suspended_until: null,
    });
    expect(result.can_manage_platform_accounts).toBe(true);
  });

  it('searches account candidates by profile name without exposing auth identifiers as search terms', async () => {
    identity.requireGlobalAdmin.mockResolvedValue({ id: 'admin-1' });
    db.getRange.mockResolvedValueOnce({ data: [], total: 0 });
    db.get.mockResolvedValueOnce([]);
    const result = await service.users('admin-token', '10', '0', 'Maria Silva');
    expect(db.getRange).toHaveBeenCalledWith(
      'profiles',
      'admin-token',
      '?select=id,display_name,first_name,last_name,created_at&or=(display_name.ilike.*Maria%20Silva*,first_name.ilike.*Maria%20Silva*,last_name.ilike.*Maria%20Silva*)&order=created_at.desc,id.asc',
      0,
      10,
    );
    expect(result.total_count).toBe(0);
    expect(result.users).toEqual([]);
    expect(db.get).toHaveBeenCalledTimes(1);
    expect(db.get).toHaveBeenCalledWith(
      'account_identity_status',
      'admin-token',
      '?select=is_founder&user_id=eq.admin-1&limit=1',
    );
  });

  it('writes global account state through the audited database RPC', async () => {
    identity.requireGlobalAdmin.mockResolvedValue({ id: 'founder-1' });
    db.rpc.mockResolvedValue({ user_id: 'member-1', status: 'suspended' });
    const result = await service.setAccountStatus('founder-token', '11111111-1111-4111-8111-111111111111', {
      status: 'suspended',
      reason: 'Repeated serious platform abuse',
      suspended_until: '2027-02-01T12:00:00.000Z',
    });
    expect(db.rpc).toHaveBeenCalledWith('set_platform_account_status', 'founder-token', {
      p_user_id: '11111111-1111-4111-8111-111111111111',
      p_status: 'suspended',
      p_reason: 'Repeated serious platform abuse',
      p_suspended_until: '2027-02-01T12:00:00.000Z',
    });
    expect(result).toMatchObject({ status: 'suspended' });
  });

  it('rejects invalid global account status before calling the database', async () => {
    identity.requireGlobalAdmin.mockResolvedValue({ id: 'founder-1' });
    await expect(service.setAccountStatus('founder-token', '11111111-1111-4111-8111-111111111111', {
      status: 'banned',
      reason: 'Invalid status test',
    })).rejects.toThrow();
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('does not call the permission RPC when global authorization fails', async () => {
    identity.requireGlobalAdmin.mockRejectedValue(new ForbiddenException());
    await expect(service.setRolePermission('member-token', 'role-id', 'permission-id', true))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it('uses the audited transactional RPC for global permission changes', async () => {
    identity.requireGlobalAdmin.mockResolvedValue({ id: 'admin-1' });
    db.rpc.mockResolvedValue({
      role_id: 'role-id',
      permission_id: 'permission-id',
      enabled: true,
      changed: true,
      scope: 'global',
    });

    const result = await service.setRolePermission('admin-token', 'role-id', 'permission-id', true);
    expect(db.rpc).toHaveBeenCalledWith('set_global_role_permission', 'admin-token', {
      p_role_id: 'role-id',
      p_permission_id: 'permission-id',
      p_enabled: true,
    });
    expect(result).toMatchObject({ changed: true, scope: 'global' });
  });

});