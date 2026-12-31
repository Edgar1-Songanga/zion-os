import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { IdentityService } from './identity.service';
import { SupabaseRestClient } from '../../common/supabase/supabase-rest.client';
import { env } from '../../config/env';

type ProfilePrivacy = {
  profile_visibility: 'public' | 'friends' | 'friends_of_friends' | 'private';
  bio_visibility: 'public' | 'friends' | 'friends_of_friends' | 'private';
  country_visibility: 'public' | 'friends' | 'friends_of_friends' | 'private';
  timezone_visibility: 'public' | 'friends' | 'friends_of_friends' | 'private';
  message_policy: 'everyone' | 'followers' | 'following' | 'none';
  call_policy: 'everyone' | 'followers' | 'following' | 'none';
  group_invite_policy: 'everyone' | 'followers' | 'following' | 'none';
  follow_policy: 'auto' | 'none';
};
const DEFAULT_PRIVACY: ProfilePrivacy = {
  profile_visibility: 'friends', bio_visibility: 'friends', country_visibility: 'friends', timezone_visibility: 'private',
  message_policy: 'everyone', call_policy: 'everyone', group_invite_policy: 'everyone', follow_policy: 'auto',
};

type Profile = {
  id: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  cover_path: string | null;
  bio: string | null;
  country_code: string | null;
  locale: string;
  timezone: string;
  privacy: ProfilePrivacy;
};

type ProfileResponse = Profile & { cover_url: string | null; verification_status: string | null; is_founder: boolean };
type IdentityStatus = { verification_status: string; is_founder: boolean };

const PROFILE_FIELDS = [
  'display_name', 'first_name', 'last_name', 'avatar_url', 'cover_path', 'bio',
  'country_code', 'locale', 'timezone', 'privacy',
] as const;

@Injectable()
export class ProfileService {
  private readonly db = new SupabaseRestClient();

  constructor(private readonly identity: IdentityService) {}

  private async toResponse(profile: Profile, accessToken: string, verifiedCoverUrl?: string): Promise<ProfileResponse> {
    const [identityRows, coverResult] = await Promise.all([
      this.db.get<IdentityStatus[]>(
        'account_identity_status', accessToken,
        `?select=verification_status,is_founder&user_id=eq.${profile.id}&limit=1`,
      ).catch(() => [] as IdentityStatus[]),
      (async () => {
        const coverPath = profile.cover_path;
        if (!coverPath) return null;
        if (!this.validCoverPath(coverPath, profile.id)) {
          throw new UnauthorizedException('The stored profile cover path is invalid.');
        }
        return verifiedCoverUrl ?? this.db.createSignedStorageUrl('resa-profile-covers', coverPath, accessToken, 300);
      })(),
    ]);
    return {
      ...profile,
      cover_url: coverResult,
      verification_status: identityRows[0]?.verification_status ?? null,
      is_founder: identityRows[0]?.is_founder === true,
    };
  }

  private validCoverPath(value: unknown, userId: string): value is string {
    if (typeof value !== 'string' || value.length > 240 || value.includes('..') || value.includes('\\')) return false;
    const parts = value.split('/');
    if (parts.length !== 2 || parts[0].toLowerCase() !== userId.toLowerCase()) return false;
    return /^cover-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-[0-9]{13}\.(?:jpg|jpeg|png|webp)$/i.test(parts[1]);
  }

  private validAvatarUrl(value: unknown, userId: string): value is string {
    if (typeof value !== 'string' || value.length > 2048) return false;
    try {
      const base = new URL(env.supabaseUrl);
      const avatar = new URL(value);
      if (avatar.protocol !== 'https:' || avatar.origin !== base.origin) return false;
      if (avatar.username || avatar.password || avatar.search || avatar.hash) return false;
      const prefix = `/storage/v1/object/public/resa-media/${userId}/`;
      if (!avatar.pathname.startsWith(prefix)) return false;
      const filename = avatar.pathname.slice(prefix.length);
      return /^avatar-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(?:jpg|jpeg|png|webp|gif)$/i.test(filename);
    } catch {
      return false;
    }
  }

  async getOrCreate(accessToken: string): Promise<ProfileResponse> {
    const user = await this.identity.getCurrentUser(accessToken);
    const rows = await this.db.get<Profile[]>(
      'profiles', accessToken,
      `?select=id,display_name,first_name,last_name,avatar_url,cover_path,bio,country_code,locale,timezone,privacy&id=eq.${user.id}&limit=1`,
    );
    if (rows[0]) return this.toResponse(rows[0], accessToken);
    const created = await this.db.post<Profile[]>(
      'profiles', accessToken, { id: user.id, display_name: user.email ?? null, privacy: DEFAULT_PRIVACY },
    );
    if (!created[0]) throw new UnauthorizedException('Unable to initialize profile');
    created[0].privacy = { ...DEFAULT_PRIVACY, ...(created[0].privacy ?? {}) };
    return this.toResponse(created[0], accessToken);
  }

  async getAccessContext(accessToken: string) {
    const user = await this.identity.getCurrentUser(accessToken);
    const memberships = await this.db.get<Array<{id:string;organization_id:string;role_id:string;status:string}>>(
      'organization_memberships', accessToken,
      `?select=id,organization_id,role_id,status&user_id=eq.${user.id}&status=eq.ACTIVE&order=created_at.asc`,
    );
    if (!memberships.length) return { user_id: user.id, memberships: [] };
    const roleIds = [...new Set(memberships.map((item) => item.role_id))];
    const organizationIds = [...new Set(memberships.map((item) => item.organization_id))];
    const [roles, organizations, unitMemberships] = await Promise.all([
      this.db.get<Array<{id:string;key:string;name:string}>>('roles', accessToken, `?select=id,key,name&id=in.(${roleIds.join(',')})`),
      this.db.get<Array<{id:string;name:string;organization_type:string;parent_id:string|null}>>('organizations', accessToken, `?select=id,name,organization_type,parent_id&id=in.(${organizationIds.join(',')})`),
      this.db.get<Array<{membership_id:string;unit_id:string}>>('unit_memberships', accessToken, `?select=membership_id,unit_id&membership_id=in.(${memberships.map((item)=>item.id).join(',')})`),
    ]);
    const unitIds = [...new Set(unitMemberships.map((item)=>item.unit_id))];
    const units = unitIds.length ? await this.db.get<Array<{id:string;name:string;unit_type:string;organization_id:string}>>(
      'organization_units', accessToken, `?select=id,name,unit_type,organization_id&id=in.(${unitIds.join(',')})`,
    ) : [];
    const roleById = new Map(roles.map((item)=>[item.id,item]));
    const organizationById = new Map(organizations.map((item)=>[item.id,item]));
    const unitsByMembership = new Map<string,Array<{id:string;name:string;unit_type:string}>>();
    for (const assignment of unitMemberships) {
      const unit = units.find((item)=>item.id===assignment.unit_id);
      if (!unit) continue;
      const assigned = unitsByMembership.get(assignment.membership_id) ?? [];
      assigned.push({id:unit.id,name:unit.name,unit_type:unit.unit_type});
      unitsByMembership.set(assignment.membership_id,assigned);
    }
    return { user_id:user.id, memberships:memberships.map((membership)=>({
      id:membership.id,status:membership.status,role:roleById.get(membership.role_id)??null,
      organization:organizationById.get(membership.organization_id)??null,units:unitsByMembership.get(membership.id)??[],
    }))};
  }

  async update(accessToken: string, input: Partial<Omit<Profile, 'id'>>): Promise<ProfileResponse | null> {
    const user = await this.identity.getCurrentUser(accessToken);
    const updates = Object.fromEntries(
      PROFILE_FIELDS.filter((field)=>Object.prototype.hasOwnProperty.call(input,field)).map((field)=>[field,input[field]]),
    ) as Partial<Omit<Profile,'id'>>;
    if ('privacy' in updates && updates.privacy) {
      const privacy = updates.privacy as Partial<ProfilePrivacy>;
      const visibilityValues = ['public','friends','friends_of_friends','private'];
      for (const field of ['profile_visibility','bio_visibility','country_visibility','timezone_visibility'] as const) {
        if (privacy[field] !== undefined && !visibilityValues.includes(privacy[field])) {
          throw new UnauthorizedException(`Invalid privacy value for ${field}`);
        }
      }
      const contactPolicies = ['everyone','followers','following','none'];
      for (const field of ['message_policy','call_policy','group_invite_policy'] as const) {
        if (privacy[field] !== undefined && !contactPolicies.includes(privacy[field])) {
          throw new UnauthorizedException(`Invalid privacy value for ${field}`);
        }
      }
      if (privacy.follow_policy !== undefined && !['auto','none'].includes(privacy.follow_policy)) {
        throw new UnauthorizedException('Invalid privacy value for follow_policy');
      }
      updates.privacy = { ...DEFAULT_PRIVACY, ...privacy };
    }
    if ('avatar_url' in updates && updates.avatar_url !== null && !this.validAvatarUrl(updates.avatar_url, user.id)) {
      throw new BadRequestException('avatar_url must reference an image in the authenticated user storage namespace.');
    }
    let verifiedCoverUrl: string | undefined;
    if ('cover_path' in updates && updates.cover_path !== null) {
      if (!this.validCoverPath(updates.cover_path, user.id)) {
        throw new BadRequestException('cover_path must reference an image owned by the authenticated user.');
      }
      // Confirm the object exists and is readable under the caller's Storage RLS before persisting its path.
      verifiedCoverUrl = await this.db.createSignedStorageUrl('resa-profile-covers', updates.cover_path, accessToken, 300);
    }
    if ('country_code' in updates && updates.country_code) {
      updates.country_code = updates.country_code.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(updates.country_code)) throw new UnauthorizedException('country_code must be a valid ISO alpha-2 code');
    }
    for (const field of ['display_name','first_name','last_name','bio'] as const) {
      const value = updates[field];
      if (typeof value === 'string' && value.length > (field==='bio'?500:120)) {
        throw new UnauthorizedException(`${field} exceeds the maximum allowed length`);
      }
    }
    const rows = await this.db.patch<Profile[]>('profiles',accessToken,updates,`?id=eq.${user.id}`);
    return rows[0] ? this.toResponse(rows[0], accessToken, verifiedCoverUrl) : null;
  }
}
