import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { IdentityService } from '../../identity/application/identity.service';
import { SupabaseRestClient } from '../../common/supabase/supabase-rest.client';

const STATUSES = ['ACTIVE', 'TRANSFERRED', 'DECEASED', 'DISMISSED', 'INACTIVE', 'REMOVED'] as const;
const ARCHIVE_STATUSES = ['DECEASED', 'REMOVED'] as const;
const GENDERS = ['FEMALE', 'MALE', 'UNSPECIFIED'] as const;

type MemberRecord = {
  id: string;
  organization_id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  gender: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  baptism_date: string | null;
  membership_status: string;
  joined_on: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  row_version?: number;
};

type IdentityCandidateSearchInput = {
  first_name: string;
  last_name: string;
  birth_date: string;
  gender?: string | null;
};

type MemberInput = {
  member_number?: string | null;
  first_name?: string;
  last_name?: string;
  birth_date?: string | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  baptism_date?: string | null;
  membership_status?: string;
  joined_on?: string | null;
  notes?: string | null;
};

@Injectable()
export class ChurchMembersService {
  private readonly db = new SupabaseRestClient();

  constructor(private readonly identity: IdentityService) {}

  async list(accessToken: string, organizationId: string) {
    this.assertUuid(organizationId, 'organizationId');
    await this.identity.getCurrentUser(accessToken);
    return this.getMemberRowsWithOptionalVersion(
      accessToken,
      `?select=id,organization_id,member_number,first_name,last_name,birth_date,gender,phone,email,address,baptism_date,membership_status,joined_on,notes,created_at,updated_at,row_version&organization_id=eq.${organizationId}&order=last_name.asc,first_name.asc&limit=100`,
      `?select=id,organization_id,member_number,first_name,last_name,birth_date,gender,phone,email,address,baptism_date,membership_status,joined_on,notes,created_at,updated_at&organization_id=eq.${organizationId}&order=last_name.asc,first_name.asc&limit=100`,
    );
  }

  async findIdentityCandidates(accessToken: string, organizationId: string, input: IdentityCandidateSearchInput) {
    this.assertUuid(organizationId, 'organizationId');
    await this.identity.getCurrentUser(accessToken);
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('A valid identity candidate search object is required.');
    }
    const firstName = typeof input.first_name === 'string' ? input.first_name.trim() : '';
    const lastName = typeof input.last_name === 'string' ? input.last_name.trim() : '';
    if (!firstName || firstName.length > 120 || !lastName || lastName.length > 160) {
      throw new BadRequestException('Valid first_name and last_name are required.');
    }
    if (typeof input.birth_date !== 'string' || !this.isValidDate(input.birth_date)) {
      throw new BadRequestException('birth_date must be a valid date in YYYY-MM-DD format.');
    }
    if (input.gender !== undefined && input.gender !== null
      && !(GENDERS as readonly string[]).includes(input.gender)) {
      throw new BadRequestException('gender is not supported.');
    }
    return this.db.rpc<Array<{
      candidate_member_record_id: string;
      candidate_organization_id: string;
      candidate_organization_name: string;
      candidate_member_number: string | null;
      first_name: string;
      last_name: string;
      birth_date: string;
      gender: string | null;
      membership_status: string;
      match_basis: 'EXACT_NAME_AND_BIRTH_DATE';
    }>>('find_zion_member_identity_candidates', accessToken, {
      p_organization_id: organizationId,
      p_first_name: firstName,
      p_last_name: lastName,
      p_birth_date: input.birth_date,
      p_gender: input.gender ?? null,
    });
  }

  async create(accessToken: string, organizationId: string, input: MemberInput) {
    this.assertUuid(organizationId, 'organizationId');
    const user = await this.identity.getCurrentUser(accessToken);
    const values = this.normalize(input, true);
    this.requireBirthDateForNewMember(values.birth_date);
    if (typeof values.birth_date === 'string') {
      const candidates = await this.findIdentityCandidates(accessToken, organizationId, {
        first_name: String(values.first_name ?? ''),
        last_name: String(values.last_name ?? ''),
        birth_date: values.birth_date,
        gender: typeof values.gender === 'string' ? values.gender : null,
      });
      if (candidates.length > 0) {
        throw new ConflictException('Possible existing member records were found. Review identity candidates before creating another record.');
      }
    }
    if (!values.first_name || !values.last_name) {
      throw new BadRequestException('first_name and last_name are required.');
    }
    const created = await this.db.post<MemberRecord[]>(
      'church_member_records',
      accessToken,
      {
        organization_id: organizationId,
        ...values,
        created_by: user.id,
        updated_by: user.id,
      },
    );
    if (!created[0]) throw new BadRequestException('The member record was not created.');
    return created[0];
  }

  async syncOffline(
    accessToken: string,
    organizationId: string,
    operationId: string,
    entityId: string,
    action: 'create' | 'update',
    expectedVersion: number | null,
    input: MemberInput,
  ) {
    this.assertUuid(organizationId, 'organizationId');
    this.assertUuid(operationId, 'operationId');
    this.assertUuid(entityId, 'entityId');
    await this.identity.getCurrentUser(accessToken);
    const values = this.normalize(input, action === 'create');
    if (action === 'create' && (!values.first_name || !values.last_name)) {
      throw new BadRequestException('first_name and last_name are required.');
    }
    if (action === 'create') this.requireBirthDateForNewMember(values.birth_date);
    if (action === 'create' && typeof values.birth_date === 'string') {
      const candidates = await this.findIdentityCandidates(accessToken, organizationId, {
        first_name: String(values.first_name ?? ''),
        last_name: String(values.last_name ?? ''),
        birth_date: values.birth_date,
        gender: typeof values.gender === 'string' ? values.gender : null,
      });
      if (candidates.length > 0) {
        throw new ConflictException({
          code: 'ZION_IDENTITY_CANDIDATE_REVIEW_REQUIRED',
          message: 'Possible existing member records were found. Review identity candidates before synchronizing this member.',
          candidates,
        });
      }
    }
    if (action === 'update' && (!Number.isSafeInteger(expectedVersion) || (expectedVersion ?? 0) < 1)) {
      throw new BadRequestException('A valid expectedVersion is required for offline updates.');
    }
    if (action === 'create' && expectedVersion !== null) {
      throw new BadRequestException('Create operations cannot include expectedVersion.');
    }

    const result = await this.db.rpc<Record<string, unknown>>(
      'sync_church_member_offline',
      accessToken,
      {
        p_operation_id: operationId,
        p_organization_id: organizationId,
        p_entity_id: entityId,
        p_action: action,
        p_expected_version: expectedVersion,
        p_payload: values,
      },
    );
    if (result && result.sync_conflict === true) {
      throw new ConflictException({
        message: 'Este registo foi alterado noutro dispositivo. Revê a versão actual antes de sincronizar.',
        current: result.current ?? null,
      });
    }
    return result;
  }

  async update(accessToken: string, organizationId: string, memberId: string, input: MemberInput) {
    this.assertUuid(organizationId, 'organizationId');
    this.assertUuid(memberId, 'memberId');
    const user = await this.identity.getCurrentUser(accessToken);
    const values = this.normalize(input, false);
    if (Object.keys(values).length === 0) {
      throw new BadRequestException('Provide at least one supported field to update.');
    }
    const updated = await this.db.patch<MemberRecord[]>(
      'church_member_records',
      accessToken,
      { ...values, updated_by: user.id },
      `?id=eq.${memberId}&organization_id=eq.${organizationId}`,
    );
    if (!updated[0]) throw new NotFoundException('Member record not found or not accessible.');
    return updated[0];
  }

  async listByStatus(accessToken: string, status: string, offset = 0, limit = 100, search = '') {
    await this.identity.getCurrentUser(accessToken);
    if (!(ARCHIVE_STATUSES as readonly string[]).includes(status)) {
      throw new BadRequestException('Only DECEASED or REMOVED records can be listed globally.');
    }
    if (!Number.isSafeInteger(offset) || offset < 0) {
      throw new BadRequestException('Archive offset must be a non-negative integer.');
    }
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new BadRequestException('Archive page size must be between 1 and 100.');
    }

    if (typeof search !== 'string' || search.length > 120) {
      throw new BadRequestException('Archive search must contain at most 120 characters.');
    }
    const normalizedSearch = search.trim();
    const escapedSearch = this.escapePostgrestSearch(normalizedSearch);
    const searchFilter = normalizedSearch
      ? `&or=${encodeURIComponent(`(member_number.ilike."*${escapedSearch}*",first_name.ilike."*${escapedSearch}*",last_name.ilike."*${escapedSearch}*")`)}`
      : '';
    const rows = await this.getMemberRowsWithOptionalVersion(
      accessToken,
      `?select=id,organization_id,member_number,first_name,last_name,birth_date,gender,membership_status,joined_on,updated_at,row_version&membership_status=eq.${status}${searchFilter}&order=last_name.asc,first_name.asc,id.asc&limit=${limit + 1}&offset=${offset}`,
      `?select=id,organization_id,member_number,first_name,last_name,birth_date,gender,membership_status,joined_on,updated_at&membership_status=eq.${status}${searchFilter}&order=last_name.asc,first_name.asc,id.asc&limit=${limit + 1}&offset=${offset}`,
    );
    const items = rows.slice(0, limit);
    return {
      items,
      hasMore: rows.length > limit,
      nextOffset: offset + items.length,
    };
  }

  async remove(accessToken: string, organizationId: string, memberId: string) {
    this.assertUuid(organizationId, 'organizationId');
    this.assertUuid(memberId, 'memberId');
    const user = await this.identity.getCurrentUser(accessToken);
    const updated = await this.db.patch<MemberRecord[]>(
      'church_member_records',
      accessToken,
      { membership_status: 'REMOVED', updated_by: user.id },
      `?id=eq.${memberId}&organization_id=eq.${organizationId}`,
    );
    if (!updated[0]) throw new NotFoundException('Member record not found or not accessible.');
    return updated[0];
  }

  async statusHistory(accessToken: string, organizationId: string, memberId: string) {
    this.assertUuid(organizationId, 'organizationId');
    this.assertUuid(memberId, 'memberId');
    await this.identity.getCurrentUser(accessToken);
    return this.db.get(
      'church_member_status_history',
      accessToken,
      `?select=id,organization_id,member_record_id,previous_status,new_status,note,changed_by,changed_at&organization_id=eq.${organizationId}&member_record_id=eq.${memberId}&order=changed_at.desc&limit=100`,
    );
  }

  private async getMemberRowsWithOptionalVersion(
    accessToken: string,
    versionedQuery: string,
    compatibleQuery: string,
  ): Promise<MemberRecord[]> {
    try {
      return await this.db.get<MemberRecord[]>('church_member_records', accessToken, versionedQuery);
    } catch (error) {
      // Keep Secretariat online reads compatible with databases awaiting the
      // row_version migration. Once installed, the primary query also enables
      // optimistic concurrency and offline updates without a second code release.
      if (
        !(error instanceof ServiceUnavailableException)
        || error.message !== 'A estrutura da base de dados precisa de ser sincronizada com a versão atual do ZION OS.'
      ) {
        throw error;
      }
      return this.db.get<MemberRecord[]>('church_member_records', accessToken, compatibleQuery);
    }
  }

  private normalize(input: MemberInput, creating: boolean): Record<string, unknown> {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new BadRequestException('A valid member object is required.');
    }
    const result: Record<string, unknown> = {};
    const textFields = ['first_name', 'last_name', 'member_number', 'phone', 'email', 'address', 'notes'] as const;
    const limits: Record<(typeof textFields)[number], number> = {
      first_name: 120, last_name: 160, member_number: 80, phone: 40, email: 254, address: 500, notes: 4000,
    };

    for (const field of textFields) {
      const value = input[field];
      if (value === undefined) continue;
      if (value === null && field !== 'first_name' && field !== 'last_name') {
        result[field] = null;
        continue;
      }
      if (typeof value !== 'string') throw new BadRequestException(`${field} must be text.`);
      const normalized = value.trim();
      if (normalized.length > limits[field] || ((field === 'first_name' || field === 'last_name') && normalized.length === 0)) {
        throw new BadRequestException(`${field} is empty or exceeds its allowed length.`);
      }
      result[field] = normalized || null;
    }

    for (const field of ['birth_date', 'baptism_date', 'joined_on'] as const) {
      const value = input[field];
      if (value === undefined) continue;
      if (value === null || value === '') {
        result[field] = null;
        continue;
      }
      if (typeof value !== 'string' || !this.isValidDate(value)) {
        throw new BadRequestException(`${field} must be a valid date in YYYY-MM-DD format.`);
      }
      result[field] = value;
    }

    if (input.gender !== undefined) {
      if (input.gender !== null && !(GENDERS as readonly string[]).includes(input.gender)) {
        throw new BadRequestException('gender is not supported.');
      }
      result.gender = input.gender;
    }
    if (input.membership_status !== undefined) {
      if (input.membership_status === 'REMOVED') {
        throw new BadRequestException('Use the member removal workflow to set REMOVED status.');
      }
      if (!(STATUSES as readonly string[]).includes(input.membership_status)) {
        throw new BadRequestException('membership_status is not supported.');
      }
      result.membership_status = input.membership_status;
    } else if (creating) {
      result.membership_status = 'ACTIVE';
    }

    if (creating) {
      for (const field of ['first_name', 'last_name'] as const) {
        if (typeof result[field] !== 'string') throw new BadRequestException(`${field} is required.`);
      }
    }
    return result;
  }

  private requireBirthDateForNewMember(value: unknown): asserts value is string {
    if (typeof value !== 'string' || !this.isValidDate(value)) {
      throw new BadRequestException('birth_date is required for new member records and must use YYYY-MM-DD.');
    }
    const today = new Date();
    const todayIso = [
      today.getUTCFullYear(),
      String(today.getUTCMonth() + 1).padStart(2, '0'),
      String(today.getUTCDate()).padStart(2, '0'),
    ].join('-');
    if (value > todayIso) {
      throw new BadRequestException('birth_date cannot be in the future.');
    }
  }

  private escapePostgrestSearch(value: string): string {
    return value.replace(/([\\"%_*])/g, '\\$1');
  }

  private isValidDate(value: string): boolean {
    if (value.length !== 10 || value[4] !== '-' || value[7] !== '-') return false;
    const digits = value.slice(0, 4) + value.slice(5, 7) + value.slice(8, 10);
    if ([...digits].some((character) => character < '0' || character > '9')) return false;
    const [year, month, day] = [Number(digits.slice(0, 4)), Number(digits.slice(4, 6)), Number(digits.slice(6, 8))];
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
  }

  private assertUuid(value: string, field: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      throw new BadRequestException(`${field} must be a valid UUID.`);
    }
  }
}
