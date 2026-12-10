import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Film, Loader2, X } from 'lucide-react';
import { useEditorStore } from '../../lib/editorStore';
import { useAuth } from '../../lib/auth';
import { uploadFileToAaPanel } from '../../lib/aapanelStorage';
import { updateProject } from '../../lib/projects';

interface FormatOption {
  label: string;
  mimeType: string;
  ext: 'webm' | 'mp4';
}

const CANDIDATE_FORMATS: FormatOption[] = [
  { label: 'WebM (VP9, Best Quality)', mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
  { label: 'WebM (VP8, Compatible)', mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
  { label: 'WebM (Default)', mimeType: 'video/webm', ext: 'webm' },
  { label: 'MP4 (H.264, Browser Native)', mimeType: 'video/mp4;codecs=avc1', ext: 'mp4' },
  { label: 'MP4 (Default)', mimeType: 'video/mp4', ext: 'mp4' },
];

function getSupportedFormats(): FormatOption[] {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return [];
  return CANDIDATE_FORMATS.filter((f) => {
    try {
      return MediaRecorder.isTypeSupported(f.mimeType);
    } catch {
      return false;
    }
  });
}

function getTargetDimensions(resolution: '720p' | '1080p', aspectRatio: '16:9' | '9:16' | '1:1' | '4:5') {
  const base = resolution === '1080p' ? 1080 : 720;
  switch (aspectRatio) {
    case '9:16':
      return { width: base === 1080 ? 1080 : 720, height: base === 1080 ? 1920 : 1280 };
    case '1:1':
      return { width: base, height: base };
    case '4:5':
      return { width: base, height: Math.round((base * 5) / 4) };
    case '16:9':
    default:
      return { width: base === 1080 ? 1920 : 1280, height: base };
  }
}

export function ExportModal({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const {
    projectId,
    projectTitle,
    doc,
    setIsPreview,
    setIsPlaying,
    setCurrentTime,
    switchScene,
  } = useEditorStore();

  const settings = doc.settings ?? { resolution: '1080p', aspectRatio: '16:9', fps: 30, quality: 'high' };
  const formats = useMemo(() => getSupportedFormats(), []);
  const [selectedMime, setSelectedMime] = useState(() => formats[0]?.mimeType ?? '');
  const [fps, setFps] = useState<number>(settings.fps ?? 30);
  const [resolution, setResolution] = useState<'720p' | '1080p'>(settings.resolution ?? '1080p');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1' | '4:5'>(settings.aspectRatio ?? '16:9');
  const [scope, setScope] = useState<'active' | 'all'>('active');
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadExt, setDownloadExt] = useState<'webm' | 'mp4'>('webm');

  const cancelRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      }
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
    };
  }, [downloadUrl]);

  const activeScene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const scenesToExport = scope === 'all' ? doc.scenes : [activeScene];
  const totalDuration = scenesToExport.reduce((sum, s) => sum + s.duration, 0);

  const startExport = async () => {
    setError(null);
    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    const canvas = document.querySelector('canvas');
    if (!canvas || typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      setError('This browser does not support canvas.captureStream() / MediaRecorder video export.');
      return;
    }

    const fmt = formats.find((f) => f.mimeType === selectedMime) ?? formats[0];
    if (!fmt) {
      setError('No supported MediaRecorder video MIME type found in this browser.');
      return;
    }

    cancelRef.current = false;
    setRendering(true);
    setProgress(0);
    setDownloadExt(fmt.ext);

    const prevSceneId = doc.activeSceneId;
    setIsPlaying(false);
    setIsPreview(true);

    const { width, height } = getTargetDimensions(resolution, aspectRatio);
    const compCanvas = document.createElement('canvas');
    compCanvas.width = width;
    compCanvas.height = height;
    const compCtx = compCanvas.getContext('2d');

    // Optional Web Audio mixing for active scene audio tracks
    let audioCtx: AudioContext | null = null;
    const audioEls: HTMLAudioElement[] = [];
    const videoStream = compCtx ? compCanvas.captureStream(fps) : canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    const firstAudioTracks = scenesToExport[0]?.audioTracks ?? [];
    if (firstAudioTracks.length > 0 && typeof AudioContext !== 'undefined') {
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        for (const item of firstAudioTracks) {
          const el = new Audio(item.url);
          el.crossOrigin = 'anonymous';
          el.volume = Math.max(0, Math.min(1, item.volume));
          const src = audioCtx.createMediaElementSource(el);
          src.connect(dest);
          src.connect(audioCtx.destination);
          audioEls.push(el);
        }
        tracks.push(...dest.stream.getAudioTracks());
      } catch {
        // Fallback to video-only if audio capture is blocked
      }
    }

    const combinedStream = new MediaStream(tracks);
    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType: fmt.mimeType,
      videoBitsPerSecond: 4_000_000,
    });
    recorderRef.current = recorder;

    const finished = new Promise<Blob>((resolve, reject) => {
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: fmt.mimeType }));
      };
      recorder.onerror = () => reject(new Error('MediaRecorder failed during export.'));
    });

    recorder.start(250);
    audioEls.forEach((el) => {
      el.play().catch(() => {});
    });

    let elapsedTotal = 0;
    try {
      for (let i = 0; i < scenesToExport.length; i++) {
        if (cancelRef.current) break;
        const sc = scenesToExport[i];
        switchScene(sc.id);
        setStatusText(`Rendering ${sc.name} (${i + 1}/${scenesToExport.length})…`);

        const startPerf = performance.now();
        await new Promise<void>((resolve) => {
          const tick = () => {
            if (cancelRef.current) {
              resolve();
              return;
            }
            const t = (performance.now() - startPerf) / 1000;
            if (t >= sc.duration) {
              setCurrentTime(sc.duration);
              resolve();
              return;
            }
            setCurrentTime(t);
            if (compCtx && canvas.width > 0 && canvas.height > 0) {
              // Cover-crop WebGL canvas onto target aspect ratio & resolution
              const srcAspect = canvas.width / canvas.height;
              const dstAspect = width / height;
              let sx = 0, sy = 0, sw = canvas.width, sh = canvas.height;
              if (srcAspect > dstAspect) {
                sw = canvas.height * dstAspect;
                sx = (canvas.width - sw) / 2;
              } else {
                sh = canvas.width / dstAspect;
                sy = (canvas.height - sh) / 2;
              }
              compCtx.clearRect(0, 0, width, height);
              compCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, width, height);

              // Apply fade transition at start/end of scene if configured
              const transDur = sc.transitionDuration ?? 0.5;
              if (sc.transition && sc.transition !== 'cut' && transDur > 0) {
                let alpha = 0;
                if (t < transDur) alpha = 1 - t / transDur;
                else if (t > sc.duration - transDur) alpha = (t - (sc.duration - transDur)) / transDur;
                if (alpha > 0.01) {
                  compCtx.fillStyle = `rgba(11, 18, 38, ${Math.min(1, alpha).toFixed(3)})`;
                  compCtx.fillRect(0, 0, width, height);
                }
              }

              // Burn in active subtitle
              const sub = sc.subtitles?.find((s) => t >= s.startTime && t <= s.endTime);
              if (sub) {
                const fontSize = Math.round(height * 0.036);
                compCtx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
                const textWidth = compCtx.measureText(sub.text).width;
                const padX = fontSize * 0.8;
                const boxW = Math.min(width * 0.9, textWidth + padX * 2);
                const boxH = fontSize * 1.7;
                const boxX = (width - boxW) / 2;
                const boxY = height - boxH - height * 0.06;
                compCtx.fillStyle = 'rgba(0, 0, 0, 0.72)';
                compCtx.fillRect(boxX, boxY, boxW, boxH);
                compCtx.fillStyle = '#ffffff';
                compCtx.textAlign = 'center';
                compCtx.textBaseline = 'middle';
                compCtx.fillText(sub.text, width / 2, boxY + boxH / 2, boxW - padX);
              }
            }
            setProgress(Math.min(99, Math.round(((elapsedTotal + t) / Math.max(0.1, totalDuration)) * 100)));
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
        elapsedTotal += sc.duration;
      }
    } finally {
      audioEls.forEach((el) => {
        el.pause();
        el.currentTime = 0;
      });
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      if (recorder.state === 'recording') {
        recorder.stop();
      }
      setIsPreview(false);
      setIsPlaying(false);
      switchScene(prevSceneId);
      setCurrentTime(0);
    }

    if (cancelRef.current) {
      setRendering(false);
      setStatusText('Export cancelled.');
      return;
    }

    try {
      const blob = await finished;
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
      setProgress(100);
      const safeName = `${(projectTitle || 'cartoon-explainer').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.${fmt.ext}`;
      const uploaded = await uploadFileToAaPanel(blob, 'exported', user?.id ?? 'anonymous', safeName);
      setStatusText(
        uploaded.storedOn === 'aapanel'
          ? `Ready & saved to /${uploaded.path} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`
          : `Ready (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`,
      );
      if (projectId) {
        updateProject(projectId, { video_status: 'ready' }).catch(() => {});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setRendering(false);
    }
  };

  const safeFilename = `${(projectTitle || 'cartoon-explainer').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.${downloadExt}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Export Video"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => !rendering && onClose()}
    >
      <div className="card w-full max-w-lg p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Film className="text-accent-soft" size={20} />
            <h2 className="text-lg font-semibold text-white">Export Video (In-Browser)</h2>
          </div>
          <button
            type="button"
            disabled={rendering}
            onClick={onClose}
            className="text-slate-400 hover:text-white disabled:opacity-40"
            aria-label="Close export modal"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          Renders directly in your browser using <code className="text-slate-200">canvas.captureStream()</code> and{' '}
          <code className="text-slate-200">MediaRecorder</code>. No cloud upload required.
        </p>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="export-format">Format</label>
            <select
              id="export-format"
              className="input text-xs"
              disabled={rendering || formats.length === 0}
              value={selectedMime}
              onChange={(e) => setSelectedMime(e.target.value)}
            >
              {formats.length === 0 ? (
                <option value="">Unsupported in this browser</option>
              ) : (
                formats.map((f) => (
                  <option key={f.mimeType} value={f.mimeType}>{f.label}</option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="export-res">Resolution</label>
            <select
              id="export-res"
              className="input text-xs"
              disabled={rendering}
              value={resolution}
              onChange={(e) => setResolution(e.target.value as '720p' | '1080p')}
            >
              <option value="720p">720p</option>
              <option value="1080p">1080p</option>
            </select>
          </div>
          <div>
            <label className="label" htmlFor="export-aspect">Aspect</label>
            <select
              id="export-aspect"
              className="input text-xs"
              disabled={rendering}
              value={aspectRatio}
              onChange={(e) => setAspectRatio(e.target.value as '16:9' | '9:16' | '1:1' | '4:5')}
            >
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
              <option value="4:5">4:5</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="export-fps">Frame Rate</label>
          <select
            id="export-fps"
            className="input text-xs"
            disabled={rendering}
            value={fps}
            onChange={(e) => setFps(Number(e.target.value))}
          >
            <option value={24}>24 FPS (Cinematic)</option>
            <option value={25}>25 FPS (PAL)</option>
            <option value={30}>30 FPS (Standard)</option>
            <option value={60}>60 FPS (Smooth)</option>
          </select>
        </div>

        <div>
          <span className="label">Export Scope</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={rendering}
              onClick={() => setScope('active')}
              className={`rounded-lg border px-3 py-2 text-xs ${scope === 'active' ? 'border-accent bg-accent/20 text-white' : 'border-white/10 text-slate-300'}`}
            >
              Current Scene ({activeScene.duration}s)
            </button>
            <button
              type="button"
              disabled={rendering}
              onClick={() => setScope('all')}
              className={`rounded-lg border px-3 py-2 text-xs ${scope === 'all' ? 'border-accent bg-accent/20 text-white' : 'border-white/10 text-slate-300'}`}
            >
              All Scenes ({doc.scenes.length} · {totalDuration}s)
            </button>
          </div>
        </div>

        {(rendering || progress > 0) && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-slate-300">
              <span>{statusText}</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-navy-950">
              <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/15 p-3 text-xs text-red-200">
            {error}
          </p>
        )}

        {downloadUrl && (
          <div className="space-y-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3">
            <video src={downloadUrl} controls className="aspect-video w-full rounded-lg bg-black" />
            <a
              href={downloadUrl}
              download={safeFilename}
              className="btn-primary w-full justify-center"
            >
              <Download size={16} /> Download {safeFilename}
            </a>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          {rendering ? (
            <button
              type="button"
              onClick={() => { cancelRef.current = true; }}
              className="btn-secondary hover:!bg-red-500/20"
            >
              Cancel Render
            </button>
          ) : (
            <>
              <button type="button" onClick={onClose} className="btn-secondary">Close</button>
              <button
                type="button"
                onClick={startExport}
                disabled={formats.length === 0}
                className="btn-primary"
              >
                {rendering ? <Loader2 size={16} className="animate-spin" /> : <Film size={16} />}
                Render &amp; Export
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
