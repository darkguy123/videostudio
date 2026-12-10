import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Mic, Play, Plus, RefreshCw, Square, Trash2, Upload, Volume2 } from 'lucide-react';
import { useEditorStore } from '../lib/editorStore';
import { useAuth } from '../lib/auth';
import { uploadFileToAaPanel } from '../lib/aapanelStorage';
import {
  applyPronunciationMap,
  estimateDialogueDuration,
  generateVoiceoverAudio,
  getAvailableVoices,
  KOKORO_VOICES,
  speakDialogueLine,
  stopSpeech,
} from '../lib/voiceAndLipSync';

export default function VoiceStudioPage() {
  const { user } = useAuth();
  const {
    projectId,
    doc,
    currentTime,
    addDialogueLine,
    updateDialogueLine,
    deleteDialogueLine,
    regenerateDialogueMouth,
    addAudioTrack,
  } = useEditorStore();

  const active = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const characters = active.objects.filter((o) => o.kind === 'character');

  const [kokoroEndpoint, setKokoroEndpoint] = useState(() =>
    typeof window !== 'undefined' ? window.localStorage.getItem('ces_kokoro_url') ?? '' : '',
  );
  const [kokoroVoice, setKokoroVoice] = useState(KOKORO_VOICES[0].id);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getAvailableVoices());
  const [browserVoiceURI, setBrowserVoiceURI] = useState('');
  const [speakerId, setSpeakerId] = useState<string>(characters[0]?.id ?? '');
  const [isNarration, setIsNarration] = useState(false);
  const [text, setText] = useState('');
  const [rate, setRate] = useState(1);
  const [pitch, setPitch] = useState(1);
  const [pronunciationText, setPronunciationText] = useState('AI=A I\nDr.=Doctor');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const refresh = () => {
      const v = getAvailableVoices();
      setVoices(v);
      if (!browserVoiceURI && v[0]) setBrowserVoiceURI(v[0].voiceURI);
    };
    refresh();
    window.speechSynthesis.addEventListener?.('voiceschanged', refresh);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', refresh);
  }, [browserVoiceURI]);

  const correctionsMap = Object.fromEntries(
    pronunciationText
      .split('\n')
      .map((row) => row.split('='))
      .filter((parts) => parts.length === 2 && parts[0].trim()),
  );

  const handleGenerate = async () => {
    const clean = text.trim();
    if (!clean) return;
    setBusy(true);
    setStatus(null);
    try {
      const normalized = applyPronunciationMap(clean, correctionsMap);
      const dur = estimateDialogueDuration(normalized, rate);
      const { blob, url: localUrl, source } = await generateVoiceoverAudio(normalized, {
        kokoroEndpoint,
        kokoroVoice,
        rate,
        pitch,
        duration: dur,
      });
      const uploaded = await uploadFileToAaPanel(
        blob,
        'audio',
        user?.id ?? 'anonymous',
        `voice-${Date.now()}.wav`,
      );
      const url = uploaded.storedOn === 'aapanel' ? uploaded.url : localUrl;

      const char = characters.find((c) => c.id === speakerId) ?? characters[0];
      const lineId = addDialogueLine({
        speaker: isNarration ? 'Narrator' : (char?.name ?? 'Speaker'),
        characterId: isNarration ? undefined : char?.id,
        isNarration,
        text: clean,
        startTime: Number(currentTime.toFixed(2)),
        duration: dur,
        voiceURI: browserVoiceURI,
        kokoroVoice,
        rate,
        pitch,
        volume: 1,
        lipSyncIntensity: 1,
        timingOffset: 0,
        jawMovement: 1,
        linkedToAudio: true,
        audioUrl: url,
      });

      addAudioTrack({
        name: `${isNarration ? 'Narration' : (char?.name ?? 'Voice')}: ${clean.slice(0, 24)}`,
        kind: isNarration ? 'narration' : 'dialogue',
        startTime: Number(currentTime.toFixed(2)),
        duration: dur,
        volume: 1,
        url,
        characterId: isNarration ? undefined : char?.id,
      });

      setText('');
      setStatus(
        source === 'kokoro'
          ? `Generated Kokoro TTS voiceover + automatic phoneme lip-sync (${lineId.slice(0, 6)}).`
          : `Generated WAV audio + Web Speech TTS + phoneme lip-sync (Kokoro endpoint offline/unset).`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleUploadVoiceover = async (file: File) => {
    const uploaded = await uploadFileToAaPanel(file, 'audio', user?.id ?? 'anonymous', file.name);
    const url = uploaded.url;
    const audio = new Audio(url);
    audio.addEventListener('loadedmetadata', () => {
      const dur = Number.isFinite(audio.duration) ? Number(audio.duration.toFixed(2)) : 4;
      const char = characters.find((c) => c.id === speakerId) ?? characters[0];
      const label = file.name.replace(/\.[^.]+$/, '');
      addDialogueLine({
        speaker: isNarration ? 'Narrator' : (char?.name ?? 'Speaker'),
        characterId: isNarration ? undefined : char?.id,
        isNarration,
        text: text.trim() || label,
        startTime: Number(currentTime.toFixed(2)),
        duration: dur,
        audioUrl: url,
        linkedToAudio: true,
      });
      addAudioTrack({
        name: label,
        kind: isNarration ? 'narration' : 'dialogue',
        startTime: Number(currentTime.toFixed(2)),
        duration: dur,
        volume: 1,
        url,
        characterId: isNarration ? undefined : char?.id,
      });
      setStatus(`Uploaded "${file.name}" and placed on timeline with lip-sync cues.`);
    });
  };

  if (!projectId) {
    return (
      <div className="mx-auto max-w-2xl py-16 text-center">
        <Mic className="mx-auto mb-3 text-accent-soft" size={36} />
        <h1 className="text-2xl font-bold text-white">Voice Studio</h1>
        <p className="mt-2 text-sm text-slate-400">Open a project first to generate character voiceovers and lip-sync.</p>
        <Link to="/app/projects" className="btn-primary mt-5 inline-flex">Go to My Projects</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Voice Studio</h1>
          <p className="text-sm text-slate-400">
            Kokoro TTS + Browser Speech Synthesis, WAV export, recorded voiceover upload, and automatic phoneme lip-sync.
          </p>
        </div>
        <Link to={`/app/project/${projectId}`} className="btn-primary text-xs">
          Open in Video Editor
        </Link>
      </div>

      {status && (
        <div role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
          {status}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Generator Controls */}
        <div className="card space-y-4 p-5 lg:col-span-5 text-xs">
          <h2 className="text-base font-semibold text-white">Generate Dialogue / Narration</h2>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-1.5 text-slate-200">
              <input type="radio" checked={!isNarration} onChange={() => setIsNarration(false)} /> Character Dialogue
            </label>
            <label className="flex items-center gap-1.5 text-slate-200">
              <input type="radio" checked={isNarration} onChange={() => setIsNarration(true)} /> Narration (Unattached)
            </label>
          </div>

          {!isNarration && (
            <div>
              <label className="label">Assign to Character</label>
              <select value={speakerId} onChange={(e) => setSpeakerId(e.target.value)} className="input !py-1.5">
                {characters.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label">Dialogue / Narration Script</label>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Enter dialogue paragraphs..."
              className="input"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Kokoro Voice</label>
              <select value={kokoroVoice} onChange={(e) => setKokoroVoice(e.target.value)} className="input !py-1.5">
                {KOKORO_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Browser Voice (Preview)</label>
              <select value={browserVoiceURI} onChange={(e) => setBrowserVoiceURI(e.target.value)} className="input !py-1.5">
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-slate-400">Speed ({rate.toFixed(1)}x)
              <input type="range" min={0.6} max={1.8} step={0.1} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full accent-indigo-500" />
            </label>
            <label className="text-slate-400">Pitch ({pitch.toFixed(1)})
              <input type="range" min={0.6} max={1.6} step={0.1} value={pitch} onChange={(e) => setPitch(Number(e.target.value))} className="w-full accent-indigo-500" />
            </label>
          </div>

          <div>
            <label className="label">Self-Hosted Kokoro Endpoint (Optional)</label>
            <input
              type="url"
              placeholder="http://localhost:8880/v1/audio/speech"
              value={kokoroEndpoint}
              onChange={(e) => {
                setKokoroEndpoint(e.target.value);
                window.localStorage.setItem('ces_kokoro_url', e.target.value);
              }}
              className="input !py-1.5"
            />
          </div>

          <div>
            <label className="label">Pronunciation Corrections (word=phonetic)</label>
            <textarea rows={2} value={pronunciationText} onChange={(e) => setPronunciationText(e.target.value)} className="input font-mono text-[11px]" />
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !text.trim()} onClick={handleGenerate} className="btn-primary flex-1">
              <Plus size={14} /> {busy ? 'Generating…' : 'Generate Voice & Lip-Sync'}
            </button>
            <label className="btn-secondary cursor-pointer">
              <Upload size={14} /> Upload Audio
              <input type="file" accept="audio/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUploadVoiceover(f); e.target.value = ''; }} />
            </label>
          </div>
        </div>

        {/* Dialogue Lines & Lip-Sync Tuning */}
        <div className="card space-y-4 p-5 lg:col-span-7 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Scene Dialogue &amp; Lip-Sync Cues ({active.dialogueLines?.length ?? 0})</h2>
            <button type="button" onClick={stopSpeech} className="btn-secondary !py-1 text-xs">
              <Square size={12} /> Stop Speech
            </button>
          </div>

          <div className="space-y-3">
            {(active.dialogueLines ?? []).map((dl) => (
              <div key={dl.id} className="rounded-xl border border-white/10 bg-navy-800/80 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-accent-soft">
                    {dl.speaker} · {dl.startTime.toFixed(2)}s–{(dl.startTime + dl.duration).toFixed(2)}s
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => speakDialogueLine(dl)} className="btn-secondary !px-2 !py-1 text-[11px]">
                      <Play size={11} /> TTS
                    </button>
                    {dl.audioUrl && (
                      <>
                        <button type="button" onClick={() => new Audio(dl.audioUrl!).play()} className="btn-secondary !px-2 !py-1 text-[11px]">
                          <Volume2 size={11} /> Audio
                        </button>
                        <a href={dl.audioUrl} download={`${dl.speaker.toLowerCase()}-${dl.id.slice(0, 6)}.wav`} className="btn-secondary !px-2 !py-1 text-[11px]">
                          <Download size={11} /> WAV
                        </a>
                      </>
                    )}
                    <button type="button" onClick={() => regenerateDialogueMouth(dl.id)} className="btn-secondary !px-2 !py-1 text-[11px]" title="Regenerate lip-sync">
                      <RefreshCw size={11} />
                    </button>
                    <button type="button" onClick={() => deleteDialogueLine(dl.id)} className="btn-secondary !px-2 !py-1 text-[11px] hover:!bg-red-500/20">
                      <Trash2 size={11} />
                    </button>
                  </div>
                </div>

                <p className="text-slate-200">{dl.text}</p>

                <div className="grid grid-cols-3 gap-2 pt-1">
                  <label className="text-[10px] text-slate-400">Lip-Sync Intensity ({(dl.lipSyncIntensity ?? 1).toFixed(1)})
                    <input type="range" min={0.2} max={1.5} step={0.1} value={dl.lipSyncIntensity ?? 1} onChange={(e) => updateDialogueLine(dl.id, { lipSyncIntensity: Number(e.target.value) })} className="w-full accent-indigo-500" />
                  </label>
                  <label className="text-[10px] text-slate-400">Jaw Movement ({(dl.jawMovement ?? 1).toFixed(1)})
                    <input type="range" min={0.2} max={1.5} step={0.1} value={dl.jawMovement ?? 1} onChange={(e) => updateDialogueLine(dl.id, { jawMovement: Number(e.target.value) })} className="w-full accent-indigo-500" />
                  </label>
                  <label className="text-[10px] text-slate-400">Timing Offset ({(dl.timingOffset ?? 0).toFixed(2)}s)
                    <input type="range" min={-0.5} max={0.5} step={0.05} value={dl.timingOffset ?? 0} onChange={(e) => updateDialogueLine(dl.id, { timingOffset: Number(e.target.value) })} className="w-full accent-indigo-500" />
                  </label>
                </div>
              </div>
            ))}
            {(!active.dialogueLines || active.dialogueLines.length === 0) && (
              <p className="py-8 text-center text-slate-500">No dialogue lines in this scene yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
