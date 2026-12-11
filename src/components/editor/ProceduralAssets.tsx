import type { CharacterPreset, DialogueLine, EnvironmentPreset, PropPreset, SceneObject } from '../../lib/editorTypes';
import { getCharacterMouthAtTime } from '../../lib/voiceAndLipSync';

export function ProceduralCharacter({
  obj,
  currentTime = 0,
  dialogueLines,
}: {
  obj: SceneObject;
  currentTime?: number;
  dialogueLines?: DialogueLine[];
}) {
  const cfg = obj.characterConfig;
  const preset = (obj.preset ?? 'male') as CharacterPreset;
  const skin = cfg?.skinTone ?? obj.secondaryColor ?? '#fcd5b0';
  const outfit = cfg?.outfitColor ?? obj.color;
  const isChild = preset === 'child' || preset === 'student';
  const heightScale = cfg ? cfg.height : isChild ? 0.78 : 1;
  const buildScale = cfg ? cfg.build : 1;
  const headScale = cfg ? cfg.headScale : 1;
  const hairColor = cfg?.hairColor ?? (preset === 'older' ? '#cbd5e1' : preset === 'female' ? '#7c2d12' : '#292524');
  const outfitStyle = cfg?.outfitStyle ?? (preset === 'medical' ? 'medical' : preset === 'corporate' ? 'business' : 'casual');
  const pantsColor = cfg?.secondaryColor ?? (outfitStyle === 'medical' ? '#e2e8f0' : outfitStyle === 'business' ? '#0f172a' : '#1e293b');
  const shoeColor = cfg?.shoeColor ?? '#0f172a';
  const hairStyle = cfg?.hairStyle ?? (preset === 'female' ? 'long' : 'short');
  const facialHair = cfg?.facialHair ?? 'none';
  const accessory = cfg?.accessory ?? (preset === 'teacher' || preset === 'older' ? 'glasses' : preset === 'corporate' ? 'tie' : preset === 'medical' ? 'stethoscope' : 'none');
  const expression = obj.expression ?? cfg?.expression ?? 'neutral';

  const pose = obj.proceduralPose ?? 'none';
  const bobY =
    pose === 'walk_bob' || pose === 'walking' ? Math.abs(Math.sin(currentTime * 6)) * 0.08 :
    pose === 'running' ? Math.abs(Math.sin(currentTime * 11)) * 0.14 :
    pose === 'jumping' ? Math.abs(Math.sin(currentTime * 4.5)) * 0.55 :
    pose === 'dancing' ? Math.abs(Math.sin(currentTime * 7)) * 0.12 :
    pose === 'laughing' ? Math.abs(Math.sin(currentTime * 12)) * 0.05 :
    pose === 'sitting' ? -0.32 :
    pose === 'falling' ? -0.55 :
    pose === 'talk_bounce' || pose === 'talking' ? Math.abs(Math.sin(currentTime * 8)) * 0.04 :
    pose === 'idle' || pose === 'standing' ? Math.sin(currentTime * 2) * 0.02 : 0;

  const bodyRotX =
    pose === 'falling' ? 1.25 :
    pose === 'getting_up' ? Math.max(0, 1.1 - (currentTime % 2) * 0.6) :
    pose === 'crying' ? 0.22 :
    pose === 'running' ? 0.18 : 0;

  const leftArmZ =
    pose === 'dancing' ? 1.2 + Math.sin(currentTime * 7) * 0.6 :
    pose === 'fighting' ? 1.1 + Math.sin(currentTime * 10) * 0.4 :
    pose === 'thinking' ? 0.95 :
    pose === 'walking' || pose === 'running' ? Math.sin(currentTime * 6) * 0.45 :
    0.18;

  const rightArmZ =
    pose === 'wave' || pose === 'waving' ? 2.1 + Math.sin(currentTime * 6) * 0.35 :
    pose === 'pointing' ? 1.45 :
    pose === 'dancing' ? -1.2 - Math.sin(currentTime * 7) * 0.6 :
    pose === 'fighting' ? -1.3 + Math.cos(currentTime * 10) * 0.5 :
    pose === 'talking' ? -0.45 + Math.sin(currentTime * 6) * 0.2 :
    pose === 'walking' || pose === 'running' ? -Math.sin(currentTime * 6) * 0.45 :
    -0.18;

  // Subtle periodic blink every ~3.5 seconds
  const blinkCycle = currentTime % 3.5;
  const eyeScaleY = blinkCycle > 3.35 ? 0.15 : expression === 'happy' || pose === 'laughing' ? 0.6 : 1;

  const mouth = getCharacterMouthAtTime(dialogueLines, obj.id, obj.name, currentTime);
  const mouthWidth =
    mouth.shape === 'wide' || mouth.shape === 'A_E' || mouth.shape === 'smile' || expression === 'happy'
      ? 0.13
      : mouth.shape === 'round' || mouth.shape === 'O' || mouth.shape === 'U' || expression === 'surprised'
        ? 0.065
        : 0.095;
  const mouthHeight = mouth.speaking
    ? Math.max(0.02, mouth.openness * 0.085)
    : expression === 'surprised'
      ? 0.06
      : expression === 'happy' || pose === 'laughing'
        ? 0.03
        : 0.015;

  return (
    <group position={[0, bobY, 0]} rotation={[bodyRotX, 0, 0]} scale={[buildScale, heightScale, buildScale]}>
      {/* Head */}
      <group position={[0, 1.55, 0]} scale={[headScale, headScale, headScale]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[0.32, 24, 24]} />
          <meshStandardMaterial color={skin} roughness={obj.roughness} metalness={obj.metalness} />
        </mesh>

        {/* Hairstyles */}
        {hairStyle !== 'bald' && (
          <mesh position={[0, 0.17, -0.02]} castShadow>
            <sphereGeometry args={[hairStyle === 'afro' ? 0.41 : 0.33, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
        )}
        {hairStyle === 'long' && (
          <mesh position={[0, -0.05, -0.24]} castShadow>
            <sphereGeometry args={[0.2, 16, 16]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
        )}
        {hairStyle === 'bun' && (
          <mesh position={[0, 0.36, -0.14]} castShadow>
            <sphereGeometry args={[0.14, 14, 14]} />
            <meshStandardMaterial color={hairColor} roughness={0.85} />
          </mesh>
        )}

        {/* Facial Hair */}
        {(facialHair === 'beard' || facialHair === 'stubble') && (
          <mesh position={[0, -0.14, 0.14]}>
            <sphereGeometry args={[0.22, 16, 12, 0, Math.PI * 2, Math.PI * 0.4, Math.PI * 0.5]} />
            <meshStandardMaterial color={hairColor} roughness={0.9} />
          </mesh>
        )}
        {facialHair === 'mustache' && (
          <mesh position={[0, -0.06, 0.29]}>
            <boxGeometry args={[0.14, 0.03, 0.03]} />
            <meshStandardMaterial color={hairColor} roughness={0.9} />
          </mesh>
        )}

        {/* Eyes with subtle blink */}
        <mesh position={[-0.1, 0.03, 0.28]} scale={[1, eyeScaleY, 1]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
        <mesh position={[0.1, 0.03, 0.28]} scale={[1, eyeScaleY, 1]}>
          <sphereGeometry args={[0.04, 12, 12]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>

        {/* Lip-sync animated mouth */}
        <mesh position={[0, -0.12, 0.29]}>
          <boxGeometry args={[mouthWidth, mouthHeight, 0.03]} />
          <meshStandardMaterial color={mouth.speaking && mouth.openness > 0.2 ? '#450a0a' : '#7f1d1d'} roughness={0.6} />
        </mesh>

        {/* Head Accessories */}
        {accessory === 'glasses' && (
          <mesh position={[0, 0.03, 0.3]}>
            <boxGeometry args={[0.34, 0.06, 0.02]} />
            <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.3} />
          </mesh>
        )}
        {accessory === 'hat' && (
          <group position={[0, 0.26, 0]}>
            <mesh><cylinderGeometry args={[0.26, 0.28, 0.14, 18]} /><meshStandardMaterial color={outfit} /></mesh>
            <mesh position={[0, -0.06, 0]}><cylinderGeometry args={[0.38, 0.38, 0.02, 18]} /><meshStandardMaterial color={outfit} /></mesh>
          </group>
        )}
        {accessory === 'headwrap' && (
          <mesh position={[0, 0.22, -0.01]}>
            <torusGeometry args={[0.28, 0.08, 12, 24]} />
            <meshStandardMaterial color="#f59e0b" roughness={0.7} />
          </mesh>
        )}
      </group>

      {/* Torso */}
      <mesh position={[0, 0.96, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[outfitStyle === 'african_traditional' ? 0.3 : 0.26, 0.48, 8, 16]} />
        <meshStandardMaterial color={outfit} roughness={obj.roughness} metalness={obj.metalness} />
      </mesh>

      {/* Outfit Details */}
      {(outfitStyle === 'business' || accessory === 'tie') && (
        <mesh position={[0, 1.0, 0.26]}>
          <boxGeometry args={[0.07, 0.34, 0.02]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
      )}
      {outfitStyle === 'african_traditional' && (
        <mesh position={[0, 1.0, 0.26]} rotation={[0, 0, 0.35]}>
          <boxGeometry args={[0.1, 0.56, 0.03]} />
          <meshStandardMaterial color="#f59e0b" roughness={0.5} />
        </mesh>
      )}
      {(outfitStyle === 'medical' || accessory === 'stethoscope') && (
        <group>
          <mesh position={[0.12, 1.08, 0.25]}>
            <boxGeometry args={[0.12, 0.04, 0.02]} />
            <meshStandardMaterial color="#ef4444" />
          </mesh>
          <mesh position={[0, 1.18, 0.18]} rotation={[0.4, 0, 0]}>
            <torusGeometry args={[0.18, 0.02, 8, 18, Math.PI]} />
            <meshStandardMaterial color="#334155" metalness={0.6} />
          </mesh>
        </group>
      )}

      {/* Arms */}
      <mesh position={[-0.36, 0.98, 0]} rotation={[0, 0, leftArmZ]} castShadow>
        <capsuleGeometry args={[0.075, 0.42, 8, 12]} />
        <meshStandardMaterial color={outfit} roughness={obj.roughness} />
      </mesh>
      <mesh position={[0.36, 0.98, 0]} rotation={[0, 0, rightArmZ]} castShadow>
        <capsuleGeometry args={[0.075, 0.42, 8, 12]} />
        <meshStandardMaterial color={outfit} roughness={obj.roughness} />
      </mesh>

      {/* Legs & Shoes */}
      <mesh position={[-0.13, 0.36, pose === 'sitting' ? 0.22 : 0]} rotation={[pose === 'sitting' ? -1.4 : 0, 0, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.46, 8, 12]} />
        <meshStandardMaterial color={pantsColor} roughness={0.7} />
      </mesh>
      <mesh position={[0.13, 0.36, pose === 'sitting' ? 0.22 : 0]} rotation={[pose === 'sitting' ? -1.4 : 0, 0, 0]} castShadow>
        <capsuleGeometry args={[0.09, 0.46, 8, 12]} />
        <meshStandardMaterial color={pantsColor} roughness={0.7} />
      </mesh>
      <mesh position={[-0.13, 0.06, pose === 'sitting' ? 0.42 : 0.05]} castShadow>
        <boxGeometry args={[0.14, 0.1, 0.22]} />
        <meshStandardMaterial color={shoeColor} roughness={0.5} />
      </mesh>
      <mesh position={[0.13, 0.06, pose === 'sitting' ? 0.42 : 0.05]} castShadow>
        <boxGeometry args={[0.14, 0.1, 0.22]} />
        <meshStandardMaterial color={shoeColor} roughness={0.5} />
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

export function ProceduralProp({ obj, currentTime = 0 }: { obj: SceneObject; currentTime?: number }) {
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
    case 'car': {
      const isDriving = obj.proceduralPose === 'drive';
      const driveX = isDriving ? ((currentTime * 3) % 16) - 8 : 0;
      const bounceY = isDriving ? Math.sin(currentTime * 18) * 0.015 : 0;
      const wheelSpin = isDriving ? -currentTime * 10 : 0;
      return (
        <group position={[driveX, bounceY, 0]}>
          <mesh position={[0, 0.45, 0]} castShadow receiveShadow><boxGeometry args={[2.2, 0.5, 1.1]} /><meshStandardMaterial color={c} roughness={0.35} metalness={0.3} /></mesh>
          <mesh position={[-0.1, 0.85, 0]} castShadow><boxGeometry args={[1.2, 0.4, 0.95]} /><meshStandardMaterial color="#e2e8f0" roughness={0.2} /></mesh>
          <mesh position={[1.11, 0.45, -0.35]}><boxGeometry args={[0.04, 0.12, 0.2]} /><meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={isDriving ? 1.2 : 0.3} /></mesh>
          <mesh position={[1.11, 0.45, 0.35]}><boxGeometry args={[0.04, 0.12, 0.2]} /><meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={isDriving ? 1.2 : 0.3} /></mesh>
          {[[-0.65, -0.55], [0.65, -0.55], [-0.65, 0.55], [0.65, 0.55]].map(([x, z], i) => (
            <group key={i} position={[x, 0.22, z]} rotation={[0, 0, wheelSpin]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.22, 0.22, 0.14, 16]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <boxGeometry args={[0.26, 0.16, 0.06]} />
                <meshStandardMaterial color="#94a3b8" />
              </mesh>
            </group>
          ))}
        </group>
      );
    }
    case 'palm':
      return (
        <group>
          <mesh position={[0, 0.9, 0]} rotation={[0.08, 0, 0.05]} castShadow><cylinderGeometry args={[0.1, 0.18, 1.9, 10]} /><meshStandardMaterial color="#78350f" /></mesh>
          {[0, 1.25, 2.5, 3.8, 5.0].map((ang, i) => (
            <mesh key={i} position={[Math.cos(ang) * 0.45, 1.85, Math.sin(ang) * 0.45]} rotation={[0.35, -ang, 0]} castShadow>
              <boxGeometry args={[0.9, 0.06, 0.28]} />
              <meshStandardMaterial color={c} roughness={0.8} />
            </mesh>
          ))}
        </group>
      );
    case 'bush':
      return (
        <group>
          <mesh position={[0, 0.35, 0]} castShadow><sphereGeometry args={[0.45, 14, 14]} /><meshStandardMaterial color={c} roughness={0.9} /></mesh>
          <mesh position={[-0.32, 0.26, 0.15]} castShadow><sphereGeometry args={[0.3, 12, 12]} /><meshStandardMaterial color={c} roughness={0.9} /></mesh>
          <mesh position={[0.3, 0.28, -0.1]} castShadow><sphereGeometry args={[0.32, 12, 12]} /><meshStandardMaterial color={c} roughness={0.9} /></mesh>
        </group>
      );
    case 'hill':
      return (
        <mesh position={[0, 0.4, 0]} scale={[2.6, 0.75, 2.2]} receiveShadow castShadow>
          <sphereGeometry args={[1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color={c} roughness={0.95} />
        </mesh>
      );
    case 'road_segment':
      return (
        <group>
          <mesh position={[0, 0.02, 0]} receiveShadow><boxGeometry args={[6, 0.04, 2.8]} /><meshStandardMaterial color="#334155" roughness={0.9} /></mesh>
          {[-2, 0, 2].map((x, i) => (
            <mesh key={i} position={[x, 0.045, 0]}><boxGeometry args={[0.9, 0.01, 0.12]} /><meshStandardMaterial color="#facc15" /></mesh>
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
