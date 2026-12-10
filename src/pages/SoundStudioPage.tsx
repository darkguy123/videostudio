import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Music, Plus, Trash2, Upload, Volume2 } from 'lucide-react';
import { useEditorStore } from '../lib/editorStore';
import { useAuth } from '../lib/auth';
import { uploadFileToAaPanel } from '../lib/aapanelStorage';
import type { AudioTrackKind } from '../lib/editorTypes';
import { encodeWavBlob } from '../lib/voiceAndLipSync';

const BUILTIN_SFX: { name: string; kind: AudioTrackKind; duration: number; freq: number; mod: number }[] = [
  { name: 'Hospital Room Ambience', kind: 'ambient', duration: 8, freq: 110, mod: 0.5 },
  { name: 'Office Background Hum', kind: 'ambient', duration: 8, freq: 95, mod: 0.3 },
  { name: 'Park Birds & Breeze', kind: 'ambient', duration: 8, freq: 640, mod: 3.5 },
  { name: 'Footsteps (Walking)', kind: 'sfx', duration: 3, freq: 140, mod: 4 },
  { name: 'Vehicle Passing', kind: 'sfx', duration: 3, freq: 85, mod: 1.2 },
  { name: 'Gentle Explainer Music', kind: 'music', duration: 10, freq: 261.6, mod: 2 },
  { name: 'Transition Whoosh', kind: 'sfx', duration: 1.5, freq: 320, mod: 6 },
];

function createProceduralAudioUrl(freq: number, mod: number, duration: number, kind: AudioTrackKind): string {
  const sampleRate = 22050;
  const len = Math.floor(sampleRate * duration);
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sampleRate;
    if (kind === 'ambient') {
      const noise = (Math.random() * 2 - 1) * 0.04;
      buf[i] = Math.sin(2 * Math.PI * freq * t) * 0.06 * (0.6 + 0.4 * Math.sin(t * mod)) + noise;
    } else if (kind === 'music') {
      const chord = Math.sin(2 * Math.PI * freq * t) + Math.sin(2 * Math.PI * (freq * 1.25) * t) + Math.sin(2 * Math.PI * (freq * 1.5) * t);
      buf[i] = chord * 0.08 * (0.7 + 0.3 * Math.sin(Math.PI * mod * t));
    } else {
      const pulse = Math.pow(Math.max(0, Math.sin(Math.PI * mod * t)), 4);
      buf[i] = Math.sin(2 * Math.PI * freq * t) * pulse * 0.25;
    }
  }
  return URL.createObjectURL(encodeWavBlob(buf, sampleRate));
}

export default function SoundStudioPage() {
  const { user } = useAuth();
  const { projectId, doc, currentTime, addAudioTrack, updateAudioTrack, deleteAudioTrack } = useEditorStore();
  const [notice, setNotice] = useState<string | null>(null);
  const active = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];

  const addBuiltin = (item: (typeof BUILTIN_SFX)[number]) => {
    const url = createProceduralAudioUrl(item.freq, item.mod, item.duration, item.kind);
    addAudioTrack({
      name: item.name,
      kind: item.kind,
      startTime: Number(currentTime.toFixed(2)),
      duration: item.duration,
      volume: item.kind === 'ambient' || item.kind === 'music' ? 0.35 : 0.75,
      fadeIn: 0.4,
      fadeOut: 0.4,
      loop: item.kind === 'ambient' || item.kind === 'music',
      pan: 0,
      url,
    });
    setNotice(`Added "${item.name}" to ${item.kind} track.`);
  };

  const handleUpload = async (file: File, kind: AudioTrackKind) => {
    const uploaded = await uploadFileToAaPanel(file, 'audio', user?.id ?? 'anonymous', file.name);
    const url = uploaded.url;
    const audio = new Audio(url);
    audio.addEventListener('loadedmetadata', () => {
      addAudioTrack({
        name: file.name.replace(/\.[^.]+$/, ''),
        kind,
        startTime: Number(currentTime.toFixed(2)),
        duration: Number.isFinite(audio.duration) ? Number(audio.duration.toFixed(2)) : 5,
        volume: 0.7,
        fadeIn: 0.2,
        fadeOut: 0.2,
        loop: false,
        pan: 0,
        url,
      });
    });
    setNotice(`Uploaded "${file.name}".`);
  };

  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <Music className="mx-auto mb-3 text-accent-soft" size={36} />
        <h1 className="text-2xl font-bold text-white">Sound Studio</h1>
        <p className="mt-2 text-sm text-slate-400">Open a project first to mix sound effects, ambience, and background music.</p>
        <Link to="/app/projects" className="btn-primary mt-5 inline-flex">Go to My Projects</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Sound Studio</h1>
          <p className="text-sm text-slate-400">
            Web Audio API mixer for Dialogue, Narration, SFX, Background Music, and Ambient tracks.
          </p>
        </div>
        <div className="flex gap-2">
          <label className="btn-secondary cursor-pointer text-xs">
            <Upload size={14} /> Upload SFX / Music
            <input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f, 'sfx'); e.target.value = ''; }} />
          </label>
          <Link to={`/app/project/${projectId}`} className="btn-primary text-xs">Open in Video Editor</Link>
        </div>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Built-in Sound Library */}
        <div className="card space-y-3 p-5 lg:col-span-5 text-xs">
          <h2 className="text-base font-semibold text-white">Built-in SFX, Ambience &amp; Music</h2>
          <div className="space-y-2">
            {BUILTIN_SFX.map((item) => (
              <div key={item.name} className="flex items-center justify-between rounded-lg border border-white/10 bg-navy-800 px-3 py-2">
                <div>
                  <p className="font-medium text-white">{item.name}</p>
                  <p className="text-[11px] text-slate-400">{item.kind} · {item.duration}s</p>
                </div>
                <button type="button" onClick={() => addBuiltin(item)} className="btn-primary !px-2.5 !py-1 text-xs">
                  <Plus size={12} /> Add
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Active Audio Tracks Mixer */}
        <div className="card space-y-3 p-5 lg:col-span-7 text-xs">
          <h2 className="text-base font-semibold text-white">Scene Audio Mixer ({active.audioTracks?.length ?? 0} tracks)</h2>
          <div className="space-y-3">
            {(active.audioTracks ?? []).map((trk) => (
              <div key={trk.id} className="rounded-xl border border-white/10 bg-navy-800 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-accent/20 px-2 py-0.5 text-[10px] uppercase text-accent-soft">{trk.kind}</span>
                    <span className="font-semibold text-white">{trk.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => new Audio(trk.url).play()} className="btn-secondary !px-2 !py-1 text-[11px]">
                      <Volume2 size={12} /> Preview
                    </button>
                    <button type="button" onClick={() => deleteAudioTrack(trk.id)} className="btn-secondary !px-2 !py-1 text-[11px] hover:!bg-red-500/20">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  <label className="text-[10px] text-slate-400">Start (s)
                    <input type="number" step={0.1} value={trk.startTime} onChange={(e) => updateAudioTrack(trk.id, { startTime: Math.max(0, Number(e.target.value) || 0) })} className="input !py-0.5 text-[11px]" />
                  </label>
                  <label className="text-[10px] text-slate-400">Dur (s)
                    <input type="number" step={0.1} value={trk.duration} onChange={(e) => updateAudioTrack(trk.id, { duration: Math.max(0.2, Number(e.target.value) || 1) })} className="input !py-0.5 text-[11px]" />
                  </label>
                  <label className="text-[10px] text-slate-400">Volume
                    <input type="number" step={0.05} min={0} max={1} value={trk.volume} onChange={(e) => updateAudioTrack(trk.id, { volume: Math.max(0, Math.min(1, Number(e.target.value) || 0)) })} className="input !py-0.5 text-[11px]" />
                  </label>
                  <label className="text-[10px] text-slate-400">Fade In
                    <input type="number" step={0.1} min={0} value={trk.fadeIn ?? 0} onChange={(e) => updateAudioTrack(trk.id, { fadeIn: Math.max(0, Number(e.target.value) || 0) })} className="input !py-0.5 text-[11px]" />
                  </label>
                  <label className="text-[10px] text-slate-400">Fade Out
                    <input type="number" step={0.1} min={0} value={trk.fadeOut ?? 0} onChange={(e) => updateAudioTrack(trk.id, { fadeOut: Math.max(0, Number(e.target.value) || 0) })} className="input !py-0.5 text-[11px]" />
                  </label>
                  <label className="text-[10px] text-slate-400">Pan (-1..1)
                    <input type="number" step={0.1} min={-1} max={1} value={trk.pan ?? 0} onChange={(e) => updateAudioTrack(trk.id, { pan: Math.max(-1, Math.min(1, Number(e.target.value) || 0)) })} className="input !py-0.5 text-[11px]" />
                  </label>
                </div>
              </div>
            ))}
            {(!active.audioTracks || active.audioTracks.length === 0) && (
              <p className="py-8 text-center text-slate-500">No audio tracks in this scene yet. Add one from the library or upload.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
