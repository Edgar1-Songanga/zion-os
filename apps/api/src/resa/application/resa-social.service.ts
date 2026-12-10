import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { IdentityService } from '../../identity/application/identity.service';
import { SupabaseRestClient } from '../../common/supabase/supabase-rest.client';
import { ResaRecommendationService } from './recommendation.service';
import { ResaMediaModerationService } from './resa-media-moderation.service';

@Injectable()
export class ResaSocialService {
  private readonly db = new SupabaseRestClient();
  constructor(private readonly identity: IdentityService, private readonly recommendations: ResaRecommendationService, private readonly mediaModeration: ResaMediaModerationService) {}
  private async actor(token: string) { return this.identity.getCurrentUser(token); }
  private async mutedAuthorIds(token: string, userId: string): Promise<string[]> {
    const rows = await this.db.get<any[]>(
      'resa_user_mutes',
      token,
      `?select=muted_id&muter_id=eq.${encodeURIComponent(userId)}&order=created_at.desc&limit=1000`,
    );
    return [...new Set(rows.map((row) => row.muted_id).filter(Boolean))];
  }
  private mutedAuthorFilter(ids: string[]): string {
    return ids.length ? `&author_id=not.in.(${ids.join(',')})` : '';
  }
  private clean(value: unknown, field: string, max = 10000) {
    if (typeof value !== 'string' || !value.trim()) throw new BadRequestException(`${field} is required`);
    const v = value.trim(); if (v.length > max) throw new BadRequestException(`${field} is too long`); return v;
  }
  async contentMediaUrl(token: string, contentId: string) {
    await this.actor(token);
    const rows = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=id,author_id,media_type,media_url,media_path&id=eq.${encodeURIComponent(contentId)}&limit=1`,
    );
    const content = rows[0];
    if (!content || !content.media_type) throw new NotFoundException('Media not found or not accessible');
    if (typeof content.media_url === 'string' && content.media_url.trim()) {
      return { url: content.media_url, expires_in: null, private: false };
    }
    const path = typeof content.media_path === 'string' ? content.media_path : '';
    if (!path || path.startsWith('/') || path.includes('..') || path.includes('\\')
      || !path.startsWith(`${content.author_id}/`)) {
      throw new NotFoundException('Private media not found or not accessible');
    }
    const expiresIn = 300;
    const url = await this.db.createSignedStorageUrl('resa-content-private', path, token, expiresIn);
    return { url, expires_in: expiresIn, private: true };
  }

  async contentMediaUrls(token: string, contentIds: unknown) {
    await this.actor(token);
    if (!Array.isArray(contentIds) || contentIds.length > 50) {
      throw new BadRequestException('content_ids must be an array with at most 50 IDs');
    }
    const ids = [...new Set(contentIds)];
    if (ids.some((id) => typeof id !== 'string'
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) {
      throw new BadRequestException('content_ids contains an invalid ID');
    }
    if (!ids.length) return { items: [] };
    const rows = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=id,author_id,media_type,media_url,media_path&id=in.(${ids.join(',')})&limit=50`,
    );
    const items = await Promise.all(rows.filter((row) => row.media_type).map(async (content) => {
      if (typeof content.media_url === 'string' && content.media_url.trim()) {
        return { content_id: content.id, url: content.media_url, expires_in: null, private: false };
      }
      const path = typeof content.media_path === 'string' ? content.media_path : '';
      if (!path || path.startsWith('/') || path.includes('..') || path.includes(String.fromCharCode(92))
        || !path.startsWith(`${content.author_id}/`)) {
        return null;
      }
      const expiresIn = 300;
      const url = await this.db.createSignedStorageUrl('resa-content-private', path, token, expiresIn);
      return { content_id: content.id, url, expires_in: expiresIn, private: true };
    }));
    return { items: items.filter(Boolean) };
  }

  async listContent(token: string, limit = 30, before?: string) {
    await this.actor(token); const size = Math.min(Math.max(Number(limit) || 30, 1), 100);
    const filter = before ? `&created_at=lt.${encodeURIComponent(before)}` : '';
    return this.db.get('resa_contents', token, `?select=*&moderation_status=eq.active&order=created_at.desc&limit=${size}${filter}`);
  }
  async getContentById(token: string, contentId: string) {
    const actor = await this.actor(token);
    const rows = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=*&id=eq.${encodeURIComponent(contentId)}&moderation_status=eq.active&limit=1`,
    );
    const content = rows[0];
    if (!content) throw new NotFoundException('RESA publication not found');

    // A direct-link request must return the same essential author and
    // engagement metadata as a normal feed card, without bypassing RLS.
    const [profiles, engagements, saves, reactions, shares] = await Promise.all([
      this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: [content.author_id] }),
      this.db.rpc<any[]>('resa_content_engagement_counts', token, { p_content_ids: [content.id] }),
      this.db.get<any[]>('resa_saves', token, `?select=content_id&user_id=eq.${actor.id}&content_id=eq.${content.id}&limit=1`),
      this.db.get<any[]>('resa_reactions', token, `?select=content_id&user_id=eq.${actor.id}&content_id=eq.${content.id}&limit=1`),
      this.db.get<any[]>('resa_shares', token, `?select=content_id&user_id=eq.${actor.id}&share_type=eq.repost&content_id=eq.${content.id}&limit=1`),
    ]);
    const profile = profiles[0];
    const counts = engagements[0];
    return {
      ...content,
      author_display_name: profile?.display_name?.trim()
        || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
        || 'Membro RESA',
      author_avatar_url: profile?.avatar_url ?? null,
      reaction_count: Number(counts?.reaction_count ?? 0),
      comment_count: Number(counts?.comment_count ?? 0),
      share_count: Number(counts?.share_count ?? 0),
      viewer_saved: saves.length > 0,
      viewer_reacted: reactions.length > 0,
      viewer_reposted: shares.length > 0,
    };
  }

  async feed(token: string, limit = 30, mode: 'for_you' | 'following' | 'latest' = 'for_you', before?: string) {
    const actor = await this.actor(token);
    const size = Math.min(Math.max(Number(limit) || 30, 1), 100);
    let cursorFilter = '';
    if (before) {
      const separator = before.indexOf('|');
      const createdAt = separator >= 0 ? before.slice(0, separator) : '';
      const itemId = separator >= 0 ? before.slice(separator + 1) : '';
      if (!Number.isFinite(Date.parse(createdAt)) || createdAt.length < 20 || createdAt[4] !== '-' || createdAt[7] !== '-' || createdAt[10] !== 'T'
        || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(itemId)) {
        throw new BadRequestException('Invalid feed cursor');
      }
      cursorFilter = `&or=(created_at.lt.${encodeURIComponent(createdAt)},and(created_at.eq.${encodeURIComponent(createdAt)},id.lt.${itemId}))`;
    }

    const [followingRows, muteRows, blockRows] = await Promise.all([
      mode === 'following'
        ? this.db.get<any[]>('resa_follows', token, `?select=followed_id&follower_id=eq.${actor.id}&order=created_at.desc&limit=1000`)
        : Promise.resolve(null),
      this.db.get<any[]>('resa_user_mutes', token, `?select=muted_id&muter_id=eq.${actor.id}&limit=1000`),
      this.db.get<any[]>('resa_user_blocks', token, `?select=blocked_id&blocker_id=eq.${actor.id}&limit=1000`),
    ]);
    const mutedIds = [...new Set(muteRows.map((row) => row.muted_id).filter(Boolean))];
    const blockedIds = [...new Set(blockRows.map((row) => row.blocked_id).filter(Boolean))];
    const excludedIds = [...new Set([...mutedIds, ...blockedIds])];
    const mutedSet = new Set(excludedIds);
    const followedIds = followingRows
      ? [...new Set([actor.id, ...followingRows.map((row) => row.followed_id).filter(Boolean)])]
        .filter((id) => !mutedSet.has(id))
      : [];
    const authorFilter = mode === 'following'
      ? `&author_id=in.(${followedIds.join(',')})`
      : excludedIds.length ? `&author_id=not.in.(${excludedIds.join(',')})` : '';
    const shareAuthorFilter = mode === 'following'
      ? `&user_id=in.(${followedIds.join(',')})`
      : excludedIds.length ? `&user_id=not.in.(${excludedIds.join(',')})` : '';


    // Original publications and repost events are independent feed entries.
    // Both streams use the same (created_at,id) cursor, so pagination remains
    // chronological and does not collapse two reposts of the same publication.
    const contentQuery = `?select=id,author_id,type,title,body,visibility,language,created_at,edited_at,media_type,media_url,organization_id,ministry_id,scripture_references,quoted_content_id,community_id&moderation_status=eq.active&type=neq.story&visibility=in.(public,followers,community,organization)${authorFilter}&order=created_at.desc,id.desc&limit=${size + 1}${cursorFilter}`;
    const shareQuery = `?select=id,content_id,user_id,created_at&share_type=eq.repost${shareAuthorFilter}&order=created_at.desc,id.desc&limit=${size + 1}${cursorFilter}`;
    const institutionalCursorFilter = cursorFilter.replaceAll('created_at', 'published_at');
    const institutionalQuery = `?select=id,source_type,source_id,organization_id,organization_name,organization_type,ministry_id,ministry_name,title,body,starts_at,ends_at,location,meeting_day,meeting_time,room_label,activity_type,status,published_at&is_active=eq.true&order=published_at.desc,id.desc&limit=${size + 1}${institutionalCursorFilter}`;
    const [contentRows, shareRows, institutionalRows] = await Promise.all([
      this.db.get<any[]>('resa_contents', token, contentQuery),
      this.db.get<any[]>('resa_shares', token, shareQuery),
      mode === 'following'
        ? Promise.resolve([])
        : this.db.get<any[]>('resa_institutional_publications', token, institutionalQuery),
    ]);

    const sharedContentIds = [...new Set(shareRows.map((row) => row.content_id).filter(Boolean))];
    const sharedContents = sharedContentIds.length
      ? await this.db.get<any[]>('resa_contents', token,
        `?select=id,author_id,type,title,body,visibility,language,created_at,media_type,media_url,organization_id,ministry_id,scripture_references,quoted_content_id,community_id&moderation_status=eq.active&type=neq.story&id=in.(${sharedContentIds.join(',')})`)
      : [];
    const sourceById = new Map(sharedContents.map((item) => [item.id, item]));

    const feedEntries = [
      ...contentRows.map((item) => ({
        ...item,
        feed_item_id: item.id,
        feed_item_type: 'content',
        is_repost: false,
        source_created_at: item.created_at,
        reposted_by_id: null,
      })),
      ...shareRows.flatMap((share) => {
        const source = sourceById.get(share.content_id);
        if (!source || mutedSet.has(source.author_id)) return [];
        return [{
          ...source,
          created_at: share.created_at,
          feed_item_id: share.id,
          feed_item_type: 'repost',
          is_repost: true,
          source_created_at: source.created_at,
          reposted_by_id: share.user_id,
        }];
      }),
      ...institutionalRows.map((item) => ({
        id: item.id,
        author_id: item.organization_id,
        type: item.source_type === 'SABBATH_SCHOOL_CLASS' ? 'bible_study' : 'article',
        title: item.title,
        body: item.body,
        visibility: 'public',
        language: 'pt',
        created_at: item.published_at,
        feed_item_id: item.id,
        feed_item_type: 'institutional',
        is_repost: false,
        source_created_at: item.published_at,
        reposted_by_id: null,
        is_institutional: true,
        institution_name: item.organization_name,
        institution_type: item.organization_type,
        ministry_id: item.ministry_id,
        ministry_name: item.ministry_name,
        institutional_source_type: item.source_type,
        institutional_source_id: item.source_id,
        starts_at: item.starts_at,
        ends_at: item.ends_at,
        location: item.location,
        meeting_day: item.meeting_day,
        meeting_time: item.meeting_time,
        room_label: item.room_label,
        activity_type: item.activity_type,
        institutional_status: item.status,
      })),
    ].sort((left, right) => {
      const byTime = Date.parse(right.created_at) - Date.parse(left.created_at);
      return byTime || String(right.feed_item_id).localeCompare(String(left.feed_item_id));
    });

    const hasMore = feedEntries.length > size;
    const pageEntries = feedEntries.slice(0, size);
    const lastItem = pageEntries[pageEntries.length - 1];
    const nextCursor = hasMore && lastItem ? `${lastItem.created_at}|${lastItem.feed_item_id}` : null;
    const contentIds = [...new Set(pageEntries.filter((item) => !item.is_institutional).map((item) => item.id).filter(Boolean))];
    const authorIds = [...new Set(pageEntries.filter((item) => !item.is_institutional).flatMap((item) => [item.author_id, item.reposted_by_id]).filter(Boolean))];
    const contentFilter = contentIds.length ? `in.(${contentIds.join(',')})` : null;
    const authorFilterForLookups = authorIds.length ? `in.(${authorIds.join(',')})` : null;

    const [follows, feedback, engagements, saves, viewerReactions, viewerShares, impressions, interests, topicLinks] = await Promise.all([
      followingRows
        ? Promise.resolve(followingRows)
        : authorFilterForLookups
          ? this.db.get<any[]>('resa_follows', token, `?select=followed_id&follower_id=eq.${actor.id}&followed_id=${authorFilterForLookups}&limit=120`)
          : Promise.resolve([]),
      contentFilter
        ? this.db.get<any[]>('resa_feed_feedback', token, `?select=content_id,feedback&user_id=eq.${actor.id}&content_id=${contentFilter}&limit=120`)
        : Promise.resolve([]),
      contentFilter
        ? this.db.rpc<any[]>('resa_content_engagement_counts', token, { p_content_ids: contentIds })
        : Promise.resolve([]),
      contentFilter
        ? this.db.get<any[]>('resa_saves', token, `?select=content_id&user_id=eq.${actor.id}&content_id=${contentFilter}&limit=120`)
        : Promise.resolve([]),
      contentFilter
        ? this.db.get<any[]>('resa_reactions', token, `?select=content_id&user_id=eq.${actor.id}&content_id=${contentFilter}&limit=120`)
        : Promise.resolve([]),
      contentFilter
        ? this.db.get<any[]>('resa_shares', token, `?select=content_id&user_id=eq.${actor.id}&share_type=eq.repost&content_id=${contentFilter}&limit=120`)
        : Promise.resolve([]),
      contentFilter
        ? this.db.get<any[]>('resa_feed_impressions', token, `?select=content_id,duration_ms,view_count,completed_count&user_id=eq.${actor.id}&content_id=${contentFilter}&viewed_on=gte.${new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10)}&limit=1000`)
        : Promise.resolve([]),
      this.db.get<any[]>('resa_feed_interest_profiles', token, `?select=interest_key,interest_score,updated_at&user_id=eq.${actor.id}&updated_at=gte.${new Date(Date.now() - 180 * 86400000).toISOString()}&limit=500`),
      contentFilter
        ? this.db.get<any[]>('resa_content_topics', token, `?select=content_id,topic_id&content_id=${contentFilter}&limit=500`)
        : Promise.resolve([]),
    ]);

    const followed = new Set(follows.map((row) => row.followed_id));
    const hidden = new Map(feedback.map((row) => [row.content_id, row.feedback]));
    const hiddenAuthors = new Set(pageEntries
      .filter((item) => hidden.get(item.id) === 'hide_author')
      .map((item) => item.author_id));
    const engagementByContent = new Map(engagements.map((row) => [row.content_id, row]));
    const saved = new Set(saves.map((row) => row.content_id));
    const reacted = new Set(viewerReactions.map((row) => row.content_id));
    const reposted = new Set(viewerShares.map((row) => row.content_id));
    const memoryByContent = new Map<string, { durationMs: number; viewCount: number; completedViews: number }>();
    for (const row of impressions) {
      const current = memoryByContent.get(row.content_id) ?? { durationMs: 0, viewCount: 0, completedViews: 0 };
      current.durationMs += Number(row.duration_ms) || 0;
      current.viewCount += Number(row.view_count) || 0;
      current.completedViews += Number(row.completed_count) || 0;
      memoryByContent.set(row.content_id, current);
    }
    const interestByKey = new Map<string, number>();
    const now = Date.now();
    for (const row of interests) {
      const key = String(row.interest_key ?? '');
      if (!key.startsWith('type:') && !key.startsWith('topic:')) continue;
      const updatedAt = Date.parse(row.updated_at);
      const ageDays = Number.isFinite(updatedAt) ? Math.max(0, (now - updatedAt) / 86400000) : 180;
      const decayedScore = (Number(row.interest_score) || 0) * Math.pow(0.5, ageDays / 30);
      interestByKey.set(key, decayedScore);
    }
    const topicKeysByContent = new Map<string, string[]>();
    for (const row of topicLinks) {
      const key = `topic:${row.topic_id}`;
      const keys = topicKeysByContent.get(row.content_id) ?? [];
      keys.push(key);
      topicKeysByContent.set(row.content_id, keys);
    }
    const profiles = authorIds.length
      ? await this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: authorIds })
      : [];
    const profileById = new Map(profiles.map((profile) => [profile.id, profile]));

    const prepared = pageEntries
      .filter((item) => !hiddenAuthors.has(item.author_id) && hidden.get(item.id) !== 'report')
      .filter((item) => mode !== 'following' || (item.is_repost ? followed.has(item.reposted_by_id) : item.author_id === actor.id || followed.has(item.author_id)))
      .map((item) => {
        const authorProfile = profileById.get(item.author_id);
        const reposterProfile = item.reposted_by_id ? profileById.get(item.reposted_by_id) : null;
        const counts = engagementByContent.get(item.id);
        const memory = memoryByContent.get(item.id) ?? { durationMs: 0, viewCount: 0, completedViews: 0 };
        return {
          ...item,
          followedAuthor: item.is_institutional ? false : followed.has(item.author_id),
          author_display_name: item.is_institutional
            ? item.institution_name
            : authorProfile?.display_name?.trim()
              || [authorProfile?.first_name, authorProfile?.last_name].filter(Boolean).join(' ').trim()
              || 'Membro RESA',
          author_avatar_url: authorProfile?.avatar_url ?? null,
          reposted_by_display_name: reposterProfile?.display_name?.trim()
            || [reposterProfile?.first_name, reposterProfile?.last_name].filter(Boolean).join(' ').trim()
            || null,
          reposted_by_avatar_url: reposterProfile?.avatar_url ?? null,
          reaction_count: Number(counts?.reaction_count ?? 0),
          comment_count: Number(counts?.comment_count ?? 0),
          share_count: Number(counts?.share_count ?? 0),
          interactionCount: Number(counts?.reaction_count ?? 0)
            + Number(counts?.comment_count ?? 0) + Number(counts?.share_count ?? 0),
          saved: saved.has(item.id),
          viewer_saved: saved.has(item.id),
          viewer_reacted: reacted.has(item.id),
          viewer_reposted: reposted.has(item.id),
          feedback: hidden.get(item.id),
          contentType: item.type,
          ageHours: Math.max(0, (Date.now() - Date.parse(item.source_created_at)) / 3600000),
          viewDurationMs: memory.durationMs,
          viewCount: memory.viewCount,
          completedViews: memory.completedViews,
          topicInterestScore: Math.min(
            200,
            (interestByKey.get(`type:${String(item.type).toLowerCase()}`) ?? 0)
              + (topicKeysByContent.get(item.id) ?? [])
                .map((key) => interestByKey.get(key) ?? 0)
                .sort((a, b) => b - a)
                .slice(0, 3)
                .reduce((sum, score) => sum + score, 0) * 0.5,
          ),
          recommendationTopicKeys: topicKeysByContent.get(item.id) ?? [],
        };
      });
    const ranked = mode === 'for_you'
      ? this.recommendations.rank(prepared)
      : prepared.map((item) => ({ ...item, score: 0 }));
    return {
      items: ranked.sort((left, right) => {
        if (mode === 'for_you') return right.score - left.score;
        const byTime = Date.parse(right.created_at) - Date.parse(left.created_at);
        return byTime || String(right.feed_item_id).localeCompare(String(left.feed_item_id));
      }),
      next_cursor: nextCursor,
      has_more: hasMore,
    };
  }

  async reels(token: string, limit = 30) {
    const viewer = await this.actor(token);
    const size = Math.min(Math.max(Number(limit) || 30, 1), 50);
    const mutedIds = await this.mutedAuthorIds(token, viewer.id);
    const rows = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=id,author_id,title,body,created_at,media_url,media_type,language,visibility&moderation_status=eq.active&type=neq.story&media_type=eq.video&visibility=in.(public,followers,community,organization)${this.mutedAuthorFilter(mutedIds)}&order=created_at.desc&limit=${size}`,
    );
    const authorIds = [...new Set(rows.map((row) => row.author_id).filter(Boolean))];
    const contentIds = rows.map((row) => row.id).filter(Boolean);
    const [profiles, viewerReactions, engagements] = await Promise.all([
      authorIds.length
        ? this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: authorIds })
        : Promise.resolve([]),
      contentIds.length
        ? this.db.get<any[]>('resa_reactions', token, `?select=content_id&user_id=eq.${viewer.id}&content_id=in.(${contentIds.join(',')})&limit=50`)
        : Promise.resolve([]),
      contentIds.length
        ? this.db.rpc<any[]>('resa_content_engagement_counts', token, { p_content_ids: contentIds })
        : Promise.resolve([]),
    ]);
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    const reactedIds = new Set(viewerReactions.map((reaction) => reaction.content_id));
    const engagementByContent = new Map(engagements.map((row) => [row.content_id, row]));
    return rows.map((row) => {
      const profile = byId.get(row.author_id);
      return {
        ...row,
        viewer_reacted: reactedIds.has(row.id),
        reaction_count: Number(engagementByContent.get(row.id)?.reaction_count ?? 0),
        comment_count: Number(engagementByContent.get(row.id)?.comment_count ?? 0),
        share_count: Number(engagementByContent.get(row.id)?.share_count ?? 0),
        author_display_name: profile?.display_name?.trim()
          || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
          || 'Membro RESA',
        author_avatar_url: profile?.avatar_url ?? null,
      };
    });
  }

  async explore(token: string, query?: string, limit = 30) {
    const viewer = await this.actor(token);
    const size = Math.min(Math.max(Number(limit) || 30, 1), 100);
    const mutedIds = await this.mutedAuthorIds(token, viewer.id);
    const filter = query?.trim()
      ? `&or=(title.ilike.*${encodeURIComponent(query.trim())}*,body.ilike.*${encodeURIComponent(query.trim())}*)`
      : '';
    const institutionalMuteFilter = mutedIds.length
      ? `&organization_id=not.in.(${mutedIds.join(',')})`
      : '';

    const [contentRows, institutionalRows] = await Promise.all([
      this.db.get<any[]>(
        'resa_contents',
        token,
        `?select=*&moderation_status=eq.active&type=neq.story&visibility=in.(public,followers,community,organization)${this.mutedAuthorFilter(mutedIds)}&order=created_at.desc&limit=${size}${filter}`,
      ),
      this.db.get<any[]>(
        'resa_institutional_publications',
        token,
        `?select=id,source_type,source_id,organization_id,organization_name,organization_type,ministry_id,ministry_name,title,body,starts_at,ends_at,location,meeting_day,meeting_time,room_label,activity_type,status,published_at&is_active=eq.true${institutionalMuteFilter}&order=published_at.desc,id.desc&limit=${size}${filter}`,
      ),
    ]);

    const entries = [
      ...contentRows,
      ...institutionalRows.map((item) => ({
        id: item.id,
        author_id: item.organization_id,
        type: item.source_type === 'SABBATH_SCHOOL_CLASS' ? 'bible_study' : 'article',
        title: item.title,
        body: item.body,
        visibility: 'public',
        language: 'pt',
        created_at: item.published_at,
        feed_item_id: item.id,
        feed_item_type: 'institutional',
        is_institutional: true,
        institution_name: item.organization_name,
        institution_type: item.organization_type,
        ministry_id: item.ministry_id,
        ministry_name: item.ministry_name,
        institutional_source_type: item.source_type,
        institutional_source_id: item.source_id,
        starts_at: item.starts_at,
        ends_at: item.ends_at,
        location: item.location,
        meeting_day: item.meeting_day,
        meeting_time: item.meeting_time,
        room_label: item.room_label,
        activity_type: item.activity_type,
        institutional_status: item.status,
      })),
    ];

    return entries
      .sort((left, right) => Date.parse(right.created_at) - Date.parse(left.created_at)
        || String(right.id).localeCompare(String(left.id)))
      .slice(0, size);
  }
  async stories(token: string, limit = 30) {
    const viewer = await this.actor(token);
    const size = Math.min(Math.max(Number(limit) || 30, 1), 100);
    const mutedIds = await this.mutedAuthorIds(token, viewer.id);
    const rows = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=id,author_id,title,body,created_at,media_type,media_url,media_path,visibility,language&moderation_status=eq.active&type=eq.story&visibility=in.(public,followers,community,organization)${this.mutedAuthorFilter(mutedIds)}&created_at=gte.${encodeURIComponent(new Date(Date.now() - 86400000).toISOString())}&order=created_at.desc&limit=${size}`,
    );
    const authorIds = [...new Set(rows.map((row) => row.author_id).filter(Boolean))];
    const storyIds = rows.map((row) => row.id).filter(Boolean);
    const [profiles, reactions] = await Promise.all([
      authorIds.length
        ? this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: authorIds })
        : Promise.resolve([]),
      storyIds.length
        ? this.db.get<any[]>('resa_reactions', token, `?select=content_id&user_id=eq.${viewer.id}&content_id=in.(${storyIds.join(',')})&limit=${size}`)
        : Promise.resolve([]),
    ]);
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    const reactedIds = new Set(reactions.map((reaction) => reaction.content_id));
    return rows.map((row) => {
      const profile = byId.get(row.author_id);
      return {
        ...row,
        viewer_reacted: reactedIds.has(row.id),
        author_display_name: profile?.display_name?.trim()
          || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
          || 'Membro RESA',
        author_avatar_url: profile?.avatar_url ?? null,
      };
    });
  }
  async archivedStories(token: string, limit = 60) {
    const actor = await this.actor(token);
    const size = Math.min(Math.max(Number(limit) || 60, 1), 100);
    const cutoff = new Date(Date.now() - 86400000).toISOString();
    // The archive is private to its owner. RLS also permits owners to read
    // their own content regardless of audience visibility.
    const rows = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=id,author_id,title,body,created_at,media_type,media_url,media_path,visibility,language&type=eq.story&author_id=eq.${encodeURIComponent(actor.id)}&created_at=lt.${encodeURIComponent(cutoff)}&order=created_at.desc&limit=${size}`,
    );
    const profiles = await this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: [actor.id] });
    const profile = profiles[0];
    const displayName = profile?.display_name?.trim()
      || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
      || 'Membro RESA';
    return rows.map((row) => ({
      ...row,
      author_display_name: displayName,
      author_avatar_url: profile?.avatar_url ?? null,
    }));
  }

  async recordStoryView(token: string, storyId: string) {
    await this.actor(token);
    const recorded = await this.db.rpc<boolean>('resa_record_story_view', token, {
      p_story_id: storyId,
    });
    return { recorded: recorded === true };
  }

  async storyViews(token: string, storyId: string) {
    const actor = await this.actor(token);
    const stories = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=id,author_id,type&id=eq.${encodeURIComponent(storyId)}&type=eq.story&limit=1`,
    );
    const story = stories[0];
    if (!story) throw new NotFoundException('Story not found');
    if (story.author_id !== actor.id) return { is_author: false };

    const views = await this.db.get<any[]>(
      'resa_story_views',
      token,
      `?select=viewer_id,viewed_at&story_id=eq.${encodeURIComponent(storyId)}&order=viewed_at.desc&limit=1000`,
    );
    const viewCount = await this.db.rpc<number>('resa_story_view_count', token, {
      p_story_id: storyId,
    });
    const viewerIds = [...new Set(views.map((view) => view.viewer_id).filter(Boolean))];
    const profiles: any[] = [];
    for (let offset = 0; offset < viewerIds.length; offset += 200) {
      const batch = await this.db.rpc<any[]>('resa_profiles_for_ids', token, {
        p_user_ids: viewerIds.slice(offset, offset + 200),
      });
      profiles.push(...batch);
    }
    const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));

    return {
      is_author: true,
      view_count: Number(viewCount ?? views.length),
      viewers: views.map((view) => {
        const profile = profilesById.get(view.viewer_id);
        return {
          user_id: view.viewer_id,
          viewed_at: view.viewed_at,
          display_name: profile?.display_name?.trim()
            || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
            || 'Membro RESA',
          avatar_url: profile?.avatar_url ?? null,
        };
      }),
    };
  }

  async createContent(token: string, input: any) {
    const a = await this.actor(token); const type = this.clean(input.type, 'type', 40); const visibility = input.visibility || 'public';
    if (!['public', 'followers', 'community', 'organization', 'private'].includes(visibility)) throw new BadRequestException('Invalid visibility');
    const communityId = typeof input.community_id === 'string' && input.community_id.trim() ? input.community_id.trim() : null;
    const organizationId = typeof input.organization_id === 'string' && input.organization_id.trim() ? input.organization_id.trim() : null;
    const ministryId = typeof input.ministry_id === 'string' && input.ministry_id.trim() ? input.ministry_id.trim() : null;
    if (visibility === 'community' && !communityId) throw new BadRequestException('community_id is required for community-only content');
    if (ministryId && !organizationId) throw new BadRequestException('organization_id is required when ministry_id is provided');
    if (organizationId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(organizationId)) {
      throw new BadRequestException('organization_id is invalid');
    }
    if (ministryId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ministryId)) {
      throw new BadRequestException('ministry_id is invalid');
    }
    if (organizationId) {
      const canPublish = await this.db.rpc<boolean>('resa_can_publish_institutional_content', token, {
        p_organization_id: organizationId,
        p_ministry_id: ministryId,
      });
      if (canPublish !== true) {
        throw new ForbiddenException('Não tem autorização para publicar em nome desta organização ou ministério.');
      }
    }
    if (visibility === 'organization' && !organizationId) throw new BadRequestException('organization_id is required for organization-only content');
    const hasMedia = input.media_type !== undefined || input.media_path !== undefined || input.media_url !== undefined;
    let mediaType: 'image' | 'video' | null = null;
    let mediaPath: string | null = null;
    let moderation: ReturnType<ResaMediaModerationService['verifyApprovalToken']> | null = null;
    if (hasMedia) {
      if (input.media_url) throw new BadRequestException('Public media URLs are no longer accepted for new RESA publications.');
      if (input.media_type !== 'image' && input.media_type !== 'video') throw new BadRequestException('Invalid media type.');
      if (typeof input.media_path !== 'string' || !input.media_path.trim()) throw new BadRequestException('A private media path is required.');
      const verifiedMediaType: 'image' | 'video' = input.media_type;
      const verifiedMediaPath = input.media_path.trim();
      mediaType = verifiedMediaType;
      mediaPath = verifiedMediaPath;
      moderation = this.mediaModeration.verifyApprovalToken(input.media_moderation_token, {
        userId: a.id, mediaPath: verifiedMediaPath, mediaType: verifiedMediaType,
      });
      if (visibility !== 'public') throw new BadRequestException('Media publications currently require public visibility.');
    }
    const body = { author_id: a.id, type, title: typeof input.title === 'string' ? input.title.trim() || null : null, body: typeof input.body === 'string' ? input.body.trim() || null : null, visibility, language: typeof input.language === 'string' && input.language.trim() ? input.language.trim() : 'pt', organization_id: organizationId, community_id: communityId, ministry_id: ministryId, scripture_references: Array.isArray(input.scripture_references) ? input.scripture_references.slice(0, 50) : [], media_type: mediaType, media_url: null, media_path: mediaPath, media_moderation_status: moderation ? 'approved' : null, media_moderation_provider: moderation?.provider ?? null, media_moderation_model: moderation?.modelVersion ?? null, media_moderation_score: moderation?.confidence ?? null, media_moderation_categories: moderation?.categories ?? null, media_moderated_at: moderation ? new Date(moderation.issuedAt).toISOString() : null };
    if (!body.body && !body.title && !mediaType) throw new BadRequestException('title or body is required');
    const rows = hasMedia
      ? await this.db.postAsServiceRole<any[]>('resa_contents', body)
      : await this.db.post<any[]>('resa_contents', token, body);
    return rows[0];
  }
  async updateContent(token: string, contentId: string, input: { title?: unknown; body?: unknown }) {
    const actor = await this.actor(token);
    const id = this.clean(contentId, 'content_id', 80);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new BadRequestException('Identificador da publicação inválido.');
    }
    const owned = await this.db.get<any[]>('resa_contents', token,
      `?select=id,author_id,title,body,moderation_status&id=eq.${encodeURIComponent(id)}&author_id=eq.${encodeURIComponent(actor.id)}&limit=1`);
    if (!owned[0] || owned[0].author_id !== actor.id) throw new NotFoundException('Publicação não encontrada ou não pertence à tua conta.');
    if (owned[0].moderation_status && owned[0].moderation_status !== 'active') {
      throw new ForbiddenException('Esta publicação não pode ser editada enquanto estiver sob moderação.');
    }
    const patch: Record<string, unknown> = {};
    if (Object.prototype.hasOwnProperty.call(input, 'title')) {
      if (input.title !== null && typeof input.title !== 'string') throw new BadRequestException('Título inválido.');
      const title = typeof input.title === 'string' ? input.title.trim() : '';
      if (title.length > 180) throw new BadRequestException('O título não pode exceder 180 caracteres.');
      patch.title = title || null;
    }
    if (Object.prototype.hasOwnProperty.call(input, 'body')) {
      if (input.body !== null && typeof input.body !== 'string') throw new BadRequestException('Texto inválido.');
      const body = typeof input.body === 'string' ? input.body.trim() : '';
      if (body.length > 10000) throw new BadRequestException('O texto não pode exceder 10000 caracteres.');
      patch.body = body || null;
    }
    if (!Object.keys(patch).length) throw new BadRequestException('Indica o título ou o texto que pretendes actualizar.');
    const nextTitle = Object.prototype.hasOwnProperty.call(patch, 'title') ? patch.title : owned[0].title;
    const nextBody = Object.prototype.hasOwnProperty.call(patch, 'body') ? patch.body : owned[0].body;
    if (!(typeof nextTitle === 'string' && nextTitle.trim()) && !(typeof nextBody === 'string' && nextBody.trim())) {
      throw new BadRequestException('A publicação não pode ficar sem título e sem texto.');
    }
    patch.edited_at = new Date().toISOString();
    patch.updated_at = new Date().toISOString();
    const rows = await this.db.patch<any[]>('resa_contents', token, patch,
      `?id=eq.${encodeURIComponent(id)}&author_id=eq.${encodeURIComponent(actor.id)}`);
    if (!rows[0]) throw new NotFoundException('Publicação não encontrada ou sem autorização para editar.');
    return rows[0];
  }

  async deleteContent(token: string, contentId: string) {
    const actor = await this.actor(token);
    const id = this.clean(contentId, 'content_id', 80);
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new BadRequestException('Identificador da publicação inválido.');
    }
    const owned = await this.db.get<any[]>('resa_contents', token,
      `?select=id,author_id&id=eq.${encodeURIComponent(id)}&author_id=eq.${encodeURIComponent(actor.id)}&limit=1`);
    if (!owned[0]) throw new NotFoundException('Publicação não encontrada ou não pertence à tua conta.');
    await this.db.delete('resa_contents', token,
      `?id=eq.${encodeURIComponent(id)}&author_id=eq.${encodeURIComponent(actor.id)}`);
    return { deleted: true, id };
  }

  async comment(token: string, contentId: string, input: { body: string; parent_id?: string | null }) {
    const actor = await this.actor(token);
    const contentIdValue = this.clean(contentId, 'content_id', 80);
    const body = this.clean(input.body, 'body', 5000);
    const parentId = input.parent_id ? this.clean(input.parent_id, 'parent_id', 80) : null;
    if (parentId) {
      const parents = await this.db.get<any[]>(
        'resa_comments',
        token,
        `?select=id,content_id,status,author_id&id=eq.${encodeURIComponent(parentId)}&limit=1`,
      );
      const parent = parents[0];
      if (!parent || parent.content_id !== contentIdValue || parent.status !== 'active') {
        throw new BadRequestException('A resposta deve pertencer à mesma publicação e a um comentário activo.');
      }
    }
    const rows = await this.db.post<any[]>('resa_comments', token, {
      content_id: contentIdValue,
      author_id: actor.id,
      body,
      parent_id: parentId,
    });
    return rows[0];
  }
  async comments(token: string, contentId: string, limit = 50, before?: string) {
    await this.actor(token);
    const size = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const cursor = before ? `&created_at=gt.${encodeURIComponent(before)}` : '';
    const rows = await this.db.get<any[]>('resa_comments', token, `?select=*&content_id=eq.${encodeURIComponent(contentId)}&status=eq.active&order=created_at.asc&limit=${size}${cursor}`);
    const authorIds = [...new Set(rows.map((row) => row.author_id).filter(Boolean))];
    const profiles: any[] = [];
    for (let offset = 0; offset < authorIds.length; offset += 200) {
      const batch = await this.db.rpc<any[]>('resa_profiles_for_ids', token, {
        p_user_ids: authorIds.slice(offset, offset + 200),
      });
      profiles.push(...batch);
    }
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    return rows.map((row) => {
      const profile = byId.get(row.author_id);
      return {
        ...row,
        author_display_name: profile?.display_name?.trim()
          || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
          || 'Membro RESA',
        author_avatar_url: profile?.avatar_url ?? null,
      };
    });
  }
  async react(token: string, contentId: string, reactionType: string) { const a = await this.actor(token); const rows = await this.db.upsert<any[]>('resa_reactions', token, { content_id: contentId, user_id: a.id, reaction_type: this.clean(reactionType, 'reaction_type', 40).toLowerCase() }, '?on_conflict=content_id,user_id'); return rows[0]; }
  async removeReaction(token: string, contentId: string) { const a = await this.actor(token); await this.db.delete('resa_reactions', token, `?content_id=eq.${contentId}&user_id=eq.${a.id}`); return { removed: true }; }
  async follow(token: string, followedId: string) {
    const actor = await this.actor(token);
    if (actor.id === followedId) throw new BadRequestException('You cannot follow yourself');
    const targets = await this.db.get<any[]>('profiles', token, `?select=id,privacy&id=eq.${encodeURIComponent(followedId)}&limit=1`);
    if (!targets[0]) throw new NotFoundException('Profile not found');
    if (targets[0].privacy?.profile_visibility === 'private') {
      throw new ForbiddenException('Este perfil é privado e não aceita novos seguidores sem aprovação.');
    }
    if (targets[0].privacy?.follow_policy === 'none') throw new ForbiddenException('Este perfil não aceita novos seguidores.');
    const rows = await this.db.upsert<any[]>('resa_follows', token, { follower_id: actor.id, followed_id: followedId }, '?on_conflict=follower_id,followed_id');
    return rows[0];
  }
  async unfollow(token: string, followedId: string) { const a = await this.actor(token); await this.db.delete('resa_follows', token, `?follower_id=eq.${a.id}&followed_id=eq.${followedId}`); return { removed: true }; }
  async publicProfile(token: string, userId: string) {
    const actor = await this.actor(token);
    const id = this.clean(userId, 'user_id', 80);
    const rows = await this.db.rpc<any[]>('resa_public_profile', token, { p_user_id: id });
    const profile = rows?.[0];
    if (!profile) throw new NotFoundException('Profile not found');
    const coverPath = await this.db.rpc<string | null>('resa_profile_cover_path', token, { p_user_id: id });
    const coverParts = typeof coverPath === 'string' ? coverPath.split('/') : [];
    const coverName = coverParts[1] ?? '';
    const validCoverPath = coverParts.length === 2
      && coverParts[0].toLowerCase() === id.toLowerCase()
      && /^cover-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-[0-9]{13}[.](?:jpg|jpeg|png|webp)$/i.test(coverName);
    profile.cover_url = validCoverPath
      ? await this.db.createSignedStorageUrl('resa-profile-covers', coverPath as string, token, 300)
      : null;
    const [blocks, mutes] = actor.id === id ? [[], []] : await Promise.all([
      this.db.get<any[]>('resa_user_blocks', token, `?select=blocked_id&blocker_id=eq.${actor.id}&blocked_id=eq.${id}&limit=1`),
      this.db.get<any[]>('resa_user_mutes', token, `?select=muted_id&muter_id=eq.${actor.id}&muted_id=eq.${id}&limit=1`),
    ]);
    profile.viewer_has_blocked = blocks.length > 0;
    profile.viewer_has_muted = mutes.length > 0;
    let contents: any[] = [];
    let followersCount = 0;
    let followingCount = 0;
    let publicationsCount = 0;
    let engagementStats = { reaction_count: 0, comment_count: 0, share_count: 0 };
    if (!profile.private_locked) {
      const [contentRows, followerTotal, followingTotal, publicationTotal, engagementRows] = await Promise.all([
        this.db.get<any[]>('resa_contents', token, `?select=id,author_id,type,title,body,created_at,edited_at,media_type,media_url,language&moderation_status=eq.active&type=neq.story&author_id=eq.${encodeURIComponent(id)}&visibility=in.(public,followers,community,organization)&order=created_at.desc&limit=20`),
        this.db.count('resa_follows', token, `&followed_id=eq.${encodeURIComponent(id)}`, 'followed_id'),
        this.db.count('resa_follows', token, `&follower_id=eq.${encodeURIComponent(id)}`, 'follower_id'),
        this.db.count('resa_contents', token, `&author_id=eq.${encodeURIComponent(id)}&moderation_status=eq.active&type=neq.story&visibility=in.(public,followers,community,organization)`),
        this.db.rpc<any[]>('resa_profile_engagement_stats', token, { p_user_id: id }),
      ]);
      contents = contentRows;
      followersCount = followerTotal;
      followingCount = followingTotal;
      publicationsCount = publicationTotal;
      const totals = engagementRows?.[0];
      engagementStats = {
        reaction_count: Number(totals?.reaction_count ?? 0),
        comment_count: Number(totals?.comment_count ?? 0),
        share_count: Number(totals?.share_count ?? 0),
      };
    }
    return {
      profile,
      contents,
      stats: {
        followers_count: followersCount,
        following_count: followingCount,
        publications_count: publicationsCount,
        reactions_count: engagementStats.reaction_count,
        comments_count: engagementStats.comment_count,
        shares_count: engagementStats.share_count,
      },
    };
  }

  async blockProfile(token: string, userId: string) {
    const actor = await this.actor(token);
    const id = this.clean(userId, 'user_id', 80);
    if (actor.id === id) throw new BadRequestException('You cannot block your own profile');
    const target = await this.db.get<any[]>('profiles', token, `?select=id&id=eq.${id}&limit=1`);
    if (!target[0]) throw new NotFoundException('Profile not found');
    await this.db.upsert('resa_user_blocks', token, {
      blocker_id: actor.id,
      blocked_id: id,
    }, '?on_conflict=blocker_id,blocked_id');
    await this.db.delete('resa_follows', token, `?follower_id=eq.${actor.id}&followed_id=eq.${id}`);
    return { blocked: true };
  }

  async unblockProfile(token: string, userId: string) {
    const actor = await this.actor(token);
    const id = this.clean(userId, 'user_id', 80);
    await this.db.delete('resa_user_blocks', token, `?blocker_id=eq.${actor.id}&blocked_id=eq.${id}`);
    return { blocked: false };
  }

  async blockedProfiles(token: string) {
    const actor = await this.actor(token);
    const blocks = await this.db.get<any[]>(
      'resa_user_blocks',
      token,
      `?select=blocked_id,created_at&blocker_id=eq.${actor.id}&order=created_at.desc&limit=500`,
    );
    const ids = [...new Set(blocks.map((row) => row.blocked_id).filter(Boolean))];
    if (!ids.length) return [];
    const profiles: any[] = [];
    for (let offset = 0; offset < ids.length; offset += 200) {
      const batch = await this.db.rpc<any[]>('resa_profiles_for_ids', token, {
        p_user_ids: ids.slice(offset, offset + 200),
      });
      profiles.push(...batch);
    }
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    return blocks.map((block) => ({
      user_id: block.blocked_id,
      blocked_at: block.created_at,
      profile: byId.get(block.blocked_id) ?? null,
    }));
  }

  async muteProfile(token: string, userId: string) {
    const actor = await this.actor(token);
    const id = this.clean(userId, 'user_id', 80);
    if (actor.id === id) throw new BadRequestException('You cannot mute your own profile');
    const target = await this.db.get<any[]>('profiles', token, `?select=id&id=eq.${id}&limit=1`);
    if (!target[0]) throw new NotFoundException('Profile not found');
    await this.db.upsert('resa_user_mutes', token, {
      muter_id: actor.id,
      muted_id: id,
    }, '?on_conflict=muter_id,muted_id');
    return { muted: true };
  }

  async unmuteProfile(token: string, userId: string) {
    const actor = await this.actor(token);
    const id = this.clean(userId, 'user_id', 80);
    await this.db.delete('resa_user_mutes', token, `?muter_id=eq.${actor.id}&muted_id=eq.${id}`);
    return { muted: false };
  }

  async mutedProfiles(token: string) {
    const actor = await this.actor(token);
    const mutes = await this.db.get<any[]>(
      'resa_user_mutes',
      token,
      `?select=muted_id,created_at&muter_id=eq.${actor.id}&order=created_at.desc&limit=500`,
    );
    const ids = [...new Set(mutes.map((row) => row.muted_id).filter(Boolean))];
    if (!ids.length) return [];
    const profiles: any[] = [];
    for (let offset = 0; offset < ids.length; offset += 200) {
      profiles.push(...await this.db.rpc<any[]>('resa_profiles_for_ids', token, {
        p_user_ids: ids.slice(offset, offset + 200),
      }));
    }
    const byId = new Map(profiles.map((profile) => [profile.id, profile]));
    return mutes.map((mute) => ({
      user_id: mute.muted_id,
      muted_at: mute.created_at,
      profile: byId.get(mute.muted_id) ?? null,
    }));
  }

  async social(token: string, userId?: string) {
    const actor = await this.actor(token);
    const targetId = userId || actor.id;
    const [followers, following, actorFollowingTarget] = await Promise.all([
      this.db.get<any[]>('resa_follows', token, `?select=follower_id,created_at&followed_id=eq.${targetId}&order=created_at.desc&limit=100`),
      this.db.get<any[]>('resa_follows', token, `?select=followed_id,created_at&follower_id=eq.${targetId}&order=created_at.desc&limit=100`),
      targetId === actor.id ? Promise.resolve([]) : this.db.get<any[]>('resa_follows', token, `?select=followed_id&follower_id=eq.${actor.id}&followed_id=eq.${targetId}&limit=1`),
    ]);
    const profileIds = [...new Set([
      ...followers.map((row) => row.follower_id),
      ...following.map((row) => row.followed_id),
    ].filter(Boolean))];
    // Resolve only the identities present in these lists. Search requires a real
    // query string and must not be used as an empty-query profile directory.
    const profiles = profileIds.length
      ? await this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: profileIds })
      : [];
    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    const person = (id: string, createdAt: string) => ({ id, created_at: createdAt, ...(profileMap.get(id) || {}) });
    return {
      user_id: targetId,
      is_following: targetId !== actor.id && actorFollowingTarget.length > 0,
      followers_count: followers.length,
      following_count: following.length,
      followers: followers.map((row) => person(row.follower_id, row.created_at)),
      following: following.map((row) => person(row.followed_id, row.created_at)),
    };
  }
  async suggestions(token: string, limit = 12) {
    const actor = await this.actor(token);
    const size = Math.min(Math.max(Number(limit) || 12, 1), 30);
    const following = await this.db.get<any[]>(
      'resa_follows',
      token,
      `?select=followed_id&follower_id=eq.${actor.id}&order=created_at.desc&limit=1000`,
    );
    const followedIds = [...new Set(following.map((row) => row.followed_id).filter(Boolean))];
    if (!followedIds.length) return [];

    // Discover candidates through the viewer's existing social graph. Never use
    // the profile-search RPC with an empty query as an unbounded directory.
    const secondDegree = await this.db.get<any[]>(
      'resa_follows',
      token,
      `?select=follower_id,followed_id&follower_id=in.(${followedIds.join(',')})&limit=2000`,
    );
    const mutualCounts = new Map<string, number>();
    for (const row of secondDegree) {
      const candidateId = row.followed_id;
      if (!candidateId || candidateId === actor.id || followedIds.includes(candidateId)) continue;
      mutualCounts.set(candidateId, (mutualCounts.get(candidateId) ?? 0) + 1);
    }
    const mutedIds = new Set(await this.mutedAuthorIds(token, actor.id));
    const candidateIds = [...mutualCounts.entries()]
      .filter(([id]) => !mutedIds.has(id))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 200)
      .map(([id]) => id);
    if (!candidateIds.length) return [];

    // This RPC is the privacy boundary: it returns only profiles the viewer is
    // allowed to discover under the current four-level visibility policy.
    const profiles = await this.db.rpc<any[]>(
      'resa_profiles_for_ids',
      token,
      { p_user_ids: candidateIds },
    );
    return profiles
      .map((profile) => ({
        ...profile,
        relationship: 'suggested',
        mutual_follow_count: mutualCounts.get(profile.id) ?? 0,
      }))
      .sort((a, b) => b.mutual_follow_count - a.mutual_follow_count)
      .slice(0, size);
  }
  async follows(token: string, userId?: string) { const a = await this.actor(token); return this.db.get('resa_follows', token, `?select=*&follower_id=eq.${userId || a.id}&order=created_at.desc`); }
  async mention(token: string, contentId: string, mentionedUserId: string) {
    const actor = await this.actor(token);
    const contentIdValue = this.clean(contentId, 'content_id', 80);
    const targetId = this.clean(mentionedUserId, 'mentioned_user_id', 80);
    const contents = await this.db.get<any[]>(
      'resa_contents',
      token,
      `?select=id,author_id,moderation_status&id=eq.${encodeURIComponent(contentIdValue)}&limit=1`,
    );
    const content = contents[0];
    if (!content || content.author_id !== actor.id) {
      throw new NotFoundException('Publication not found or not owned by this member');
    }
    if (content.moderation_status && content.moderation_status !== 'active') {
      throw new ForbiddenException('Não é possível mencionar alguém numa publicação indisponível.');
    }
    const targets = await this.db.get<any[]>(
      'profiles',
      token,
      `?select=id&id=eq.${encodeURIComponent(targetId)}&limit=1`,
    );
    if (!targets[0]) throw new NotFoundException('Perfil mencionado não encontrado.');
    const rows = await this.db.post<any[]>('resa_mentions', token, {
      content_id: contentIdValue,
      mentioned_user_id: targetId,
      mentioned_by: actor.id,
    });
    return rows[0];
  }
  async topic(token: string, name: string) {
    await this.actor(token);
    const cleaned = this.clean(name, 'name', 80).replace(/^#/, '').trim();
    if (!/^[\p{L}\p{N}_-]+$/u.test(cleaned)) throw new BadRequestException('Topic contains unsupported characters');
    const normalized = cleaned.toLowerCase().replace(/-+/g, '-');
    const rows = await this.db.upsert<any[]>('resa_topics', token, { name: cleaned, normalized_name: normalized }, '?on_conflict=normalized_name');
    return rows[0];
  }
  async topicFeed(token: string, slug: string, limit = 50) {
    const viewer = await this.actor(token);
    const normalized = this.clean(slug, 'slug', 80).replace(/^#/, '').toLowerCase();
    const topics = await this.db.get<any[]>('resa_topics', token, `?select=id,name,normalized_name&normalized_name=eq.${encodeURIComponent(normalized)}&limit=1`);
    if (!topics[0]) return { topic: null, contents: [] };
    const size = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const links = await this.db.get<any[]>('resa_content_topics', token, `?select=content_id&topic_id=eq.${topics[0].id}&limit=1000`);
    const mutedIds = await this.mutedAuthorIds(token, viewer.id);
    const ids = [...new Set(links.map((row) => row.content_id).filter(Boolean))];
    if (!ids.length) return { topic: topics[0], contents: [] };
    const contents = await this.db.get<any[]>('resa_contents', token, `?select=id,author_id,type,title,body,created_at,media_type,media_url,language&moderation_status=eq.active&visibility=eq.public&id=in.(${ids.join(',')})${this.mutedAuthorFilter(mutedIds)}&order=created_at.desc&limit=${size}`);
    const authorIds = [...new Set(contents.map((item) => item.author_id).filter(Boolean))];
    const profiles = authorIds.length
      ? await this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: authorIds })
      : [];
    const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
    const enriched = contents.map((item) => {
      const profile = profileMap.get(item.author_id);
      return {
        ...item,
        author_display_name: profile?.display_name?.trim()
          || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
          || 'Membro RESA',
        author_avatar_url: profile?.avatar_url ?? null,
      };
    });
    return { topic: topics[0], contents: enriched };
  }
  async attachTopic(token: string, contentId: string, topicId: string) {
    const actor = await this.actor(token);
    const owned = await this.db.get<any[]>('resa_contents', token, `?select=id&id=eq.${encodeURIComponent(contentId)}&author_id=eq.${actor.id}&limit=1`);
    if (!owned[0]) throw new NotFoundException('Publication not found or not owned by this member');
    const rows = await this.db.upsert<any[]>('resa_content_topics', token, { content_id: contentId, topic_id: topicId }, '?on_conflict=content_id,topic_id');
    return rows[0];
  }
  async savedContent(token: string, limit = 30) {
    const actor = await this.actor(token);
    const size = Math.max(1, Math.min(60, Math.floor(limit) || 30));
    const saves = await this.db.get<any[]>('resa_saves', token,
      `?select=content_id,created_at&user_id=eq.${actor.id}&order=created_at.desc&limit=${size}`);
    const ids = [...new Set(saves.map((row) => row.content_id).filter(Boolean))];
    if (!ids.length) return { items: [] };
    const rows = await this.db.get<any[]>('resa_contents', token,
      `?select=id,author_id,type,title,body,visibility,language,created_at,media_type,media_url&moderation_status=eq.active&type=neq.story&id=in.(${ids.join(',')})&limit=${size}`);
    const byId = new Map(rows.map((row) => [row.id, row]));
    const visible = ids.map((id) => byId.get(id)).filter(Boolean);
    const authorIds = [...new Set(visible.map((row) => row.author_id).filter(Boolean))];
    const [profiles, engagements, reactions] = await Promise.all([
      authorIds.length ? this.db.rpc<any[]>('resa_profiles_for_ids', token, { p_user_ids: authorIds }) : Promise.resolve([]),
      visible.length ? this.db.rpc<any[]>('resa_content_engagement_counts', token, { p_content_ids: visible.map((row) => row.id) }) : Promise.resolve([]),
      visible.length ? this.db.get<any[]>('resa_reactions', token, `?select=content_id&user_id=eq.${actor.id}&content_id=in.(${visible.map((row) => row.id).join(',')})&limit=${size}`) : Promise.resolve([]),
    ]);
    const profileById = new Map(profiles.map((profile) => [profile.id, profile]));
    const engagementById = new Map(engagements.map((row) => [row.content_id, row]));
    const reacted = new Set(reactions.map((row) => row.content_id));
    return { items: visible.map((item) => {
      const profile = profileById.get(item.author_id);
      const counts = engagementById.get(item.id);
      return {
        ...item,
        author_display_name: profile?.display_name?.trim() || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim() || 'Membro RESA',
        author_avatar_url: profile?.avatar_url ?? null,
        viewer_saved: true,
        viewer_reacted: reacted.has(item.id),
        reaction_count: Number(counts?.reaction_count ?? 0),
        comment_count: Number(counts?.comment_count ?? 0),
        share_count: Number(counts?.share_count ?? 0),
      };
    }) };
  }

  async save(token: string, contentId: string) { const a = await this.actor(token); const rows = await this.db.upsert<any[]>('resa_saves', token, { content_id: contentId, user_id: a.id }, '?on_conflict=content_id,user_id'); return rows[0]; }
  async unsave(token: string, contentId: string) { const a = await this.actor(token); await this.db.delete('resa_saves', token, `?content_id=eq.${contentId}&user_id=eq.${a.id}`); return { removed: true }; }
  async repost(token: string, contentId: string, quote = false, body?: string) { const a = await this.actor(token); if (quote) { const rows = await this.db.post<any[]>('resa_contents', token, { author_id: a.id, type: 'text', body: this.clean(body, 'body', 5000), visibility: 'public', language: 'pt', quoted_content_id: contentId }); return rows[0]; } const rows = await this.db.upsert<any[]>('resa_shares', token, { content_id: contentId, user_id: a.id, share_type: 'repost' }, '?on_conflict=content_id,user_id,share_type'); return rows[0]; }
  async feedback(token: string, contentId: string, feedback: string) { const a = await this.actor(token); if (!['not_interested', 'hide_author', 'report'].includes(feedback)) throw new BadRequestException('Invalid feed feedback'); const rows = await this.db.upsert<any[]>('resa_feed_feedback', token, { user_id: a.id, content_id: contentId, feedback }, '?on_conflict=user_id,content_id'); return rows[0]; }
  async schedule(token: string, contentId: string, scheduledFor: string, publishVisibility?: string) {
    await this.actor(token);
    const date = new Date(scheduledFor);
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      throw new BadRequestException('scheduled_for must be a future date');
    }
    const rows = await this.db.rpc<any[]>('resa_schedule_content', token, {
      p_content_id: contentId,
      p_scheduled_for: date.toISOString(),
      p_publish_visibility: publishVisibility ?? null,
    });
    return rows[0];
  }
  async scheduleNew(token: string, input: {
    title?: string; body?: string; type?: string; publish_visibility?: string;
    language?: string; scheduled_for: string;
  }) {
    await this.actor(token);
    const date = new Date(input.scheduled_for);
    if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) {
      throw new BadRequestException('scheduled_for must be a future date');
    }
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (!title && !body) throw new BadRequestException('title or body is required');
    const visibility = input.publish_visibility || 'public';
    if (!['public', 'followers'].includes(visibility)) {
      throw new BadRequestException('New scheduled posts can currently target public or followers audiences.');
    }
    const rows = await this.db.rpc<any[]>('resa_create_scheduled_content', token, {
      p_title: title || null,
      p_body: body || null,
      p_type: input.type || 'text',
      p_publish_visibility: visibility,
      p_language: input.language || 'pt',
      p_scheduled_for: date.toISOString(),
    });
    return rows[0];
  }
  async schedules(token: string, limit = 50) { const a = await this.actor(token); const size = Math.min(Math.max(Number(limit) || 50, 1), 100); return this.db.get('resa_creator_schedules', token, `?select=*,resa_contents(*)&creator_id=eq.${a.id}&order=scheduled_for.asc&limit=${size}`); }
  async cancelSchedule(token: string, scheduleId: string) { const a = await this.actor(token); const rows = await this.db.patch<any[]>('resa_creator_schedules', token, { status: 'cancelled' }, `?id=eq.${scheduleId}&creator_id=eq.${a.id}&status=eq.scheduled`); if (!rows[0]) throw new BadRequestException('Scheduled content was not found or is no longer cancellable'); return rows[0]; }
}
