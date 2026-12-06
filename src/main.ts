import './styles/tokens.css';
import { browserStorage } from './config/browserStorage';
import { STORAGE_KEY, createSettingsStore, toSteeringParams, toVehicleSettings } from './config/settings';
import { attachKeyboard } from './input/keyboard';
import { createCar, createCarGeometries, createCarMaterials, updateCar, WHEEL_LATERAL } from './scene/car';
import { createTrackObject } from './scene/trackMesh';
import { createWorld } from './scene/world';
import { createLoop, stepLoop } from './sim/loop';
import { applySteeringIntent, setWheelTurns, stepAutoCenter, type SteeringState } from './sim/steering';
import { TRACK, isOnTrack } from './sim/track';
import { bodyPoint, resetVehicle, stepVehicle, type VehicleState } from './sim/vehicle';
import { createOffTrackIndicator, showWebGLError } from './ui/offTrack';
import { createSettingsPanel } from './ui/settingsPanel';
import { createSteeringHud } from './ui/steeringHud';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app introuvable');

const world = createWorld(app);
if (!world) {
  showWebGLError(app);
} else {
  const { renderer, scene, camera } = world;
  const geometries = createCarGeometries();
  const materials = createCarMaterials();
  const player = createCar(geometries, materials);
  const parked = TRACK.parked.map((pose) => {
    const car = createCar(geometries, materials);
    updateCar(car, pose, 0, 0, 0);
    return car.root;
  });
  scene.add(createTrackObject(TRACK), player.root, ...parked);

  const settingsStore = createSettingsStore(browserStorage());
  if (!storedShadowsChoice() && window.matchMedia('(max-width: 699px)').matches) {
    settingsStore.update({ display: { shadows: false } });
  }
  world.setShadows(settingsStore.get().display.shadows);

  const spawn = () => resetVehicle(TRACK.start);
  let steering: SteeringState = setWheelTurns(0, toSteeringParams(settingsStore.get()));
  let vehicle: VehicleState = spawn();
  let loop = createLoop();
  let travel = 0;
  const keyboard = attachKeyboard(window, () => settingsStore.get().steering.repeatMs);
  const hud = createSteeringHud(document.body);
  const offTrack = createOffTrackIndicator(document.body);
  createSettingsPanel(settingsStore, {
    onResetVehicle: () => {
      vehicle = spawn();
      travel = 0;
    },
  });

  const wheelbase = () => settingsStore.get().vehicle.wheelbase;
  let last = performance.now();
  renderer.setAnimationLoop((time) => {
    const frameDt = Math.max((time - last) / 1000, 0);
    last = time;
    const input = keyboard.consume(time);

    if (input.pause) {
      settingsStore.update({ simulation: { paused: !settingsStore.get().simulation.paused } });
    }
    if (input.reset) {
      vehicle = spawn();
      travel = 0;
    }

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
        travel += vehicle.speed * dt;
      },
    );

    updateCar(player, vehicle, steering.wheelTurns, steering.roadWheelAngle, travel);
    world.setShadows(settings.display.shadows);

    const off = [WHEEL_LATERAL, -WHEEL_LATERAL].some((lateral) =>
      [0, wheelbase()].some((forward) => {
        const point = bodyPoint(vehicle, lateral, forward);
        return !isOnTrack(point.x, point.z);
      }),
    );
    offTrack.update(off);

    hud.update({
      wheelTurns: steering.wheelTurns,
      roadWheelAngle: steering.roadWheelAngle,
      atLimit: steering.atLimit,
      biasTurns: settings.vehicle.biasTurns,
      showBias: settings.display.showBias,
      exerciseHidesBias: false,
    });

    // provisoire, remplacée par #8
    const follow = 8;
    const height = 3.4;
    camera.position.set(
      vehicle.x - Math.sin(vehicle.heading) * follow,
      height,
      vehicle.z - Math.cos(vehicle.heading) * follow,
    );
    camera.lookAt(vehicle.x, 1, vehicle.z);
    renderer.render(scene, camera);
  });
}

function storedShadowsChoice(): boolean {
  try {
    const raw = browserStorage().getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { display?: { shadows?: unknown } };
    return typeof parsed.display?.shadows === 'boolean';
  } catch {
    return false;
  }
}
