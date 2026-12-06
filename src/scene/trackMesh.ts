import * as THREE from 'three';
import type { Obb } from '../sim/obb';
import { sampleCenterline, type Pose, type Track } from '../sim/track';

function ribbonGeometry(samples: Pose[], halfWidth: number, y: number, tile = 3): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let distance = 0;
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    const previous = samples[i - 1];
    if (!sample) continue;
    if (previous) distance += Math.hypot(sample.x - previous.x, sample.z - previous.z);
    const rightX = -Math.cos(sample.heading);
    const rightZ = Math.sin(sample.heading);
    positions.push(
      sample.x - rightX * halfWidth,
      y,
      sample.z - rightZ * halfWidth,
      sample.x + rightX * halfWidth,
      y,
      sample.z + rightZ * halfWidth,
    );
    normals.push(0, 1, 0, 0, 1, 0);
    const across = (halfWidth * 2) / tile;
    uvs.push(0, distance / tile, across, distance / tile);
  }
  const count = samples.length;
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    const a = i * 2;
    const b = next * 2;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function dashGeometry(samples: Pose[], width: number, y: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const dash = 2;
  const gap = 2;
  for (let i = 0; i < samples.length; i++) {
    const along = i;
    if (along % (dash + gap) >= dash) continue;
    const sample = samples[i];
    if (!sample) continue;
    const rightX = -Math.cos(sample.heading);
    const rightZ = Math.sin(sample.heading);
    const half = width / 2;
    const base = positions.length / 3;
    const forwardX = Math.sin(sample.heading) * 0.45;
    const forwardZ = Math.cos(sample.heading) * 0.45;
    const corners = [
      [-half, -1],
      [half, -1],
      [half, 1],
      [-half, 1],
    ];
    for (const [lateral, longitudinal] of corners) {
      positions.push(
        sample.x + rightX * lateral + forwardX * longitudinal,
        y,
        sample.z + rightZ * lateral + forwardZ * longitudinal,
      );
      normals.push(0, 1, 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

export interface RoadTextures {
  asphalt: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  grass: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
}

export function createTrackObject(track: Track, textures?: RoadTextures): THREE.Group {
  const group = new THREE.Group();
  const samples = sampleCenterline(track, 1);
  const half = track.width / 2;

  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial(
      textures
        ? { map: textures.grass.map, normalMap: textures.grass.normalMap, roughnessMap: textures.grass.roughnessMap }
        : { color: 0x3d7a3a, roughness: 1 },
    ),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  group.add(grass);

  const asphaltMaterial = new THREE.MeshStandardMaterial(
    textures
      ? {
          map: textures.asphalt.map,
          normalMap: textures.asphalt.normalMap,
          roughnessMap: textures.asphalt.roughnessMap,
        }
      : { color: 0x3c4048, roughness: 0.92 },
  );
  const asphalt = new THREE.Mesh(ribbonGeometry(samples, half, 0.02, 3), asphaltMaterial);
  asphalt.receiveShadow = true;
  const pads = new THREE.Mesh(zoneGeometry(track.zones), asphaltMaterial);
  pads.receiveShadow = true;
  group.add(asphalt, pads);

  const lineMaterial = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.7 });
  const edge = 0.12;
  const left = new THREE.Mesh(ribbonGeometry(samples, edge / 2, 0.03), lineMaterial);
  const right = new THREE.Mesh(ribbonGeometry(samples, edge / 2, 0.03), lineMaterial);
  left.position.y = 0;
  for (const mesh of [left, right]) {
    mesh.receiveShadow = true;
  }
  offsetRibbon(left, samples, -(half - 0.25));
  offsetRibbon(right, samples, half - 0.25);
  group.add(left, right);

  const dashes = new THREE.Mesh(dashGeometry(samples, 0.12, 0.035), lineMaterial);
  dashes.receiveShadow = true;
  const marks = new THREE.Mesh(zoneGeometry(stallAndBayMarks(track), 0.04), lineMaterial);
  marks.receiveShadow = true;
  group.add(dashes, marks);
  const band = track.zones[2];
  if (band) group.add(curbMesh(band));

  return group;
}

function curbMesh(band: Obb): THREE.Mesh {
  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.16, band.halfLength * 2),
    new THREE.MeshStandardMaterial({ color: 0xc4beb4, roughness: 0.85 }),
  );
  const rightX = -Math.cos(band.heading);
  const rightZ = Math.sin(band.heading);
  curb.position.set(band.x + rightX * (band.halfWidth + 0.25), 0.08, band.z + rightZ * (band.halfWidth + 0.25));
  curb.rotation.y = band.heading;
  curb.castShadow = true;
  curb.receiveShadow = true;
  return curb;
}

function stallAndBayMarks(track: Track): Obb[] {
  const marks: Obb[] = [];
  for (let index = 0; index < 7; index += 1) {
    marks.push({ x: 20.75, z: -7.5 + index * 2.5, heading: Math.PI / 2, halfLength: 2.75, halfWidth: 0.06 });
  }
  for (const bay of track.bays) {
    marks.push({
      x: bay.pose.x,
      z: bay.pose.z,
      heading: bay.pose.heading,
      halfLength: bay.length / 2,
      halfWidth: 0.06,
    });
  }
  return marks;
}

function zoneGeometry(zones: readonly Obb[], y = 0.02): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  zones.forEach((zone, index) => {
    const forwardX = Math.sin(zone.heading);
    const forwardZ = Math.cos(zone.heading);
    const rightX = -Math.cos(zone.heading);
    const rightZ = Math.sin(zone.heading);
    const base = index * 4;
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [along, lateral] of corners) {
      positions.push(
        zone.x + forwardX * zone.halfLength * along + rightX * zone.halfWidth * lateral,
        y,
        zone.z + forwardZ * zone.halfLength * along + rightZ * zone.halfWidth * lateral,
      );
      normals.push(0, 1, 0);
      uvs.push(0, 0);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function offsetRibbon(mesh: THREE.Mesh, samples: Pose[], lateral: number): void {
  const position = mesh.geometry.getAttribute('position');
  for (let i = 0; i < samples.length; i++) {
    const sample = samples[i];
    if (!sample) continue;
    const rightX = -Math.cos(sample.heading);
    const rightZ = Math.sin(sample.heading);
    for (const side of [0, 1]) {
      const index = i * 2 + side;
      position.setX(index, (position.getX(index) ?? 0) + rightX * lateral);
      position.setZ(index, (position.getZ(index) ?? 0) + rightZ * lateral);
    }
  }
  position.needsUpdate = true;
}
