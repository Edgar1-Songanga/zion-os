import { BadRequestException } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { IdentityService } from './identity.service';
import { SupabaseRestClient } from '../../common/supabase/supabase-rest.client';
import { env } from '../../config/env';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const COVER_PATH = USER_ID + '/cover-22222222-2222-4222-8222-222222222222-1796657742974.webp';
const ORIGINAL_SUPABASE_URL = env.supabaseUrl;

describe('ProfileService private profile covers', () => {
  let service: ProfileService;
  let getSpy: jest.SpyInstance;
  let patchSpy: jest.SpyInstance;
  let signSpy: jest.SpyInstance;

  beforeEach(() => {
    env.supabaseUrl = 'https://project.supabase.co';
    const identity = { getCurrentUser: jest.fn().mockResolvedValue({ id: USER_ID, email: 'member@example.test' }) };
    service = new ProfileService(identity as unknown as IdentityService);
    getSpy = jest.spyOn(SupabaseRestClient.prototype, 'get');
    patchSpy = jest.spyOn(SupabaseRestClient.prototype, 'patch');
    signSpy = jest.spyOn(SupabaseRestClient.prototype, 'createSignedStorageUrl')
      .mockResolvedValue('https://storage.example.test/signed/profile-cover');
  });

  afterEach(() => {
    env.supabaseUrl = ORIGINAL_SUPABASE_URL;
    jest.restoreAllMocks();
  });

  it('accepts an avatar URL only from the authenticated user public media namespace', async () => {
    const avatarUrl = `https://project.supabase.co/storage/v1/object/public/resa-media/${USER_ID}/avatar-22222222-2222-4222-8222-222222222222.webp`;
    patchSpy.mockResolvedValue([{ id: USER_ID, avatar_url: avatarUrl }] as never);

    await service.update('session-token', { avatar_url: avatarUrl });

    expect(patchSpy).toHaveBeenCalledWith('profiles', 'session-token', { avatar_url: avatarUrl }, '?id=eq.' + USER_ID);
  });

  it.each([
    'https://attacker.example/avatar.png',
    `https://project.supabase.co/storage/v1/object/public/resa-media/22222222-2222-4222-8222-222222222222/avatar-22222222-2222-4222-8222-222222222222.webp`,
    `https://project.supabase.co/storage/v1/object/public/resa-media/${USER_ID}/other-file.webp`,
    `https://project.supabase.co/storage/v1/object/public/resa-media/${USER_ID}/avatar-22222222-2222-4222-8222-222222222222.svg`,
  ])('rejects an avatar URL outside the owned supported media namespace', async (avatarUrl) => {
    await expect(service.update('session-token', { avatar_url: avatarUrl })).rejects.toBeInstanceOf(BadRequestException);
    expect(patchSpy).not.toHaveBeenCalled();
  });

  it('returns a short-lived signed URL for the authenticated member cover', async () => {
    getSpy.mockResolvedValue([{
      id: USER_ID,
      display_name: 'Member',
      first_name: 'Member',
      last_name: 'One',
      avatar_url: null,
      cover_path: COVER_PATH,
      bio: null,
      country_code: 'AO',
      locale: 'pt',
      timezone: 'Africa/Luanda',
      privacy: {},
    }] as never);

    const result = await service.getOrCreate('session-token');

    expect(getSpy).toHaveBeenCalledWith('profiles', 'session-token', expect.stringContaining('cover_path'));
    expect(signSpy).toHaveBeenCalledWith('resa-profile-covers', COVER_PATH, 'session-token', 300);
    expect(result.cover_url).toBe('https://storage.example.test/signed/profile-cover');
    expect(result.cover_path).toBe(COVER_PATH);
  });

  it('persists and signs only a cover object inside the authenticated user namespace', async () => {
    patchSpy.mockResolvedValue([{
      id: USER_ID,
      display_name: 'Member',
      first_name: 'Member',
      last_name: 'One',
      avatar_url: null,
      cover_path: COVER_PATH,
      bio: null,
      country_code: 'AO',
      locale: 'pt',
      timezone: 'Africa/Luanda',
      privacy: {},
    }] as never);

    const result = await service.update('session-token', { cover_path: COVER_PATH });

    expect(patchSpy).toHaveBeenCalledWith('profiles', 'session-token', { cover_path: COVER_PATH }, '?id=eq.' + USER_ID);
    expect(signSpy).toHaveBeenCalledWith('resa-profile-covers', COVER_PATH, 'session-token', 300);
    expect(result?.cover_url).toBe('https://storage.example.test/signed/profile-cover');
  });

  it('rejects a cover path owned by another member before writing', async () => {
    const foreignPath = '22222222-2222-4222-8222-222222222222/cover-22222222-2222-4222-8222-222222222222-1796657742974.webp';

    await expect(service.update('session-token', { cover_path: foreignPath }))
      .rejects.toBeInstanceOf(BadRequestException);

    expect(patchSpy).not.toHaveBeenCalled();
    expect(signSpy).not.toHaveBeenCalled();
  });

  it('does not persist a cover path when Storage cannot verify the uploaded object', async () => {
    signSpy.mockRejectedValue(new Error('Storage object is not available'));

    await expect(service.update('session-token', { cover_path: COVER_PATH }))
      .rejects.toThrow('Storage object is not available');

    expect(patchSpy).not.toHaveBeenCalled();
  });

  it('does not issue a signed URL when a member has no cover', async () => {
    getSpy.mockResolvedValue([{
      id: USER_ID,
      display_name: 'Member',
      first_name: 'Member',
      last_name: 'One',
      avatar_url: null,
      cover_path: null,
      bio: null,
      country_code: 'AO',
      locale: 'pt',
      timezone: 'Africa/Luanda',
      privacy: {},
    }] as never);

    const result = await service.getOrCreate('session-token');

    expect(result.cover_url).toBeNull();
    expect(signSpy).not.toHaveBeenCalled();
  });
});
