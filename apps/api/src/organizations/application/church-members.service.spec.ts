import { BadRequestException, ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { IdentityService } from '../../identity/application/identity.service';
import { SupabaseRestClient } from '../../common/supabase/supabase-rest.client';
import { ChurchMembersService } from './church-members.service';

describe('ChurchMembersService', () => {
  const accessToken = 'test-access-token';
  const organizationId = 'd8c1d6c7-7db3-4e5a-9f6c-6edc8f98d5c2';
  const memberId = 'a8f76a77-8d8d-47b4-9a6e-4e6dbac1d3bb';
  const actor = { id: '7c85f8ce-9d2a-4ed9-9cc5-1c43f1f9b4d1' };
  let service: ChurchMembersService;
  let getSpy: jest.SpyInstance;
  let postSpy: jest.SpyInstance;
  let patchSpy: jest.SpyInstance;
  let rpcSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.restoreAllMocks();
    const identity = { getCurrentUser: jest.fn().mockResolvedValue(actor) } as unknown as IdentityService;
    service = new ChurchMembersService(identity);
    getSpy = jest.spyOn(SupabaseRestClient.prototype, 'get').mockResolvedValue([] as never);
    postSpy = jest.spyOn(SupabaseRestClient.prototype, 'post').mockResolvedValue([] as never);
    patchSpy = jest.spyOn(SupabaseRestClient.prototype, 'patch').mockResolvedValue([] as never);
    rpcSpy = jest.spyOn(SupabaseRestClient.prototype, 'rpc').mockResolvedValue({ id: memberId } as never);
  });

  it('lists only records in the requested organization and requires an authenticated identity', async () => {
    await service.list(accessToken, organizationId);
    expect(getSpy).toHaveBeenCalledWith(
      'church_member_records',
      accessToken,
      expect.stringContaining(`organization_id=eq.${organizationId}`),
    );
  });

  it('falls back to the pre-row_version schema for Secretariat member lists', async () => {
    getSpy.mockRejectedValueOnce(new ServiceUnavailableException(
      'A estrutura da base de dados precisa de ser sincronizada com a versão atual do ZION OS.',
    ));

    await service.list(accessToken, organizationId);

    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(getSpy.mock.calls[0][2]).toContain('row_version');
    expect(getSpy.mock.calls[1][2]).not.toContain('row_version');
    expect(getSpy.mock.calls[1][2]).toContain(`organization_id=eq.${organizationId}`);
  });

  it('falls back to the pre-row_version schema for archive lists', async () => {
    getSpy.mockRejectedValueOnce(new ServiceUnavailableException(
      'A estrutura da base de dados precisa de ser sincronizada com a versão atual do ZION OS.',
    ));

    await service.listByStatus(accessToken, 'DECEASED');

    expect(getSpy).toHaveBeenCalledTimes(2);
    expect(getSpy.mock.calls[0][2]).toContain('row_version');
    expect(getSpy.mock.calls[1][2]).not.toContain('row_version');
    expect(getSpy.mock.calls[1][2]).toContain('membership_status=eq.DECEASED');
  });

  it('searches cross-church identity candidates through the permission-scoped RPC', async () => {
    await service.findIdentityCandidates(accessToken, organizationId, {
      first_name: ' Ana ',
      last_name: ' Silva ',
      birth_date: '1990-05-12',
      gender: 'FEMALE',
    });
    expect(rpcSpy).toHaveBeenCalledWith('find_zion_member_identity_candidates', accessToken, {
      p_organization_id: organizationId,
      p_first_name: 'Ana',
      p_last_name: 'Silva',
      p_birth_date: '1990-05-12',
      p_gender: 'FEMALE',
    });
  });

  it('rejects invalid candidate search dates before calling the database', async () => {
    await expect(service.findIdentityCandidates(accessToken, organizationId, {
      first_name: 'Ana',
      last_name: 'Silva',
      birth_date: '2026-02-31',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(rpcSpy).not.toHaveBeenCalled();
  });

  it('rejects incomplete candidate search data before calling the database', async () => {
    await expect(service.findIdentityCandidates(accessToken, organizationId, {
      first_name: 'Ana',
      last_name: ' ',
      birth_date: '1990-05-12',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(rpcSpy).not.toHaveBeenCalled();
  });

  it('blocks member creation when authorized identity candidates already exist', async () => {
    rpcSpy.mockResolvedValueOnce([{
      candidate_member_record_id: memberId,
      candidate_organization_id: organizationId,
      first_name: 'Ana',
      last_name: 'Silva',
      birth_date: '1990-05-12',
      gender: 'FEMALE',
      membership_status: 'ACTIVE',
      match_basis: 'EXACT_NAME_AND_BIRTH_DATE',
    }] as never);

    await expect(service.create(accessToken, organizationId, {
      first_name: 'Ana',
      last_name: 'Silva',
      birth_date: '1990-05-12',
      gender: 'FEMALE',
    })).rejects.toBeInstanceOf(ConflictException);

    expect(rpcSpy).toHaveBeenCalledWith('find_zion_member_identity_candidates', accessToken, {
      p_organization_id: organizationId,
      p_first_name: 'Ana',
      p_last_name: 'Silva',
      p_birth_date: '1990-05-12',
      p_gender: 'FEMALE',
    });
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('creates a member with normalized fields and server-derived audit identities', async () => {
    postSpy.mockResolvedValueOnce([{ id: memberId, first_name: 'Ana', last_name: 'Silva' }] as never);
    await service.create(accessToken, organizationId, { first_name: ' Ana ', last_name: ' Silva ', birth_date: '1990-05-12', membership_status: 'ACTIVE' });
    expect(postSpy).toHaveBeenCalledWith(
      'church_member_records',
      accessToken,
      expect.objectContaining({
        organization_id: organizationId,
        first_name: 'Ana',
        last_name: 'Silva',
        created_by: actor.id,
        updated_by: actor.id,
      }),
    );
  });

  it('blocks offline member creation when identity candidates already exist', async () => {
    rpcSpy.mockResolvedValueOnce([{
      candidate_member_record_id: memberId,
      candidate_organization_id: organizationId,
      first_name: 'Ana',
      last_name: 'Silva',
      birth_date: '1990-05-12',
      gender: 'FEMALE',
      membership_status: 'ACTIVE',
      match_basis: 'EXACT_NAME_AND_BIRTH_DATE',
    }] as never);

    await expect(service.syncOffline(
      accessToken,
      organizationId,
      'ed6bbd28-72a4-4a8b-95a4-4e9f01b879e2',
      'b8f76a77-8d8d-47b4-9a6e-4e6dbac1d3bb',
      'create',
      null,
      { first_name: 'Ana', last_name: 'Silva', birth_date: '1990-05-12', gender: 'FEMALE' },
    )).rejects.toBeInstanceOf(ConflictException);

    expect(rpcSpy).toHaveBeenCalledTimes(1);
    expect(rpcSpy).toHaveBeenCalledWith('find_zion_member_identity_candidates', accessToken, {
      p_organization_id: organizationId,
      p_first_name: 'Ana',
      p_last_name: 'Silva',
      p_birth_date: '1990-05-12',
      p_gender: 'FEMALE',
    });
  });

  it('sends Secretariat offline creates through the atomic idempotent RPC with a client entity ID', async () => {
    const operationId = 'ed6bbd28-72a4-4a8b-95a4-4e9f01b879e2';
    await service.syncOffline(accessToken, organizationId, operationId, memberId, 'create', null, {
      first_name: ' Ana ', last_name: ' Silva ', birth_date: '1990-05-12',
    });
    expect(rpcSpy).toHaveBeenCalledWith('sync_church_member_offline', accessToken, {
      p_operation_id: operationId,
      p_organization_id: organizationId,
      p_entity_id: memberId,
      p_action: 'create',
      p_expected_version: null,
      p_payload: expect.objectContaining({ first_name: 'Ana', last_name: 'Silva', membership_status: 'ACTIVE' }),
    });
  });

  it('requires a base version for offline updates', async () => {
    await expect(service.syncOffline(accessToken, organizationId, memberId, memberId, 'update', null, {
      first_name: 'Ana Maria',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(rpcSpy).not.toHaveBeenCalled();
  });

  it('surfaces optimistic concurrency conflicts for explicit user resolution', async () => {
    rpcSpy.mockResolvedValueOnce({ sync_conflict: true, current: { id: memberId, row_version: 3 } } as never);
    await expect(service.syncOffline(
      accessToken,
      organizationId,
      'ed6bbd28-72a4-4a8b-95a4-4e9f01b879e2',
      memberId,
      'update',
      2,
      { first_name: 'Ana Maria' },
    )).rejects.toBeInstanceOf(ConflictException);
  });

  it('archives a member as REMOVED instead of hard-deleting the record', async () => {
    patchSpy.mockResolvedValueOnce([{ id: memberId, membership_status: 'REMOVED' }] as never);
    const result = await service.remove(accessToken, organizationId, memberId);
    expect(result.membership_status).toBe('REMOVED');
    expect(patchSpy).toHaveBeenCalledWith(
      'church_member_records',
      accessToken,
      { membership_status: 'REMOVED', updated_by: actor.id },
      `?id=eq.${memberId}&organization_id=eq.${organizationId}`,
    );
  });

  it('lists archive records in bounded pages and reports whether more records exist', async () => {
    getSpy.mockResolvedValueOnce(Array.from({ length: 101 }, (_, index) => ({ id: index === 0 ? memberId : `record-${index}` })) as never);
    const result = await service.listByStatus(accessToken, 'DECEASED', 100, 100);
    expect(result.items).toHaveLength(100);
    expect(result.items[0]).toEqual({ id: memberId });
    expect(result.hasMore).toBe(true);
    expect(result.nextOffset).toBe(200);
    expect(getSpy).toHaveBeenCalledWith(
      'church_member_records',
      accessToken,
      expect.stringContaining('membership_status=eq.DECEASED'),
    );
    expect(getSpy).toHaveBeenCalledWith(
      'church_member_records',
      accessToken,
      expect.stringContaining('&limit=101&offset=100'),
    );
  });

  it('applies archive search on the server before pagination across member number and names', async () => {
    await service.listByStatus(accessToken, 'DECEASED', 0, 100, 'Ana, Silva');
    const query = getSpy.mock.calls[0][2] as string;
    expect(query).toContain('membership_status=eq.DECEASED');
    const searchExpression = decodeURIComponent(query.split('&or=')[1].split('&order=')[0]);
    expect(searchExpression).toContain('member_number.ilike."*Ana, Silva*"');
    expect(searchExpression).toContain('first_name.ilike."*Ana, Silva*"');
    expect(searchExpression).toContain('last_name.ilike."*Ana, Silva*"');
    expect(query).toContain('&limit=101&offset=0');
  });

  it('rejects overlong archive search input before querying records', async () => {
    await expect(service.listByStatus(accessToken, 'DECEASED', 0, 100, 'a'.repeat(121)))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('rejects invalid archive pagination before querying records', async () => {
    await expect(service.listByStatus(accessToken, 'DECEASED', -1, 100)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.listByStatus(accessToken, 'DECEASED', 0, 101)).rejects.toBeInstanceOf(BadRequestException);
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('rejects global member register filters outside deceased and removed states', async () => {
    await expect(service.listByStatus(accessToken, 'ACTIVE')).rejects.toBeInstanceOf(BadRequestException);
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('prevents direct status edits from bypassing the audited removal workflow', async () => {
    await expect(service.update(accessToken, organizationId, memberId, {
      membership_status: 'REMOVED',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(patchSpy).not.toHaveBeenCalled();
  });

  it('rejects an empty required name before writing to the database', async () => {
    await expect(service.create(accessToken, organizationId, { first_name: ' ', last_name: 'Silva' }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('requires a valid date of birth before creating a member', async () => {
    await expect(service.create(accessToken, organizationId, {
      first_name: 'Ana',
      last_name: 'Silva',
    })).rejects.toThrow('birth_date is required');
    await expect(service.create(accessToken, organizationId, {
      first_name: 'Ana',
      last_name: 'Silva',
      birth_date: '',
    })).rejects.toThrow('birth_date is required');
    expect(postSpy).not.toHaveBeenCalled();
    expect(rpcSpy).not.toHaveBeenCalled();
  });

  it('requires a date of birth for offline member creation too', async () => {
    await expect(service.syncOffline(
      accessToken, organizationId, 'e2c9d7f5-9a3b-4b1c-8d2e-1f3a5b7c9d11',
      memberId, 'create', null, { first_name: 'Ana', last_name: 'Silva' },
    )).rejects.toThrow('birth_date is required');
    expect(rpcSpy).not.toHaveBeenCalled();
  });

  it('rejects impossible calendar dates before writing to the database', async () => {
    await expect(service.create(accessToken, organizationId, {
      first_name: 'Ana',
      last_name: 'Silva',
      birth_date: '2026-02-31',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('rejects unsupported membership states', async () => {
    await expect(service.create(accessToken, organizationId, {
      first_name: 'Ana',
      last_name: 'Silva',
      membership_status: 'ADMIN',
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('scopes updates to both member and organization and derives updated_by from the session', async () => {
    patchSpy.mockResolvedValueOnce([{ id: memberId, first_name: 'Ana Maria' }] as never);
    await service.update(accessToken, organizationId, memberId, { first_name: 'Ana Maria' });
    expect(patchSpy).toHaveBeenCalledWith(
      'church_member_records',
      accessToken,
      { first_name: 'Ana Maria', updated_by: actor.id },
      `?id=eq.${memberId}&organization_id=eq.${organizationId}`,
    );
  });
});
