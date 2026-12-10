import { useEffect, useState } from 'react';
import { Mic, Music, Play, RefreshCw, Square, Trash2, Volume2, Plus } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';
import type { MouthShape } from '../../lib/editorTypes';
import {
  estimateDialogueDuration,
  getAvailableVoices,
  speakDialogueLine,
  stopSpeech,
} from '../../lib/voiceAndLipSync';

const MOUTH_SHAPES: MouthShape[] = [
  'rest', 'closed', 'open', 'wide', 'round', 'A_E', 'O', 'U', 'F_V', 'L', 'M_B_P', 'smile',
];

export function VoiceAudioPanel() {
  const {
    doc,
    currentTime,
    setCurrentTime,
    addDialogueLine,
    updateDialogueLine,
    deleteDialogueLine,
    regenerateDialogueMouth,
    addAudioTrack,
    updateAudioTrack,
    deleteAudioTrack,
  } = useEditorStore();

  const scene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const characters = scene.objects.filter((o) => o.kind === 'character');

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getAvailableVoices());
  const [speakerId, setSpeakerId] = useState<string>(characters[0]?.id ?? '');
  const [newText, setNewText] = useState('');
  const [expandedLipId, setExpandedLipId] = useState<string | null>(null);
  const [playingAudioId, setPlayingAudioId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refresh = () => setVoices(getAvailableVoices());
    refresh();
    window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', refresh);
    };
  }, []);

  const handleAddDialogue = () => {
    const clean = newText.trim();
    if (!clean) return;
    const char = characters.find((c) => c.id === speakerId) ?? characters[0];
    addDialogueLine({
      speaker: char?.name ?? 'Narrator',
      characterId: char?.id,
      text: clean,
      startTime: Number(currentTime.toFixed(2)),
      duration: estimateDialogueDuration(clean, 1),
      voiceURI: voices[0]?.voiceURI,
      rate: 1,
      pitch: 1,
      volume: 1,
    });
    setNewText('');
  };

  const handleAudioUpload = (file: File) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio(url);
    audio.addEventListener('loadedmetadata', () => {
      addAudioTrack({
        name: file.name.replace(/\.[^.]+$/, ''),
        kind: 'music',
        startTime: Number(currentTime.toFixed(2)),
        duration: Number.isFinite(audio.duration) ? Number(audio.duration.toFixed(2)) : 5,
        volume: 0.7,
        url,
      });
    });
    audio.addEventListener('error', () => {
      addAudioTrack({
        name: file.name.replace(/\.[^.]+$/, ''),
        kind: 'music',
        startTime: Number(currentTime.toFixed(2)),
        duration: 5,
        volume: 0.7,
        url,
      });
    });
  };

  const previewAudioTrack = (id: string, url: string, volume: number) => {
    setPlayingAudioId(id);
    const el = new Audio(url);
    el.volume = Math.max(0, Math.min(1, volume));
    el.onended = () => setPlayingAudioId(null);
    el.onerror = () => setPlayingAudioId(null);
    el.play().catch(() => setPlayingAudioId(null));
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Dialogue & Web Speech TTS */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-white">
            <Mic size={14} className="text-accent-soft" /> Dialogue &amp; Lip-Sync
          </span>
          <button
            type="button"
            onClick={stopSpeech}
            className="btn-secondary !px-2 !py-0.5 text-[11px]"
            title="Stop speech"
          >
            <Square size={10} /> Stop
          </button>
        </div>

        <div className="space-y-2 rounded-lg border border-white/10 bg-navy-800/60 p-2.5">
          {characters.length > 0 && (
            <select
              aria-label="Speaker character"
              value={speakerId}
              onChange={(e) => setSpeakerId(e.target.value)}
              className="input !py-1 text-xs"
            >
              {characters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <textarea
            rows={2}
            placeholder="Type dialogue line for Web Speech TTS & lip-sync…"
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            className="input !py-1.5 text-xs"
          />
          <button type="button" onClick={handleAddDialogue} className="btn-primary w-full !py-1.5 text-xs">
            <Plus size={13} /> Add Dialogue at {currentTime.toFixed(1)}s
          </button>
        </div>

        {scene.dialogueLines && scene.dialogueLines.length > 0 ? (
          <div className="space-y-2">
            {scene.dialogueLines.map((line) => (
              <div key={line.id} className="space-y-2 rounded-lg border border-white/10 bg-navy-800 p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => setCurrentTime(line.startTime)}
                    className="truncate font-semibold text-accent-soft hover:underline"
                  >
                    {line.speaker} · {line.startTime.toFixed(1)}s
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => speakDialogueLine(line)}
                      className="rounded bg-accent/20 p-1 text-accent-soft hover:bg-accent/30"
                      title="Speak with browser TTS"
                    >
                      <Play size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => regenerateDialogueMouth(line.id)}
                      className="rounded bg-white/5 p-1 text-slate-300 hover:bg-white/10"
                      title="Regenerate lip-sync frames"
                    >
                      <RefreshCw size={11} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDialogueLine(line.id)}
                      className="rounded bg-white/5 p-1 text-slate-400 hover:text-red-400"
                      title="Delete dialogue"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={line.text}
                  onChange={(e) => updateDialogueLine(line.id, { text: e.target.value })}
                  className="input !py-1 text-[11px]"
                />

                <div className="grid grid-cols-2 gap-1.5">
                  <label className="text-[10px] text-slate-400">
                    Start (s)
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={line.startTime}
                      onChange={(e) => updateDialogueLine(line.id, { startTime: Math.max(0, Number(e.target.value) || 0) })}
                      className="input !py-0.5 text-[11px]"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Duration (s)
                    <input
                      type="number"
                      step={0.1}
                      min={0.5}
                      value={line.duration}
                      onChange={(e) => updateDialogueLine(line.id, { duration: Math.max(0.5, Number(e.target.value) || 1) })}
                      className="input !py-0.5 text-[11px]"
                    />
                  </label>
                </div>

                {voices.length > 0 && (
                  <select
                    aria-label="TTS Voice"
                    value={line.voiceURI ?? ''}
                    onChange={(e) => updateDialogueLine(line.id, { voiceURI: e.target.value })}
                    className="input !py-1 text-[11px]"
                  >
                    {voices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                )}

                <div className="grid grid-cols-2 gap-1.5">
                  <label className="text-[10px] text-slate-400">
                    Rate ({(line.rate ?? 1).toFixed(1)})
                    <input
                      type="range"
                      min={0.6}
                      max={1.8}
                      step={0.1}
                      value={line.rate ?? 1}
                      onChange={(e) => updateDialogueLine(line.id, { rate: Number(e.target.value) })}
                      className="w-full accent-indigo-500"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Pitch ({(line.pitch ?? 1).toFixed(1)})
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.1}
                      value={line.pitch ?? 1}
                      onChange={(e) => updateDialogueLine(line.id, { pitch: Number(e.target.value) })}
                      className="w-full accent-indigo-500"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedLipId(expandedLipId === line.id ? null : line.id)}
                  className="text-[11px] text-slate-300 underline hover:text-white"
                >
                  {expandedLipId === line.id ? 'Hide' : 'Edit'} Lip-Sync Frames ({line.mouthFrames?.length ?? 0})
                </button>

                {expandedLipId === line.id && line.mouthFrames && (
                  <div className="max-h-36 space-y-1 overflow-y-auto rounded border border-white/10 bg-navy-950/70 p-1.5">
                    {line.mouthFrames.map((mf, idx) => (
                      <div key={idx} className="flex items-center gap-1.5 text-[10px]">
                        <span className="w-10 font-mono text-slate-400">+{mf.timeOffset.toFixed(1)}s</span>
                        <select
                          value={mf.shape}
                          onChange={(e) => {
                            const nextFrames = line.mouthFrames!.map((f, i) =>
                              i === idx ? { ...f, shape: e.target.value as MouthShape } : f,
                            );
                            updateDialogueLine(line.id, { mouthFrames: nextFrames });
                          }}
                          className="rounded border border-white/10 bg-navy-800 px-1 py-0.5 text-white"
                        >
                          {MOUTH_SHAPES.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={mf.openness}
                          onChange={(e) => {
                            const nextFrames = line.mouthFrames!.map((f, i) =>
                              i === idx ? { ...f, openness: Number(e.target.value) } : f,
                            );
                            updateDialogueLine(line.id, { mouthFrames: nextFrames });
                          }}
                          className="flex-1 accent-indigo-500"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500">No dialogue lines yet. Add one above or generate via AI Director.</p>
        )}
      </div>

      {/* Audio Tracks (Web Audio API) */}
      <div className="space-y-3 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 font-semibold text-white">
            <Music size={14} className="text-accent-mint" /> Audio Tracks
          </span>
          <label className="btn-secondary cursor-pointer !px-2 !py-1 text-[11px]">
            + Audio File
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleAudioUpload(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {scene.audioTracks && scene.audioTracks.length > 0 ? (
          <div className="space-y-2">
            {scene.audioTracks.map((trk) => (
              <div key={trk.id} className="space-y-1.5 rounded-lg border border-white/10 bg-navy-800 p-2">
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-medium text-white">{trk.name}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => previewAudioTrack(trk.id, trk.url, trk.volume)}
                      className="rounded bg-white/5 p-1 text-accent-mint hover:bg-white/10"
                      title="Preview audio"
                    >
                      <Volume2 size={11} className={playingAudioId === trk.id ? 'animate-pulse' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteAudioTrack(trk.id)}
                      className="rounded bg-white/5 p-1 text-slate-400 hover:text-red-400"
                      title="Delete audio track"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <label className="text-[10px] text-slate-400">
                    Start
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      value={trk.startTime}
                      onChange={(e) => updateAudioTrack(trk.id, { startTime: Math.max(0, Number(e.target.value) || 0) })}
                      className="input !py-0.5 text-[11px]"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Dur
                    <input
                      type="number"
                      step={0.1}
                      min={0.5}
                      value={trk.duration}
                      onChange={(e) => updateAudioTrack(trk.id, { duration: Math.max(0.5, Number(e.target.value) || 1) })}
                      className="input !py-0.5 text-[11px]"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Vol
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={1}
                      value={trk.volume}
                      onChange={(e) => updateAudioTrack(trk.id, { volume: Math.max(0, Math.min(1, Number(e.target.value) || 0)) })}
                      className="input !py-0.5 text-[11px]"
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-slate-500">Upload MP3/WAV/OGG for background music or SFX.</p>
        )}
      </div>
    </div>
  );
}
