import { describe, expect, it } from 'vitest';
import {
  GITHUB_3D_CATALOG,
  inferCategoryFromPath,
  parseGitHubRepoInput,
} from './githubAssetLibrary';

describe('githubAssetLibrary', () => {
  it('parses owner/repo and full GitHub URLs', () => {
    expect(parseGitHubRepoInput('KhronosGroup/glTF-Sample-Assets')).toEqual({
      owner: 'KhronosGroup',
      repo: 'glTF-Sample-Assets',
    });
    expect(parseGitHubRepoInput('https://github.com/mrdoob/three.js.git/')).toEqual({
      owner: 'mrdoob',
      repo: 'three.js',
    });
    expect(parseGitHubRepoInput('not-a-repo')).toBeNull();
  });

  it('infers categories for characters, vehicles, plants, terrain, buildings, and objects', () => {
    expect(inferCategoryFromPath('Models/RobotExpressive/RobotExpressive.glb')).toBe('Characters');
    expect(inferCategoryFromPath('Models/CesiumMilkTruck/Truck.glb')).toBe('Vehicles');
    expect(inferCategoryFromPath('nature/pine_tree.glb')).toBe('Plants');
    expect(inferCategoryFromPath('world/mountain_terrain.glb')).toBe('Terrain');
    expect(inferCategoryFromPath('city/hospital_building.glb')).toBe('Buildings');
    expect(inferCategoryFromPath('props/lantern.glb')).toBe('Objects');
  });

  it('includes curated GitHub 3D assets across all core categories', () => {
    const cats = new Set(GITHUB_3D_CATALOG.map((a) => a.category));
    expect(cats.has('Characters')).toBe(true);
    expect(cats.has('Vehicles')).toBe(true);
    expect(cats.has('Plants')).toBe(true);
    expect(cats.has('Terrain')).toBe(true);
    expect(cats.has('Buildings')).toBe(true);
    expect(cats.has('Objects')).toBe(true);
  });
});
