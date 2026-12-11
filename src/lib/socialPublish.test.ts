import { describe, expect, it } from 'vitest';
import { publishVideoToSocial, SOCIAL_PLATFORMS } from './socialPublish';

describe('socialPublish', () => {
  it('defines all four target platforms (Facebook, Instagram, TikTok, YouTube Shorts)', () => {
    const ids = SOCIAL_PLATFORMS.map((p) => p.id);
    expect(ids).toEqual(['youtube_shorts', 'tiktok', 'instagram', 'facebook']);
  });

  it('prompts for account connection when no OAuth token is saved', async () => {
    const res = await publishVideoToSocial({
      platform: 'tiktok',
      blob: new Blob(['demo'], { type: 'video/webm' }),
      filename: 'demo.webm',
      title: 'Demo',
      caption: '#3D',
    });
    expect(res.ok).toBe(false);
    expect(res.needsAuth).toBe(true);
  });
});
