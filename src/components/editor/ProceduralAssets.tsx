import type { CharacterPreset, EnvironmentPreset, PropPreset, SceneObject } from '../../lib/editorTypes';

export function ProceduralCharacter({ obj, currentTime = 0 }: { obj: SceneObject; currentTime?: number }) {
  const preset = (obj.preset ?? 'male') as CharacterPreset;
  const skin = obj.secondaryColor ?? '#fcd5b0';
  const outfit = obj.color;
  const isChild = preset === 'child' || preset === 'student';
  const bodyScale = isChild ? 0.78 : 1;
  const hairColor = preset === 'older' ? '#cbd5e1' : preset === 'female' ? '#7c2d12' : '#292524';
  const pantsColor = preset === 'medical' ? '#e2e8f0' : preset === 'corporate' ? '#0f172a' : '#1e293b';

  const pose = obj.proceduralPose ?? 'none';
  const bobY =
    pose === 'walk_bob' ? Math.abs(Math.sin(currentTime * 6)) * 0.08 :
    pose === 'talk_bounce' ? Math.abs(Math.sin(currentTime * 8)) * 0.04 :
    pose === 'idle' ? Math.sin(currentTime * 2) * 0.02 : 0;
  const rightArmZ = pose === 'wave' ? 2.1 + Math.sin(currentTime * 6) * 0.35 : -0.18;

  return (
    <group position={[0, bobY, 0]} scale={[bodyScale, bodyScale, bodyScale]}>
      {/* Head */}
      <mesh position={[0, 1.55, 0]} castShadow receiveShadow>
        <sphereGeometry args={[0.32, 24, 24]} />
        <meshStandardMaterial color={skin} roughness={obj.roughness} metalness={obj.metalness} />
      </mesh>
      {/* Hair / Cap */}
      <mesh position={[0, 1.72, -0.02]} castShadow>
        <sphereGeometry args={[0.33, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
        <meshStandardMaterial color={hairColor} roughness={0.8} />
      </mesh>
      {preset === 'female' && (
        <mesh position={[0, 1.5, -0.24]} castShadow>
          <sphereGeometry args={[0.18, 16, 16]} />
          <meshStandardMaterial color={hairColor} roughness={0.8} />
        </mesh>
      )}
      {/* Eyes */}
      <mesh position={[-0.1, 1.58, 0.28]}>
        <sphereGeometry args={[0.04, 12, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.1, 1.58, 0.28]}>
        <sphereGeometry args={[0.04, 12, 12]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      {/* Glasses for teacher / older */}
      {(preset === 'teacher' || preset === 'older') && (
        <mesh position={[0, 1.58, 0.3]}>
          <boxGeometry args={[0.34, 0.06, 0.02]} />
          <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.3} />
        </mesh>
      )}
      {/* Torso */}
      <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.26, 0.48, 8, 16]} />
        <meshStandardMaterial color={outfit} roughness={obj.roughness} metalness={obj.metalness} />
      </mesh>
      {/* Corporate tie or Medical cross */}
      {preset === 'corporate' && (
        <mesh position={[0, 1.0, 0.26]}>
          <boxGeometry args={[0.07, 0.34, 0.02]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      )}
      {preset === 'medical' && (
        <mesh position={[0.12, 1.08, 0.25]}>
          <boxGeometry args={[0.12, 0.04, 0.02]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      )}
      {/* Arms */}
      <mesh position={[-0.36, 0.98, 0]} rotation={[0, 0, 0.18]} castShadow>
        <capsuleGeometry args={[0.075, 0.42, 8, 12]} />
        <meshStandardMaterial color={outfit} roughness={obj.roughness} />
      </mesh>
      <mesh position={[0.36, 0.98, 0]} rotation={[0, 0, rightArmZ]} castShadow>
        <capsuleGeometry args={[0.075, 0.42, 8, 12]} />
        <meshStandardMaterial color={outfit} roughness={obj.roughness} />
      </mesh>
      {/* Legs */}
      <mesh position={[-0.13, 0.36, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.46, 8, 12]} />
        <meshStandardMaterial color={pantsColor} roughness={0.7} />
      </mesh>
      <mesh position={[0.13, 0.36, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.46, 8, 12]} />
        <meshStandardMaterial color={pantsColor} roughness={0.7} />
      </mesh>
    </group>
  );
}

export function ProceduralEnvironment({ obj }: { obj: SceneObject }) {
  const preset = (obj.preset ?? 'modern_office') as EnvironmentPreset;
  const wall = obj.color;
  const trim = obj.secondaryColor ?? '#1e293b';

  if (preset === 'street' || preset === 'road') {
    return (
      <group>
        <mesh position={[0, 0.03, 0]} receiveShadow>
          <boxGeometry args={[10, 0.06, 4.5]} />
          <meshStandardMaterial color="#334155" roughness={0.9} />
        </mesh>
        {[-3, -1, 1, 3].map((x) => (
          <mesh key={x} position={[x, 0.07, 0]}>
            <boxGeometry args={[1.1, 0.02, 0.15]} />
            <meshStandardMaterial color="#facc15" />
          </mesh>
        ))}
        <mesh position={[0, 0.08, -2.7]} receiveShadow>
          <boxGeometry args={[10, 0.16, 1.2]} />
          <meshStandardMaterial color={wall} roughness={0.85} />
        </mesh>
      </group>
    );
  }

  if (preset === 'park') {
    return (
      <group>
        <mesh position={[0, 0.04, 0]} receiveShadow>
          <boxGeometry args={[8, 0.08, 8]} />
          <meshStandardMaterial color="#22c55e" roughness={0.9} />
        </mesh>
        {[[-2.2, -1.8], [2.4, -2], [-2, 2]].map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position={[0, 0.7, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.18, 1.4, 10]} />
              <meshStandardMaterial color="#78350f" />
            </mesh>
            <mesh position={[0, 1.7, 0]} castShadow>
              <sphereGeometry args={[0.75, 16, 16]} />
              <meshStandardMaterial color="#16a34a" />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (preset === 'interior_room') {
    return (
      <group>
        <mesh position={[0, 0.05, 0]} receiveShadow>
          <boxGeometry args={[7, 0.1, 6]} />
          <meshStandardMaterial color={trim} roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.8, -2.95]} receiveShadow castShadow>
          <boxGeometry args={[7, 3.5, 0.12]} />
          <meshStandardMaterial color={wall} roughness={obj.roughness} />
        </mesh>
        <mesh position={[-3.45, 1.8, 0]} receiveShadow castShadow>
          <boxGeometry args={[0.12, 3.5, 6]} />
          <meshStandardMaterial color={wall} roughness={obj.roughness} />
        </mesh>
      </group>
    );
  }

  const height =
    preset === 'corporate_building' ? 5.2 :
    preset === 'hospital' || preset === 'airport' ? 3.8 :
    preset === 'warehouse' ? 3.0 :
    preset === 'house' ? 2.4 : 3.4;

  const width = preset === 'warehouse' || preset === 'airport' ? 5.2 : 3.6;
  const rows = Math.max(1, Math.floor(height / 1.1));

  return (
    <group>
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, height, 2.8]} />
        <meshStandardMaterial color={wall} roughness={obj.roughness} metalness={obj.metalness} />
      </mesh>
      {/* Roof / Top Trim */}
      {preset === 'house' ? (
        <mesh position={[0, height + 0.65, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.8, 1.3, 4]} />
          <meshStandardMaterial color="#b45309" roughness={0.8} />
        </mesh>
      ) : (
        <mesh position={[0, height + 0.1, 0]} castShadow>
          <boxGeometry args={[width + 0.2, 0.2, 3.0]} />
          <meshStandardMaterial color={trim} />
        </mesh>
      )}
      {/* Door */}
      <mesh position={[0, 0.6, 1.42]}>
        <boxGeometry args={[0.7, 1.2, 0.05]} />
        <meshStandardMaterial color={trim} />
      </mesh>
      {/* Windows */}
      {Array.from({ length: rows }).map((_, r) =>
        [-1, 1].map((side) => (
          <mesh key={`${r}-${side}`} position={[side * (width * 0.28), 1.4 + r * 0.95, 1.42]}>
            <boxGeometry args={[0.7, 0.45, 0.04]} />
            <meshStandardMaterial color="#fde68a" emissive="#fde68a" emissiveIntensity={0.35} />
          </mesh>
        )),
      )}
      {/* Hospital cross */}
      {preset === 'hospital' && (
        <group position={[0, height - 0.55, 1.44]}>
          <mesh><boxGeometry args={[0.55, 0.16, 0.04]} /><meshStandardMaterial color="#ef4444" /></mesh>
          <mesh><boxGeometry args={[0.16, 0.55, 0.04]} /><meshStandardMaterial color="#ef4444" /></mesh>
        </group>
      )}
    </group>
  );
}

export function ProceduralProp({ obj }: { obj: SceneObject }) {
  const preset = (obj.preset ?? 'desk') as PropPreset;
  const c = obj.color;

  switch (preset) {
    case 'desk':
      return (
        <group>
          <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.8, 0.1, 0.9]} />
            <meshStandardMaterial color={c} roughness={obj.roughness} metalness={obj.metalness} />
          </mesh>
          {[[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.37, z]} castShadow>
              <boxGeometry args={[0.08, 0.74, 0.08]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
          ))}
        </group>
      );
    case 'chair':
      return (
        <group>
          <mesh position={[0, 0.45, 0]} castShadow><boxGeometry args={[0.55, 0.08, 0.55]} /><meshStandardMaterial color={c} /></mesh>
          <mesh position={[0, 0.78, -0.24]} castShadow><boxGeometry args={[0.55, 0.6, 0.08]} /><meshStandardMaterial color={c} /></mesh>
          <mesh position={[0, 0.22, 0]} castShadow><cylinderGeometry args={[0.05, 0.25, 0.42, 12]} /><meshStandardMaterial color="#334155" /></mesh>
        </group>
      );
    case 'car':
      return (
        <group>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow><boxGeometry args={[2.2, 0.5, 1.1]} /><meshStandardMaterial color={c} roughness={0.35} metalness={0.3} /></mesh>
          <mesh position={[-0.1, 0.85, 0]} castShadow><boxGeometry args={[1.2, 0.4, 0.95]} /><meshStandardMaterial color="#e2e8f0" roughness={0.2} /></mesh>
          {[[-0.65, -0.55], [0.65, -0.55], [-0.65, 0.55], [0.65, 0.55]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.22, z]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.22, 0.22, 0.14, 16]} />
              <meshStandardMaterial color="#0f172a" />
            </mesh>
          ))}
        </group>
      );
    case 'tree':
      return (
        <group>
          <mesh position={[0, 0.6, 0]} castShadow><cylinderGeometry args={[0.12, 0.16, 1.2, 10]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[0, 1.55, 0]} castShadow><sphereGeometry args={[0.7, 16, 16]} /><meshStandardMaterial color={c} roughness={0.85} /></mesh>
        </group>
      );
    case 'streetlamp':
      return (
        <group>
          <mesh position={[0, 1.4, 0]} castShadow><cylinderGeometry args={[0.05, 0.07, 2.8, 10]} /><meshStandardMaterial color="#334155" /></mesh>
          <mesh position={[0.25, 2.75, 0]}><boxGeometry args={[0.5, 0.08, 0.14]} /><meshStandardMaterial color="#334155" /></mesh>
          <mesh position={[0.42, 2.68, 0]}><sphereGeometry args={[0.1, 12, 12]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.8} /></mesh>
        </group>
      );
    case 'monitor':
      return (
        <group>
          <mesh position={[0, 0.36, 0]} castShadow><boxGeometry args={[0.9, 0.55, 0.05]} /><meshStandardMaterial color="#0f172a" /></mesh>
          <mesh position={[0, 0.36, 0.03]}><planeGeometry args={[0.82, 0.47]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} /></mesh>
          <mesh position={[0, 0.06, 0]}><boxGeometry args={[0.2, 0.12, 0.18]} /><meshStandardMaterial color="#334155" /></mesh>
        </group>
      );
    case 'crate':
    default:
      return (
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.9, 0.9, 0.9]} />
          <meshStandardMaterial color={c} roughness={obj.roughness} metalness={obj.metalness} />
        </mesh>
      );
  }
}
