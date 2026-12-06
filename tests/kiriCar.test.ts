import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { setTopWheelCue, updateCar } from '../src/scene/car';
import { assembleKiriCar, CABIN_LIGHT_INTENSITY, GLASS_OPACITY, setCabinLight } from '../src/scene/kiriCar';
import { PLAYER_LAYER } from '../src/scene/playerLayer';

function wheel(name: string, center: THREE.Vector3, diameter: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(diameter, diameter, diameter * 0.33), new THREE.MeshPhongMaterial());
  mesh.name = name;
  mesh.position.copy(center);
  return mesh;
}

/** Quatre roues tournées de 90° et à l’échelle 100, plus un volant fin selon l’avant. */
function scrambledModel(): THREE.Group {
  const rot = (x: number, y: number, z: number) => new THREE.Vector3(z, y, -x).multiplyScalar(100);
  const group = new THREE.Group();
  group.add(wheel('kiri86_Wheel_FL', rot(0.75, 0.3, 2.5), 60));
  group.add(wheel('kiri86_Wheel_FR', rot(-0.75, 0.3, 2.5), 60));
  group.add(wheel('kiri86_Wheel_RL', rot(0.75, 0.3, 0), 60));
  group.add(wheel('kiri86_Wheel_RR', rot(-0.75, 0.3, 0), 60));
  const steering = new THREE.Mesh(new THREE.BoxGeometry(8, 30, 34), new THREE.MeshPhongMaterial());
  steering.name = 'kiri86_Steering_Wheel';
  steering.position.copy(rot(0.34, 0.8, 1.5));
  group.add(steering);
  const body = new THREE.Mesh(new THREE.BoxGeometry(80, 40, 160), new THREE.MeshPhongMaterial({ color: 0x224488 }));
  body.name = 'kiri86_Body';
  body.position.copy(rot(0, 0.7, 1.2));
  group.add(body);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(4, 20, 40), new THREE.MeshPhongMaterial());
  glass.name = 'kiri86_Windshield';
  glass.position.copy(rot(0, 1, 2));
  group.add(glass);
  return group;
}

function pivotOf(car: ReturnType<typeof assembleKiriCar>, name: string): THREE.Vector3 {
  const node = car.root.getObjectByName(name);
  const pivot = node?.parent?.parent;
  if (!pivot) throw new Error(`pivot manquant : ${name}`);
  return pivot.position;
}

describe('montage de la Kiri', () => {
  const car = assembleKiriCar(scrambledModel());

  it('pose les roues sur la simulation, même si le fichier est tourné et agrandi', () => {
    const rearLeft = pivotOf(car, 'kiri86_Wheel_RL');
    const rearRight = pivotOf(car, 'kiri86_Wheel_RR');
    expect(car.frontLeft.position.z).toBeCloseTo(2.5, 4);
    expect(car.frontRight.position.z).toBeCloseTo(2.5, 4);
    expect(rearLeft.z).toBeCloseTo(0, 4);
    expect(rearRight.z).toBeCloseTo(0, 4);
    expect(car.frontLeft.position.x).toBeCloseTo(0.75, 4);
    expect(car.frontRight.position.x).toBeCloseTo(-0.75, 4);
    expect(rearLeft.x).toBeGreaterThan(0);
    expect(rearRight.x).toBeLessThan(0);
    expect(car.frontLeft.position.y).toBeCloseTo(car.wheelRadius, 4);
    expect(car.wheelRadius).toBeCloseTo(0.3, 4);
  });

  it('braque les roues avant vers la droite et fait tourner le volant dans le sens horaire', () => {
    updateCar(car, { x: 0, z: 0, heading: 0 }, 0.25, 0.2, car.wheelRadius * Math.PI);
    expect(car.frontLeft.rotation.y).toBeCloseTo(-0.2, 5);
    expect(car.frontRight.rotation.y).toBeCloseTo(-0.2, 5);
    expect(car.spinners[0]?.rotation.x).toBeCloseTo(-Math.PI, 5);
    expect(car.steerAxis).toBe('z');
    expect(car.steeringWheel.rotation.z).toBeCloseTo(Math.PI / 2, 5);
    const marker = car.steeringWheel.getObjectByName('steering-marker');
    if (!marker) throw new Error('repère manquant');
    expect(marker.position.y).toBeGreaterThan(0);
    if (!(marker instanceof THREE.Mesh)) throw new Error('repère manquant');
    const material = marker.material;
    if (!(material instanceof THREE.MeshBasicMaterial)) throw new Error('matériau du repère manquant');
    expect(material.color.getHex()).toBe(0xffb020);
    if (!(marker.geometry instanceof THREE.BoxGeometry)) throw new Error('géométrie du repère manquante');
    expect(marker.geometry.parameters.height).toBeGreaterThanOrEqual(0.06);
    const turned = marker.position.clone().applyQuaternion(car.steeringWheel.quaternion);
    expect(turned.x).toBeLessThan(0);
  });

  it('laisse voir la route à travers les vitres et la caisse en vue de dessus, pas les roues', () => {
    const glass = car.root.getObjectByName('kiri86_Windshield');
    if (!(glass instanceof THREE.Mesh)) throw new Error('pare-brise manquant');
    const glassMaterial = glass.material;
    if (!(glassMaterial instanceof THREE.Material)) throw new Error('matériau de vitre manquant');
    expect(glassMaterial.opacity).toBeCloseTo(GLASS_OPACITY);
    expect(glassMaterial.transparent).toBe(true);
    expect(glassMaterial.depthWrite).toBe(false);
    expect(car.bodyMaterials.length).toBeGreaterThan(0);
    expect(car.frontWheelMaterials.length).toBeGreaterThan(0);
    const body = car.bodyMaterials[0];
    const tire = car.frontWheelMaterials[0];
    if (!body || !tire) throw new Error('matériau manquant');
    body.opacity = 1;
    tire.opacity = 1;
    setTopWheelCue(car, true);
    expect(body.opacity).toBeCloseTo(0.35);
    expect(tire.opacity).toBe(1);
    expect(car.root.layers.isEnabled(PLAYER_LAYER)).toBe(true);
    expect(car.root.layers.isEnabled(0)).toBe(false);
    expect(car.cockpit).toBeNull();
  });

  it('n’allume l’habitacle qu’à la demande et éclaircit le volant', () => {
    expect(car.cabinLight?.intensity).toBe(0);
    setCabinLight(car, true);
    expect(car.cabinLight?.intensity).toBe(CABIN_LIGHT_INTENSITY);
    expect(car.cabinLight?.position.y).toBeGreaterThan(1);
    setCabinLight(car, false);
    expect(car.cabinLight?.intensity).toBe(0);
    const wheel = car.root.getObjectByName('kiri86_Steering_Wheel');
    if (!(wheel instanceof THREE.Mesh)) throw new Error('volant manquant');
    const material = wheel.material;
    if (!(material instanceof THREE.MeshPhongMaterial)) throw new Error('matériau du volant manquant');
    expect(material.emissive.getHex()).toBeGreaterThan(0);
  });
});
