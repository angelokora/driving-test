import * as THREE from 'three';
import './styles/tokens.css';
import { DEFAULTS } from './config/defaults';
import { attachKeyboard } from './input/keyboard';
import { createLoop, stepLoop } from './sim/loop';
import {
  applySteeringIntent,
  createSteering,
  stepAutoCenter,
  type SteeringParams,
  type SteeringState,
} from './sim/steering';
import { createVehicleState, resetVehicle, stepVehicle, type VehicleSettings, type VehicleState } from './sim/vehicle';
import { createSteeringHud } from './ui/steeringHud';

// Boîte rouge provisoire : elle suit l'état du véhicule en attendant le modèle du ticket #7.

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app introuvable');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5e0);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 6, -10);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x445533, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(20, 40, -10);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0x4f7a3a }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const placeholderCar = new THREE.Mesh(
  new THREE.BoxGeometry(1.75, 1.2, 4),
  new THREE.MeshStandardMaterial({ color: 0xd94040 }),
);
placeholderCar.position.y = 0.6;
scene.add(placeholderCar);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const steeringParams: SteeringParams = {
  maxTurns: DEFAULTS.steering.maxTurns,
  stepTurns: DEFAULTS.steering.stepTurns,
  steeringRatio: DEFAULTS.steering.steeringRatio,
  autoCenter: DEFAULTS.steering.autoCenter,
  autoCenterTurnsPerSecond: DEFAULTS.steering.autoCenterTurnsPerSecond,
  biasTurns: 0,
};

const vehicleSettings: VehicleSettings = {
  wheelbase: DEFAULTS.vehicle.wheelbase,
  maxForwardKmh: DEFAULTS.vehicle.maxForwardKmh,
  maxReverseKmh: DEFAULTS.vehicle.maxReverseKmh,
  acceleration: DEFAULTS.vehicle.acceleration,
  braking: DEFAULTS.vehicle.braking,
  naturalDeceleration: DEFAULTS.vehicle.naturalDeceleration,
  reverseHoldMs: DEFAULTS.vehicle.reverseHoldMs,
};

let steering: SteeringState = createSteering(steeringParams);
let vehicle: VehicleState = createVehicleState();
let loop = createLoop();
let paused = false;
const keyboard = attachKeyboard(window, () => DEFAULTS.steering.repeatMs);
const hud = createSteeringHud(document.body);

let last = performance.now();
renderer.setAnimationLoop((time) => {
  const frameDt = Math.max((time - last) / 1000, 0);
  last = time;
  const input = keyboard.consume(time);

  for (const intent of input.steering) {
    steering = applySteeringIntent(steering, intent, steeringParams);
  }
  if (input.pause) paused = !paused;
  if (input.reset) vehicle = resetVehicle();

  loop = stepLoop(
    loop,
    frameDt,
    { fixedDt: DEFAULTS.simulation.fixedDt, timeScale: DEFAULTS.simulation.timeScale, paused },
    (dt) => {
      if (!keyboard.isSteerHeld()) steering = stepAutoCenter(steering, dt, steeringParams);
      vehicle = stepVehicle(
        vehicle,
        { throttle: input.throttle, brake: input.brake, roadWheelAngle: steering.roadWheelAngle },
        dt,
        vehicleSettings,
      );
    },
  );

  placeholderCar.position.set(vehicle.x, 0.6, vehicle.z);
  placeholderCar.rotation.y = vehicle.heading;
  hud.update({
    wheelTurns: steering.wheelTurns,
    roadWheelAngle: steering.roadWheelAngle,
    atLimit: steering.atLimit,
    biasTurns: 0,
    showBias: false,
    exerciseHidesBias: false,
  });
  renderer.render(scene, camera);
});
