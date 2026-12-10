import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, ContactShadows } from '@react-three/drei';
import type { Group } from 'three';

function Building({ x, h, color }: { x: number; h: number; color: string }) {
  return (
    <group position={[x, h / 2, -1.2]}>
      <mesh castShadow><boxGeometry args={[0.9, h, 0.9]} /><meshStandardMaterial color={color} roughness={0.6} /></mesh>
      {Array.from({ length: Math.floor(h / 0.5) }).map((_, i) => (
        <mesh key={i} position={[0, -h / 2 + 0.45 + i * 0.5, 0.46]}>
          <planeGeometry args={[0.6, 0.22]} /><meshStandardMaterial color="#fde68a" emissive="#fde68a" emissiveIntensity={0.4} />
        </mesh>
      ))}
    </group>
  );
}

/** A procedural cartoon character built from primitives (no skeleton – purely decorative). */
function Character() {
  const arm = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (arm.current) arm.current.rotation.z = 2.2 + Math.sin(clock.elapsedTime * 5) * 0.4; // waving
  });
  return (
    <Float speed={2} rotationIntensity={0.1} floatIntensity={0.3}>
      <group position={[0, 0.9, 0.5]}>
        <mesh position={[0, 0.85, 0]}><sphereGeometry args={[0.38, 32, 32]} /><meshStandardMaterial color="#fcd5b0" /></mesh>
        <mesh position={[0, 1.05, 0]}><sphereGeometry args={[0.39, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#3b2a1e" /></mesh>
        <mesh position={[-0.13, 0.88, 0.33]}><sphereGeometry args={[0.05]} /><meshStandardMaterial color="#111" /></mesh>
        <mesh position={[0.13, 0.88, 0.33]}><sphereGeometry args={[0.05]} /><meshStandardMaterial color="#111" /></mesh>
        <mesh position={[0, 0.2, 0]} castShadow><capsuleGeometry args={[0.32, 0.6, 8, 16]} /><meshStandardMaterial color="#6366f1" /></mesh>
        <group ref={arm} position={[0.35, 0.45, 0]}>
          <mesh position={[0.3, 0, 0]}><capsuleGeometry args={[0.08, 0.5, 8, 8]} /><meshStandardMaterial color="#6366f1" /></mesh>
        </group>
        <mesh position={[-0.45, 0.2, 0]} rotation={[0, 0, 0.2]}><capsuleGeometry args={[0.08, 0.5, 8, 8]} /><meshStandardMaterial color="#6366f1" /></mesh>
        <mesh position={[-0.15, -0.55, 0]}><capsuleGeometry args={[0.1, 0.5, 8, 8]} /><meshStandardMaterial color="#1e293b" /></mesh>
        <mesh position={[0.15, -0.55, 0]}><capsuleGeometry args={[0.1, 0.5, 8, 8]} /><meshStandardMaterial color="#1e293b" /></mesh>
      </group>
    </Float>
  );
}

function Rig() {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => { if (g.current) g.current.rotation.y = Math.sin(clock.elapsedTime * 0.3) * 0.35; });
  return (
    <group ref={g}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[3.2, 64]} /><meshStandardMaterial color="#1a2547" /></mesh>
      <Building x={-1.6} h={2.4} color="#38bdf8" />
      <Building x={-0.5} h={3.2} color="#a78bfa" />
      <Building x={0.7} h={2.0} color="#fb923c" />
      <Building x={1.8} h={2.8} color="#34d399" />
      <Character />
    </group>
  );
}

export default function HeroScene() {
  return (
    <Canvas shadows dpr={[1, 1.5]} camera={{ position: [0, 2.4, 6], fov: 40 }} aria-label="Animated 3D cartoon scene">
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 6, 4]} intensity={1.6} castShadow />
      <Rig />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.5} scale={8} blur={2.5} />
    </Canvas>
  );
}
