import { useRef, useState } from 'react';
import { Camera, Pause, Play, Plus, Repeat, Square, Trash2, Video } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';

export function BottomTimelineBar() {
  const {
    doc, selectedId, currentTime, isPlaying, loop, useCameraTrack,
    setCurrentTime, setIsPlaying, setLoop, setUseCameraTrack,
    selectObject, updateActiveScene, addScene, switchScene, deleteScene,
  } = useEditorStore();

  const [zoom, setZoom] = useState(50); // px per second
  const trackRef = useRef<HTMLDivElement>(null);

  const active = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const trackWidth = Math.max(400, active.duration * zoom);

  const scrubFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    setCurrentTime((x / trackWidth) * active.duration);
  };

  return (
    <footer className="glass-bar flex h-52 shrink-0 flex-col border-t border-white/15 text-xs select-none">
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
        </div>
      </div>

      {/* Tracks + Scrubber */}
      <div className="flex min-h-0 flex-1 overflow-auto">
        {/* Track Labels */}
        <div className="w-40 shrink-0 border-r border-white/10 bg-navy-950/60">
          <div className="h-6 border-b border-white/10 px-2 leading-6 text-[10px] uppercase tracking-wider text-slate-500">
            Tracks
          </div>
          <div className="flex h-7 items-center gap-1.5 border-b border-white/5 px-2 text-accent-soft">
            <Camera size={12} /> Camera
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
              className="relative h-6 cursor-pointer border-b border-white/10 bg-navy-900/60"
              onMouseDown={(e) => scrubFromClientX(e.clientX)}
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
    </footer>
  );
}
