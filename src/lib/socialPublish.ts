import { getAaPanelConfig } from './aapanelStorage';

export type SocialPlatform = 'facebook' | 'instagram' | 'tiktok' | 'youtube_shorts';

export interface SocialAccountConfig {
  accessToken: string;
  accountId?: string; // Facebook Page ID, IG User ID, or TikTok Open ID
  accountName?: string;
}

export type SocialAccountsMap = Partial<Record<SocialPlatform, SocialAccountConfig>>;

const LS_SOCIAL_KEY = 'ces_social_accounts';

export const SOCIAL_PLATFORMS: {
  id: SocialPlatform;
  label: string;
  shortLabel: string;
  idLabel: string;
  uploadStudioUrl: string;
  accentClass: string;
}[] = [
  {
    id: 'youtube_shorts',
    label: 'YouTube Shorts',
    shortLabel: 'Shorts',
    idLabel: 'Channel Name (optional)',
    uploadStudioUrl: 'https://studio.youtube.com',
    accentClass: 'bg-red-600 hover:bg-red-500 text-white',
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    shortLabel: 'TikTok',
    idLabel: 'TikTok Open ID',
    uploadStudioUrl: 'https://www.tiktok.com/creator-center/upload',
    accentClass: 'bg-slate-900 hover:bg-slate-800 text-white border border-white/20',
  },
  {
    id: 'instagram',
    label: 'Instagram Reels',
    shortLabel: 'Instagram',
    idLabel: 'IG Business User ID',
    uploadStudioUrl: 'https://www.instagram.com',
    accentClass: 'bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500 hover:opacity-90 text-white',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    shortLabel: 'Facebook',
    idLabel: 'Facebook Page ID',
    uploadStudioUrl: 'https://business.facebook.com/latest/composer',
    accentClass: 'bg-blue-600 hover:bg-blue-500 text-white',
  },
];

export function getSocialAccounts(): SocialAccountsMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LS_SOCIAL_KEY);
    return raw ? (JSON.parse(raw) as SocialAccountsMap) : {};
  } catch {
    return {};
  }
}

export function saveSocialAccount(platform: SocialPlatform, cfg: SocialAccountConfig | null): SocialAccountsMap {
  const current = getSocialAccounts();
  if (!cfg || !cfg.accessToken.trim()) {
    delete current[platform];
  } else {
    current[platform] = {
      accessToken: cfg.accessToken.trim(),
      accountId: cfg.accountId?.trim() || undefined,
      accountName: cfg.accountName?.trim() || undefined,
    };
  }
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LS_SOCIAL_KEY, JSON.stringify(current));
  }
  return current;
}

export interface PublishVideoInput {
  platform: SocialPlatform;
  blob: Blob;
  filename: string;
  title: string;
  caption: string;
  publicVideoUrl?: string;
}

export interface PublishVideoResult {
  ok: boolean;
  needsAuth?: boolean;
  postId?: string;
  postUrl?: string;
  message: string;
}

async function publishYouTubeDirect(
  token: string,
  blob: Blob,
  title: string,
  caption: string,
): Promise<PublishVideoResult> {
  const shortTitle = title.includes('#Shorts') ? title : `${title} #Shorts`.slice(0, 100);
  const metadata = {
    snippet: {
      title: shortTitle,
      description: `${caption}\n\n#Shorts`,
      categoryId: '22',
    },
    status: {
      privacyStatus: 'public',
      selfDeclaredMadeForKids: false,
    },
  };

  const boundary = `ces_${Date.now()}`;
  const metaPart =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: ${blob.type || 'video/webm'}\r\n\r\n`;
  const endPart = `\r\n--${boundary}--`;
  const body = new Blob([metaPart, blob, endPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body,
    },
  );
  const data = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!res.ok || !data.id) {
    return {
      ok: false,
      message: data.error?.message || `YouTube upload failed (HTTP ${res.status}).`,
    };
  }
  return {
    ok: true,
    postId: data.id,
    postUrl: `https://youtube.com/shorts/${data.id}`,
    message: `Published to YouTube Shorts!`,
  };
}

export async function publishVideoToSocial(input: PublishVideoInput): Promise<PublishVideoResult> {
  const accounts = getSocialAccounts();
  const acct = accounts[input.platform];
  if (!acct?.accessToken) {
    const meta = SOCIAL_PLATFORMS.find((p) => p.id === input.platform);
    return {
      ok: false,
      needsAuth: true,
      message: `Connect your ${meta?.label ?? input.platform} access token to publish directly.`,
    };
  }

  // Prefer aaPanel relay when configured (handles Meta/TikTok CORS & server-side multipart uploads)
  const aa = getAaPanelConfig();
  if (aa.configured) {
    try {
      const headers: Record<string, string> = {
        'X-Social-Platform': input.platform,
        'X-Social-Token': acct.accessToken,
        'X-Social-Account-Id': acct.accountId ?? '',
        'X-Social-Title': encodeURIComponent(input.title),
        'X-Social-Caption': encodeURIComponent(input.caption),
        'X-Social-Video-Url': input.publicVideoUrl ?? '',
        'X-Filename': input.filename,
      };
      if (aa.token) headers['X-Storage-Token'] = aa.token;
      const res = await fetch(`${aa.url}/api/social/publish`, {
        method: 'POST',
        headers,
        body: input.blob,
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        postId?: string;
        postUrl?: string;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        return { ok: false, message: data.error || data.message || `Publish failed (HTTP ${res.status}).` };
      }
      return {
        ok: true,
        postId: data.postId,
        postUrl: data.postUrl,
        message: data.message || `Published to ${input.platform}!`,
      };
    } catch (e) {
      return {
        ok: false,
        message: e instanceof Error ? e.message : 'Failed to reach aaPanel social publish relay.',
      };
    }
  }

  // Direct browser upload for YouTube Shorts
  if (input.platform === 'youtube_shorts') {
    return publishYouTubeDirect(acct.accessToken, input.blob, input.title, input.caption);
  }

  return {
    ok: false,
    message: `Configure aaPanel Storage URL in Admin to relay ${input.platform} uploads without browser CORS limits.`,
  };
}
