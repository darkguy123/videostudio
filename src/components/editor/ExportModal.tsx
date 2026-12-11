import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Coins, Download, Film, Loader2, Share2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEditorStore } from '../../lib/editorStore';
import { useAuth } from '../../lib/auth';
import { uploadFileToAaPanel } from '../../lib/aapanelStorage';
import { buildExportAudioPlan, type ScheduledAudioCue } from '../../lib/exportAudio';
import { recordExportJob } from '../../lib/exportJobs';
import {
  calculateExportCredits,
  CREDIT_TOPUP_PACK,
  deductExportCredits,
  fetchUserCredits,
  openPaystackCheckout,
} from '../../lib/credits';
import { updateProject } from '../../lib/projects';

const CompiledVideoPreviewModal = lazy(() =>
  import('./CompiledVideoPreviewModal').then((m) => ({ default: m.CompiledVideoPreviewModal })),
);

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
  const [compiledBlob, setCompiledBlob] = useState<Blob | null>(null);
  const [publicVideoUrl, setPublicVideoUrl] = useState<string | undefined>(undefined);
  const [showPreviewPopup, setShowPreviewPopup] = useState(false);
  const [downloadExt, setDownloadExt] = useState<'webm' | 'mp4'>('webm');
  const [creditBalance, setCreditBalance] = useState<number>(100);
  const [unlimitedCredits, setUnlimitedCredits] = useState(false);

  useEffect(() => {
    fetchUserCredits(user?.email, user?.id).then((res) => {
      setCreditBalance(res.credits);
      setUnlimitedCredits(res.unlimited);
    });
  }, [user?.email, user?.id]);

  const cancelRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const downloadUrlRef = useRef<string | null>(null);
  downloadUrlRef.current = downloadUrl;

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.stop();
      }
      if (downloadUrlRef.current) URL.revokeObjectURL(downloadUrlRef.current);
    };
  }, []);

  const activeScene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const scenesToExport = scope === 'all' ? doc.scenes : [activeScene];
  const totalDuration = scenesToExport.reduce((sum, s) => sum + s.duration, 0);
  const creditCost = calculateExportCredits(totalDuration);
  const hasEnoughCredits = unlimitedCredits || creditBalance >= creditCost;
  const audioPlan = useMemo(() => buildExportAudioPlan(scenesToExport), [scenesToExport]);

  const startExport = async () => {
    setError(null);
    if (!hasEnoughCredits) {
      setError(`You need ${creditCost} credits to export ${Math.ceil(totalDuration)}s of video (balance: ${creditBalance}).`);
      return;
    }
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

    // Web Audio mixing for all scheduled scene audio tracks & recorded/generated dialogue
    let audioCtx: AudioContext | null = null;
    const activeAudioCues: { cue: ScheduledAudioCue; el: HTMLAudioElement; started: boolean }[] = [];
    const videoStream = compCtx ? compCanvas.captureStream(fps) : canvas.captureStream(fps);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

    if (audioPlan.cues.length > 0 && typeof AudioContext !== 'undefined') {
      try {
        audioCtx = new AudioContext();
        const dest = audioCtx.createMediaStreamDestination();
        for (const cue of audioPlan.cues) {
          const el = new Audio(cue.url);
          el.crossOrigin = 'anonymous';
          el.loop = cue.loop;
          el.volume = cue.volume;
          const src = audioCtx.createMediaElementSource(el);
          src.connect(dest);
          src.connect(audioCtx.destination);
          activeAudioCues.push({ cue, el, started: false });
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
            const globalTime = elapsedTotal + t;
            for (const item of activeAudioCues) {
              if (globalTime >= item.cue.startAt && globalTime < item.cue.endAt) {
                if (!item.started) {
                  item.started = true;
                  item.el.currentTime = Math.max(0, globalTime - item.cue.startAt);
                  item.el.play().catch(() => {});
                }
              } else if (item.started && !item.el.paused) {
                item.el.pause();
              }
            }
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
      activeAudioCues.forEach(({ el }) => {
        el.pause();
        el.currentTime = 0;
      });
      if (audioCtx) {
        audioCtx.close().catch(() => {});
      }
      if (recorder.state === 'recording') {
        recorder.stop();
      }
      combinedStream.getTracks().forEach((tr) => tr.stop());
      videoStream.getTracks().forEach((tr) => tr.stop());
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
      setCompiledBlob(blob);
      setProgress(100);
      const safeName = `${(projectTitle || 'cartoon-explainer').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.${fmt.ext}`;
      const uploaded = await uploadFileToAaPanel(blob, 'exported', user?.id ?? 'anonymous', safeName);
      setPublicVideoUrl(uploaded.storedOn === 'aapanel' ? uploaded.url : undefined);
      setStatusText(
        uploaded.storedOn === 'aapanel'
          ? `Ready & saved to /${uploaded.path} (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`
          : `Ready (${(blob.size / (1024 * 1024)).toFixed(2)} MB)`,
      );
      setShowPreviewPopup(true);
      if (!unlimitedCredits) {
        const deducted = await deductExportCredits(user?.email, user?.id, creditCost);
        setCreditBalance(deducted.remaining);
      }
      if (projectId) {
        updateProject(projectId, { video_status: 'ready' }).catch(() => {});
        recordExportJob({
          userId: user?.id ?? 'anonymous',
          projectId,
          status: 'done',
          format: fmt.ext,
          width,
          height,
          fps,
          outputPath: uploaded.storedOn === 'aapanel' ? uploaded.url : null,
        }).catch(() => {});
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed.';
      setError(message);
      if (projectId) {
        recordExportJob({
          userId: user?.id ?? 'anonymous',
          projectId,
          status: 'failed',
          format: fmt.ext,
          width,
          height,
          fps,
          error: message,
        }).catch(() => {});
      }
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

        {audioPlan.unrecordedDialogueCount > 0 && (
          <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
            {audioPlan.unrecordedDialogueCount} dialogue line(s) use live Web Speech TTS without an audio file. Record or generate voice audio in the Voice panel to embed those voices in the exported video; subtitles and {audioPlan.cues.length} audio cue(s) will be included.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <Coins size={15} className="text-amber-300" />
            {unlimitedCredits ? (
              <span><strong>Admin Unlimited Credits</strong> · Export cost: Free</span>
            ) : (
              <span>
                Balance: <strong>{creditBalance}</strong> credits · Cost: <strong>{creditCost}</strong> credits (100 / 30s)
              </span>
            )}
          </div>
          {!unlimitedCredits && !hasEnoughCredits && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  openPaystackCheckout({
                    email: user?.email ?? 'user@cartoonexplainer.studio',
                    userId: user?.id,
                    amountNgn: CREDIT_TOPUP_PACK.priceNgn,
                    credits: CREDIT_TOPUP_PACK.credits,
                    label: CREDIT_TOPUP_PACK.name,
                    onSuccess: (nextBal) => {
                      setCreditBalance(nextBal);
                      setError(null);
                    },
                    onError: (msg) => setError(msg),
                  })
                }
                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
              >
                Buy 600 Credits (₦1,000)
              </button>
              <Link to="/app/billing" className="text-[11px] text-accent-soft underline">
                Plans
              </Link>
            </div>
          )}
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
            <div className="grid gap-2 sm:grid-cols-2">
              <a
                href={downloadUrl}
                download={safeFilename}
                className="btn-secondary w-full justify-center text-xs"
              >
                <Download size={15} /> Download {safeFilename}
              </a>
              <button
                type="button"
                onClick={() => setShowPreviewPopup(true)}
                className="btn-primary w-full justify-center text-xs"
              >
                <Share2 size={15} /> Preview &amp; Publish Social
              </button>
            </div>
          </div>
        )}

        {showPreviewPopup && downloadUrl && compiledBlob && (
          <Suspense fallback={null}>
            <CompiledVideoPreviewModal
              videoUrl={downloadUrl}
              videoBlob={compiledBlob}
              filename={safeFilename}
              defaultTitle={projectTitle || 'Cartoon Explainer Video'}
              publicVideoUrl={publicVideoUrl}
              onClose={() => setShowPreviewPopup(false)}
            />
          </Suspense>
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
                disabled={formats.length === 0 || !hasEnoughCredits}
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
