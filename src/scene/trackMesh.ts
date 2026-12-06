import * as THREE from 'three';
import { sampleCenterline, type Pose, type Track } from '../sim/track';

function ribbonGeometry(samples: Pose[], halfWidth: number, y: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (const sample of samples) {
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

export function createTrackObject(track: Track): THREE.Group {
  const group = new THREE.Group();
  const samples = sampleCenterline(track, 1);
  const half = track.width / 2;

  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: 0x3d7a3a, roughness: 1 }),
  );
  grass.rotation.x = -Math.PI / 2;
  grass.receiveShadow = true;
  group.add(grass);

  const asphalt = new THREE.Mesh(
    ribbonGeometry(samples, half, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.92 }),
  );
  asphalt.receiveShadow = true;
  group.add(asphalt);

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

  const dashes = new THREE.Mesh(
    dashGeometry(samples, 0.12, 0.035),
    lineMaterial,
  );
  dashes.receiveShadow = true;
  group.add(dashes);

  const curb = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: 0xc4beb4, roughness: 0.85 }),
  );
  const start = track.start;
  const rightX = -Math.cos(start.heading);
  const rightZ = Math.sin(start.heading);
  const along = 23;
  const edgeOffset = half + 0.2;
  curb.position.set(
    start.x + Math.sin(start.heading) * along + rightX * edgeOffset,
    0.08,
    start.z + Math.cos(start.heading) * along + rightZ * edgeOffset,
  );
  curb.rotation.y = start.heading;
  curb.castShadow = true;
  curb.receiveShadow = true;
  group.add(curb);

  return group;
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
