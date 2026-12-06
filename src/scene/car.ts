import * as THREE from 'three';
import {
  COCKPIT_EYE_LATERAL,
  COCKPIT_WHEEL_FORWARD,
  COCKPIT_WHEEL_HEIGHT,
  COCKPIT_WHEEL_RADIUS,
} from '../cameras/cockpitCamera';
import { DEFAULTS } from '../config/defaults';
import type { CarFit } from './carModel';

/** Demi-voie. Positif en X local = gauche de la voiture. */
export const WHEEL_LATERAL = 0.75;
export const WHEEL_RADIUS = 0.33;

const WHEELBASE = DEFAULTS.vehicle.wheelbase;
const LENGTH = DEFAULTS.vehicle.length;
const WIDTH = DEFAULTS.vehicle.width;

export interface CarGeometries {
  body: THREE.BoxGeometry;
  cabin: THREE.BoxGeometry;
  glass: THREE.BoxGeometry;
  bumper: THREE.BoxGeometry;
  wheel: THREE.CylinderGeometry;
  seat: THREE.BoxGeometry;
  dash: THREE.BoxGeometry;
  steeringWheel: THREE.TorusGeometry;
  steeringMarker: THREE.BoxGeometry;
}

export interface CarMaterials {
  body: THREE.MeshStandardMaterial;
  cabin: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  bumper: THREE.MeshStandardMaterial;
  wheel: THREE.MeshStandardMaterial;
  seat: THREE.MeshStandardMaterial;
  dash: THREE.MeshStandardMaterial;
  steeringWheel: THREE.MeshStandardMaterial;
  steeringMarker: THREE.MeshStandardMaterial;
}

export interface CarRig {
  root: THREE.Group;
  frontLeft: THREE.Group;
  frontRight: THREE.Group;
  spinners: THREE.Group[];
  steeringWheel: THREE.Group;
  /** Flèches au sol devant les roues avant. Enfants des pivots, donc tournées de `-roadWheelAngle`. */
  frontHighlights: THREE.Object3D[];
  bodyMaterials: THREE.MeshStandardMaterial[];
  frontWheelMaterials: THREE.MeshStandardMaterial[];
}

export const TOP_BODY_OPACITY = 0.35;
export const TOP_WHEEL_COLOR = 0xffb020;

export function createCarGeometries(): CarGeometries {
  return {
    body: new THREE.BoxGeometry(WIDTH, 0.7, LENGTH),
    cabin: new THREE.BoxGeometry(WIDTH * 0.88, 0.48, 1.55),
    glass: new THREE.BoxGeometry(WIDTH * 0.78, 0.32, 1.25),
    bumper: new THREE.BoxGeometry(WIDTH * 0.92, 0.16, 0.12),
    wheel: new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.22, 16),
    seat: new THREE.BoxGeometry(0.46, 0.42, 0.46),
    dash: new THREE.BoxGeometry(WIDTH * 0.8, 0.14, 0.28),
    steeringWheel: new THREE.TorusGeometry(COCKPIT_WHEEL_RADIUS, 0.016, 10, 24),
    steeringMarker: new THREE.BoxGeometry(0.045, 0.055, 0.02),
  };
}

export function createCarMaterials(): CarMaterials {
  return {
    body: new THREE.MeshStandardMaterial({ color: 0xc5ccd6, roughness: 0.65 }),
    cabin: new THREE.MeshStandardMaterial({ color: 0x8b93a0, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1c3d66, roughness: 0.15, metalness: 0.1 }),
    bumper: new THREE.MeshStandardMaterial({ color: 0xffb020, roughness: 0.5 }),
    wheel: new THREE.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.85 }),
    seat: new THREE.MeshStandardMaterial({ color: 0x2a3038, roughness: 0.9 }),
    dash: new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.8 }),
    steeringWheel: new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.6 }),
    steeringMarker: new THREE.MeshStandardMaterial({ color: 0xffb020, roughness: 0.4 }),
  };
}

function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  cast: boolean,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeWheel(
  geometries: CarGeometries,
  materials: CarMaterials,
  x: number,
  z: number,
): { pivot: THREE.Group; spinner: THREE.Group } {
  const pivot = new THREE.Group();
  pivot.position.set(x, WHEEL_RADIUS, z);
  const spinner = new THREE.Group();
  const mesh = addMesh(spinner, geometries.wheel, materials.wheel, true);
  mesh.rotation.z = Math.PI / 2;
  pivot.add(spinner);
  return { pivot, spinner };
}

export function createCar(geometries: CarGeometries, materials: CarMaterials): CarRig {
  const root = new THREE.Group();
  const body = addMesh(root, geometries.body, materials.body, true);
  body.position.set(0, WHEEL_RADIUS + 0.38, (LENGTH - WHEELBASE) / 2 + 0.15);

  const cabin = addMesh(root, geometries.cabin, materials.cabin, true);
  cabin.position.set(0, body.position.y + 0.55, 1.15);

  const glass = addMesh(root, geometries.glass, materials.glass, false);
  glass.position.set(0, cabin.position.y + 0.05, 1.2);

  const bumper = addMesh(root, geometries.bumper, materials.bumper, true);
  bumper.position.set(0, WHEEL_RADIUS + 0.2, body.position.z + LENGTH / 2);

  const rearLeft = makeWheel(geometries, materials, WHEEL_LATERAL, 0);
  const rearRight = makeWheel(geometries, materials, -WHEEL_LATERAL, 0);
  const frontLeft = makeWheel(geometries, materials, WHEEL_LATERAL, WHEELBASE);
  const frontRight = makeWheel(geometries, materials, -WHEEL_LATERAL, WHEELBASE);
  root.add(rearLeft.pivot, rearRight.pivot, frontLeft.pivot, frontRight.pivot);

  const seat = addMesh(root, geometries.seat, materials.seat, false);
  seat.position.set(0.38, body.position.y + 0.4, 0.45);

  const dash = addMesh(root, geometries.dash, materials.dash, false);
  dash.position.set(0, body.position.y + 0.48, 1.7);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(COCKPIT_EYE_LATERAL, COCKPIT_WHEEL_HEIGHT, COCKPIT_WHEEL_FORWARD);
  const rim = addMesh(steeringWheel, geometries.steeringWheel, materials.steeringWheel, false);
  rim.position.set(0, 0, 0);
  const marker = addMesh(steeringWheel, geometries.steeringMarker, materials.steeringMarker, false);
  marker.position.set(0, COCKPIT_WHEEL_RADIUS, 0);
  root.add(steeringWheel);

  return {
    root,
    frontLeft: frontLeft.pivot,
    frontRight: frontRight.pivot,
    spinners: [rearLeft.spinner, rearRight.spinner, frontLeft.spinner, frontRight.spinner],
    steeringWheel,
    frontHighlights: [frontWheelArrow(frontLeft.pivot), frontWheelArrow(frontRight.pivot)],
    bodyMaterials: [body, cabin, bumper].flatMap((mesh) => ownStandardMaterials(mesh)),
    frontWheelMaterials: [frontLeft.pivot, frontRight.pivot].flatMap((pivot) => ownStandardMaterials(pivot)),
  };
}

export function updateCar(
  rig: CarRig,
  pose: { x: number; z: number; heading: number },
  wheelTurns: number,
  roadWheelAngle: number,
  travel: number,
): void {
  rig.root.position.set(pose.x, 0, pose.z);
  rig.root.rotation.y = pose.heading;
  rig.frontLeft.rotation.y = -roadWheelAngle;
  rig.frontRight.rotation.y = -roadWheelAngle;
  const spin = -travel / WHEEL_RADIUS;
  for (const spinner of rig.spinners) spinner.rotation.x = spin;
  rig.steeringWheel.rotation.z = wheelTurns * Math.PI * 2;
}

const WHEEL_NODES = {
  frontLeft: 'wheel-front-left',
  frontRight: 'wheel-front-right',
  rearLeft: 'wheel-back-left',
  rearRight: 'wheel-back-right',
} as const;

function detachWheel(root: THREE.Object3D, name: string, scale: number): THREE.Object3D {
  const node = root.getObjectByName(name);
  if (!node) throw new Error(`roue introuvable : ${name}`);
  node.removeFromParent();
  node.position.set(0, 0, 0);
  node.rotation.set(0, 0, 0);
  node.scale.setScalar(scale);
  node.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return node;
}

function mountWheel(node: THREE.Object3D, placement: { x: number; y: number; z: number }): {
  pivot: THREE.Group;
  spinner: THREE.Group;
} {
  const pivot = new THREE.Group();
  pivot.position.set(placement.x, placement.y, placement.z);
  const spinner = new THREE.Group();
  spinner.add(node);
  pivot.add(spinner);
  return { pivot, spinner };
}

/** Caisse Kenney + roues détachées, posées sur la simulation. L'habitacle reste en primitives. */
export function assembleModelCar(source: THREE.Object3D, fit: CarFit, interior: boolean): CarRig {
  const model = source.clone(true);
  const frontLeftNode = detachWheel(model, WHEEL_NODES.frontLeft, fit.wheelScale);
  const frontRightNode = detachWheel(model, WHEEL_NODES.frontRight, fit.wheelScale);
  const rearLeftNode = detachWheel(model, WHEEL_NODES.rearLeft, fit.wheelScale);
  const rearRightNode = detachWheel(model, WHEEL_NODES.rearRight, fit.wheelScale);

  const chassis = new THREE.Group();
  chassis.scale.set(fit.bodyScale.x, fit.bodyScale.y, fit.bodyScale.z);
  chassis.position.z = fit.shiftZ;
  for (const child of [...model.children]) chassis.add(child);
  const spare = chassis.getObjectByName('wheel-back');
  if (spare) spare.visible = false;
  chassis.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = true;
      child.receiveShadow = true;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        material.side = THREE.FrontSide;
        hideBodyAgainstTheCamera(material);
      }
    }
  });

  const root = new THREE.Group();
  root.add(chassis);
  const rearLeft = mountWheel(rearLeftNode, fit.wheels.rearLeft);
  const rearRight = mountWheel(rearRightNode, fit.wheels.rearRight);
  const frontLeft = mountWheel(frontLeftNode, fit.wheels.frontLeft);
  const frontRight = mountWheel(frontRightNode, fit.wheels.frontRight);
  root.add(rearLeft.pivot, rearRight.pivot, frontLeft.pivot, frontRight.pivot);

  const steeringWheel = new THREE.Group();
  if (interior) {
    const geometries = createCarGeometries();
    const materials = createCarMaterials();
    const seat = addMesh(root, geometries.seat, materials.seat, false);
    seat.position.set(COCKPIT_EYE_LATERAL, 0.48, 0.35);
    const dash = addMesh(root, geometries.dash, materials.dash, false);
    dash.scale.set(0.42, 0.7, 0.45);
    dash.position.set(COCKPIT_EYE_LATERAL, 0.76, COCKPIT_WHEEL_FORWARD + 0.28);
    steeringWheel.position.set(COCKPIT_EYE_LATERAL, COCKPIT_WHEEL_HEIGHT, COCKPIT_WHEEL_FORWARD);
    const rim = addMesh(steeringWheel, geometries.steeringWheel, materials.steeringWheel, false);
    rim.position.set(0, 0, 0);
    const marker = addMesh(steeringWheel, geometries.steeringMarker, materials.steeringMarker, false);
    marker.position.set(0, COCKPIT_WHEEL_RADIUS, 0);
    root.add(steeringWheel);
  }

  return {
    root,
    frontLeft: frontLeft.pivot,
    frontRight: frontRight.pivot,
    spinners: [rearLeft.spinner, rearRight.spinner, frontLeft.spinner, frontRight.spinner],
    steeringWheel,
    frontHighlights: [frontWheelArrow(frontLeft.pivot), frontWheelArrow(frontRight.pivot)],
    bodyMaterials: ownStandardMaterials(chassis),
    frontWheelMaterials: [frontLeft.pivot, frontRight.pivot].flatMap((pivot) => ownStandardMaterials(pivot)),
  };
}

const arrowShape = new THREE.Shape();
arrowShape.moveTo(0, 0.4);
arrowShape.lineTo(-0.11, -0.4);
arrowShape.lineTo(0.11, -0.4);
arrowShape.closePath();
const arrowGeometry = new THREE.ShapeGeometry(arrowShape);
arrowGeometry.rotateX(-Math.PI / 2);
const arrowMaterial = new THREE.MeshBasicMaterial({ color: TOP_WHEEL_COLOR, depthWrite: false });

/** La caisse Kenney affleure la caméra : on écarte les fragments trop proches. */
function hideBodyAgainstTheCamera(material: THREE.Material): void {
  if (!(material instanceof THREE.MeshStandardMaterial)) return;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      'void main() {',
      'void main() {\n\tif (length(vViewPosition) < 0.3) discard;',
    );
  };
  material.customProgramCacheKey = () => 'body-near-discard';
}

function frontWheelArrow(pivot: THREE.Group): THREE.Mesh {
  const arrow = new THREE.Mesh(arrowGeometry, arrowMaterial);
  arrow.position.set(0, 0.04 - pivot.position.y, WHEEL_RADIUS + 0.4);
  arrow.visible = false;
  pivot.add(arrow);
  return arrow;
}

function ownStandardMaterials(root: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const owned: THREE.MeshStandardMaterial[] = [];
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const sources = Array.isArray(child.material) ? child.material : [child.material];
    const next = sources.map((material) => {
      const clone = material.clone();
      if (clone instanceof THREE.MeshStandardMaterial) {
        clone.userData.baseColor = clone.color.getHex();
        owned.push(clone);
      }
      return clone;
    });
    child.material = Array.isArray(child.material) ? next : (next[0] ?? child.material);
  });
  return owned;
}

/** Caisse translucide, roues avant colorées et flèches, seulement quand l’appelant est en vue de dessus. */
export function setTopWheelCue(rig: CarRig, enabled: boolean): void {
  for (const material of rig.bodyMaterials) {
    material.transparent = enabled;
    material.opacity = enabled ? TOP_BODY_OPACITY : 1;
    material.depthWrite = !enabled;
  }
  for (const material of rig.frontWheelMaterials) {
    const base = material.userData.baseColor;
    material.color.setHex(enabled ? TOP_WHEEL_COLOR : typeof base === 'number' ? base : material.color.getHex());
  }
  for (const arrow of rig.frontHighlights) arrow.visible = enabled;
}
