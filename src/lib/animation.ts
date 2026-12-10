import type {
  CameraKeyframe,
  CameraShotPreset,
  EasingKind,
  SceneObject,
  TransformKeyframe,
  Vec3,
} from './editorTypes';

export function applyEasing(t: number, easing: EasingKind = 'linear'): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeIn':
      return x * x;
    case 'easeOut':
      return 1 - (1 - x) * (1 - x);
    case 'easeInOut':
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'step':
      return x >= 1 ? 1 : 0;
    case 'linear':
    default:
      return x;
  }
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function sampleObjectAtTime(
  obj: SceneObject,
  time: number,
): { position: Vec3; rotation: Vec3; scale: Vec3 } {
  const kfs = obj.keyframes;
  if (!kfs || kfs.length === 0) {
    return { position: obj.position, rotation: obj.rotation, scale: obj.scale };
  }

  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) {
    return {
      position: sorted[0].position,
      rotation: sorted[0].rotation,
      scale: sorted[0].scale,
    };
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return { position: last.position, rotation: last.rotation, scale: last.scale };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a: TransformKeyframe = sorted[i];
    const b: TransformKeyframe = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(1e-6, b.time - a.time);
      const t = applyEasing((time - a.time) / span, b.easing);
      return {
        position: lerpVec3(a.position, b.position, t),
        rotation: lerpVec3(a.rotation, b.rotation, t),
        scale: lerpVec3(a.scale, b.scale, t),
      };
    }
  }

  return { position: obj.position, rotation: obj.rotation, scale: obj.scale };
}

export function sampleCameraAtTime(
  keyframes: CameraKeyframe[] | undefined,
  time: number,
): { position: Vec3; target: Vec3; fov: number } | null {
  if (!keyframes || keyframes.length === 0) return null;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);

  if (time <= sorted[0].time) {
    return { position: sorted[0].position, target: sorted[0].target, fov: sorted[0].fov };
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return { position: last.position, target: last.target, fov: last.fov };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(1e-6, b.time - a.time);
      const t = applyEasing((time - a.time) / span, b.easing);
      return {
        position: lerpVec3(a.position, b.position, t),
        target: lerpVec3(a.target, b.target, t),
        fov: lerp(a.fov, b.fov, t),
      };
    }
  }

  return null;
}

export const CAMERA_PRESETS: Record<
  CameraShotPreset,
  { label: string; offset: Vec3; targetOffset: Vec3; fov: number }
> = {
  establishing: { label: 'Establishing Shot', offset: [8, 5.5, 10], targetOffset: [0, 1, 0], fov: 45 },
  wide: { label: 'Wide Shot', offset: [5.5, 3.2, 8], targetOffset: [0, 1, 0], fov: 50 },
  medium: { label: 'Medium Shot', offset: [0, 1.4, 3.6], targetOffset: [0, 1.1, 0], fov: 42 },
  closeup: { label: 'Close-Up', offset: [0, 1.6, 1.7], targetOffset: [0, 1.5, 0], fov: 35 },
  over_shoulder: { label: 'Over-the-Shoulder', offset: [-1.1, 1.7, 2.2], targetOffset: [0.4, 1.4, -1], fov: 40 },
  dolly_in: { label: 'Dolly In', offset: [0, 1.6, 2.4], targetOffset: [0, 1.1, 0], fov: 40 },
  dolly_out: { label: 'Dolly Out', offset: [0, 2.4, 7.5], targetOffset: [0, 1.0, 0], fov: 48 },
  pan: { label: 'Pan Shot', offset: [4, 2, 5], targetOffset: [2, 1.2, 0], fov: 45 },
  tilt: { label: 'Tilt Up', offset: [0, 0.8, 4.5], targetOffset: [0, 2.6, 0], fov: 45 },
  orbit: { label: 'Orbit', offset: [-4.5, 2.8, 4.5], targetOffset: [0, 1, 0], fov: 45 },
  crane: { label: 'Crane High', offset: [3, 6.5, 6], targetOffset: [0, 0.8, 0], fov: 45 },
  tracking: { label: 'Tracking Shot', offset: [-3, 1.8, 4], targetOffset: [0, 1.1, 0], fov: 44 },
  follow: { label: 'Follow Character', offset: [0, 2.2, 4.2], targetOffset: [0, 1.2, 0], fov: 45 },
};

export function computePresetCamera(
  preset: CameraShotPreset,
  focusCenter: Vec3 = [0, 0, 0],
): { position: Vec3; target: Vec3; fov: number } {
  const p = CAMERA_PRESETS[preset];
  return {
    position: [
      Number((focusCenter[0] + p.offset[0]).toFixed(2)),
      Number((focusCenter[1] + p.offset[1]).toFixed(2)),
      Number((focusCenter[2] + p.offset[2]).toFixed(2)),
    ],
    target: [
      Number((focusCenter[0] + p.targetOffset[0]).toFixed(2)),
      Number((focusCenter[1] + p.targetOffset[1]).toFixed(2)),
      Number((focusCenter[2] + p.targetOffset[2]).toFixed(2)),
    ],
    fov: p.fov,
  };
}
