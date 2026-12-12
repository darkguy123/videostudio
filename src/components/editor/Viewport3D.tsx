import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Grid, OrbitControls, TransformControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useEditorStore } from '../../lib/editorStore';
import { sampleCameraAtTime, sampleObjectAtTime } from '../../lib/animation';
import type { DialogueLine, LightingPreset, SceneObject } from '../../lib/editorTypes';
import { ProceduralCharacter, ProceduralEnvironment, ProceduralProp } from './ProceduralAssets';
import { ImportErrorBoundary, ImportedGLBModel } from './ImportedGLBModel';
import { ensureAra3dModelUrl } from '../../lib/ara3dService';

function Ara3dLazyModel({ obj, currentTime }: { obj: SceneObject; currentTime: number }) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(obj.modelUrl ?? null);

  useEffect(() => {
    if (obj.modelUrl) {
      setResolvedUrl(obj.modelUrl);
      return;
    }
    if (!obj.ara3dParams) return;
    let active = true;
    ensureAra3dModelUrl(obj.ara3dParams, obj.ara3dClipIds)
      .then((res) => {
        if (active) setResolvedUrl(res.objectUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [obj.modelUrl, obj.ara3dParams, obj.ara3dClipIds]);

  if (!resolvedUrl) {
    return (
      <mesh position={[0, 0.9, 0]}>
        <boxGeometry args={[0.5, 1.8, 0.35]} />
        <meshStandardMaterial color="#6366f1" wireframe />
      </mesh>
    );
  }
  return <ImportedGLBModel url={resolvedUrl} clipSegments={obj.clipSegments} currentTime={currentTime} />;
}

const LIGHTING: Record<LightingPreset, { ambient: number; dir: number; dirColor: string; bgFallback: string }> = {
  studio: { ambient: 0.75, dir: 1.5, dirColor: '#ffffff', bgFallback: '#0b1226' },
  daylight: { ambient: 0.9, dir: 1.8, dirColor: '#fffbeb', bgFallback: '#1e3a5f' },
  sunset: { ambient: 0.55, dir: 1.6, dirColor: '#fb923c', bgFallback: '#1e1b4b' },
  night: { ambient: 0.35, dir: 0.9, dirColor: '#93c5fd', bgFallback: '#020617' },
};

function CameraRefBridge({ cameraRef }: { cameraRef: React.MutableRefObject<THREE.Camera | null> }) {
  const { camera } = useThree();
  cameraRef.current = camera;
  return null;
}

function PlaybackAndCameraRig({ controlsRef }: { controlsRef: React.RefObject<OrbitControlsImpl | null> }) {
  const { camera } = useThree();
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const currentTime = useEditorStore((s) => s.currentTime);
  const useCameraTrack = useEditorStore((s) => s.useCameraTrack);
  const stepTime = useEditorStore((s) => s.stepTime);
  const doc = useEditorStore((s) => s.doc);
  const scene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];

  useFrame((_, delta) => {
    if (isPlaying) {
      stepTime(Math.min(delta, 0.05));
    }
    if (useCameraTrack && scene.cameraKeyframes && scene.cameraKeyframes.length > 0) {
      const cam = sampleCameraAtTime(scene.cameraKeyframes, useEditorStore.getState().currentTime);
      if (cam) {
        camera.position.set(cam.position[0], cam.position[1], cam.position[2]);
        if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
          const pc = camera as THREE.PerspectiveCamera;
          if (Math.abs(pc.fov - cam.fov) > 0.05) {
            pc.fov = cam.fov;
            pc.updateProjectionMatrix();
          }
        }
        if (controlsRef.current) {
          controlsRef.current.target.set(cam.target[0], cam.target[1], cam.target[2]);
          controlsRef.current.update();
        } else {
          camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
        }
      }
    }
  });

  // Also snap camera immediately on scrub when useCameraTrack is active
  if (!isPlaying && useCameraTrack && scene.cameraKeyframes && scene.cameraKeyframes.length > 0) {
    const cam = sampleCameraAtTime(scene.cameraKeyframes, currentTime);
    if (cam) {
      camera.position.set(cam.position[0], cam.position[1], cam.position[2]);
      if (controlsRef.current) {
        controlsRef.current.target.set(cam.target[0], cam.target[1], cam.target[2]);
      }
    }
  }

  return null;
}

function SceneNode({
  obj,
  currentTime,
  dialogueLines,
  selected,
  isPreview,
  onSelect,
  onTransformChange,
  onDragChange,
  transformMode,
}: {
  obj: SceneObject;
  currentTime: number;
  dialogueLines?: DialogueLine[];
  selected: boolean;
  isPreview: boolean;
  onSelect: () => void;
  onTransformChange: (pos: [number, number, number], rot: [number, number, number], scale: [number, number, number]) => void;
  onDragChange: (dragging: boolean) => void;
  transformMode: 'translate' | 'rotate' | 'scale';
}) {
  const [target, setTarget] = useState<THREE.Group | null>(null);
  if (!obj.visible) return null;

  const sampled = obj.keyframes && obj.keyframes.length > 0 ? sampleObjectAtTime(obj, currentTime) : obj;

  const content = (
    <group
      ref={setTarget}
      position={sampled.position}
      rotation={sampled.rotation}
      scale={sampled.scale}
      onClick={(e) => {
        if (isPreview) return;
        e.stopPropagation();
        onSelect();
      }}
    >
      {obj.kind === 'character' && <ProceduralCharacter obj={obj} currentTime={currentTime} dialogueLines={dialogueLines} />}
      {obj.kind === 'environment' && <ProceduralEnvironment obj={obj} />}
      {obj.kind === 'prop' && <ProceduralProp obj={obj} currentTime={currentTime} />}
      {obj.kind === 'light' && (
        <group>
          <pointLight color={obj.color} intensity={obj.intensity ?? 2} distance={15} />
          {!isPreview && (
            <mesh>
              <sphereGeometry args={[0.2, 12, 12]} />
              <meshBasicMaterial color={obj.color} wireframe />
            </mesh>
          )}
        </group>
      )}
      {obj.kind === 'imported' && (obj.modelUrl || obj.ara3dParams) && (
        <ImportErrorBoundary>
          <Suspense fallback={null}>
            {obj.modelUrl ? (
              <ImportedGLBModel url={obj.modelUrl} clipSegments={obj.clipSegments} currentTime={currentTime} />
            ) : (
              <Ara3dLazyModel obj={obj} currentTime={currentTime} />
            )}
          </Suspense>
        </ImportErrorBoundary>
      )}
    </group>
  );

  if (selected && !isPreview && !obj.locked && target) {
    return (
      <>
        {content}
        <TransformControls
          object={target}
          mode={transformMode}
          onMouseDown={() => onDragChange(true)}
          onMouseUp={() => {
            onDragChange(false);
            onTransformChange(
              [Number(target.position.x.toFixed(3)), Number(target.position.y.toFixed(3)), Number(target.position.z.toFixed(3))],
              [Number(target.rotation.x.toFixed(3)), Number(target.rotation.y.toFixed(3)), Number(target.rotation.z.toFixed(3))],
              [Number(target.scale.x.toFixed(3)), Number(target.scale.y.toFixed(3)), Number(target.scale.z.toFixed(3))],
            );
          }}
        />
      </>
    );
  }

  return content;
}

export function Viewport3D() {
  const { doc, selectedId, transformMode, showGrid, isPreview, currentTime, useCameraTrack, selectObject, addObject, updateObject } = useEditorStore();
  const [dragging, setDragging] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [glCanvas, setGlCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!glCanvas) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    glCanvas.addEventListener('webglcontextlost', onLost);
    glCanvas.addEventListener('webglcontextrestored', onRestored);
    return () => {
      glCanvas.removeEventListener('webglcontextlost', onLost);
      glCanvas.removeEventListener('webglcontextrestored', onRestored);
    };
  }, [glCanvas]);

  const scene = doc.scenes.find((s) => s.id === doc.activeSceneId) ?? doc.scenes[0];
  const light = LIGHTING[scene.lightingPreset] ?? LIGHTING.studio;
  const activeSubtitle = scene.subtitles?.find((sub) => currentTime >= sub.startTime && currentTime <= sub.endTime);
  const quality = doc.settings?.quality ?? 'high';
  const dpr: [number, number] = quality === 'low' ? [0.75, 0.75] : quality === 'medium' ? [1, 1] : [1, 1.5];

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const raw = e.dataTransfer.getData('application/x-videostudio-asset');
    if (!raw) return;
    try {
      const payload = JSON.parse(raw) as Omit<SceneObject, 'id'>;
      let dropPos: [number, number, number] = payload.position ?? [0, 0, 0];

      if (cameraRef.current && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        const ndcX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ndcY = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
        const raycaster = new THREE.Raycaster();
        raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), cameraRef.current);
        const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
        const hit = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(groundPlane, hit)) {
          dropPos = [
            Number(Math.max(-25, Math.min(25, hit.x)).toFixed(2)),
            0,
            Number(Math.max(-25, Math.min(25, hit.z)).toFixed(2)),
          ];
        }
      }

      addObject({ ...payload, position: dropPos });
    } catch {
      // Ignore invalid drag payloads
    }
  };

  return (
    <div
      ref={containerRef}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('application/x-videostudio-asset')) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          if (!dragOver) setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`relative h-full w-full select-none bg-navy-950 ${dragOver ? 'ring-2 ring-inset ring-accent-mint' : ''}`}
    >
      <Canvas
        shadows={scene.shadows}
        dpr={dpr}
        gl={{ preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        camera={{ position: [5.5, 4.2, 7.5], fov: 45 }}
        onCreated={({ gl }) => {
          setGlCanvas(gl.domElement);
        }}
        onPointerMissed={() => !isPreview && selectObject(null)}
      >
        <color attach="background" args={[scene.backgroundColor || light.bgFallback]} />
        <ambientLight intensity={light.ambient} />
        <directionalLight
          position={[6, 10, 6]}
          intensity={light.dir}
          color={light.dirColor}
          castShadow={scene.shadows}
          shadow-mapSize={[1024, 1024]}
        />

        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
          <planeGeometry args={[60, 60]} />
          <meshStandardMaterial color="#0f172a" roughness={0.95} />
        </mesh>

        {showGrid && !isPreview && (
          <Grid
            args={[40, 40]}
            cellSize={1}
            cellThickness={0.5}
            cellColor="#1e293b"
            sectionSize={5}
            sectionThickness={1}
            sectionColor="#334155"
            fadeDistance={30}
            position={[0, 0.005, 0]}
          />
        )}

        {scene.objects.map((obj) => (
          <SceneNode
            key={obj.id}
            obj={obj}
            currentTime={currentTime}
            dialogueLines={scene.dialogueLines}
            selected={obj.id === selectedId}
            isPreview={isPreview}
            transformMode={transformMode}
            onSelect={() => selectObject(obj.id)}
            onDragChange={setDragging}
            onTransformChange={(position, rotation, scale) =>
              updateObject(obj.id, { position, rotation, scale })
            }
          />
        ))}

        <CameraRefBridge cameraRef={cameraRef} />
        <PlaybackAndCameraRig controlsRef={controlsRef} />
        <OrbitControls ref={controlsRef} makeDefault enabled={!dragging && !useCameraTrack} />
      </Canvas>

      {contextLost && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-navy-950/85 p-4 text-center backdrop-blur-sm">
          <div className="card max-w-sm p-4 text-xs text-slate-300">
            <p className="font-semibold text-amber-300">3D WebGL Context Paused</p>
            <p className="mt-1">Your browser reclaimed GPU memory temporarily. Restoring scene automatically…</p>
          </div>
        </div>
      )}

      {dragOver && (
        <div className="pointer-events-none absolute inset-x-0 top-4 z-10 flex justify-center">
          <span className="rounded-full border border-accent-mint/50 bg-navy-900/90 px-4 py-1.5 text-xs font-medium text-accent-mint shadow-lg backdrop-blur">
            Drop anywhere on the 3D floor to place asset
          </span>
        </div>
      )}

      {activeSubtitle && (
        <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 rounded-lg bg-black/75 px-4 py-1.5 text-center text-sm font-medium text-white shadow-lg backdrop-blur">
          {activeSubtitle.text}
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-white/10 bg-navy-900/80 px-3 py-1.5 text-xs text-slate-300 backdrop-blur">
        {useCameraTrack ? 'Camera Track Active (Timeline)' : 'Orbit: Drag · Pan: Right-drag · Zoom: Scroll · W/E/R'}
      </div>
    </div>
  );
}
