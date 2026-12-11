import { useEffect, useRef, useState } from 'react';
import { Camera, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, Mic, Music, Pause, Play, Plus, Repeat, Scissors, Square, Subtitles, Trash2, Video, Volume2, VolumeX } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';
import { speakDialogueLine, stopSpeech } from '../../lib/voiceAndLipSync';

type SelectedClip =
  | { kind: 'dialogue'; id: string }
  | { kind: 'audio'; id: string }
  | { kind: 'subtitle'; id: string }
  | null;

export function BottomTimelineBar() {
  const {
    doc, selectedId, currentTime, isPlaying, loop, useCameraTrack,
    setCurrentTime, setIsPlaying, setLoop, setUseCameraTrack,
    selectObject, updateActiveScene, addScene, switchScene, deleteScene,
    addDialogueLine, updateDialogueLine, deleteDialogueLine,
    addAudioTrack, updateAudioTrack, deleteAudioTrack,
    addSubtitle, updateSubtitle, deleteSubtitle,
  } = useEditorStore();
  const fps = doc.settings?.fps ?? 30;
  const frameStep = 1 / fps;

  const [zoom, setZoom] = useState(50); // px per second
  const [collapsed, setCollapsed] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [selectedClip, setSelectedClip] = useState<SelectedClip>(null);
  const [muteDialogue, setMuteDialogue] = useState(false);
  const [muteAudio, setMuteAudio] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const spokenIdsRef = useRef<Set<string>>(new Set());
  const audioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const active = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const trackWidth = Math.max(400, active.duration * zoom);

  // Trigger Web Speech TTS when playhead enters a dialogue line during playback
  useEffect(() => {
    if (!isPlaying || muteDialogue) {
      spokenIdsRef.current.clear();
      stopSpeech();
      return;
    }
    for (const line of active.dialogueLines ?? []) {
      if (
        !line.audioUrl &&
        currentTime >= line.startTime &&
        currentTime <= line.startTime + 0.35 &&
        !spokenIdsRef.current.has(line.id)
      ) {
        spokenIdsRef.current.add(line.id);
        speakDialogueLine(line);
      }
    }
  }, [isPlaying, muteDialogue, currentTime, active.dialogueLines]);

  // Sync scene AudioTracks (music, ambience, SFX, generated WAVs) during timeline playback
  useEffect(() => {
    const map = audioElsRef.current;
    if (!isPlaying || muteAudio) {
      map.forEach((el) => {
        el.pause();
      });
      return;
    }
    const tracks = active.audioTracks ?? [];
    for (const trk of tracks) {
      const inRange = currentTime >= trk.startTime && currentTime <= trk.startTime + trk.duration;
      let el = map.get(trk.id);
      if (inRange) {
        if (!el) {
          el = new Audio(trk.url);
          el.loop = Boolean(trk.loop);
          map.set(trk.id, el);
        }
        el.volume = Math.max(0, Math.min(1, trk.volume));
        if (el.paused) {
          el.currentTime = Math.max(0, currentTime - trk.startTime);
          el.play().catch(() => {});
        }
      } else if (el && !el.paused) {
        el.pause();
      }
    }
  }, [isPlaying, muteAudio, currentTime, active.audioTracks]);

  useEffect(() => {
    const map = audioElsRef.current;
    return () => {
      map.forEach((el) => el.pause());
      map.clear();
    };
  }, [active.id]);

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    setCurrentTime((x / trackWidth) * active.duration);
  };

  return (
    <footer className={`glass-bar flex shrink-0 flex-col border-t border-white/15 text-xs select-none ${collapsed ? 'h-auto' : 'h-48 sm:h-52'}`}>
      {/* Transport & Scene Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-3 py-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="btn-primary !px-2.5 !py-1 text-xs"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={13} /> : <Play size={13} />}
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setCurrentTime(0); }}
            className="btn-secondary !px-2 !py-1 text-xs"
            title="Stop & Reset"
          >
            <Square size={12} />
          </button>
          <button
            type="button"
            onClick={() => setCurrentTime(Math.max(0, currentTime - frameStep))}
            className="btn-secondary !px-1.5 !py-1 text-xs"
            title="Step Back 1 Frame"
          >
            <ChevronLeft size={12} />
          </button>
          <button
            type="button"
            onClick={() => setCurrentTime(Math.min(active.duration, currentTime + frameStep))}
            className="btn-secondary !px-1.5 !py-1 text-xs"
            title="Step Forward 1 Frame"
          >
            <ChevronRight size={12} />
          </button>
          <button
            type="button"
            onClick={() => setLoop(!loop)}
            className={`btn !px-2 !py-1 text-xs ${loop ? 'bg-accent/25 text-accent-soft border border-accent/40' : 'border border-white/10 text-slate-400'}`}
            title="Loop Playback"
          >
            <Repeat size={12} />
          </button>
          <button
            type="button"
            onClick={() => setUseCameraTrack(!useCameraTrack)}
            className={`btn !px-2 !py-1 text-xs ${useCameraTrack ? 'bg-accent-mint/20 text-accent-mint border border-accent-mint/40' : 'border border-white/10 text-slate-400'}`}
            title="Toggle Camera Track"
          >
            <Video size={12} /> Cam Track
          </button>
          <span className="ml-1 font-mono text-slate-200">
            {currentTime.toFixed(2)}s / {active.duration.toFixed(1)}s
          </span>
        </div>

        {/* Scene tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {doc.scenes.map((s) => (
            <div
              key={s.id}
              className={`flex items-center gap-1 rounded border px-2 py-0.5 ${
                s.id === active.id ? 'border-accent bg-accent/20 text-white' : 'border-white/10 bg-navy-800 text-slate-400'
              }`}
            >
              <button type="button" onClick={() => switchScene(s.id)}>{s.name}</button>
              {doc.scenes.length > 1 && (
                <button type="button" onClick={() => deleteScene(s.id)} className="hover:text-red-400" title="Delete scene">
                  <Trash2 size={11} />
                </button>
              )}
            </div>
          ))}
          <button type="button" onClick={addScene} className="btn-secondary !px-2 !py-0.5 text-[11px]">
            <Plus size={12} /> Scene
          </button>
        </div>

        {/* Duration & Zoom */}
        <div className="hidden items-center gap-3 md:flex">
          <label className="flex items-center gap-1 text-slate-400">
            Dur (s)
            <input
              type="number"
              min={2}
              max={120}
              value={active.duration}
              onChange={(e) => updateActiveScene({ duration: Math.max(2, Number(e.target.value) || 10) })}
              className="w-12 rounded border border-white/10 bg-navy-800 px-1.5 py-0.5 text-white"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-400">
            Zoom
            <input type="range" min={20} max={120} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-16 accent-indigo-500" />
          </label>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="btn-secondary !px-2 !py-1 text-xs"
            title={collapsed ? 'Expand Timeline' : 'Collapse Timeline'}
            aria-label={collapsed ? 'Expand Timeline' : 'Collapse Timeline'}
          >
            {collapsed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
        </div>
      </div>

      {/* Selected Clip Quick-Editor Bar */}
      {!collapsed && selectedClip && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-navy-900/90 px-3 py-1 text-[11px]">
          <span className="font-medium text-accent-soft">
            Selected {selectedClip.kind} clip
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (selectedClip.kind === 'dialogue') {
                  const dl = active.dialogueLines?.find((d) => d.id === selectedClip.id);
                  if (dl) updateDialogueLine(dl.id, { startTime: Math.max(0, Number((dl.startTime - 0.2).toFixed(2))) });
                } else if (selectedClip.kind === 'audio') {
                  const at = active.audioTracks?.find((a) => a.id === selectedClip.id);
                  if (at) updateAudioTrack(at.id, { startTime: Math.max(0, Number((at.startTime - 0.2).toFixed(2))) });
                } else {
                  const sub = active.subtitles?.find((s) => s.id === selectedClip.id);
                  if (sub) updateSubtitle(sub.id, { startTime: Math.max(0, Number((sub.startTime - 0.2).toFixed(2))), endTime: Math.max(0.5, Number((sub.endTime - 0.2).toFixed(2))) });
                }
              }}
              className="btn-secondary !px-2 !py-0.5 text-[10px]"
            >
              -0.2s
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedClip.kind === 'dialogue') {
                  const dl = active.dialogueLines?.find((d) => d.id === selectedClip.id);
                  if (dl) updateDialogueLine(dl.id, { startTime: Number((dl.startTime + 0.2).toFixed(2)) });
                } else if (selectedClip.kind === 'audio') {
                  const at = active.audioTracks?.find((a) => a.id === selectedClip.id);
                  if (at) updateAudioTrack(at.id, { startTime: Number((at.startTime + 0.2).toFixed(2)) });
                } else {
                  const sub = active.subtitles?.find((s) => s.id === selectedClip.id);
                  if (sub) updateSubtitle(sub.id, { startTime: Number((sub.startTime + 0.2).toFixed(2)), endTime: Number((sub.endTime + 0.2).toFixed(2)) });
                }
              }}
              className="btn-secondary !px-2 !py-0.5 text-[10px]"
            >
              +0.2s
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedClip.kind === 'dialogue') {
                  const dl = active.dialogueLines?.find((d) => d.id === selectedClip.id);
                  if (dl && currentTime > dl.startTime && currentTime < dl.startTime + dl.duration) {
                    const firstDur = Number((currentTime - dl.startTime).toFixed(2));
                    const secondDur = Number((dl.duration - firstDur).toFixed(2));
                    updateDialogueLine(dl.id, { duration: firstDur });
                    addDialogueLine({ ...dl, startTime: currentTime, duration: secondDur });
                  }
                } else if (selectedClip.kind === 'audio') {
                  const at = active.audioTracks?.find((a) => a.id === selectedClip.id);
                  if (at && currentTime > at.startTime && currentTime < at.startTime + at.duration) {
                    const firstDur = Number((currentTime - at.startTime).toFixed(2));
                    const secondDur = Number((at.duration - firstDur).toFixed(2));
                    updateAudioTrack(at.id, { duration: firstDur });
                    addAudioTrack({ ...at, startTime: currentTime, duration: secondDur });
                  }
                }
              }}
              className="btn-secondary !px-2 !py-0.5 text-[10px]"
              title="Split at Playhead"
            >
              <Scissors size={10} /> Split
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedClip.kind === 'dialogue') {
                  const dl = active.dialogueLines?.find((d) => d.id === selectedClip.id);
                  if (dl) addDialogueLine({ ...dl, startTime: Number((dl.startTime + dl.duration).toFixed(2)) });
                } else if (selectedClip.kind === 'audio') {
                  const at = active.audioTracks?.find((a) => a.id === selectedClip.id);
                  if (at) addAudioTrack({ ...at, startTime: Number((at.startTime + at.duration).toFixed(2)) });
                } else {
                  const sub = active.subtitles?.find((s) => s.id === selectedClip.id);
                  if (sub) {
                    const dur = sub.endTime - sub.startTime;
                    addSubtitle({ text: sub.text, startTime: sub.endTime, endTime: Number((sub.endTime + dur).toFixed(2)) });
                  }
                }
              }}
              className="btn-secondary !px-2 !py-0.5 text-[10px]"
              title="Duplicate Clip"
            >
              <Copy size={10} /> Dup
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedClip.kind === 'dialogue') deleteDialogueLine(selectedClip.id);
                else if (selectedClip.kind === 'audio') deleteAudioTrack(selectedClip.id);
                else deleteSubtitle(selectedClip.id);
                setSelectedClip(null);
              }}
              className="btn-secondary !px-2 !py-0.5 text-[10px] hover:!bg-red-500/20"
              title="Delete Clip"
            >
              <Trash2 size={10} />
            </button>
          </div>
        </div>
      )}

      {/* Tracks + Scrubber */}
      {!collapsed && (
      <div className="flex min-h-0 flex-1 overflow-auto">
        {/* Track Labels */}
        <div className="w-28 shrink-0 border-r border-white/10 bg-navy-950/60 sm:w-40">
          <div className="h-6 border-b border-white/10 px-2 leading-6 text-[10px] uppercase tracking-wider text-slate-500">
            Tracks
          </div>
          <div className="flex h-7 items-center gap-1.5 border-b border-white/5 px-2 text-accent-soft">
            <Camera size={12} /> Camera
          </div>
          <div className="flex h-7 items-center justify-between border-b border-white/5 px-2 text-amber-300">
            <span className="flex items-center gap-1.5"><Mic size={12} /> Dialogue</span>
            <button type="button" onClick={() => setMuteDialogue(!muteDialogue)} title="Mute/Unmute Dialogue" className="text-slate-400 hover:text-white">
              {muteDialogue ? <VolumeX size={11} /> : <Volume2 size={11} />}
            </button>
          </div>
          <div className="flex h-7 items-center justify-between border-b border-white/5 px-2 text-emerald-300">
            <span className="flex items-center gap-1.5"><Music size={12} /> Audio</span>
            <button type="button" onClick={() => setMuteAudio(!muteAudio)} title="Mute/Unmute Audio" className="text-slate-400 hover:text-white">
              {muteAudio ? <VolumeX size={11} /> : <Volume2 size={11} />}
            </button>
          </div>
          <div className="flex h-7 items-center justify-between border-b border-white/5 px-2 text-sky-300">
            <span className="flex items-center gap-1.5"><Subtitles size={12} /> Subtitles</span>
            <button
              type="button"
              onClick={() => {
                const txt = window.prompt('Subtitle text:');
                if (txt?.trim()) {
                  addSubtitle({ text: txt.trim(), startTime: Number(currentTime.toFixed(2)), endTime: Number((currentTime + 3).toFixed(2)) });
                }
              }}
              className="rounded bg-white/10 px-1 text-[10px] hover:bg-white/20"
              title="Add Subtitle at Playhead"
            >
              +
            </button>
          </div>
          {active.objects.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => selectObject(o.id)}
              className={`flex h-7 w-full items-center truncate border-b border-white/5 px-2 text-left ${
                selectedId === o.id ? 'bg-accent/15 text-white' : 'text-slate-300 hover:bg-white/5'
              }`}
            >
              {o.name}
            </button>
          ))}
        </div>

        {/* Timeline Grid & Keyframes */}
        <div className="relative flex-1 overflow-x-auto bg-navy-950">
          <div ref={trackRef} style={{ width: trackWidth }} className="relative min-h-full">
            {/* Time Ruler */}
            <div
              className="relative h-6 cursor-pointer touch-none border-b border-white/10 bg-navy-900/60"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setScrubbing(true);
                scrubFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (scrubbing) scrubFromClientX(e.clientX);
              }}
              onPointerUp={() => setScrubbing(false)}
              onPointerCancel={() => setScrubbing(false)}
            >
              {Array.from({ length: Math.ceil(active.duration) + 1 }).map((_, sec) => (
                <div
                  key={sec}
                  style={{ left: sec * zoom }}
                  className="absolute top-0 h-full border-l border-white/10 pl-1 text-[10px] text-slate-500"
                >
                  {sec}s
                </div>
              ))}
            </div>

            {/* Camera Track Row */}
            <div className="relative h-7 border-b border-white/5">
              {active.cameraKeyframes?.map((ck) => (
                <button
                  key={ck.id}
                  type="button"
                  onClick={() => setCurrentTime(ck.time)}
                  style={{ left: ck.time * zoom - 5 }}
                  title={`Camera @ ${ck.time.toFixed(2)}s`}
                  className="absolute top-2 h-2.5 w-2.5 rotate-45 bg-accent-warm hover:scale-125"
                />
              ))}
            </div>

            {/* Dialogue Track Row */}
            <div className="relative h-7 border-b border-white/5">
              {active.dialogueLines?.map((dl) => (
                <button
                  key={dl.id}
                  type="button"
                  onClick={() => { setCurrentTime(dl.startTime); setSelectedClip({ kind: 'dialogue', id: dl.id }); }}
                  style={{
                    left: dl.startTime * zoom,
                    width: Math.max(12, dl.duration * zoom),
                  }}
                  title={`${dl.speaker}: ${dl.text}`}
                  className={`absolute top-1 h-5 truncate rounded border px-1 text-left text-[10px] leading-5 ${selectedClip?.id === dl.id ? 'border-white bg-amber-500/50 text-white' : 'border-amber-400/50 bg-amber-500/25 text-amber-100 hover:bg-amber-500/40'}`}
                >
                  {dl.speaker}: {dl.text}
                </button>
              ))}
            </div>

            {/* Audio Track Row */}
            <div className="relative h-7 border-b border-white/5">
              {active.audioTracks?.map((at) => (
                <button
                  key={at.id}
                  type="button"
                  onClick={() => { setCurrentTime(at.startTime); setSelectedClip({ kind: 'audio', id: at.id }); }}
                  style={{
                    left: at.startTime * zoom,
                    width: Math.max(12, at.duration * zoom),
                  }}
                  title={`${at.name} (${at.startTime}s)`}
                  className={`absolute top-1 h-5 truncate rounded border px-1 text-left text-[10px] leading-5 ${selectedClip?.id === at.id ? 'border-white bg-emerald-500/50 text-white' : 'border-emerald-400/50 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/40'}`}
                >
                  {at.name}
                </button>
              ))}
            </div>

            {/* Subtitle Track Row */}
            <div className="relative h-7 border-b border-white/5">
              {active.subtitles?.map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => { setCurrentTime(sub.startTime); setSelectedClip({ kind: 'subtitle', id: sub.id }); }}
                  style={{
                    left: sub.startTime * zoom,
                    width: Math.max(12, (sub.endTime - sub.startTime) * zoom),
                  }}
                  title={sub.text}
                  className={`absolute top-1 h-5 truncate rounded border px-1 text-left text-[10px] leading-5 ${selectedClip?.id === sub.id ? 'border-white bg-sky-500/50 text-white' : 'border-sky-400/50 bg-sky-500/25 text-sky-100 hover:bg-sky-500/40'}`}
                >
                  {sub.text}
                </button>
              ))}
            </div>

            {/* Object Tracks */}
            {active.objects.map((o) => (
              <div key={o.id} className="relative h-7 border-b border-white/5">
                {o.clipSegments?.map((seg) => (
                  <div
                    key={seg.id}
                    style={{
                      left: seg.startTime * zoom,
                      width: Math.max(8, (seg.endTime - seg.startTime) * zoom),
                    }}
                    title={`${seg.clipName} (${seg.startTime}s–${seg.endTime}s)`}
                    className="absolute top-1 h-5 truncate rounded bg-emerald-500/30 border border-emerald-400/50 px-1 text-[10px] leading-5 text-emerald-200"
                  >
                    {seg.clipName}
                  </div>
                ))}
                {o.keyframes?.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => { selectObject(o.id); setCurrentTime(k.time); }}
                    style={{ left: k.time * zoom - 5 }}
                    title={`${o.name} @ ${k.time.toFixed(2)}s`}
                    className="absolute top-2 h-2.5 w-2.5 rotate-45 bg-accent-soft hover:scale-125"
                  />
                ))}
              </div>
            ))}

            {/* Playhead */}
            <div
              style={{ left: currentTime * zoom }}
              className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-red-500"
            >
              <div className=" -ml-1.5 h-3 w-3 rounded-b bg-red-500" />
            </div>
          </div>
        </div>
      </div>
      )}
    </footer>
  );
}
