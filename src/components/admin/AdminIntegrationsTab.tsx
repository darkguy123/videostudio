import { useState } from 'react';
import { Check, Mic, Share2, Trash2 } from 'lucide-react';
import {
  getSocialAccounts,
  saveSocialAccount,
  SOCIAL_PLATFORMS,
  type SocialAccountsMap,
  type SocialPlatform,
} from '../../lib/socialPublish';

export function AdminIntegrationsTab() {
  const [accounts, setAccounts] = useState<SocialAccountsMap>(() => getSocialAccounts());
  const [kokoroUrl, setKokoroUrl] = useState(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem('ces_kokoro_url') ?? '' : '',
  );
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const [drafts, setDrafts] = useState<Record<SocialPlatform, { accountName: string; accountId: string; accessToken: string }>>(() => ({
    youtube_shorts: {
      accountName: accounts.youtube_shorts?.accountName ?? '',
      accountId: accounts.youtube_shorts?.accountId ?? '',
      accessToken: accounts.youtube_shorts?.accessToken ?? '',
    },
    tiktok: {
      accountName: accounts.tiktok?.accountName ?? '',
      accountId: accounts.tiktok?.accountId ?? '',
      accessToken: accounts.tiktok?.accessToken ?? '',
    },
    instagram: {
      accountName: accounts.instagram?.accountName ?? '',
      accountId: accounts.instagram?.accountId ?? '',
      accessToken: accounts.instagram?.accessToken ?? '',
    },
    facebook: {
      accountName: accounts.facebook?.accountName ?? '',
      accountId: accounts.facebook?.accountId ?? '',
      accessToken: accounts.facebook?.accessToken ?? '',
    },
  }));

  const saveSocial = (platform: SocialPlatform, label: string) => {
    const d = drafts[platform];
    const updated = saveSocialAccount(platform, d.accessToken.trim() ? d : null);
    setAccounts(updated);
    setSavedMsg(`Saved ${label} publishing credentials.`);
  };

  const clearSocial = (platform: SocialPlatform, label: string) => {
    const updated = saveSocialAccount(platform, null);
    setAccounts(updated);
    setDrafts((prev) => ({ ...prev, [platform]: { accountName: '', accountId: '', accessToken: '' } }));
    setSavedMsg(`Disconnected ${label}.`);
  };

  return (
    <div className="space-y-6">
      {savedMsg && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/15 px-4 py-2.5 text-xs text-emerald-200">
          <Check size={14} /> {savedMsg}
        </p>
      )}

      {/* Self-Hosted Kokoro TTS */}
      <section className="card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Mic size={18} className="text-indigo-400" />
          <h2 className="text-lg font-semibold text-white">Self-Hosted Kokoro TTS Endpoint</h2>
        </div>
        <p className="text-xs text-slate-400">
          Configure your Kokoro-FastAPI endpoint (e.g. <code>https://tts.yourdomain.com/v1/audio/speech</code>) used by Voice Studio and timeline TTS generation.
        </p>
        <div className="flex flex-wrap gap-2">
          <input
            type="url"
            value={kokoroUrl}
            onChange={(e) => setKokoroUrl(e.target.value)}
            placeholder="https://tts.yourdomain.com/v1/audio/speech"
            className="input flex-1 !py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                if (kokoroUrl.trim()) window.localStorage.setItem('ces_kokoro_url', kokoroUrl.trim());
                else window.localStorage.removeItem('ces_kokoro_url');
              }
              setSavedMsg(kokoroUrl.trim() ? 'Saved Kokoro TTS endpoint.' : 'Cleared Kokoro TTS endpoint.');
            }}
            className="btn-primary !py-1.5 text-xs"
          >
            Save TTS Endpoint
          </button>
        </div>
      </section>

      {/* Social Publishing Accounts */}
      <section className="card space-y-4 p-6">
        <div className="flex items-center gap-2">
          <Share2 size={18} className="text-fuchsia-400" />
          <h2 className="text-lg font-semibold text-white">Social Publishing Accounts</h2>
        </div>
        <p className="text-xs text-slate-400">
          Manage OAuth access tokens and account IDs for one-click publishing after video export.
        </p>

        <div className="grid gap-4 md:grid-cols-2">
          {SOCIAL_PLATFORMS.map((p) => {
            const connected = Boolean(accounts[p.id]?.accessToken);
            const d = drafts[p.id];
            return (
              <div key={p.id} className="space-y-3 rounded-xl border border-white/10 bg-navy-900/60 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">{p.label}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${connected ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/5 text-slate-400'}`}>
                    {connected ? 'Connected' : 'Not connected'}
                  </span>
                </div>
                <input
                  type="text"
                  placeholder="Account / Channel Name"
                  value={d.accountName}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [p.id]: { ...d, accountName: e.target.value } }))}
                  className="input !py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder={p.idLabel}
                  value={d.accountId}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [p.id]: { ...d, accountId: e.target.value } }))}
                  className="input !py-1.5 text-xs"
                />
                <input
                  type="password"
                  placeholder="Access Token"
                  value={d.accessToken}
                  onChange={(e) => setDrafts((prev) => ({ ...prev, [p.id]: { ...d, accessToken: e.target.value } }))}
                  className="input font-mono !py-1.5 text-xs"
                />
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button type="button" onClick={() => saveSocial(p.id, p.label)} className="btn-primary !px-3 !py-1 text-[11px]">
                    Save {p.shortLabel}
                  </button>
                  {connected && (
                    <button
                      type="button"
                      onClick={() => clearSocial(p.id, p.label)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 size={12} /> Disconnect
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
