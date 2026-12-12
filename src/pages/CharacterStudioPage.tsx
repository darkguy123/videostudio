import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { Check, Download, Plus, Save, Sparkles, Trash2, User } from 'lucide-react';
import { Ara3dCharacterStudio } from '../components/character/Ara3dCharacterStudio';
import type {
  CharacterAccessory,
  CharacterConfig,
  FacialExpression,
  FacialHairStyle,
  HairStyle,
  OutfitStyle,
  ProceduralPose,
  SceneObject,
} from '../lib/editorTypes';
import { ProceduralCharacter } from '../components/editor/ProceduralAssets';
import { deleteCharacterLocal, listCharactersLocal, saveCharacterLocal } from '../lib/studioDb';
import { useEditorStore } from '../lib/editorStore';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';

const CHARACTER_PRESETS: { label: string; config: Omit<CharacterConfig, 'id'> }[] = [
  {
    label: 'Male Doctor',
    config: {
      name: 'Dr. Adeyemi',
      gender: 'male',
      height: 1.04,
      build: 1.02,
      headScale: 1,
      skinTone: '#8d5524',
      hairStyle: 'fade',
      hairColor: '#1c1917',
      facialHair: 'stubble',
      outfitStyle: 'medical',
      outfitColor: '#f8fafc',
      secondaryColor: '#0f172a',
      shoeColor: '#1e293b',
      accessory: 'stethoscope',
      expression: 'happy',
      rigged: true,
    },
  },
  {
    label: 'Female Patient',
    config: {
      name: 'Amara (Patient)',
      gender: 'female',
      height: 0.96,
      build: 0.94,
      headScale: 1,
      skinTone: '#c68642',
      hairStyle: 'bun',
      hairColor: '#1c1917',
      facialHair: 'none',
      outfitStyle: 'casual',
      outfitColor: '#ec4899',
      secondaryColor: '#334155',
      shoeColor: '#475569',
      accessory: 'none',
      expression: 'neutral',
      rigged: true,
    },
  },
  {
    label: 'Traditional African Elder',
    config: {
      name: 'Chief Okafor',
      gender: 'male',
      height: 1.02,
      build: 1.08,
      headScale: 1.02,
      skinTone: '#6f4222',
      hairStyle: 'short',
      hairColor: '#cbd5e1',
      facialHair: 'beard',
      outfitStyle: 'african_traditional',
      outfitColor: '#1d4ed8',
      secondaryColor: '#1e293b',
      shoeColor: '#451a03',
      accessory: 'hat',
      expression: 'happy',
      rigged: true,
    },
  },
  {
    label: 'African Traditional Woman',
    config: {
      name: 'Zainab',
      gender: 'female',
      height: 0.98,
      build: 0.98,
      headScale: 1,
      skinTone: '#8d5524',
      hairStyle: 'afro',
      hairColor: '#1c1917',
      facialHair: 'none',
      outfitStyle: 'african_traditional',
      outfitColor: '#be185d',
      secondaryColor: '#312e81',
      shoeColor: '#451a03',
      accessory: 'headwrap',
      expression: 'happy',
      rigged: true,
    },
  },
  {
    label: 'Business Executive',
    config: {
      name: 'Alex Morgan',
      gender: 'male',
      height: 1.02,
      build: 1,
      headScale: 1,
      skinTone: '#fcd5b0',
      hairStyle: 'short',
      hairColor: '#451a03',
      facialHair: 'none',
      outfitStyle: 'business',
      outfitColor: '#334155',
      secondaryColor: '#0f172a',
      shoeColor: '#020617',
      accessory: 'tie',
      expression: 'neutral',
      rigged: true,
    },
  },
];

const SKIN_TONES = ['#fde2c4', '#fcd5b0', '#e0ac69', '#c68642', '#8d5524', '#6f4222', '#4a2c16'];

function makeNewConfig(): CharacterConfig {
  return { id: crypto.randomUUID(), ...CHARACTER_PRESETS[0].config };
}

export default function CharacterStudioPage() {
  const [studioMode, setStudioMode] = useState<'ara3d' | 'cartoon'>('ara3d');
  const { user } = useAuth();
  const { saveCharacterConfig, addObject, projectId } = useEditorStore();
  const [char, setChar] = useState<CharacterConfig>(makeNewConfig);
  const [savedList, setSavedList] = useState<CharacterConfig[]>([]);
  const [previewPose, setPreviewPose] = useState<ProceduralPose>('idle');
  const [time, setTime] = useState(0);
  const [status, setStatus] = useState<string | null>(null);
  const exportGroupRef = useRef<THREE.Group>(null);

  useEffect(() => {
    listCharactersLocal().then(setSavedList);
  }, []);

  useEffect(() => {
    const id = setInterval(() => setTime((t) => t + 0.05), 50);
    return () => clearInterval(id);
  }, []);

  const previewObj: SceneObject = {
    id: char.id,
    name: char.name,
    kind: 'character',
    preset: char.gender === 'female' ? 'female' : 'male',
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: char.outfitColor,
    secondaryColor: char.skinTone,
    metalness: 0.05,
    roughness: 0.65,
    visible: true,
    locked: false,
    rigged: char.rigged,
    proceduralPose: previewPose,
    characterConfig: char,
    expression: char.expression,
    parentId: null,
  };

  const handleSaveCharacter = async () => {
    await saveCharacterLocal(char);
    saveCharacterConfig(char);
    if (user) {
      await supabase.from('characters').upsert({
        id: char.id,
        user_id: user.id,
        name: char.name,
        category: char.outfitStyle,
        rigged: char.rigged,
        metadata: char,
      });
    }
    const updated = await listCharactersLocal();
    setSavedList(updated);
    setStatus(`Saved "${char.name}" to Character Library.`);
    setTimeout(() => setStatus(null), 2500);
  };

  const handleAddToActiveScene = () => {
    addObject({
      ...previewObj,
      position: [0, 0, 0],
    });
    setStatus(`Added "${char.name}" to active project scene!`);
    setTimeout(() => setStatus(null), 2500);
  };

  const handleExportGLB = () => {
    if (!exportGroupRef.current) return;
    const exporter = new GLTFExporter();
    exporter.parse(
      exportGroupRef.current,
      (res) => {
        const blob = res instanceof ArrayBuffer
          ? new Blob([res], { type: 'model/gltf-binary' })
          : new Blob([JSON.stringify(res)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${char.name.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.${res instanceof ArrayBuffer ? 'glb' : 'gltf'}`;
        a.click();
        URL.revokeObjectURL(url);
      },
      (err) => setStatus(`GLB export error: ${String(err)}`),
      { binary: true },
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Character Studio</h1>
          <p className="text-sm text-slate-400">
            Create realistic rigged 3D humans (Ara 3D Gen) or procedural cartoon characters and add them to the video creator.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-navy-900 p-1">
            <button
              type="button"
              onClick={() => setStudioMode('ara3d')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                studioMode === 'ara3d' ? 'bg-accent text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles size={13} /> Realistic 3D (Ara 3D)
            </button>
            <button
              type="button"
              onClick={() => setStudioMode('cartoon')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                studioMode === 'cartoon' ? 'bg-accent text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <User size={13} /> Cartoon Procedural
            </button>
          </div>
          {studioMode === 'cartoon' && (
            <>
              <button type="button" onClick={() => setChar(makeNewConfig())} className="btn-secondary text-xs">
                <Plus size={14} /> New Character
              </button>
              <button type="button" onClick={handleSaveCharacter} className="btn-primary text-xs">
                <Save size={14} /> Save to Library
              </button>
              {projectId && (
                <button type="button" onClick={handleAddToActiveScene} className="btn-secondary text-xs">
                  <User size={14} /> Add to Active Scene
                </button>
              )}
              <button type="button" onClick={handleExportGLB} className="btn-secondary text-xs">
                <Download size={14} /> Export GLB
              </button>
            </>
          )}
        </div>
      </div>

      {studioMode === 'ara3d' ? (
        <Ara3dCharacterStudio />
      ) : (
        <>

      {status && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-2.5 text-sm text-emerald-200">
          <Check size={16} /> {status}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Presets & Saved Characters */}
        <div className="card space-y-4 p-4 lg:col-span-3">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Presets</h2>
            <div className="mt-2 space-y-1.5">
              {CHARACTER_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setChar({ id: crypto.randomUUID(), ...p.config })}
                  className="w-full rounded-lg border border-white/10 bg-navy-800 px-3 py-2 text-left text-xs text-slate-200 hover:border-accent"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/10 pt-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Saved Characters ({savedList.length})
            </h2>
            <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto">
              {savedList.map((sc) => (
                <div key={sc.id} className="flex items-center justify-between rounded-lg border border-white/10 bg-navy-800 px-2.5 py-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setChar(sc)}
                    className="truncate text-left font-medium text-white hover:text-accent-soft"
                  >
                    {sc.name}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteCharacterLocal(sc.id);
                      setSavedList(await listCharactersLocal());
                    }}
                    className="text-slate-400 hover:text-red-400"
                    title="Delete character"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Center: Live 3D Character Viewport */}
        <div className="card flex flex-col overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-xs">
            <span className="font-semibold text-white">{char.name}</span>
            <select
              aria-label="Preview animation"
              value={previewPose}
              onChange={(e) => setPreviewPose(e.target.value as ProceduralPose)}
              className="rounded border border-white/10 bg-navy-800 px-2 py-1 text-white"
            >
              {(['idle', 'walking', 'running', 'talking', 'waving', 'pointing', 'dancing', 'sitting', 'thinking', 'laughing'] as ProceduralPose[]).map((p) => (
                <option key={p} value={p}>Anim: {p}</option>
              ))}
            </select>
          </div>
          <div className="h-[460px] bg-gradient-to-b from-navy-900 to-navy-950">
            <Canvas shadows camera={{ position: [0, 1.35, 3.2], fov: 42 }} gl={{ preserveDrawingBuffer: true }}>
              <ambientLight intensity={0.85} />
              <directionalLight position={[3, 6, 4]} intensity={1.4} castShadow />
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
                <circleGeometry args={[3, 32]} />
                <meshStandardMaterial color="#1e293b" roughness={0.9} />
              </mesh>
              <group ref={exportGroupRef}>
                <ProceduralCharacter obj={previewObj} currentTime={time} />
              </group>
              <OrbitControls target={[0, 1, 0]} />
            </Canvas>
          </div>
        </div>

        {/* Right: Character Customization Controls */}
        <div className="card max-h-[520px] space-y-3 overflow-y-auto p-4 text-xs lg:col-span-4">
          <div>
            <label className="label" htmlFor="ch-name">Character Name</label>
            <input id="ch-name" className="input !py-1.5" value={char.name} onChange={(e) => setChar({ ...char, name: e.target.value })} />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Gender</label>
              <select className="input !py-1.5" value={char.gender} onChange={(e) => setChar({ ...char, gender: e.target.value as 'male' | 'female' })}>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
            <div>
              <label className="label">Expression</label>
              <select className="input !py-1.5" value={char.expression} onChange={(e) => setChar({ ...char, expression: e.target.value as FacialExpression })}>
                {(['neutral', 'happy', 'sad', 'surprised', 'angry', 'thinking'] as FacialExpression[]).map((ex) => (
                  <option key={ex} value={ex}>{ex}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="text-slate-400">Height ({char.height.toFixed(2)})
              <input type="range" min={0.75} max={1.2} step={0.02} value={char.height} onChange={(e) => setChar({ ...char, height: Number(e.target.value) })} className="w-full accent-indigo-500" />
            </label>
            <label className="text-slate-400">Build ({char.build.toFixed(2)})
              <input type="range" min={0.8} max={1.25} step={0.02} value={char.build} onChange={(e) => setChar({ ...char, build: Number(e.target.value) })} className="w-full accent-indigo-500" />
            </label>
            <label className="text-slate-400">Head ({char.headScale.toFixed(2)})
              <input type="range" min={0.85} max={1.2} step={0.02} value={char.headScale} onChange={(e) => setChar({ ...char, headScale: Number(e.target.value) })} className="w-full accent-indigo-500" />
            </label>
          </div>

          <div>
            <span className="label">Skin Tone</span>
            <div className="flex flex-wrap gap-1.5">
              {SKIN_TONES.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  onClick={() => setChar({ ...char, skinTone: tone })}
                  style={{ backgroundColor: tone }}
                  className={`h-6 w-6 rounded-full border-2 ${char.skinTone === tone ? 'border-white scale-110' : 'border-transparent'}`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Hairstyle</label>
              <select className="input !py-1.5" value={char.hairStyle} onChange={(e) => setChar({ ...char, hairStyle: e.target.value as HairStyle })}>
                {(['short', 'long', 'afro', 'bun', 'fade', 'bald'] as HairStyle[]).map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">Facial Hair</label>
              <select className="input !py-1.5" value={char.facialHair} onChange={(e) => setChar({ ...char, facialHair: e.target.value as FacialHairStyle })}>
                {(['none', 'stubble', 'beard', 'mustache'] as FacialHairStyle[]).map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Outfit Style</label>
              <select className="input !py-1.5" value={char.outfitStyle} onChange={(e) => setChar({ ...char, outfitStyle: e.target.value as OutfitStyle })}>
                <option value="african_traditional">Traditional African</option>
                <option value="business">Business</option>
                <option value="casual">Casual</option>
                <option value="medical">Medical Uniform</option>
                <option value="uniform">Uniform</option>
              </select>
            </div>
            <div>
              <label className="label">Accessory</label>
              <select className="input !py-1.5" value={char.accessory} onChange={(e) => setChar({ ...char, accessory: e.target.value as CharacterAccessory })}>
                {(['none', 'glasses', 'stethoscope', 'hat', 'headwrap', 'tie'] as CharacterAccessory[]).map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <label className="text-[11px] text-slate-400">Outfit
              <input type="color" value={char.outfitColor} onChange={(e) => setChar({ ...char, outfitColor: e.target.value })} className="mt-1 h-7 w-full rounded bg-transparent" />
            </label>
            <label className="text-[11px] text-slate-400">Pants
              <input type="color" value={char.secondaryColor} onChange={(e) => setChar({ ...char, secondaryColor: e.target.value })} className="mt-1 h-7 w-full rounded bg-transparent" />
            </label>
            <label className="text-[11px] text-slate-400">Hair
              <input type="color" value={char.hairColor} onChange={(e) => setChar({ ...char, hairColor: e.target.value })} className="mt-1 h-7 w-full rounded bg-transparent" />
            </label>
            <label className="text-[11px] text-slate-400">Shoes
              <input type="color" value={char.shoeColor} onChange={(e) => setChar({ ...char, shoeColor: e.target.value })} className="mt-1 h-7 w-full rounded bg-transparent" />
            </label>
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
