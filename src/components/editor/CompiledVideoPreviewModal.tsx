import { useState } from 'react';
import { Check, Download, ExternalLink, Loader2, Share2, X } from 'lucide-react';
import {
  getSocialAccounts,
  publishVideoToSocial,
  saveSocialAccount,
  SOCIAL_PLATFORMS,
  type SocialPlatform,
} from '../../lib/socialPublish';

function SocialIcon({ platform }: { platform: SocialPlatform }) {
  switch (platform) {
    case 'youtube_shorts':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.2 31.2 0 0 0 0 12a31.2 31.2 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.2 31.2 0 0 0 24 12a31.2 31.2 0 0 0-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
        </svg>
      );
    case 'tiktok':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M19.6 6.7a4.8 4.8 0 0 1-3.8-4.5V1.5h-3.4v13.8a2.9 2.9 0 1 1-2-2.7V9.1a6.4 6.4 0 1 0 5.4 6.3V8.3a8.2 8.2 0 0 0 4.8 1.6V6.5c-.3 0-.7.1-1 .2z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.4 5.6 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.6 18.4 4 16.4 4H7.6zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
        </svg>
      );
    case 'facebook':
      return (
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
          <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.24.19 2.24.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z" />
        </svg>
      );
  }
}

export function CompiledVideoPreviewModal({
  videoUrl,
  videoBlob,
  filename,
  defaultTitle,
  publicVideoUrl,
  onClose,
}: {
  videoUrl: string;
  videoBlob: Blob;
  filename: string;
  defaultTitle: string;
  publicVideoUrl?: string;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(defaultTitle || 'My 3D Cartoon Explainer');
  const [caption, setCaption] = useState('Created with Cartoon Explainer Studio #3DAnimation #ExplainerVideo');
  const [accounts, setAccounts] = useState(() => getSocialAccounts());
  const [publishing, setPublishing] = useState<SocialPlatform | null>(null);
  const [connectTarget, setConnectTarget] = useState<SocialPlatform | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [accountIdInput, setAccountIdInput] = useState('');
  const [statusMap, setStatusMap] = useState<Partial<Record<SocialPlatform, { ok: boolean; msg: string; url?: string }>>>({});

  const handlePublish = async (platform: SocialPlatform) => {
    setPublishing(platform);
    const res = await publishVideoToSocial({
      platform,
      blob: videoBlob,
      filename,
      title,
      caption,
      publicVideoUrl,
    });
    setPublishing(null);

    if (res.needsAuth) {
      setConnectTarget(platform);
      setTokenInput('');
      setAccountIdInput(accounts[platform]?.accountId ?? '');
    }
    setStatusMap((prev) => ({
      ...prev,
      [platform]: { ok: res.ok, msg: res.message, url: res.postUrl },
    }));
  };

  const handleSaveConnect = () => {
    if (!connectTarget) return;
    const updated = saveSocialAccount(connectTarget, {
      accessToken: tokenInput,
      accountId: accountIdInput,
    });
    setAccounts({ ...updated });
    const target = connectTarget;
    setConnectTarget(null);
    if (tokenInput.trim()) {
      handlePublish(target);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const file = new File([videoBlob], filename, { type: videoBlob.type || 'video/webm' });
      try {
        await navigator.share({ title, text: caption, files: [file] });
      } catch {
        // User cancelled native share
      }
    }
  };

  const activeMeta = SOCIAL_PLATFORMS.find((p) => p.id === connectTarget);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-2xl max-h-[92vh] overflow-y-auto p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">Compiled Video Preview &amp; Publish</h2>
            <p className="text-xs text-slate-400">Preview your full compiled video and publish directly to social platforms.</p>
          </div>
          <button type="button" onClick={onClose} className="btn-secondary !p-2" aria-label="Close preview">
            <X size={16} />
          </button>
        </div>

        <video src={videoUrl} controls autoPlay className="aspect-video w-full rounded-xl border border-white/10 bg-black" />

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-slate-300">
            Video Title
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input mt-1 !py-1.5 text-xs"
            />
          </label>
          <label className="block text-xs text-slate-300">
            Caption &amp; Hashtags
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="input mt-1 !py-1.5 text-xs"
            />
          </label>
        </div>

        <div className="space-y-2 border-t border-white/10 pt-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Publish Straight to Social Accounts
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SOCIAL_PLATFORMS.map((p) => {
              const connected = Boolean(accounts[p.id]?.accessToken);
              const busy = publishing === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handlePublish(p.id)}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold shadow transition ${p.accentClass}`}
                >
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <SocialIcon platform={p.id} />}
                  <span>{p.shortLabel}</span>
                  {connected && <Check size={12} className="opacity-90" />}
                </button>
              );
            })}
          </div>
        </div>

        {connectTarget && activeMeta && (
          <div className="space-y-2.5 rounded-xl border border-accent/40 bg-accent/10 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white">Connect {activeMeta.label} Account</span>
              <a
                href={activeMeta.uploadStudioUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-accent-soft hover:underline"
              >
                Open Creator Studio <ExternalLink size={11} />
              </a>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={`${activeMeta.label} OAuth Access Token`}
                className="input !py-1.5 text-xs"
              />
              <input
                value={accountIdInput}
                onChange={(e) => setAccountIdInput(e.target.value)}
                placeholder={activeMeta.idLabel}
                className="input !py-1.5 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConnectTarget(null)} className="btn-secondary !py-1 text-xs">
                Cancel
              </button>
              <button type="button" onClick={handleSaveConnect} className="btn-primary !py-1 text-xs">
                Save &amp; Publish
              </button>
            </div>
          </div>
        )}

        {Object.entries(statusMap).length > 0 && (
          <div className="space-y-1.5">
            {Object.entries(statusMap).map(([plat, st]) =>
              st ? (
                <div
                  key={plat}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                    st.ok
                      ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <span>{st.msg}</span>
                  {st.url && (
                    <a href={st.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold underline">
                      View Post <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              ) : null,
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex gap-2">
            <a href={videoUrl} download={filename} className="btn-secondary !py-2 text-xs">
              <Download size={14} /> Download {filename}
            </a>
            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
              <button type="button" onClick={handleNativeShare} className="btn-secondary !py-2 text-xs">
                <Share2 size={14} /> Share via Device
              </button>
            )}
          </div>
          <button type="button" onClick={onClose} className="btn-primary !py-2 text-xs">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
