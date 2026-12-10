import { describe, expect, it } from 'vitest';
import { applyEasing, computePresetCamera, sampleCameraAtTime, sampleObjectAtTime } from './animation';
import type { CameraKeyframe, SceneObject } from './editorTypes';

describe('animation keyframe engine', () => {
  const baseObj: SceneObject = {
    id: 'o1',
    name: 'Box',
    kind: 'prop',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: '#ffffff',
    metalness: 0,
    roughness: 0.5,
    visible: true,
    locked: false,
    rigged: false,
    parentId: null,
    keyframes: [
      { id: 'k1', time: 0, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], easing: 'linear' },
      { id: 'k2', time: 4, position: [4, 2, 0], rotation: [0, 2, 0], scale: [2, 2, 2], easing: 'linear' },
    ],
  };

  it('interpolates object transform linearly between keyframes', () => {
    const mid = sampleObjectAtTime(baseObj, 2);
    expect(mid.position).toEqual([2, 1, 0]);
    expect(mid.rotation).toEqual([0, 1, 0]);
    expect(mid.scale).toEqual([1.5, 1.5, 1.5]);
  });

  it('clamps before first and after last keyframe', () => {
    expect(sampleObjectAtTime(baseObj, -1).position).toEqual([0, 0, 0]);
    expect(sampleObjectAtTime(baseObj, 10).position).toEqual([4, 2, 0]);
  });

  it('applies easeInOut monotonically', () => {
    expect(applyEasing(0, 'easeInOut')).toBe(0);
    expect(applyEasing(0.5, 'easeInOut')).toBe(0.5);
    expect(applyEasing(1, 'easeInOut')).toBe(1);
    expect(applyEasing(0.25, 'easeInOut')).toBeLessThan(0.25);
  });

  it('interpolates camera keyframes and computes presets', () => {
    const cams: CameraKeyframe[] = [
      { id: 'c1', time: 0, position: [0, 2, 6], target: [0, 1, 0], fov: 40, easing: 'linear' },
      { id: 'c2', time: 2, position: [2, 4, 4], target: [0, 1, 0], fov: 50, easing: 'linear' },
    ];
    const mid = sampleCameraAtTime(cams, 1);
    expect(mid).toEqual({ position: [1, 3, 5], target: [0, 1, 0], fov: 45 });

    const closeup = computePresetCamera('closeup', [2, 0, 1]);
    expect(closeup.fov).toBe(35);
    expect(closeup.target[0]).toBe(2);
  });
});
