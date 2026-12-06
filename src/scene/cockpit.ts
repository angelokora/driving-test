import * as THREE from 'three';
import {
  COCKPIT_EYE_LATERAL,
  COCKPIT_WHEEL_FORWARD,
  COCKPIT_WHEEL_HEIGHT,
  COCKPIT_WHEEL_RADIUS,
  COCKPIT_WHEEL_TILT,
} from '../cameras/cockpitCamera';
import { DEFAULTS } from '../config/defaults';
import { speedometerAngle } from './speedometer';

export interface Cockpit {
  object: THREE.Group;
  wheel: THREE.Group;
  update(speedMps: number, visible: boolean): void;
}

const ANTHRACITE = 0x2a2e33;
const BODY = 0xc5ccd6;
const ACCENT = 0xffb020;

/** Habitacle low-poly. Masqué tant que la vue n’est pas l’habitacle. */
export function createCockpit(markerGeometry?: THREE.BufferGeometry): Cockpit {
  const object = new THREE.Group();
  object.visible = false;
  const dark = new THREE.MeshStandardMaterial({ color: ANTHRACITE, roughness: 0.92 });
  const accent = new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.45 });
  const hoodMaterial = new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.65 });

  const width = DEFAULTS.vehicle.width;
  const dash = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, 0.42), dark);
  dash.position.set(0, 0.84, COCKPIT_WHEEL_FORWARD + 0.22);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.36), dark);
  pad.position.set(COCKPIT_EYE_LATERAL, 0.97, COCKPIT_WHEEL_FORWARD + 0.16);
  object.add(dash, pad);

  const pillarGeometry = new THREE.BoxGeometry(0.06, 0.55, 0.06);
  const leftPillar = new THREE.Mesh(pillarGeometry, dark);
  const rightPillar = new THREE.Mesh(pillarGeometry, dark);
  leftPillar.position.set(width * 0.42, 1.15, COCKPIT_WHEEL_FORWARD + 0.55);
  rightPillar.position.set(-width * 0.42, 1.15, COCKPIT_WHEEL_FORWARD + 0.55);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.05, 0.12), dark);
  roof.position.set(0, 1.4, COCKPIT_WHEEL_FORWARD + 0.5);
  const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.04), dark);
  mirror.position.set(0, 1.32, COCKPIT_WHEEL_FORWARD + 0.22);
  object.add(leftPillar, rightPillar, roof, mirror);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.04, 1.15), hoodMaterial);
  hood.position.set(0, 0.78, COCKPIT_WHEEL_FORWARD + 1.15);
  object.add(hood);

  const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), gaugeMaterial());
  gauge.position.set(COCKPIT_EYE_LATERAL, 0.96, COCKPIT_WHEEL_FORWARD + 0.16);
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.055, 0.004), accent);
  needle.position.set(0, 0.02, 0.01);
  needle.geometry.translate(0, 0.02, 0);
  const needlePivot = new THREE.Group();
  needlePivot.position.copy(gauge.position);
  needlePivot.add(needle);
  object.add(gauge, needlePivot);

  const column = new THREE.Group();
  column.position.set(COCKPIT_EYE_LATERAL, COCKPIT_WHEEL_HEIGHT, COCKPIT_WHEEL_FORWARD);
  column.rotation.x = COCKPIT_WHEEL_TILT;
  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(COCKPIT_WHEEL_RADIUS, 0.0175, 8, 20),
    dark,
  );
  const spokeGeometry = new THREE.BoxGeometry(0.018, COCKPIT_WHEEL_RADIUS * 0.85, 0.012);
  const left = new THREE.Mesh(spokeGeometry, dark);
  const right = new THREE.Mesh(spokeGeometry, dark);
  const down = new THREE.Mesh(spokeGeometry, dark);
  left.position.set(-COCKPIT_WHEEL_RADIUS * 0.45, 0, 0);
  left.rotation.z = Math.PI / 2;
  right.position.set(COCKPIT_WHEEL_RADIUS * 0.45, 0, 0);
  right.rotation.z = Math.PI / 2;
  down.position.set(0, -COCKPIT_WHEEL_RADIUS * 0.45, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), dark);
  hub.rotation.x = Math.PI / 2;
  wheel.add(rim, left, right, down, hub);
  const marker = new THREE.Mesh(
    markerGeometry ?? new THREE.BoxGeometry(0.045, 0.055, 0.02),
    accent,
  );
  marker.position.set(0, COCKPIT_WHEEL_RADIUS, 0);
  wheel.add(marker);
  column.add(wheel);
  object.add(column);

  return {
    object,
    wheel,
    update(speedMps, visible) {
      object.visible = visible;
      if (!visible) return;
      needlePivot.rotation.z = speedometerAngle(speedMps);
    },
  };
}

function gaugeMaterial(): THREE.MeshBasicMaterial {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  data.fill(255);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 26;
    data[i + 1] = 30;
    data[i + 2] = 36;
  }
  const center = size / 2;
  for (let kmh = 0; kmh <= 60; kmh += 10) {
    const angle = speedometerAngle(kmh / 3.6);
    const long = kmh % 20 === 0;
    for (let radius = size * 0.28; radius <= size * (long ? 0.44 : 0.4); radius += 1) {
      const x = Math.round(center + -Math.sin(angle) * radius);
      const y = Math.round(center - Math.cos(angle) * radius);
      const index = (y * size + x) * 4;
      if (index < 0 || index >= data.length) continue;
      data[index] = 242;
      data[index + 1] = 244;
      data[index + 2] = 247;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.needsUpdate = true;
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: texture });
}
