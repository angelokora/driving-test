import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { COCKPIT_WHEEL_RADIUS } from '../src/cameras/cockpitCamera';
import { TOP_BODY_OPACITY, TOP_WHEEL_COLOR, createCar, createCarGeometries, createCarMaterials, setTopWheelCue, updateCar } from '../src/scene/car';
import { createTrackObject } from '../src/scene/trackMesh';
import { TRACK } from '../src/sim/track';

describe('scène', () => {
  it('partage les géométries des voitures et reste sous 100 meshes', () => {
    const geometries = createCarGeometries();
    const materials = createCarMaterials();
    const scene = new THREE.Scene();
    scene.add(createTrackObject(TRACK));
    const cars = [0, 1, 2].map(() => createCar(geometries, materials));
    for (const car of cars) scene.add(car.root);
    const meshes: THREE.Mesh[] = [];
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) meshes.push(object);
    });
    expect(meshes.length).toBeLessThan(100);
    expect(meshes.filter((mesh) => mesh.geometry === geometries.wheel)).toHaveLength(12);
    expect(meshes.filter((mesh) => mesh.geometry === geometries.body)).toHaveLength(3);
  });

  it('en vue de dessus, montre les roues sans anneau et fait suivre l’angle aux flèches', () => {
    const shared = createCarMaterials();
    const car = createCar(createCarGeometries(), shared);
    const other = createCar(createCarGeometries(), shared);
    const arrow = car.frontHighlights[0];
    expect(arrow?.parent).toBe(car.frontLeft);
    expect(arrow?.visible).toBe(false);
    const rings: number[] = [];
    car.root.traverse((object) => {
      if (object instanceof THREE.Mesh && object.geometry instanceof THREE.TorusGeometry) {
        rings.push(object.geometry.parameters.radius);
      }
    });
    expect(rings.every((radius) => radius < 0.3)).toBe(true);
    const body = car.bodyMaterials[0];
    const wheel = car.frontWheelMaterials[0];
    if (!body || !wheel || !arrow) throw new Error('repère manquant');
    setTopWheelCue(car, true);
    expect(body.opacity).toBe(TOP_BODY_OPACITY);
    expect(body.depthWrite).toBe(false);
    expect(wheel.color.getHex()).toBe(TOP_WHEEL_COLOR);
    expect(arrow.visible).toBe(true);
    expect(other.bodyMaterials[0]?.opacity).toBe(1);
    updateCar(car, { x: 0, z: 0, heading: 0 }, 0, 0.2, 0);
    expect(car.frontLeft.rotation.y).toBeCloseTo(-0.2);
    expect(arrow.parent).toBe(car.frontLeft);
    setTopWheelCue(car, false);
    expect(body.opacity).toBe(1);
    expect(body.depthWrite).toBe(true);
    expect(arrow.visible).toBe(false);
  });

  it('tourne les roues avant vers la droite et le volant dans le sens horaire', () => {
    const car = createCar(createCarGeometries(), createCarMaterials());
    const angle = (12 * Math.PI) / 180;
    updateCar(car, { x: 1, z: 2, heading: 0.4 }, 0.5, angle, 0);
    expect(car.root.position.x).toBe(1);
    expect(car.root.rotation.y).toBe(0.4);
    expect(car.frontLeft.rotation.y).toBeCloseTo(-angle, 8);
    expect(car.frontRight.rotation.y).toBeCloseTo(-angle, 8);
    expect(car.steeringWheel.rotation.z).toBeCloseTo(Math.PI, 8);
    expect(car.frontLeft.position.z).toBeGreaterThan(1);
  });

  it('masque l’habitacle hors de la vue habitacle', () => {
    const car = createCar(createCarGeometries(), createCarMaterials());
    expect(car.cockpit?.object.visible).toBe(false);
    car.cockpit?.update(30 / 3.6, true);
    expect(car.cockpit?.object.visible).toBe(true);
    car.cockpit?.update(0, false);
    expect(car.cockpit?.object.visible).toBe(false);
  });

  it('place un repère accent à midi sur le volant', () => {
    const geometries = createCarGeometries();
    const car = createCar(geometries, createCarMaterials());
    const marker = car.steeringWheel.children.find(
      (child) => child instanceof THREE.Mesh && child.geometry === geometries.steeringMarker,
    );
    expect(marker).toBeInstanceOf(THREE.Mesh);
    expect(marker?.position.x).toBe(0);
    expect(marker?.position.y).toBeCloseTo(COCKPIT_WHEEL_RADIUS);
    const material = (marker as THREE.Mesh).material as THREE.MeshStandardMaterial;
    expect(material.color.getHex()).toBe(0xffb020);
  });
});