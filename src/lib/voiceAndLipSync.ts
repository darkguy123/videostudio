import type { DialogueLine, MouthFrame, MouthShape } from './editorTypes';

export const KOKORO_VOICES = [
  { id: 'af_heart', label: 'Kokoro Female — Heart (Warm)' },
  { id: 'af_bella', label: 'Kokoro Female — Bella (Clear)' },
  { id: 'am_adam', label: 'Kokoro Male — Adam (Narrator)' },
  { id: 'am_michael', label: 'Kokoro Male — Michael (Deep)' },
  { id: 'bf_emma', label: 'Kokoro British Female — Emma' },
  { id: 'bm_george', label: 'Kokoro British Male — George' },
];

/** Estimate speaking duration in seconds from word count and speech rate. */
export function estimateDialogueDuration(text: string, rate = 1): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const safeRate = Math.max(0.5, Math.min(2, rate));
  return Math.max(1.2, Number(((words / 2.4) / safeRate).toFixed(2)));
}

/** Apply user pronunciation corrections before TTS or phoneme analysis. */
export function applyPronunciationMap(text: string, corrections: Record<string, string>): string {
  let out = text;
  for (const [term, replacement] of Object.entries(corrections)) {
    if (!term.trim() || !replacement.trim()) continue;
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), replacement);
  }
  return out;
}

function phonemeTokenToViseme(token: string): { shape: MouthShape; openness: number } {
  const t = token.toLowerCase();
  if (t === 'm' || t === 'b' || t === 'p') return { shape: 'M_B_P', openness: 0.06 };
  if (t === 'f' || t === 'v') return { shape: 'F_V', openness: 0.22 };
  if (t === 'l' || t === 'th') return { shape: 'L', openness: 0.42 };
  if (t === 'oo' || t === 'u' || t === 'w' || t === 'qu') return { shape: 'U', openness: 0.65 };
  if (t === 'o' || t === 'ow') return { shape: 'O', openness: 0.8 };
  if (t === 'a' || t === 'e' || t === 'ae' || t === 'i' || t === 'ee') return { shape: 'A_E', openness: 0.88 };
  if (t === ',' || t === '.' || t === '!' || t === '?') return { shape: 'rest', openness: 0.02 };
  if ('tdnszcgkryh'.includes(t[0])) return { shape: 'wide', openness: 0.38 };
  return { shape: 'closed', openness: 0 };
}

/**
 * Generates timed viseme/mouth-shape keyframes from text phonemes (Rhubarb-style viseme set).
 * Deterministic and browser-only (no external lip-sync service).
 */
export function generateMouthFrames(text: string, duration: number): MouthFrame[] {
  const clean = text.trim();
  const safeDur = Math.max(0.5, duration);
  if (!clean) {
    return [{ timeOffset: 0, openness: 0, shape: 'rest' }];
  }

  const tokens: string[] = [];
  for (let i = 0; i < clean.length; i++) {
    const pair = clean.slice(i, i + 2).toLowerCase();
    if (pair === 'th' || pair === 'oo' || pair === 'ee' || pair === 'ow' || pair === 'qu') {
      tokens.push(pair);
      i++;
    } else if (!/\s/.test(clean[i])) {
      tokens.push(clean[i]);
    }
  }

  if (tokens.length === 0) {
    return [{ timeOffset: 0, openness: 0, shape: 'rest' }];
  }

  const maxFrames = Math.min(48, Math.max(6, tokens.length));
  const frames: MouthFrame[] = [{ timeOffset: 0, openness: 0.05, shape: 'rest' }];

  for (let i = 1; i < maxFrames; i++) {
    const t = Number(((i / maxFrames) * safeDur).toFixed(3));
    const tokIdx = Math.min(tokens.length - 1, Math.floor((i / maxFrames) * tokens.length));
    const mapped = phonemeTokenToViseme(tokens[tokIdx]);
    frames.push({
      timeOffset: t,
      openness: mapped.openness,
      shape: mapped.shape,
    });
  }

  frames.push({ timeOffset: Number(safeDur.toFixed(3)), openness: 0, shape: 'closed' });
  return frames;
}

/** Sample active mouth openness & shape for a dialogue line at scene `time`. */
export function sampleMouthAtTime(
  line: DialogueLine,
  time: number,
): { openness: number; shape: MouthShape } {
  const offsetTime = time - (line.timingOffset ?? 0);
  if (offsetTime < line.startTime || offsetTime > line.startTime + line.duration) {
    return { openness: 0, shape: 'closed' };
  }
  const offset = offsetTime - line.startTime;
  const frames =
    line.mouthFrames && line.mouthFrames.length > 0
      ? line.mouthFrames
      : generateMouthFrames(line.text, line.duration);

  let active = frames[0];
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].timeOffset <= offset) {
      active = frames[i];
    } else {
      break;
    }
  }
  const intensity = line.lipSyncIntensity ?? 1;
  const jaw = line.jawMovement ?? 1;
  return {
    openness: Math.min(1, active.openness * intensity * jaw),
    shape: active.shape,
  };
}

/** Sample combined mouth state for a character (by object id or speaker name) at `time`. */
export function getCharacterMouthAtTime(
  dialogueLines: DialogueLine[] | undefined,
  characterId: string,
  characterName: string,
  time: number,
): { openness: number; shape: MouthShape; speaking: boolean } {
  if (!dialogueLines || dialogueLines.length === 0) {
    return { openness: 0, shape: 'closed', speaking: false };
  }
  const matching = dialogueLines.find(
    (d) =>
      !d.isNarration &&
      time >= d.startTime + (d.timingOffset ?? 0) &&
      time <= d.startTime + d.duration + (d.timingOffset ?? 0) &&
      (d.characterId === characterId || d.speaker.toLowerCase() === characterName.toLowerCase()),
  );
  if (!matching) {
    return { openness: 0, shape: 'closed', speaking: false };
  }
  const sampled = sampleMouthAtTime(matching, time);
  return { ...sampled, speaking: true };
}

/** Encode a Float32Array mono PCM buffer into a WAV Blob. */
export function encodeWavBlob(samples: Float32Array, sampleRate = 22050): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Generates an offline, browser-native speech-cadence WAV Blob (formant-modulated tone)
 * when a self-hosted Kokoro TTS server is not running.
 */
export function synthesizeFallbackWavBlob(text: string, duration: number, pitch = 1): Blob {
  const sampleRate = 22050;
  const totalSamples = Math.max(1024, Math.floor(duration * sampleRate));
  const samples = new Float32Array(totalSamples);
  const baseFreq = 135 * Math.max(0.6, Math.min(1.8, pitch));
  const words = text.trim().split(/\s+/).filter(Boolean).length || 1;
  const syllableRate = Math.max(2, (words * 1.6) / duration);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const env = Math.max(0, Math.sin(Math.PI * syllableRate * t));
    const f0 = baseFreq + Math.sin(t * 5) * 14;
    const wave =
      Math.sin(2 * Math.PI * f0 * t) * 0.45 +
      Math.sin(2 * Math.PI * f0 * 2.2 * t) * 0.2 +
      Math.sin(2 * Math.PI * f0 * 3.5 * t) * 0.08;
    samples[i] = wave * env * 0.35;
  }
  return encodeWavBlob(samples, sampleRate);
}

/**
 * Attempts self-hosted Kokoro TTS inference first; falls back to browser-native WAV synthesis
 * + Web Speech API when no Kokoro endpoint is reachable.
 */
export async function generateVoiceoverAudio(
  text: string,
  opts: { kokoroEndpoint?: string; kokoroVoice?: string; rate?: number; pitch?: number; duration?: number },
): Promise<{ blob: Blob; url: string; source: 'kokoro' | 'fallback-wav' }> {
  const duration = opts.duration ?? estimateDialogueDuration(text, opts.rate ?? 1);
  if (opts.kokoroEndpoint?.trim()) {
    try {
      const res = await fetch(opts.kokoroEndpoint.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: text,
          voice: opts.kokoroVoice ?? 'af_heart',
          speed: opts.rate ?? 1,
        }),
      });
      if (res.ok) {
        const blob = await res.blob();
        return { blob, url: URL.createObjectURL(blob), source: 'kokoro' };
      }
    } catch {
      // Fallback gracefully when self-hosted Kokoro server is offline
    }
  }
  const blob = synthesizeFallbackWavBlob(text, duration, opts.pitch ?? 1);
  return { blob, url: URL.createObjectURL(blob), source: 'fallback-wav' };
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function stopSpeech(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakDialogueLine(line: DialogueLine, onEnd?: () => void): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(line.text);
  utter.rate = line.rate ?? 1;
  utter.pitch = line.pitch ?? 1;
  utter.volume = line.volume ?? 1;

  if (line.voiceURI) {
    const found = window.speechSynthesis.getVoices().find((v) => v.voiceURI === line.voiceURI);
    if (found) utter.voice = found;
  }
  if (onEnd) {
    utter.onend = onEnd;
    utter.onerror = onEnd;
  }
  window.speechSynthesis.speak(utter);
  return true;
}
