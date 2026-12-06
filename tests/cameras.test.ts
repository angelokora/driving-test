import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createChaseState, chaseDesired, placeChase } from '../src/cameras/chaseCamera';
import {
  COCKPIT_DASH_TOP,
  COCKPIT_EYE_FORWARD,
  COCKPIT_EYE_HEIGHT,
  COCKPIT_FOV,
  COCKPIT_LOOK_DOWN,
  COCKPIT_WHEEL_AHEAD,
  COCKPIT_WHEEL_DROP,
  COCKPIT_WHEEL_FORWARD,
  COCKPIT_WHEEL_HEIGHT,
  COCKPIT_WHEEL_RADIUS,
  cockpitWheelDistance,
  placeCockpit,
  wheelRimTop,
} from '../src/cameras/cockpitCamera';
import { clampTopHeight, placeTop } from '../src/cameras/topCamera';
import { createCameraManager } from '../src/cameras/cameraManager';
import { nextView } from '../src/cameras/views';
import type { VehiclePose } from '../src/sim/vehicle';

const pose = (heading = 0): VehiclePose => ({ x: 10, z: 4, heading });

describe('vues', () => {
  it('V enchaîne dessus, habitacle, arrière', () => {
    expect(nextView('chase')).toBe('top');
    expect(nextView('top')).toBe('cockpit');
    expect(nextView('cockpit')).toBe('chase');
  });

  it('la vue arrière est 6 m derrière et 2,5 m au-dessus', () => {
    expect(chaseDesired({ x: 0, z: 0, heading: 0 })).toEqual({ x: 0, y: 2.5, z: -6 });
  });

  it('le lissage de la vue arrière ne dépend pas du découpage du temps', () => {
    const camera = new THREE.PerspectiveCamera();
    const once = createChaseState();
    placeChase(camera, pose(), 0.1, once);

    const stepped = createChaseState();
    for (let i = 0; i < 10; i++) placeChase(camera, pose(), 0.01, stepped);
    expect(stepped.x).toBeCloseTo(once.x, 6);
    expect(stepped.z).toBeCloseTo(once.z, 6);
  });

  it('la vue dessus orientée voiture garde le cap vers le haut de l’écran', () => {
    const camera = new THREE.PerspectiveCamera();
    const heading = 0.7;
    placeTop(camera, pose(heading), 25, 'car');
    expect(camera.position.y).toBe(25);
    expect(camera.up.x).toBeCloseTo(Math.sin(heading));
    expect(camera.up.z).toBeCloseTo(Math.cos(heading));
    expect(camera.position.x).toBe(10);
    expect(camera.position.z).toBe(4);
  });

  it('la vue dessus orientée nord laisse le monde fixe', () => {
    const camera = new THREE.PerspectiveCamera();
    placeTop(camera, pose(1), 25, 'north');
    expect(camera.up.x).toBe(0);
    expect(camera.up.z).toBe(1);
  });

  it('le gestionnaire retient la vue active', () => {
    const camera = new THREE.PerspectiveCamera();
    const manager = createCameraManager(camera);
    expect(manager.view).toBe('chase');
    manager.update(pose(), 0.016, 'top', 'north');
    expect(manager.view).toBe('top');
    manager.update(pose(), 0.016, 'cockpit', 'north');
    expect(manager.view).toBe('cockpit');
  });

  it('le zoom de la vue dessus reste entre 10 et 60 m', () => {
    expect(clampTopHeight(4)).toBe(10);
    expect(clampTopHeight(80)).toBe(60);
    expect(clampTopHeight(25)).toBe(25);
  });

  it('la vue habitacle est à gauche, à hauteur des yeux, et ne touche pas la pose', () => {
    const camera = new THREE.PerspectiveCamera();
    const vehicle = pose(0);
    placeCockpit(camera, vehicle);
    expect(camera.position.x).toBeGreaterThan(vehicle.x);
    expect(camera.position.y).toBeCloseTo(COCKPIT_EYE_HEIGHT);
    expect(camera.fov).toBe(COCKPIT_FOV);
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);
    expect(Math.atan2(-direction.y, Math.hypot(direction.x, direction.z))).toBeCloseTo(COCKPIT_LOOK_DOWN, 2);
    expect(vehicle).toEqual(pose(0));
  });

  it('le volant du modèle fait 34 cm, 40 cm devant les yeux et 25,5 cm plus bas', () => {
    expect(COCKPIT_WHEEL_RADIUS * 2).toBeCloseTo(0.34);
    expect(cockpitWheelDistance()).toBeCloseTo(Math.hypot(COCKPIT_WHEEL_AHEAD, COCKPIT_WHEEL_DROP), 2);
    expect(COCKPIT_WHEEL_AHEAD).toBeCloseTo(0.4);
    expect(COCKPIT_WHEEL_DROP).toBeCloseTo(0.255);
    expect(COCKPIT_EYE_HEIGHT - COCKPIT_WHEEL_HEIGHT).toBeCloseTo(COCKPIT_WHEEL_DROP);
  });

  it('place les yeux juste derrière le volant, au-dessus de la jante', () => {
    const rimTop = wheelRimTop();
    expect(COCKPIT_EYE_HEIGHT).toBeCloseTo(1.05);
    expect(COCKPIT_EYE_FORWARD).toBeCloseTo(COCKPIT_WHEEL_FORWARD - COCKPIT_WHEEL_AHEAD);
    expect(COCKPIT_WHEEL_AHEAD).toBeLessThan(0.5);
    expect(rimTop).toBeLessThan(COCKPIT_EYE_HEIGHT);
    expect(COCKPIT_DASH_TOP).toBeLessThan(rimTop);
  });
});
