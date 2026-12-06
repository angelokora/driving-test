import * as THREE from 'three';
import './styles/tokens.css';
import { browserStorage } from './config/browserStorage';
import { createSettingsStore, toSteeringParams, toVehicleSettings } from './config/settings';
import { attachKeyboard } from './input/keyboard';
import { createLoop, stepLoop } from './sim/loop';
import { applySteeringIntent, setWheelTurns, stepAutoCenter, type SteeringState } from './sim/steering';
import { createVehicleState, resetVehicle, stepVehicle, type VehicleState } from './sim/vehicle';
import { createSettingsPanel } from './ui/settingsPanel';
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

const settingsStore = createSettingsStore(browserStorage());
let steering: SteeringState = setWheelTurns(0, toSteeringParams(settingsStore.get()));
let vehicle: VehicleState = createVehicleState();
let loop = createLoop();
const keyboard = attachKeyboard(window, () => settingsStore.get().steering.repeatMs);
const hud = createSteeringHud(document.body);
createSettingsPanel(settingsStore, {
  onResetVehicle: () => {
    vehicle = resetVehicle();
  },
});

let last = performance.now();
renderer.setAnimationLoop((time) => {
  const frameDt = Math.max((time - last) / 1000, 0);
  last = time;
  const input = keyboard.consume(time);

  if (input.pause) {
    settingsStore.update({ simulation: { paused: !settingsStore.get().simulation.paused } });
  }
  if (input.reset) vehicle = resetVehicle();

  const settings = settingsStore.get();
  const steeringParams = toSteeringParams(settings);
  steering = setWheelTurns(steering.wheelTurns, steeringParams);
  for (const intent of input.steering) {
    steering = applySteeringIntent(steering, intent, steeringParams);
  }

  loop = stepLoop(
    loop,
    frameDt,
    {
      fixedDt: settings.simulation.fixedDt,
      timeScale: settings.simulation.timeScale,
      paused: settings.simulation.paused,
    },
    (dt) => {
      if (!keyboard.isSteerHeld()) steering = stepAutoCenter(steering, dt, steeringParams);
      vehicle = stepVehicle(
        vehicle,
        { throttle: input.throttle, brake: input.brake, roadWheelAngle: steering.roadWheelAngle },
        dt,
        toVehicleSettings(settings),
      );
    },
  );

  placeholderCar.position.set(vehicle.x, 0.6, vehicle.z);
  placeholderCar.rotation.y = vehicle.heading;
  hud.update({
    wheelTurns: steering.wheelTurns,
    roadWheelAngle: steering.roadWheelAngle,
    atLimit: steering.atLimit,
    biasTurns: settings.vehicle.biasTurns,
    showBias: settings.display.showBias,
    exerciseHidesBias: false,
  });
  renderer.render(scene, camera);
});
