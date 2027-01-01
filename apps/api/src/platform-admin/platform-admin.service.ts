import { BadRequestException, Injectable } from '@nestjs/common';
import { IdentityService } from '../identity/application/identity.service';
import { SupabaseRestClient } from '../common/supabase/supabase-rest.client';

type ProfileRow = {
  id: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  created_at: string;
};

type IdentityStatusRow = { user_id: string; verification_status: string; verification_type: string | null; is_founder: boolean };
type PlatformAccountStatusRow = { user_id: string; status: 'active'|'suspended'|'disabled'; reason: string; suspended_until: string | null; changed_by: string; updated_at: string };

type AuditRow = {
  id: string;
  actor_user_id: string | null;
  action: string;
  resource_type: string | null;
  resource_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

@Injectable()
export class PlatformAdminService {
  constructor(
    private readonly identity: IdentityService,
    private readonly db: SupabaseRestClient,
  ) {}

  private async authorize(token: string) {
    return this.identity.requireGlobalAdmin(token);
  }

  private limit(value: unknown, fallback: number, maximum: number) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(Math.max(Math.floor(parsed), 1), maximum);
  }

  private dateKey(value: string) {
    return new Date(value).toISOString().slice(0, 10);
  }

  async overview(token: string) {
    await this.authorize(token);
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const fourteenDaysAgo = new Date(now.getTime() - 13 * 24 * 60 * 60 * 1000);
    const results = await Promise.allSettled([
      this.db.count('profiles', token),
      this.db.count('profiles', token, '&created_at=gte.' + encodeURIComponent(thirtyDaysAgo)),
      this.db.count('organizations', token, '&is_active=eq.true&archived_at=is.null'),
      this.db.count('organization_memberships', token, '&status=eq.ACTIVE'),
      this.db.count('zion_analytics_events', token, '&occurred_at=gte.' + encodeURIComponent(thirtyDaysAgo)),
      this.db.count('account_verification_requests', token, '&status=eq.pending'),
      this.db.get<Array<{ created_at: string }>>(
        'profiles',
        token,
        '?select=created_at&created_at=gte.' + encodeURIComponent(fourteenDaysAgo.toISOString()) + '&order=created_at.asc&limit=5000',
      ),
      this.db.get<ProfileRow[]>(
        'profiles',
        token,
        '?select=id,display_name,first_name,last_name,created_at&order=created_at.desc&limit=8',
      ),
      this.db.get<AuditRow[]>(
        'audit_logs',
        token,
        '?select=id,actor_user_id,action,resource_type,resource_id,metadata,created_at&order=created_at.desc&limit=8',
      ),
    ]);
    const unavailable: string[] = [];
    const read = <T>(result: PromiseSettledResult<T>, operation: string, fallback: T): T => {
      if (result.status === 'fulfilled') return result.value;
      unavailable.push(operation);
      const failure = result.reason as { getStatus?: () => number; constructor?: { name?: string } };
      let status: number | undefined;
      try { status = typeof failure?.getStatus === 'function' ? failure.getStatus() : undefined; } catch { status = undefined; }
      console.error(JSON.stringify({ event: 'zion_admin_overview_partial_failure', operation, status: Number.isInteger(status) ? status : undefined, error_type: failure?.constructor?.name ?? 'UnknownError' }));
      return fallback;
    };
    const totalUsers = read<number | null>(results[0], 'profiles.total_count', null);
    const newUsers30d = read<number | null>(results[1], 'profiles.new_users_30d', null);
    const activeOrganizations = read<number | null>(results[2], 'organizations.active_count', null);
    const activeMemberships = read<number | null>(results[3], 'organization_memberships.active_count', null);
    const usageEvents30d = read<number | null>(results[4], 'zion_analytics_events.events_30d', null);
    const pendingVerifications = read<number | null>(results[5], 'account_verification_requests.pending_count', null);
    const registrations = read(results[6], 'profiles.registration_series', [] as Array<{ created_at: string }>);
    const recentRegistrations = read(results[7], 'profiles.recent_registrations', [] as ProfileRow[]);
    const recentActivity = read(results[8], 'audit_logs.recent_activity', [] as AuditRow[]);
    const actorIds = Array.from(new Set(recentActivity.map((event) => event.actor_user_id).filter((id): id is string => Boolean(id))));
    let actorProfiles: Array<Pick<ProfileRow, 'id' | 'display_name' | 'first_name' | 'last_name'>> = [];
    if (actorIds.length) {
      try {
        actorProfiles = await this.db.get<Array<Pick<ProfileRow, 'id' | 'display_name' | 'first_name' | 'last_name'>>>(
          'profiles', token, '?select=id,display_name,first_name,last_name&id=in.(' + actorIds.join(',') + ')',
        );
      } catch (error) {
        unavailable.push('profiles.audit_actor_names');
        const failure = error as { getStatus?: () => number; constructor?: { name?: string } };
        let status: number | undefined;
        try { status = typeof failure?.getStatus === 'function' ? failure.getStatus() : undefined; } catch { status = undefined; }
        console.error(JSON.stringify({ event: 'zion_admin_overview_partial_failure', operation: 'profiles.audit_actor_names', status: Number.isInteger(status) ? status : undefined, error_type: failure?.constructor?.name ?? 'UnknownError' }));
      }
    }
    const actorNames = new Map(actorProfiles.map((profile) => [profile.id, profile.display_name || [profile.first_name, profile.last_name].filter(Boolean).join(' ') || null]));
    const byDay = new Map<string, number>();
    for (let offset = 0; offset < 14; offset += 1) {
      const day = new Date(fourteenDaysAgo);
      day.setDate(day.getDate() + offset);
      byDay.set(this.dateKey(day.toISOString()), 0);
    }
    for (const row of registrations) {
      const key = this.dateKey(row.created_at);
      if (byDay.has(key)) byDay.set(key, (byDay.get(key) ?? 0) + 1);
    }
    return {
      generated_at: now.toISOString(),
      source: unavailable.length ? 'partial_database' : 'live_database',
      unavailable_sections: unavailable,
      metrics: { total_users: totalUsers, new_users_30d: newUsers30d, active_organizations: activeOrganizations, active_memberships: activeMemberships, usage_events_30d: usageEvents30d, pending_verifications: pendingVerifications },
      registrations_by_day: unavailable.includes('profiles.registration_series') ? [] : Array.from(byDay, ([date, count]) => ({ date, count })),
      recent_registrations: recentRegistrations.map((row) => ({ id: row.id, display_name: row.display_name || [row.first_name, row.last_name].filter(Boolean).join(' ') || 'Utilizador sem nome', created_at: row.created_at })),
      recent_activity: recentActivity.map((event) => ({ ...event, actor_display_name: event.actor_user_id ? actorNames.get(event.actor_user_id) ?? null : null })),
      telemetry: { online_presence: 'not_instrumented', subscriptions: 'not_configured', note: 'O painel não apresenta utilizadores online nem subscrições até existirem fontes de dados próprias para essas métricas.' },
    };
  }

  async users(token: string, limit?: string, offset?: string, search?: string) {
    const actor = await this.authorize(token);
    const size = this.limit(limit, 50, 200);
    const term = typeof search === 'string' ? search.normalize('NFKC').trim().replace(/[,*()%_\\]/g, ' ').replace(/\s+/g, ' ').slice(0, 80).trim() : '';
    if (search && term.length < 2) return { total_returned: 0, total_count: 0, offset: 0, limit: size, has_more: false, users: [] };
    const filters = term ? '&or=(display_name.ilike.*' + encodeURIComponent(term) + '*,first_name.ilike.*' + encodeURIComponent(term) + '*,last_name.ilike.*' + encodeURIComponent(term) + '*)' : '';
    const parsedOffset = Number(offset ?? 0);
    const start = Number.isFinite(parsedOffset) ? Math.min(Math.max(0, Math.floor(parsedOffset)), 100000000) : 0;
    const page = await this.db.getRange<ProfileRow[]>(
      'profiles',
      token,
      '?select=id,display_name,first_name,last_name,created_at' + filters + '&order=created_at.desc,id.asc',
      start,
      size,
    );
    const rows = page.data;
    const userIds = rows.map((row) => row.id);
    const [identityRows, accountStatusRows, actorIdentityRows] = await Promise.all([
      userIds.length
        ? this.db.get<IdentityStatusRow[]>(
            'account_identity_status',
            token,
            '?select=user_id,verification_status,verification_type,is_founder&user_id=in.(' + userIds.join(',') + ')',
          )
        : Promise.resolve([] as IdentityStatusRow[]),
      userIds.length
        ? this.db.get<PlatformAccountStatusRow[]>(
            'platform_account_status',
            token,
            '?select=user_id,status,reason,suspended_until,changed_by,updated_at&user_id=in.(' + userIds.join(',') + ')',
          )
        : Promise.resolve([] as PlatformAccountStatusRow[]),
      this.db.get<Array<{ is_founder: boolean }>>(
        'account_identity_status',
        token,
        '?select=is_founder&user_id=eq.' + actor.id + '&limit=1',
      ),
    ]);
    const identityByUser = new Map(identityRows.map((row) => [row.user_id, row]));
    const accountStatusByUser = new Map(accountStatusRows.map((row) => [row.user_id, row]));
    return {
      total_returned: rows.length,
      total_count: page.total,
      offset: start,
      limit: size,
      has_more: start + rows.length < page.total,
      can_manage_platform_accounts: actorIdentityRows[0]?.is_founder === true,
      users: rows.map((row) => {
        const identity = identityByUser.get(row.id);
        const account = accountStatusByUser.get(row.id);
        const effectiveStatus = account?.status === 'suspended' && account.suspended_until && Date.parse(account.suspended_until) <= Date.now()
          ? 'active'
          : account?.status ?? 'active';
        return {
          id: row.id,
          display_name: row.display_name || [row.first_name, row.last_name].filter(Boolean).join(' ') || 'Utilizador sem nome',
          full_name: [row.first_name, row.last_name].filter(Boolean).join(' ') || null,
          created_at: row.created_at,
          verification_status: identity?.verification_status ?? 'not_verified',
          verification_type: identity?.verification_type ?? null,
          is_founder: identity?.is_founder ?? false,
          platform_status: effectiveStatus,
          platform_status_reason: account?.reason ?? null,
          platform_suspended_until: account?.suspended_until ?? null,
          platform_status_updated_at: account?.updated_at ?? null,
        };
      }),
    };
  }

  async setAccountStatus(token: string, userId: string, input: { status?: unknown; reason?: unknown; suspended_until?: unknown }) {
    await this.authorize(token);
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuid.test(userId)) throw new BadRequestException('Identificador de conta inválido.');
    const status = input.status;
    if (!['active','suspended','disabled'].includes(String(status))) {
      throw new BadRequestException('Estado global de conta inválido.');
    }
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
    if (reason.length < 10 || reason.length > 2000) {
      throw new BadRequestException('A fundamentação deve ter entre 10 e 2000 caracteres.');
    }
    let suspendedUntil: string | null = null;
    if (input.suspended_until !== undefined && input.suspended_until !== null && input.suspended_until !== '') {
      if (status !== 'suspended' || typeof input.suspended_until !== 'string' || Number.isNaN(Date.parse(input.suspended_until)) || Date.parse(input.suspended_until) <= Date.now()) {
        throw new BadRequestException('A data de fim só pode ser definida para uma suspensão futura.');
      }
      suspendedUntil = new Date(input.suspended_until).toISOString();
    }
    const result = await this.db.rpc<Record<string, unknown>>('set_platform_account_status', token, {
      p_user_id: userId,
      p_status: status,
      p_reason: reason,
      p_suspended_until: suspendedUntil,
    });
    if (!result?.user_id) throw new BadRequestException('O estado global da conta não foi actualizado.');
    return result;
  }

  async accessControl(token: string) {
    await this.authorize(token);
    const [roles, permissions, rolePermissions] = await Promise.all([
      this.db.get<Array<{ id: string; key: string; name: string; description: string | null; is_system: boolean }>>(
        'roles', token, '?select=id,key,name,description,is_system&order=name.asc&limit=500',
      ),
      this.db.get<Array<{ id: string; key: string; name: string; description: string | null }>>(
        'permissions', token, '?select=id,key,name,description&order=key.asc&limit=1000',
      ),
      this.db.get<Array<{ role_id: string; permission_id: string }>>(
        'role_permissions', token, '?select=role_id,permission_id&limit=5000',
      ),
    ]);
    const permissionIdsByRole = new Map<string, Set<string>>();
    for (const assignment of rolePermissions) {
      const assigned = permissionIdsByRole.get(assignment.role_id) ?? new Set<string>();
      assigned.add(assignment.permission_id);
      permissionIdsByRole.set(assignment.role_id, assigned);
    }
    return {
      generated_at: new Date().toISOString(),
      roles: roles.map((role) => ({
        ...role,
        permissions: permissions.filter((permission) => permissionIdsByRole.get(role.id)?.has(permission.id)),
      })),
      permissions,
      assignment_count: rolePermissions.length,
      management_mode: 'global_admin_transactional',
    };
  }

  async setRolePermission(token: string, roleId: string, permissionId: string, enabled: boolean) {
    await this.authorize(token);
    return this.db.rpc<Record<string, unknown>>('set_global_role_permission', token, {
      p_role_id: roleId,
      p_permission_id: permissionId,
      p_enabled: enabled,
    });
  }

  async organizations(token: string) {
    await this.authorize(token);
    return this.db.get<Array<Record<string, unknown>>>(
      'organizations',
      token,
      '?select=id,name,slug,organization_type,parent_id,is_active,created_at,archived_at&order=created_at.desc&limit=200',
    );
  }

  async activity(token: string, limit?: string) {
    await this.authorize(token);
    const size = this.limit(limit, 50, 200);
    return this.db.get<AuditRow[]>(
      'audit_logs',
      token,
      '?select=id,actor_user_id,action,resource_type,resource_id,metadata,created_at&order=created_at.desc&limit=' + size,
    );
  }
}
