import { ResaSocialService } from './resa-social.service';
import { ResaMediaModerationService } from './resa-media-moderation.service';
import { ResaRecommendationService } from './recommendation.service';
import { SupabaseRestClient } from '../../common/supabase/supabase-rest.client';

const ACTOR_ID = '11111111-1111-4111-8111-111111111111';
const FOLLOWED_ID = '22222222-2222-4222-8222-222222222222';

describe('ResaSocialService feeds', () => {
  let service: ResaSocialService;
  let getSpy: jest.SpyInstance;
  let rpcSpy: jest.SpyInstance;
  const follows = [{ followed_id: FOLLOWED_ID }];
  const followedPosts = [
    { id: 'post-new', author_id: FOLLOWED_ID, type: 'text', visibility: 'public', created_at: '2026-11-08T11:00:00.000Z' },
    { id: 'post-own', author_id: ACTOR_ID, type: 'bible_study', visibility: 'public', created_at: '2026-11-08T10:00:00.000Z' },
  ];

  beforeEach(() => {
    const identity = { getCurrentUser: jest.fn().mockResolvedValue({ id: ACTOR_ID }) };
    service = new ResaSocialService(identity as never, new ResaRecommendationService(), new ResaMediaModerationService(identity as never));
    getSpy = jest.spyOn(SupabaseRestClient.prototype, 'get').mockImplementation(async (table: string) => {
      if (table === 'resa_follows') return follows as never;
      if (table === 'profiles') return [{ id: FOLLOWED_ID, privacy: {} }] as never;
      if (table === 'resa_contents') return followedPosts as never;
      return [] as never;
    });
    jest.spyOn(SupabaseRestClient.prototype, 'count').mockResolvedValue(0);
    rpcSpy = jest.spyOn(SupabaseRestClient.prototype, 'rpc').mockImplementation(async (functionName: string) => {
      if (functionName === 'resa_content_engagement_counts') {
        return [
          { content_id: 'post-new', reaction_count: 5, comment_count: 2, share_count: 1 },
          { content_id: 'post-own', reaction_count: 3, comment_count: 0, share_count: 0 },
        ] as never;
      }
      return [
        { id: ACTOR_ID, display_name: 'My profile' },
        { id: FOLLOWED_ID, display_name: 'Followed profile' },
      ] as never;
    });
  });

  afterEach(() => jest.restoreAllMocks());
  it('makes repost requests idempotent for the same viewer and publication', async () => {
    const existing = { id: 'repost-1', content_id: 'post-1', user_id: ACTOR_ID, share_type: 'repost' };
    const upsertSpy = jest.spyOn(SupabaseRestClient.prototype, 'upsert').mockResolvedValue([existing] as never);

    const first = await service.repost('session-token', 'post-1');
    const second = await service.repost('session-token', 'post-1');

    expect(upsertSpy).toHaveBeenCalledTimes(2);
    expect(upsertSpy).toHaveBeenCalledWith('resa_shares', 'session-token', {
      content_id: 'post-1', user_id: ACTOR_ID, share_type: 'repost',
    }, '?on_conflict=content_id,user_id,share_type');
    expect(first).toEqual(existing);
    expect(second).toEqual(existing);
  });



  it('allows an author to edit only the title and body of their active publication', async () => {
    getSpy.mockResolvedValueOnce([{
      id: '55555555-5555-4555-8555-555555555555',
      author_id: ACTOR_ID,
      title: 'Old title',
      body: 'Old body',
      moderation_status: 'active',
    }] as never);
    const patchSpy = jest.spyOn(SupabaseRestClient.prototype, 'patch').mockResolvedValue([{
      id: '55555555-5555-4555-8555-555555555555',
      title: 'New title',
      body: 'New body',
    }] as never);

    await service.updateContent('session-token', '55555555-5555-4555-8555-555555555555', {
      title: ' New title ',
      body: ' New body ',
    });

    expect(patchSpy).toHaveBeenCalledWith('resa_contents', 'session-token', expect.objectContaining({
      title: 'New title',
      body: 'New body',
      edited_at: expect.any(String),
      updated_at: expect.any(String),
    }), expect.stringContaining('author_id=eq.' + ACTOR_ID));
  });

  it('does not edit another member publication or a publication under moderation', async () => {
    getSpy.mockResolvedValueOnce([{
      id: '55555555-5555-4555-8555-555555555555',
      author_id: FOLLOWED_ID,
      title: 'Other title',
      body: 'Other body',
      moderation_status: 'active',
    }] as never);
    const patchSpy = jest.spyOn(SupabaseRestClient.prototype, 'patch');
    await expect(service.updateContent('session-token', '55555555-5555-4555-8555-555555555555', { body: 'Changed' }))
      .rejects.toThrow('Publicação não encontrada ou não pertence à tua conta.');
    expect(patchSpy).not.toHaveBeenCalled();

    getSpy.mockResolvedValueOnce([{
      id: '55555555-5555-4555-8555-555555555555',
      author_id: ACTOR_ID,
      title: 'Held title',
      body: 'Held body',
      moderation_status: 'removed',
    }] as never);
    await expect(service.updateContent('session-token', '55555555-5555-4555-8555-555555555555', { body: 'Changed' }))
      .rejects.toThrow('Esta publicação não pode ser editada enquanto estiver sob moderação.');
    expect(patchSpy).not.toHaveBeenCalled();
  });

  it('allows an author to delete only their own publication', async () => {
    getSpy.mockResolvedValueOnce([{
      id: '55555555-5555-4555-8555-555555555555',
      author_id: ACTOR_ID,
    }] as never);
    const deleteSpy = jest.spyOn(SupabaseRestClient.prototype, 'delete').mockResolvedValue([] as never);

    const result = await service.deleteContent('session-token', '55555555-5555-4555-8555-555555555555');

    expect(deleteSpy).toHaveBeenCalledWith('resa_contents', 'session-token',
      expect.stringContaining('author_id=eq.' + ACTOR_ID));
    expect(result).toEqual({ deleted: true, id: '55555555-5555-4555-8555-555555555555' });
  });

  it('rejects follows to private profiles before writing a social edge', async () => {
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'profiles') return [{ id: FOLLOWED_ID, privacy: { profile_visibility: 'private', follow_policy: 'auto' } }] as never;
      return [] as never;
    });
    const upsertSpy = jest.spyOn(SupabaseRestClient.prototype, 'upsert');

    await expect(service.follow('session-token', FOLLOWED_ID))
      .rejects.toThrow('Este perfil é privado e não aceita novos seguidores sem aprovação.');
    expect(upsertSpy).not.toHaveBeenCalled();
  });

  it('rejects follows when the target disabled new followers', async () => {
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'profiles') return [{ id: FOLLOWED_ID, privacy: { profile_visibility: 'public', follow_policy: 'none' } }] as never;
      return [] as never;
    });
    const upsertSpy = jest.spyOn(SupabaseRestClient.prototype, 'upsert');

    await expect(service.follow('session-token', FOLLOWED_ID))
      .rejects.toThrow('Este perfil não aceita novos seguidores.');
    expect(upsertSpy).not.toHaveBeenCalled();
  });

  it('issues a short-lived private media URL only for an accessible owned-path object', async () => {
    getSpy.mockResolvedValueOnce([{
      id: 'private-post',
      author_id: ACTOR_ID,
      media_type: 'image',
      media_url: null,
      media_path: ACTOR_ID + '/private-image.webp',
    }] as never);
    const signSpy = jest.spyOn(SupabaseRestClient.prototype, 'createSignedStorageUrl')
      .mockResolvedValue('https://storage.example.test/signed/private-image');

    const result = await service.contentMediaUrl('session-token', 'private-post');

    expect(getSpy).toHaveBeenCalledWith('resa_contents', 'session-token', expect.stringContaining('id=eq.private-post'));
    expect(signSpy).toHaveBeenCalledWith('resa-content-private', ACTOR_ID + '/private-image.webp', 'session-token', 300);
    expect(result).toEqual({
      url: 'https://storage.example.test/signed/private-image',
      expires_in: 300,
      private: true,
    });
  });

  it('rejects private media paths outside the content author namespace', async () => {
    getSpy.mockResolvedValueOnce([{
      id: 'private-post',
      author_id: ACTOR_ID,
      media_type: 'image',
      media_url: null,
      media_path: FOLLOWED_ID + '/private-image.webp',
    }] as never);
    const signSpy = jest.spyOn(SupabaseRestClient.prototype, 'createSignedStorageUrl');

    await expect(service.contentMediaUrl('session-token', 'private-post'))
      .rejects.toThrow('Private media not found or not accessible');
    expect(signSpy).not.toHaveBeenCalled();
  });

  it('resolves private and legacy public media URLs in one authorized batch', async () => {
    const firstId = '33333333-3333-4333-8333-333333333333';
    const secondId = '44444444-4444-4444-8444-444444444444';
    getSpy.mockResolvedValueOnce([
      { id: firstId, author_id: ACTOR_ID, media_type: 'image', media_url: null, media_path: ACTOR_ID + '/private.webp' },
      { id: secondId, author_id: FOLLOWED_ID, media_type: 'video', media_url: 'https://legacy.example.test/video.mp4', media_path: null },
    ] as never);
    const signSpy = jest.spyOn(SupabaseRestClient.prototype, 'createSignedStorageUrl')
      .mockResolvedValue('https://storage.example.test/signed/private.webp');

    const result = await service.contentMediaUrls('session-token', [firstId, secondId, firstId]);

    expect(getSpy).toHaveBeenCalledWith('resa_contents', 'session-token', expect.stringContaining(`id=in.(${firstId},${secondId})`));
    expect(signSpy).toHaveBeenCalledTimes(1);
    expect(result.items).toEqual([
      { content_id: firstId, url: 'https://storage.example.test/signed/private.webp', expires_in: 300, private: true },
      { content_id: secondId, url: 'https://legacy.example.test/video.mp4', expires_in: null, private: false },
    ]);
  });

  it('rejects oversized or malformed media URL batches before querying content', async () => {
    await expect(service.contentMediaUrls('session-token', new Array(51).fill(ACTOR_ID)))
      .rejects.toThrow('at most 50 IDs');
    await expect(service.contentMediaUrls('session-token', ['not-a-uuid']))
      .rejects.toThrow('invalid ID');
    expect(getSpy).not.toHaveBeenCalled();
  });

  it('blocks a profile, persists the block and removes the viewer follow', async () => {
    const upsertSpy = jest.spyOn(SupabaseRestClient.prototype, 'upsert').mockResolvedValue([{ blocker_id: ACTOR_ID, blocked_id: FOLLOWED_ID }] as never);
    const deleteSpy = jest.spyOn(SupabaseRestClient.prototype, 'delete').mockResolvedValue([] as never);

    const result = await service.blockProfile('session-token', FOLLOWED_ID);

    expect(getSpy).toHaveBeenCalledWith('profiles', 'session-token', expect.stringContaining('id=eq.' + FOLLOWED_ID));
    expect(upsertSpy).toHaveBeenCalledWith('resa_user_blocks', 'session-token', {
      blocker_id: ACTOR_ID,
      blocked_id: FOLLOWED_ID,
    }, '?on_conflict=blocker_id,blocked_id');
    expect(deleteSpy).toHaveBeenCalledWith('resa_follows', 'session-token', expect.stringContaining('follower_id=eq.' + ACTOR_ID));
    expect(result).toEqual({ blocked: true });
  });

  it('does not allow blocking the current profile and supports unblocking', async () => {
    await expect(service.blockProfile('session-token', ACTOR_ID)).rejects.toThrow('You cannot block your own profile');
    const deleteSpy = jest.spyOn(SupabaseRestClient.prototype, 'delete').mockResolvedValue([] as never);
    const result = await service.unblockProfile('session-token', FOLLOWED_ID);
    expect(deleteSpy).toHaveBeenCalledWith(
      'resa_user_blocks',
      'session-token',
      expect.stringContaining('blocker_id=eq.' + ACTOR_ID),
    );
    expect(result).toEqual({ blocked: false });
  });

  it('lists only profiles blocked by the authenticated viewer', async () => {
    const blockedId = '33333333-3333-4333-8333-333333333333';
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_user_blocks') return [{
        blocked_id: blockedId,
        created_at: '2026-11-08T12:00:00.000Z',
      }] as never;
      return [] as never;
    });
    rpcSpy.mockResolvedValueOnce([{
      id: blockedId,
      display_name: 'Blocked profile',
      avatar_url: null,
    }] as never);

    const result = await service.blockedProfiles('session-token');

    expect(getSpy).toHaveBeenCalledWith(
      'resa_user_blocks',
      'session-token',
      expect.stringContaining('blocker_id=eq.' + ACTOR_ID),
    );
    expect(rpcSpy).toHaveBeenCalledWith('resa_profiles_for_ids', 'session-token', {
      p_user_ids: [blockedId],
    });
    expect(result).toEqual([{
      user_id: blockedId,
      blocked_at: '2026-11-08T12:00:00.000Z',
      profile: { id: blockedId, display_name: 'Blocked profile', avatar_url: null },
    }]);
  });

  it('hydrates blocked profiles in batches within profile privacy limits', async () => {
    const blocks = Array.from({ length: 201 }, (_, index) => ({
      blocked_id: `blocked-${index}`,
      created_at: '2026-11-08T12:00:00.000Z',
    }));
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_user_blocks') return blocks as never;
      return [] as never;
    });
    rpcSpy.mockImplementation(async (functionName: string, _token: string, args: any) => {
      if (functionName === 'resa_profiles_for_ids') {
        return args.p_user_ids.map((id: string) => ({ id, display_name: `Profile ${id}` })) as never;
      }
      return [] as never;
    });

    const result = await service.blockedProfiles('session-token');
    const profileCalls = rpcSpy.mock.calls.filter(([name]) => name === 'resa_profiles_for_ids');

    expect(profileCalls).toHaveLength(2);
    expect(profileCalls[0][2].p_user_ids).toHaveLength(200);
    expect(profileCalls[1][2].p_user_ids).toHaveLength(1);
    expect(result).toHaveLength(201);
    expect(result[200].profile).toMatchObject({ id: 'blocked-200', display_name: 'Profile blocked-200' });
  });

  it('hydrates whether the viewer has blocked the profile owner', async () => {
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'profiles') return [{ id: FOLLOWED_ID, privacy: {} }] as never;
      if (table === 'resa_user_blocks') return [{ blocked_id: FOLLOWED_ID }] as never;
      return [] as never;
    });
    rpcSpy.mockResolvedValueOnce([{
      id: FOLLOWED_ID,
      display_name: 'Followed profile',
      private_locked: false,
    }] as never);

    const result = await service.publicProfile('session-token', FOLLOWED_ID);

    expect(result.profile.viewer_has_blocked).toBe(true);
  });

  it('hydrates story authors and keeps stories in their own 24-hour surface', async () => {
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [{
        id: 'story-1',
        author_id: FOLLOWED_ID,
        type: 'story',
        title: 'Community moment',
        body: 'A moment from today',
        created_at: '2026-11-08T11:00:00.000Z',
        media_type: null,
        media_url: null,
        visibility: 'public',
      }] as never;
      return [] as never;
    });
    rpcSpy.mockResolvedValue([{ id: FOLLOWED_ID, display_name: 'Followed profile', avatar_url: 'https://example.test/avatar.jpg' }] as never);

    const result = await service.stories('session-token', 30);

    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining('type=eq.story'),
    );
    expect(result).toMatchObject([
      { id: 'story-1', author_display_name: 'Followed profile', author_avatar_url: 'https://example.test/avatar.jpg' },
    ]);
  });

  it('returns whether the current viewer has reacted to each active story', async () => {
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [{
        id: 'story-reacted',
        author_id: FOLLOWED_ID,
        type: 'story',
        created_at: '2026-11-08T11:00:00.000Z',
      }] as never;
      if (table === 'resa_reactions') return [{ content_id: 'story-reacted' }] as never;
      return [] as never;
    });
    rpcSpy.mockResolvedValue([{ id: FOLLOWED_ID, display_name: 'Followed profile' }] as never);

    const result = await service.stories('session-token', 30);

    expect(getSpy).toHaveBeenCalledWith(
      'resa_reactions',
      'session-token',
      expect.stringContaining('user_id=eq.' + ACTOR_ID),
    );
    expect(result).toMatchObject([{ id: 'story-reacted', viewer_reacted: true }]);
  });

  it('hydrates comment authors without exposing unrelated profile data', async () => {
    const comment = {
      id: 'comment-1',
      author_id: FOLLOWED_ID,
      body: 'A thoughtful reply',
      created_at: '2026-11-08T11:00:00.000Z',
    };
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_comments') return [comment] as never;
      return [] as never;
    });
    rpcSpy.mockResolvedValue([{
      id: FOLLOWED_ID,
      display_name: 'Comment author',
      avatar_url: 'https://example.test/comment-author.jpg',
    }] as never);

    const result = await service.comments('session-token', 'story-1', 30);

    expect(rpcSpy).toHaveBeenCalledWith('resa_profiles_for_ids', 'session-token', {
      p_user_ids: [FOLLOWED_ID],
    });
    expect(result).toMatchObject([{
      id: 'comment-1',
      author_display_name: 'Comment author',
      author_avatar_url: 'https://example.test/comment-author.jpg',
    }]);
  });

  it('lists only the authenticated author stories older than 24 hours in the archive', async () => {
    getSpy.mockImplementation(async (table: string, _token: string, query: string) => {
      if (table === 'resa_contents') return [{
        id: 'archived-story',
        author_id: ACTOR_ID,
        type: 'story',
        created_at: '2026-11-06T10:00:00.000Z',
        visibility: 'private',
      }] as never;
      return [] as never;
    });
    rpcSpy.mockResolvedValueOnce([{ id: ACTOR_ID, display_name: 'My profile', avatar_url: null }] as never);

    const result = await service.archivedStories('session-token', 40);

    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining(`author_id=eq.${ACTOR_ID}`),
    );
    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining('created_at=lt.'),
    );
    expect(result).toMatchObject([{ id: 'archived-story', author_id: ACTOR_ID, author_display_name: 'My profile' }]);
  });

  it('records story views through the deduplicating database function', async () => {
    rpcSpy.mockResolvedValueOnce(true as never);

    const result = await service.recordStoryView('session-token', 'story-1');

    expect(rpcSpy).toHaveBeenCalledWith('resa_record_story_view', 'session-token', {
      p_story_id: 'story-1',
    });
    expect(result).toEqual({ recorded: true });
  });

  it('returns story viewers only to the authenticated story author', async () => {
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [{
        id: 'story-1',
        author_id: ACTOR_ID,
        type: 'story',
      }] as never;
      if (table === 'resa_story_views') return [{
        viewer_id: FOLLOWED_ID,
        viewed_at: '2026-11-08T12:00:00.000Z',
      }] as never;
      return [] as never;
    });
    rpcSpy
      .mockResolvedValueOnce(1450 as never)
      .mockResolvedValueOnce([{
        id: FOLLOWED_ID,
        display_name: 'Viewer profile',
        avatar_url: 'https://example.test/viewer.jpg',
      }] as never);

    const result = await service.storyViews('session-token', 'story-1');

    expect(getSpy).toHaveBeenCalledWith(
      'resa_story_views',
      'session-token',
      expect.stringContaining('story_id=eq.story-1'),
    );
    expect(result).toMatchObject({
      is_author: true,
      view_count: 1450,
      viewers: [{
        user_id: FOLLOWED_ID,
        display_name: 'Viewer profile',
        avatar_url: 'https://example.test/viewer.jpg',
      }],
    });
  });

  it('hydrates large story viewer lists in batches within profile privacy limits', async () => {
    const viewerIds = Array.from({ length: 201 }, (_, index) => `viewer-${index}`);
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [{
        id: 'story-1',
        author_id: ACTOR_ID,
        type: 'story',
      }] as never;
      if (table === 'resa_story_views') return viewerIds.map((viewer_id) => ({
        viewer_id,
        viewed_at: '2026-11-08T12:00:00.000Z',
      })) as never;
      return [] as never;
    });
    rpcSpy.mockImplementation(async (functionName: string, _token: string, args: any) => {
      if (functionName === 'resa_story_view_count') return 201 as never;
      if (functionName === 'resa_profiles_for_ids') {
        return args.p_user_ids.map((id: string) => ({
          id,
          display_name: `Profile ${id}`,
        })) as never;
      }
      return [] as never;
    });

    const result = await service.storyViews('session-token', 'story-1');
    const profileCalls = rpcSpy.mock.calls.filter(([name]) => name === 'resa_profiles_for_ids');

    expect(result).toMatchObject({ is_author: true, view_count: 201 });
    expect(profileCalls).toHaveLength(2);
    expect(profileCalls[0][2].p_user_ids).toHaveLength(200);
    expect(profileCalls[1][2].p_user_ids).toHaveLength(1);
    expect((result as any).viewers?.[200]).toMatchObject({
      user_id: 'viewer-200',
      display_name: 'Profile viewer-200',
    });
  });

  it('does not expose story viewer data to anyone except the author', async () => {
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [{
        id: 'story-1',
        author_id: FOLLOWED_ID,
        type: 'story',
      }] as never;
      return [] as never;
    });

    const result = await service.storyViews('session-token', 'story-1');

    expect(result).toEqual({ is_author: false });
    expect(getSpy).not.toHaveBeenCalledWith('resa_story_views', expect.anything(), expect.anything());
    expect(rpcSpy).not.toHaveBeenCalledWith('resa_profiles_for_ids', expect.anything(), expect.anything());
  });

  it('loads Following from followed authors instead of the global newest-post window', async () => {
    const result = await service.feed('session-token', 30, 'following');

    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining(`author_id=in.(${ACTOR_ID},${FOLLOWED_ID})`),
    );
    expect(result.items.map((item) => item.id)).toEqual(['post-new', 'post-own']);
    expect(result.items.every((item) => item.author_id === ACTOR_ID || item.author_id === FOLLOWED_ID)).toBe(true);
    expect(rpcSpy).toHaveBeenCalledWith('resa_profiles_for_ids', 'session-token', {
      p_user_ids: expect.arrayContaining([ACTOR_ID, FOLLOWED_ID]),
    });
  });

  it('excludes blocked authors from content and repost publishers in every feed mode', async () => {
    const blockedId = '77777777-7777-4777-8777-777777777777';
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_user_blocks') return [{ blocked_id: blockedId }] as never;
      if (table === 'resa_contents') return [] as never;
      if (table === 'resa_institutional_publications') return [] as never;
      return [] as never;
    });

    await service.feed('session-token', 30, 'latest');

    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining('author_id=not.in.(' + blockedId + ')'),
    );
    expect(getSpy).toHaveBeenCalledWith(
      'resa_shares',
      'session-token',
      expect.stringContaining('user_id=not.in.(' + blockedId + ')'),
    );
  });

  it('does not put institutional projections in Following until an institution identity is in the follow graph', async () => {
    await service.feed('session-token', 30, 'following');

    expect(getSpy).not.toHaveBeenCalledWith(
      'resa_institutional_publications',
      'session-token',
      expect.any(String),
    );
  });

  it('distributes followed members reposts as distinct feed items linked to the original publication', async () => {
    const sourceAuthorId = '33333333-3333-4333-8333-333333333333';
    const sourceId = '55555555-5555-4555-8555-555555555555';
    const shareId = '66666666-6666-4666-8666-666666666666';
    getSpy.mockImplementation(async (table: string, _token: string, query: string) => {
      if (table === 'resa_follows') return follows as never;
      if (table === 'resa_shares' && query.includes('share_type=eq.repost')) return [{
        id: shareId,
        content_id: sourceId,
        user_id: FOLLOWED_ID,
        created_at: '2026-11-08T12:00:00.000Z',
      }] as never;
      if (table === 'resa_contents' && query.includes('id=in.(')) return [{
        id: sourceId,
        author_id: sourceAuthorId,
        type: 'text',
        visibility: 'public',
        body: 'Original publication',
        created_at: '2026-11-08T09:00:00.000Z',
      }] as never;
      return [] as never;
    });
    rpcSpy.mockImplementation(async (functionName: string) => {
      if (functionName === 'resa_profiles_for_ids') return [
        { id: sourceAuthorId, display_name: 'Original author' },
        { id: FOLLOWED_ID, display_name: 'Followed reposter' },
      ] as never;
      return [] as never;
    });

    const result = await service.feed('session-token', 30, 'following');

    expect(getSpy).toHaveBeenCalledWith('resa_shares', 'session-token',
      expect.stringContaining(`user_id=in.(${ACTOR_ID},${FOLLOWED_ID})`));
    expect(result.items).toMatchObject([{
      id: sourceId,
      feed_item_id: shareId,
      feed_item_type: 'repost',
      is_repost: true,
      author_display_name: 'Original author',
      reposted_by_id: FOLLOWED_ID,
      reposted_by_display_name: 'Followed reposter',
      source_created_at: '2026-11-08T09:00:00.000Z',
      created_at: '2026-11-08T12:00:00.000Z',
    }]);
  });

  it('serves a global chronological Latest feed without recommendation ranking', async () => {
    const otherAuthorId = '33333333-3333-4333-8333-333333333333';
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [
        { id: 'older-followed', author_id: FOLLOWED_ID, type: 'text', visibility: 'public', created_at: '2026-11-08T10:00:00.000Z' },
        { id: 'newest-other', author_id: otherAuthorId, type: 'text', visibility: 'public', created_at: '2026-11-08T11:00:00.000Z' },
      ] as never;
      return [] as never;
    });

    const result = await service.feed('session-token', 30, 'latest');

    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.not.stringContaining('author_id=in.'),
    );
    expect(result.items.map((item) => item.id)).toEqual(['newest-other', 'older-followed']);
    expect(result.items.every((item) => item.score === 0)).toBe(true);
  });

  it('paginates the feed with a stable created_at and id cursor', async () => {
    const firstId = '33333333-3333-4333-8333-333333333333';
    const secondId = '44444444-4444-4444-8444-444444444444';
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_follows') return follows as never;
      if (table === 'resa_contents') return [
        { ...followedPosts[0], id: firstId },
        { ...followedPosts[1], id: secondId },
      ] as never;
      return [] as never;
    });

    const result = await service.feed('session-token', 1, 'following');

    expect(result.items).toHaveLength(1);
    expect(result.has_more).toBe(true);
    expect(result.next_cursor).toBe(`2026-11-08T11:00:00.000Z|${firstId}`);
    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining('order=created_at.desc,id.desc&limit=2'),
    );

    await service.feed('session-token', 1, 'following', result.next_cursor ?? undefined);
    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining('created_at.lt.2026-11-08T11%3A00%3A00.000Z'),
    );
  });

  it('rejects malformed feed cursors before querying content', async () => {
    await expect(service.feed('session-token', 30, 'for_you', 'not-a-valid-cursor'))
      .rejects.toThrow('Invalid feed cursor');
    expect(getSpy).not.toHaveBeenCalledWith('resa_contents', 'session-token', expect.any(String));
  });

  it('uses privacy-scoped aggregate engagement metrics for ranking and display', async () => {
    const result = await service.feed('session-token', 30, 'following');

    expect(rpcSpy).toHaveBeenCalledWith('resa_content_engagement_counts', 'session-token', {
      p_content_ids: ['post-new', 'post-own'],
    });
    expect(result.items.find((item) => item.id === 'post-new')).toMatchObject({
      reaction_count: 5,
      comment_count: 2,
      share_count: 1,
      interactionCount: 8,
    });
  });

  it('queries all non-private audiences in the For You feed and relies on RLS for access', async () => {
    await service.feed('session-token', 30, 'for_you');
    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining('visibility=in.(public,followers,community,organization)'),
    );
  });

  it('persists community audience references when creating community content', async () => {
    const postSpy = jest.spyOn(SupabaseRestClient.prototype, 'post').mockResolvedValue([
      { id: 'community-post' },
    ] as never);

    await service.createContent('session-token', {
      type: 'text',
      body: 'Community-only update',
      visibility: 'community',
      community_id: '66666666-6666-4666-8666-666666666666',
    });

    expect(postSpy).toHaveBeenCalledWith('resa_contents', 'session-token', expect.objectContaining({
      visibility: 'community',
      community_id: '66666666-6666-4666-8666-666666666666',
    }));
  });

  it('rejects community content without a target community', async () => {
    await expect(service.createContent('session-token', {
      type: 'text',
      body: 'Missing community target',
      visibility: 'community',
    })).rejects.toThrow('community_id is required for community-only content');
  });

  it('rejects legacy public media URLs before any content write', async () => {
    const postSpy = jest.spyOn(SupabaseRestClient.prototype, 'post');

    await expect(service.createContent('session-token', {
      type: 'text',
      body: 'Private media post',
      visibility: 'followers',
      media_type: 'image',
      media_url: 'https://example.test/public-image.jpg',
      media_path: ACTOR_ID + '/private-image.jpg',
    })).rejects.toThrow('Public media URLs are no longer accepted');

    expect(postSpy).not.toHaveBeenCalled();
  });

  it('hydrates follower and following lists by their actual profile IDs', async () => {
    getSpy.mockImplementation(async (table: string, _token: string, query: string) => {
      if (table !== 'resa_follows') return [] as never;
      if (query.includes('followed_id=eq.' + ACTOR_ID)) {
        return [{ follower_id: FOLLOWED_ID, created_at: '2026-11-08T10:00:00.000Z' }] as never;
      }
      if (query.includes('follower_id=eq.' + ACTOR_ID)) {
        return [{ followed_id: '33333333-3333-4333-8333-333333333333', created_at: '2026-11-08T11:00:00.000Z' }] as never;
      }
      return [] as never;
    });
    rpcSpy.mockResolvedValue([
      { id: FOLLOWED_ID, display_name: 'Follower profile' },
      { id: '33333333-3333-4333-8333-333333333333', display_name: 'Following profile' },
    ] as never);

    const result = await service.social('session-token');

    expect(rpcSpy).toHaveBeenCalledWith('resa_profiles_for_ids', 'session-token', {
      p_user_ids: expect.arrayContaining([FOLLOWED_ID, '33333333-3333-4333-8333-333333333333']),
    });
    expect(rpcSpy).not.toHaveBeenCalledWith('resa_search_profiles', 'session-token', expect.anything());
    expect(result.followers[0]).toMatchObject({ id: FOLLOWED_ID, display_name: 'Follower profile' });
    expect(result.following[0]).toMatchObject({ id: '33333333-3333-4333-8333-333333333333', display_name: 'Following profile' });
  });

  it('builds profile suggestions from the social graph without an empty search query', async () => {
    const candidateId = '44444444-4444-4444-8444-444444444444';
    getSpy.mockImplementation(async (table: string, _token: string, query: string) => {
      if (table !== 'resa_follows') return [] as never;
      if (query.includes('follower_id=eq.' + ACTOR_ID)) {
        return [{ followed_id: FOLLOWED_ID }] as never;
      }
      if (query.includes('follower_id=in.(' + FOLLOWED_ID + ')')) {
        return [{ follower_id: FOLLOWED_ID, followed_id: candidateId }] as never;
      }
      return [] as never;
    });
    rpcSpy.mockResolvedValue([
      { id: candidateId, display_name: 'Suggested profile' },
    ] as never);

    const result = await service.suggestions('session-token', 10);

    expect(rpcSpy).toHaveBeenCalledWith('resa_profiles_for_ids', 'session-token', {
      p_user_ids: [candidateId],
    });
    expect(rpcSpy).not.toHaveBeenCalledWith('resa_search_profiles', 'session-token', expect.anything());
    expect(result).toMatchObject([
      { id: candidateId, display_name: 'Suggested profile', relationship: 'suggested', mutual_follow_count: 1 },
    ]);
  });

  it('creates scheduled content through the atomic publishing RPC', async () => {
    rpcSpy.mockResolvedValue([{ id: 'schedule-1', status: 'scheduled' }] as never);

    const result = await service.scheduleNew('session-token', {
      title: 'Scheduled reflection',
      body: 'A reflection prepared for later publication.',
      type: 'text',
      publish_visibility: 'public',
      language: 'pt',
      scheduled_for: '2099-01-01T10:00:00.000Z',
    });

    expect(rpcSpy).toHaveBeenCalledWith('resa_create_scheduled_content', 'session-token', {
      p_title: 'Scheduled reflection',
      p_body: 'A reflection prepared for later publication.',
      p_type: 'text',
      p_publish_visibility: 'public',
      p_language: 'pt',
      p_scheduled_for: '2099-01-01T10:00:00.000Z',
    });
    expect(result).toMatchObject({ id: 'schedule-1', status: 'scheduled' });
  });

  it('schedules existing content through the ownership-checking RPC', async () => {
    rpcSpy.mockResolvedValue([{ id: 'schedule-2', status: 'scheduled' }] as never);

    await service.schedule(
      'session-token',
      '55555555-5555-4555-8555-555555555555',
      '2099-01-01T10:00:00.000Z',
      'followers',
    );

    expect(rpcSpy).toHaveBeenCalledWith('resa_schedule_content', 'session-token', {
      p_content_id: '55555555-5555-4555-8555-555555555555',
      p_scheduled_for: '2099-01-01T10:00:00.000Z',
      p_publish_visibility: 'followers',
    });
  });

  it('makes follow creation idempotent using the database composite key', async () => {
    const upsertSpy = jest.spyOn(SupabaseRestClient.prototype, 'upsert').mockResolvedValue([
      { follower_id: ACTOR_ID, followed_id: FOLLOWED_ID },
    ] as never);

    await service.follow('session-token', FOLLOWED_ID);

    expect(upsertSpy).toHaveBeenCalledWith(
      'resa_follows',
      'session-token',
      { follower_id: ACTOR_ID, followed_id: FOLLOWED_ID },
      '?on_conflict=follower_id,followed_id',
    );
  });

  it('mutes a profile without changing follow relationships', async () => {
    const upsertSpy = jest.spyOn(SupabaseRestClient.prototype, 'upsert').mockResolvedValue([
      { muter_id: ACTOR_ID, muted_id: FOLLOWED_ID },
    ] as never);
    const result = await service.muteProfile('session-token', FOLLOWED_ID);
    expect(upsertSpy).toHaveBeenCalledWith('resa_user_mutes', 'session-token', {
      muter_id: ACTOR_ID, muted_id: FOLLOWED_ID,
    }, '?on_conflict=muter_id,muted_id');
    expect(result).toEqual({ muted: true });
  });

  it('rejects self-muting and supports unmuting', async () => {
    await expect(service.muteProfile('session-token', ACTOR_ID)).rejects.toThrow('You cannot mute your own profile');
    const deleteSpy = jest.spyOn(SupabaseRestClient.prototype, 'delete').mockResolvedValue([] as never);
    const result = await service.unmuteProfile('session-token', FOLLOWED_ID);
    expect(deleteSpy).toHaveBeenCalledWith('resa_user_mutes', 'session-token', expect.stringContaining('muter_id=eq.' + ACTOR_ID));
    expect(result).toEqual({ muted: false });
  });

  it('lists only profiles muted by the authenticated viewer', async () => {
    const mutedId = '33333333-3333-4333-8333-333333333333';
    getSpy.mockImplementation(async (table: string) => table === 'resa_user_mutes'
      ? [{ muted_id: mutedId, created_at: '2026-11-08T12:00:00.000Z' }] as never
      : [] as never);
    rpcSpy.mockResolvedValueOnce([{ id: mutedId, display_name: 'Muted profile' }] as never);
    const result = await service.mutedProfiles('session-token');
    expect(getSpy).toHaveBeenCalledWith('resa_user_mutes', 'session-token', expect.stringContaining('muter_id=eq.' + ACTOR_ID));
    expect(result).toEqual([{ user_id: mutedId, muted_at: '2026-11-08T12:00:00.000Z', profile: { id: mutedId, display_name: 'Muted profile' } }]);
  });
  it('includes active institutional publications in Explore and filters muted organizations', async () => {
    const organizationId = '77777777-7777-4777-8777-777777777777';
    getSpy.mockImplementation(async (table: string, _token: string, query: string) => {
      if (table === 'resa_user_mutes') return [{ muted_id: organizationId }] as never;
      if (table === 'resa_institutional_publications') return [{
        id: 'institutional-1',
        source_type: 'YOUTH_ACTIVITY',
        source_id: '88888888-8888-4888-8888-888888888888',
        organization_id: organizationId,
        organization_name: 'Igreja Central',
        organization_type: 'LOCAL_CHURCH',
        title: 'Acampamento JA',
        body: 'Actividade pública',
        published_at: '2026-11-18T08:00:00.000Z',
        is_active: true,
      }] as never;
      return [] as never;
    });

    const result = await service.explore('session-token', 'Acampamento', 20);

    expect(getSpy).toHaveBeenCalledWith(
      'resa_institutional_publications',
      'session-token',
      expect.stringContaining('is_active=eq.true&organization_id=not.in.(' + organizationId + ')'),
    );
    expect(getSpy).toHaveBeenCalledWith(
      'resa_institutional_publications',
      'session-token',
      expect.stringContaining('title.ilike.*Acampamento*'),
    );
    expect(result).toMatchObject([{
      id: 'institutional-1',
      author_id: organizationId,
      type: 'article',
      feed_item_type: 'institutional',
      is_institutional: true,
      institution_name: 'Igreja Central',
      institutional_source_type: 'YOUTH_ACTIVITY',
    }]);
  });

  it('filters muted authors from Reels, Explore, Stories and topic feeds at query time', async () => {
    const mutedId = '33333333-3333-4333-8333-333333333333';
    getSpy.mockImplementation(async (table: string) => {
      if (table === 'resa_user_mutes') return [{ muted_id: mutedId }] as never;
      if (table === 'resa_topics') return [{ id: 'topic-1', name: 'Community', normalized_name: 'community' }] as never;
      if (table === 'resa_content_topics') return [{ content_id: 'topic-post' }] as never;
      return [] as never;
    });

    await service.reels('session-token', 20);
    await service.explore('session-token', 'community', 20);
    await service.stories('session-token', 20);
    await service.topicFeed('session-token', 'community', 20);

    const contentQueries = getSpy.mock.calls
      .filter(([table]) => table === 'resa_contents')
      .map(([, , query]) => String(query));
    expect(contentQueries).toHaveLength(4);
    for (const query of contentQueries) {
      expect(query).toContain('author_id=not.in.(' + mutedId + ')');
    }
  });

  it('removes muted accounts from profile suggestions', async () => {
    const mutedId = '33333333-3333-4333-8333-333333333333';
    getSpy.mockImplementation(async (table: string, _token: string, query: string) => {
      if (table === 'resa_follows' && query.includes('follower_id=eq.')) return [{ followed_id: FOLLOWED_ID }] as never;
      if (table === 'resa_follows') return [{ follower_id: FOLLOWED_ID, followed_id: mutedId }] as never;
      if (table === 'resa_user_mutes') return [{ muted_id: mutedId }] as never;
      return [] as never;
    });

    const result = await service.suggestions('session-token', 10);

    expect(result).toEqual([]);
    expect(rpcSpy).not.toHaveBeenCalledWith('resa_profiles_for_ids', 'session-token', {
      p_user_ids: [mutedId],
    });
  });

});


describe('ResaSocialService comment thread integrity', () => {
  let service: ResaSocialService;
  let getSpy: jest.SpyInstance;
  let postSpy: jest.SpyInstance;

  beforeEach(() => {
    const identity = { getCurrentUser: jest.fn().mockResolvedValue({ id: ACTOR_ID }) };
    service = new ResaSocialService(identity as never, new ResaRecommendationService());
    getSpy = jest.spyOn(SupabaseRestClient.prototype, 'get').mockResolvedValue([{
      id: 'parent-comment',
      content_id: 'post-1',
      status: 'active',
      author_id: FOLLOWED_ID,
    }] as never);
    postSpy = jest.spyOn(SupabaseRestClient.prototype, 'post').mockResolvedValue([{ id: 'reply-1' }] as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it('accepts a reply only when its parent belongs to the same active publication', async () => {
    await service.comment('session-token', 'post-1', { body: 'A reply', parent_id: 'parent-comment' });

    expect(getSpy).toHaveBeenCalledWith('resa_comments', 'session-token', expect.stringContaining('id=eq.parent-comment'));
    expect(postSpy).toHaveBeenCalledWith('resa_comments', 'session-token', {
      content_id: 'post-1',
      author_id: ACTOR_ID,
      body: 'A reply',
      parent_id: 'parent-comment',
    });
  });

  it('rejects a parent comment belonging to a different publication', async () => {
    getSpy.mockResolvedValueOnce([{
      id: 'parent-comment',
      content_id: 'post-2',
      status: 'active',
      author_id: FOLLOWED_ID,
    }] as never);

    await expect(service.comment('session-token', 'post-1', { body: 'Hijack thread', parent_id: 'parent-comment' }))
      .rejects.toThrow('mesma publicação');
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('rejects replies to hidden or deleted comments', async () => {
    getSpy.mockResolvedValueOnce([{
      id: 'parent-comment',
      content_id: 'post-1',
      status: 'hidden',
      author_id: FOLLOWED_ID,
    }] as never);

    await expect(service.comment('session-token', 'post-1', { body: 'Reply', parent_id: 'parent-comment' }))
      .rejects.toThrow('comentário activo');
    expect(postSpy).not.toHaveBeenCalled();
  });
});

describe('ResaSocialService mention authorization', () => {
  let service: ResaSocialService;
  let getSpy: jest.SpyInstance;
  let postSpy: jest.SpyInstance;

  beforeEach(() => {
    const identity = { getCurrentUser: jest.fn().mockResolvedValue({ id: ACTOR_ID }) };
    service = new ResaSocialService(identity as never, new ResaRecommendationService());
    getSpy = jest.spyOn(SupabaseRestClient.prototype, 'get').mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [{ id: 'owned-post', author_id: ACTOR_ID, moderation_status: 'active' }] as never;
      if (table === 'profiles') return [{ id: FOLLOWED_ID }] as never;
      return [] as never;
    });
    postSpy = jest.spyOn(SupabaseRestClient.prototype, 'post').mockResolvedValue([{ id: 'mention-1' }] as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it('only creates a mention on a publication owned by the authenticated author', async () => {
    await service.mention('session-token', 'owned-post', FOLLOWED_ID);

    expect(getSpy).toHaveBeenCalledWith('resa_contents', 'session-token', expect.stringContaining('id=eq.owned-post'));
    expect(getSpy).toHaveBeenCalledWith('profiles', 'session-token', expect.stringContaining('id=eq.' + FOLLOWED_ID));
    expect(postSpy).toHaveBeenCalledWith('resa_mentions', 'session-token', {
      content_id: 'owned-post',
      mentioned_user_id: FOLLOWED_ID,
      mentioned_by: ACTOR_ID,
    });
  });

  it('rejects attempts to mention a member on another author publication', async () => {
    getSpy.mockResolvedValueOnce([{ id: 'other-post', author_id: FOLLOWED_ID, moderation_status: 'active' }] as never);

    await expect(service.mention('session-token', 'other-post', ACTOR_ID))
      .rejects.toThrow('not owned by this member');
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('rejects mentions of nonexistent profiles before writing', async () => {
    getSpy.mockResolvedValueOnce([{ id: 'owned-post', author_id: ACTOR_ID, moderation_status: 'active' }] as never);
    getSpy.mockResolvedValueOnce([] as never);

    await expect(service.mention('session-token', 'owned-post', FOLLOWED_ID))
      .rejects.toThrow('Perfil mencionado não encontrado');
    expect(postSpy).not.toHaveBeenCalled();
  });
});

describe('ResaSocialService institutional publishing authorization', () => {
  const organizationId = '55555555-5555-4555-8555-555555555555';
  const ministryId = '66666666-6666-4666-8666-666666666666';
  let service: ResaSocialService;
  let rpcSpy: jest.SpyInstance;
  let postSpy: jest.SpyInstance;

  beforeEach(() => {
    const identity = { getCurrentUser: jest.fn().mockResolvedValue({ id: ACTOR_ID }) };
    service = new ResaSocialService(identity as never, new ResaRecommendationService());
    rpcSpy = jest.spyOn(SupabaseRestClient.prototype, 'rpc').mockResolvedValue(true as never);
    postSpy = jest.spyOn(SupabaseRestClient.prototype, 'post').mockResolvedValue([{ id: 'institutional-post' }] as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it('requires server authorization before attributing a publication to an organization', async () => {
    await service.createContent('session-token', {
      type: 'text', title: 'Institutional update', visibility: 'public', organization_id: organizationId,
    });

    expect(rpcSpy).toHaveBeenCalledWith('resa_can_publish_institutional_content', 'session-token', {
      p_organization_id: organizationId, p_ministry_id: null,
    });
    expect(postSpy).toHaveBeenCalledWith('resa_contents', 'session-token', expect.objectContaining({
      author_id: ACTOR_ID, organization_id: organizationId, ministry_id: null,
    }));
  });

  it('rejects an organization attribution when the server denies publication', async () => {
    rpcSpy.mockResolvedValueOnce(false as never);

    await expect(service.createContent('session-token', {
      type: 'text', title: 'Unauthorized update', organization_id: organizationId,
    })).rejects.toThrow('Não tem autorização');

    expect(postSpy).not.toHaveBeenCalled();
  });

  it('requires an organization and server authorization for ministry attribution', async () => {
    await expect(service.createContent('session-token', {
      type: 'text', title: 'Invalid attribution', ministry_id: ministryId,
    })).rejects.toThrow('organization_id is required');

    expect(rpcSpy).not.toHaveBeenCalled();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('rejects malformed organization and ministry identifiers before database writes', async () => {
    await expect(service.createContent('session-token', {
      type: 'text', title: 'Invalid organization', organization_id: 'not-a-uuid',
    })).rejects.toThrow('organization_id is invalid');

    await expect(service.createContent('session-token', {
      type: 'text', title: 'Invalid ministry', organization_id: organizationId, ministry_id: 'not-a-uuid',
    })).rejects.toThrow('ministry_id is invalid');

    expect(rpcSpy).not.toHaveBeenCalled();
    expect(postSpy).not.toHaveBeenCalled();
  });
});


describe('ResaSocialService direct publication lookup', () => {
  let service: ResaSocialService;
  let getSpy: jest.SpyInstance;
  let rpcSpy: jest.SpyInstance;
  const content = {
    id: '33333333-3333-4333-8333-333333333333',
    author_id: FOLLOWED_ID,
    type: 'text',
    visibility: 'public',
    moderation_status: 'active',
  };

  beforeEach(() => {
    const identity = { getCurrentUser: jest.fn().mockResolvedValue({ id: ACTOR_ID }) };
    service = new ResaSocialService(identity as never, new ResaRecommendationService());
    getSpy = jest.spyOn(SupabaseRestClient.prototype, 'get').mockImplementation(async (table: string) => {
      if (table === 'resa_contents') return [content] as never;
      if (table === 'resa_saves' || table === 'resa_reactions' || table === 'resa_shares') return [{ content_id: content.id }] as never;
      return [] as never;
    });
    rpcSpy = jest.spyOn(SupabaseRestClient.prototype, 'rpc').mockImplementation(async (name: string) => {
      if (name === 'resa_profiles_for_ids') {
        return [{ id: FOLLOWED_ID, display_name: 'Author Name', avatar_url: 'https://example.test/avatar.webp' }] as never;
      }
      if (name === 'resa_content_engagement_counts') {
        return [{ content_id: content.id, reaction_count: 7, comment_count: 3, share_count: 2 }] as never;
      }
      return [] as never;
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('returns the author, engagement totals and viewer interaction state for an active direct link', async () => {
    const result = await service.getContentById('session-token', content.id);

    expect(getSpy).toHaveBeenCalledWith(
      'resa_contents',
      'session-token',
      expect.stringContaining('&moderation_status=eq.active'),
    );
    expect(rpcSpy).toHaveBeenCalledWith('resa_profiles_for_ids', 'session-token', { p_user_ids: [FOLLOWED_ID] });
    expect(rpcSpy).toHaveBeenCalledWith('resa_content_engagement_counts', 'session-token', { p_content_ids: [content.id] });
    expect(result).toEqual(expect.objectContaining({
      author_display_name: 'Author Name',
      author_avatar_url: 'https://example.test/avatar.webp',
      reaction_count: 7,
      comment_count: 3,
      share_count: 2,
      viewer_saved: true,
      viewer_reacted: true,
      viewer_reposted: true,
    }));
  });

  it('does not resolve a publication that is absent or excluded by active moderation filtering', async () => {
    getSpy.mockResolvedValueOnce([] as never);

    await expect(service.getContentById('session-token', content.id))
      .rejects.toThrow('RESA publication not found');
    expect(rpcSpy).not.toHaveBeenCalled();
  });
});


describe('ResaSocialService profile cover privacy', () => {
  let service: ResaSocialService;
  let getSpy: jest.SpyInstance;
  let rpcSpy: jest.SpyInstance;
  let countSpy: jest.SpyInstance;
  let signSpy: jest.SpyInstance;

  beforeEach(() => {
    const identity = { getCurrentUser: jest.fn().mockResolvedValue({ id: ACTOR_ID }) };
    service = new ResaSocialService(identity as never, new ResaRecommendationService());
    getSpy = jest.spyOn(SupabaseRestClient.prototype, 'get').mockResolvedValue([] as never);
    rpcSpy = jest.spyOn(SupabaseRestClient.prototype, 'rpc');
    countSpy = jest.spyOn(SupabaseRestClient.prototype, 'count').mockResolvedValue(0);
    signSpy = jest.spyOn(SupabaseRestClient.prototype, 'createSignedStorageUrl')
      .mockResolvedValue('https://storage.example.test/signed/cover');
  });

  afterEach(() => jest.restoreAllMocks());

  it('issues a signed cover URL only after the privacy-aware database function returns an owned path', async () => {
    const path = FOLLOWED_ID + '/cover-22222222-2222-4222-8222-222222222222-1796657742974.webp';
    rpcSpy.mockImplementation(async (name: string) => {
      if (name === 'resa_public_profile') return [{
        id: FOLLOWED_ID,
        display_name: 'Followed member',
        private_locked: false,
      }] as never;
      if (name === 'resa_profile_cover_path') return path as never;
      return [] as never;
    });

    const result = await service.publicProfile('session-token', FOLLOWED_ID);

    expect(rpcSpy).toHaveBeenCalledWith('resa_profile_cover_path', 'session-token', { p_user_id: FOLLOWED_ID });
    expect(signSpy).toHaveBeenCalledWith('resa-profile-covers', path, 'session-token', 300);
    expect(result.profile.cover_url).toBe('https://storage.example.test/signed/cover');
  });

  it('does not sign or expose a cover when the privacy-aware database function returns no path', async () => {
    rpcSpy.mockImplementation(async (name: string) => {
      if (name === 'resa_public_profile') return [{
        id: FOLLOWED_ID,
        display_name: null,
        private_locked: true,
      }] as never;
      if (name === 'resa_profile_cover_path') return null as never;
      return [] as never;
    });

    const result = await service.publicProfile('session-token', FOLLOWED_ID);

    expect(signSpy).not.toHaveBeenCalled();
    expect(result.profile.cover_url).toBeNull();
    expect(result.stats).toEqual({ followers_count: 0, following_count: 0, publications_count: 0, reactions_count: 0, comments_count: 0, shares_count: 0 });
    expect(countSpy).not.toHaveBeenCalled();
  });

  it('returns aggregate engagement metrics from the privacy-aware profile analytics RPC', async () => {
    rpcSpy.mockImplementation(async (name: string) => {
      if (name === 'resa_public_profile') return [{
        id: FOLLOWED_ID,
        display_name: 'Followed member',
        private_locked: false,
      }] as never;
      if (name === 'resa_profile_cover_path') return null as never;
      if (name === 'resa_profile_engagement_stats') return [{
        reaction_count: 124,
        comment_count: 36,
        share_count: 18,
      }] as never;
      return [] as never;
    });

    const result = await service.publicProfile('session-token', FOLLOWED_ID);

    expect(rpcSpy).toHaveBeenCalledWith('resa_profile_engagement_stats', 'session-token', {
      p_user_id: FOLLOWED_ID,
    });
    expect(result.stats).toEqual({
      followers_count: 0,
      following_count: 0,
      publications_count: 0,
      reactions_count: 124,
      comments_count: 36,
      shares_count: 18,
    });
  });
});

