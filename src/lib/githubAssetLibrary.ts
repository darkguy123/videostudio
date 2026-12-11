import { importRemoteAssetToAaPanelLibrary } from './aapanelStorage';
import type { ObjectKind } from './editorTypes';

export type LibraryCategory =
  | 'Characters'
  | 'Vehicles'
  | 'Plants'
  | 'Terrain'
  | 'Buildings'
  | 'Objects';

export interface GitHub3DAsset {
  id: string;
  name: string;
  category: LibraryCategory;
  repo: string;
  filename: string;
  glbUrl: string;
  kind: ObjectKind;
  rigged: boolean;
  tags: string[];
  license: string;
  defaultScale?: [number, number, number];
}

/**
 * Curated CC0 / MIT 3D GLB assets hosted on GitHub (served via jsDelivr CDN with CORS)
 * covering characters, vehicles, plants, terrain, buildings, and props.
 */
export const GITHUB_3D_CATALOG: GitHub3DAsset[] = [
  // Characters (Rigged GLB)
  {
    id: 'gh-char-robot',
    name: 'Expressive Robot',
    category: 'Characters',
    repo: 'mrdoob/three.js',
    filename: 'RobotExpressive.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    kind: 'imported',
    rigged: true,
    tags: ['robot', 'character', 'rigged', 'mascot', 'tech'],
    license: 'CC0',
    defaultScale: [0.5, 0.5, 0.5],
  },
  {
    id: 'gh-char-soldier',
    name: 'Rigged Soldier',
    category: 'Characters',
    repo: 'mrdoob/three.js',
    filename: 'Soldier.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Soldier.glb',
    kind: 'imported',
    rigged: true,
    tags: ['soldier', 'character', 'rigged', 'guard', 'uniform'],
    license: 'MIT',
  },
  {
    id: 'gh-char-xbot',
    name: 'Stylized Human (Xbot)',
    category: 'Characters',
    repo: 'mrdoob/three.js',
    filename: 'Xbot.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Xbot.glb',
    kind: 'imported',
    rigged: true,
    tags: ['human', 'character', 'rigged', 'person', 'actor'],
    license: 'MIT',
  },
  {
    id: 'gh-char-cesium',
    name: 'Walking Man (CesiumMan)',
    category: 'Characters',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'CesiumMan.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CesiumMan/glTF-Binary/CesiumMan.glb',
    kind: 'imported',
    rigged: true,
    tags: ['man', 'walking', 'character', 'rigged'],
    license: 'CC-BY-4.0',
  },
  // Vehicles
  {
    id: 'gh-veh-milktruck',
    name: 'Delivery Truck (Cesium)',
    category: 'Vehicles',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'CesiumMilkTruck.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/CesiumMilkTruck/glTF-Binary/CesiumMilkTruck.glb',
    kind: 'imported',
    rigged: true,
    tags: ['truck', 'car', 'vehicle', 'delivery', 'drive'],
    license: 'CC-BY-4.0',
  },
  {
    id: 'gh-veh-buggy',
    name: 'Offroad Buggy',
    category: 'Vehicles',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'Buggy.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Buggy/glTF-Binary/Buggy.glb',
    kind: 'imported',
    rigged: false,
    tags: ['buggy', 'car', 'vehicle', 'drive', 'offroad'],
    license: 'CC-BY-4.0',
    defaultScale: [0.02, 0.02, 0.02],
  },
  {
    id: 'gh-veh-toycar',
    name: 'Sport Toy Car',
    category: 'Vehicles',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'ToyCar.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/ToyCar/glTF-Binary/ToyCar.glb',
    kind: 'imported',
    rigged: false,
    tags: ['car', 'sport', 'vehicle', 'drive'],
    license: 'CC0',
    defaultScale: [40, 40, 40],
  },
  // Plants & Nature
  {
    id: 'gh-plant-avocado',
    name: 'Avocado Plant / Fruit',
    category: 'Plants',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'Avocado.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Avocado/glTF-Binary/Avocado.glb',
    kind: 'imported',
    rigged: false,
    tags: ['plant', 'nature', 'food', 'avocado'],
    license: 'CC0',
    defaultScale: [12, 12, 12],
  },
  {
    id: 'gh-plant-flower',
    name: 'Animated Flower',
    category: 'Plants',
    repo: 'mrdoob/three.js',
    filename: 'Flower.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Flower/Flower.glb',
    kind: 'imported',
    rigged: false,
    tags: ['flower', 'plant', 'garden', 'park', 'nature'],
    license: 'MIT',
  },
  // Terrain & Architecture / Buildings
  {
    id: 'gh-bld-tokyo',
    name: 'Littlest Tokyo City Block',
    category: 'Buildings',
    repo: 'mrdoob/three.js',
    filename: 'LittlestTokyo.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/LittlestTokyo.glb',
    kind: 'imported',
    rigged: true,
    tags: ['building', 'city', 'tokyo', 'house', 'street', 'terrain'],
    license: 'CC-BY-4.0',
    defaultScale: [0.015, 0.015, 0.015],
  },
  {
    id: 'gh-bld-sponza',
    name: 'Classical Courtyard Building',
    category: 'Buildings',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'Sponza.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Sponza/glTF-Binary/Sponza.glb',
    kind: 'imported',
    rigged: false,
    tags: ['building', 'courtyard', 'hall', 'architecture'],
    license: 'CC-BY-4.0',
    defaultScale: [0.5, 0.5, 0.5],
  },
  {
    id: 'gh-ter-nefertiti',
    name: 'Sculpted Terrain / Bust',
    category: 'Terrain',
    repo: 'mrdoob/three.js',
    filename: 'Nefertiti.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@dev/examples/models/gltf/Nefertiti/Nefertiti.glb',
    kind: 'imported',
    rigged: false,
    tags: ['statue', 'monument', 'museum', 'terrain'],
    license: 'CC-BY-4.0',
    defaultScale: [0.1, 0.1, 0.1],
  },
  // Objects / Props
  {
    id: 'gh-obj-boombox',
    name: 'Retro BoomBox',
    category: 'Objects',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'BoomBox.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/BoomBox/glTF-Binary/BoomBox.glb',
    kind: 'imported',
    rigged: false,
    tags: ['boombox', 'music', 'speaker', 'prop'],
    license: 'CC0',
    defaultScale: [40, 40, 40],
  },
  {
    id: 'gh-obj-lantern',
    name: 'Outdoor Lantern',
    category: 'Objects',
    repo: 'KhronosGroup/glTF-Sample-Assets',
    filename: 'Lantern.glb',
    glbUrl: 'https://cdn.jsdelivr.net/gh/KhronosGroup/glTF-Sample-Assets@main/Models/Lantern/glTF-Binary/Lantern.glb',
    kind: 'imported',
    rigged: false,
    tags: ['lantern', 'lamp', 'light', 'street', 'prop'],
    license: 'CC0',
    defaultScale: [0.08, 0.08, 0.08],
  },
];

export function parseGitHubRepoInput(input: string): { owner: string; repo: string } | null {
  const trimmed = input.trim().replace(/\/+$/, '').replace(/\.git$/i, '');
  const urlMatch = trimmed.match(/github\.com\/([^/\s]+)\/([^/\s]+)/i);
  if (urlMatch) {
    return { owner: urlMatch[1], repo: urlMatch[2] };
  }
  const slashMatch = trimmed.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+)$/);
  if (slashMatch) {
    return { owner: slashMatch[1], repo: slashMatch[2] };
  }
  return null;
}

export function inferCategoryFromPath(filePath: string): LibraryCategory {
  const lower = filePath.toLowerCase();
  if (/(character|avatar|human|person|man|woman|robot|soldier|hero|npc)/.test(lower)) return 'Characters';
  if (/(car|truck|bus|van|bike|vehicle|plane|ship|boat|train)/.test(lower)) return 'Vehicles';
  if (/(tree|plant|flower|bush|grass|forest|leaf|palm|cactus)/.test(lower)) return 'Plants';
  if (/(terrain|ground|hill|mountain|island|rock|cliff|road|landscape)/.test(lower)) return 'Terrain';
  if (/(building|house|home|hospital|school|office|shop|tower|city|castle|bridge)/.test(lower)) return 'Buildings';
  return 'Objects';
}

interface GitHubTreeItem {
  path: string;
  type: string;
  size?: number;
}

/**
 * Discovers all .glb / .gltf models in any public GitHub repository using the GitHub Trees API.
 */
export async function fetchGitHubRepoModels(repoInput: string, limit = 40): Promise<GitHub3DAsset[]> {
  const parsed = parseGitHubRepoInput(repoInput);
  if (!parsed) {
    throw new Error('Enter a valid GitHub repo (e.g. KhronosGroup/glTF-Sample-Assets or https://github.com/owner/repo).');
  }

  const res = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/git/trees/HEAD?recursive=1`,
  );
  if (!res.ok) {
    throw new Error(`GitHub API returned HTTP ${res.status} for ${parsed.owner}/${parsed.repo}.`);
  }
  const data = (await res.json()) as { tree?: GitHubTreeItem[] };
  const glbItems = (data.tree ?? [])
    .filter((item) => item.type === 'blob' && /\.glb$/i.test(item.path))
    .slice(0, limit);

  return glbItems.map((item, idx) => {
    const filename = item.path.split('/').pop() || `model-${idx}.glb`;
    const cleanName = filename.replace(/\.glb$/i, '').replace(/[_-]+/g, ' ');
    const category = inferCategoryFromPath(item.path);
    return {
      id: `gh-${parsed.owner}-${parsed.repo}-${idx}`,
      name: cleanName,
      category,
      repo: `${parsed.owner}/${parsed.repo}`,
      filename,
      glbUrl: `https://cdn.jsdelivr.net/gh/${parsed.owner}/${parsed.repo}@HEAD/${item.path}`,
      kind: 'imported',
      rigged: category === 'Characters',
      tags: [category.toLowerCase(), cleanName.toLowerCase(), parsed.repo.toLowerCase()],
      license: 'GitHub Repo',
    };
  });
}

/**
 * Imports a list of GitHub 3D assets into the aaPanel `/library` folder.
 */
export async function importCatalogToAaPanelLibrary(
  assets: GitHub3DAsset[],
  onProgress?: (done: number, total: number, currentName: string) => void,
): Promise<{ imported: number; urls: Record<string, string> }> {
  const urls: Record<string, string> = {};
  let imported = 0;

  for (let i = 0; i < assets.length; i++) {
    const asset = assets[i];
    onProgress?.(i, assets.length, asset.name);
    const res = await importRemoteAssetToAaPanelLibrary(asset.glbUrl, asset.filename, 'library');
    urls[asset.id] = res.url;
    if (res.storedOn === 'aapanel') {
      imported += 1;
    }
  }
  onProgress?.(assets.length, assets.length, 'Complete');
  return { imported, urls };
}
