import { ForbiddenException } from '@nestjs/common';
import { PlatformAdminService } from './platform-admin.service';

describe('PlatformAdminService', () => {
  const identity = {
    requireGlobalAdmin: jest.fn(),
  };
  const db = {
    count: jest.fn(),
    get: jest.fn(),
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
});
