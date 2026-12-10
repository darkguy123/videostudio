import { Component, useEffect, useMemo, type ReactNode } from 'react';
import { useLoader } from '@react-three/fiber';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as THREE from 'three';
import type { ClipSegment } from '../../lib/editorTypes';

export class ImportErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.8, 0.8, 0.8]} />
          <meshStandardMaterial color="#ef4444" wireframe />
        </mesh>
      );
    }
    return this.props.children;
  }
}

export function ImportedGLBModel({
  url,
  clipSegments,
  currentTime,
}: {
  url: string;
  clipSegments?: ClipSegment[];
  currentTime: number;
}) {
  const gltf = useLoader(GLTFLoader, url);
  const cloned = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  const mixer = useMemo(() => new THREE.AnimationMixer(cloned), [cloned]);

  useEffect(() => {
    cloned.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return () => {
      mixer.stopAllAction();
      cloned.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
    };
  }, [cloned, mixer]);

  // Drive AnimationMixer deterministically from timeline currentTime & active clipSegments
  useEffect(() => {
    if (!gltf.animations.length || !clipSegments?.length) return;
    const active = clipSegments.find((s) => currentTime >= s.startTime && currentTime <= s.endTime);
    mixer.stopAllAction();
    if (!active) return;

    const clip = gltf.animations.find((a) => (a.name || 'Unnamed Clip') === active.clipName);
    if (!clip) return;

    const action = mixer.clipAction(clip);
    action.setLoop(active.loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    action.play();
    const localTime = Math.max(0, (currentTime - active.startTime) * active.speed);
    mixer.setTime(active.loop && clip.duration > 0 ? localTime % clip.duration : localTime);
  }, [gltf.animations, clipSegments, currentTime, mixer]);

  return <primitive object={cloned} />;
}

/** Inspects a GLB/GLTF File in-browser to detect whether it actually has a skeletal rig / clips. */
export async function inspectGLBFile(file: File): Promise<{ rigged: boolean; clipNames: string[]; objectUrl: string }> {
  const objectUrl = URL.createObjectURL(file);
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(objectUrl);

  let hasSkinnedMesh = false;
  gltf.scene.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh || (obj as THREE.Bone).isBone) {
      hasSkinnedMesh = true;
    }
  });
  const clipNames = (gltf.animations ?? []).map((a) => a.name || 'Unnamed Clip');
  return {
    rigged: hasSkinnedMesh || clipNames.length > 0,
    clipNames,
    objectUrl,
  };
}
