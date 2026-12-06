import './styles/tokens.css';
import { createCameraManager } from './cameras/cameraManager';
import { nextView } from './cameras/views';
import { browserStorage } from './config/browserStorage';
import { STORAGE_KEY, createSettingsStore, toSteeringParams, toVehicleSettings } from './config/settings';
import { attachKeyboard } from './input/keyboard';
import { attachPointerSteering } from './input/pointerSteering';
import { loadDrivingAssets } from './scene/assets';
import { assembleModelCar, createCar, createCarGeometries, createCarMaterials, setTopWheelCue, updateCar, WHEEL_LATERAL } from './scene/car';
import { assembleKiriCar, loadKiriModel, setCabinLight } from './scene/kiriCar';
import { createMirrorOverlay } from './scene/mirrorOverlay';
import { createParkingGuide } from './scene/parkingGuide';
import { markPlayerOnly, showPlayerTo } from './scene/playerLayer';
import { createTireTracks } from './scene/tireTracks';
import { createTrackObject, type RoadTextures } from './scene/trackMesh';
import { createTrajectory } from './scene/trajectory';
import { createWorld, type World } from './scene/world';
import { createFindStraight, longStraight, straightSpeedMps, STRAIGHT_SPEED_KMH } from './exercises/findStraight';
import { createInstructorDrill } from './exercises/instructorDrill';
import { createLoop, stepLoop } from './sim/loop';
import { applySteeringIntent, setWheelTurns, stepAutoCenter, type SteeringState } from './sim/steering';
import { TRACK, isOnTrack } from './sim/track';
import { bodyPoint, resetVehicle, stepVehicle, type VehicleState } from './sim/vehicle';
import { createExerciseMenu, type ExerciseMenu } from './ui/exerciseMenu';
import { createFindStraightPanel } from './ui/findStraightPanel';
import { createParallelParkingPanel } from './ui/parallelParkingPanel';
import { browserSpeech, createExercisePanel } from './ui/exercisePanel';
import { createHelpOverlay } from './ui/helpOverlay';
import { createRearMirror } from './ui/rearMirror';
import { createInstructionBanner } from './ui/instructionBanner';
import { createTopDock } from './ui/topBar';
import { createOffTrackIndicator, showLoading, showWebGLError } from './ui/offTrack';
import { createSettingsPanel } from './ui/settingsPanel';
import { createSteeringHud } from './ui/steeringHud';
import { createTouchControls, type PedalInput } from './ui/touchControls';
import { createViewMenu } from './ui/viewMenu';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app introuvable');

const world = createWorld(app);
if (!world) {
  showWebGLError(app);
} else {
  void startDriving(app, world);
}

async function startDriving(app: HTMLElement, world: World): Promise<void> {
  const loading = showLoading(app);
  const { renderer, scene, camera } = world;
  const geometries = createCarGeometries();
  const materials = createCarMaterials();
  let player = createCar(geometries, materials);
  let fallback: 'primitives' | 'kenney' = 'primitives';
  let parked = TRACK.parked.map((pose) => {
    const car = createCar(geometries, materials);
    updateCar(car, pose, 0, 0, 0);
    return car.root;
  });
  let textures: RoadTextures | undefined;
  try {
    const assets = await loadDrivingAssets(renderer.capabilities.getMaxAnisotropy());
    player = assembleModelCar(assets.sedan, assets.sedanFit, true);
    fallback = 'kenney';
    parked = TRACK.parked.flatMap((pose, index) => {
      const entry = assets.parked[index % assets.parked.length];
      if (!entry) return [];
      const car = assembleModelCar(entry.model, entry.fit, false);
      updateCar(car, pose, 0, 0, 0);
      return [car.root];
    });
    textures = assets.textures;
  } catch (error) {
    console.error('Asset introuvable, repli sur la voiture en primitives.', error);
  }
  try {
    player = assembleKiriCar(await loadKiriModel(renderer.capabilities.getMaxAnisotropy()));
  } catch (error) {
    console.error(
      fallback === 'kenney'
        ? 'Kiri 86 introuvable, repli sur la berline Kenney.'
        : 'Kiri 86 introuvable, repli sur la voiture en primitives.',
      error,
    );
  }
  loading.remove();
  const trajectory = createTrajectory();
  const tracks = createTireTracks();
  const parkingGuide = createParkingGuide();
  scene.add(createTrackObject(TRACK, textures), tracks.object, trajectory.object, parkingGuide.object, player.root, ...parked);
  showPlayerTo(camera, scene);
  const mirror = createMirrorOverlay(renderer);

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
  const cameras = createCameraManager(camera);
  const dock = createTopDock(document.body);
  const rearMirror = createRearMirror(document.body, dock.element);
  const menu = createViewMenu(dock.addGroup('Vue'), (view) => settingsStore.update({ display: { view } }));
  attachTopZoom(renderer.domElement, () => settingsStore.get().display.view === 'top', (delta) => cameras.zoom(delta));
  const hud = createSteeringHud(document.body);
  const pedals: PedalInput = { throttle: false, brake: false };
  createTouchControls(document.body, pedals, window.matchMedia('(pointer: coarse)').matches);
  let pointerTurns = 0;
  const pointer = attachPointerSteering(hud.wheelElement, (delta) => {
    pointerTurns += delta;
  });
  const offTrack = createOffTrackIndicator(dock.element);
  let exerciseMenu: ExerciseMenu;
  const instruction = createInstructionBanner(dock.element);
  const exercisePanel = createExercisePanel(
    dock.element,
    instruction,
    browserSpeech(),
    (turns) => hud.setGhost(turns),
    () => exerciseMenu.setActive('free'),
  );
  let exerciseBias: number | null = null;
  const placeOnStraight = (zeroWheel: boolean) => {
    const start = longStraight().start;
    vehicle = { ...resetVehicle(start), speed: straightSpeedMps(), gear: 'forward' };
    if (!zeroWheel) return;
    const params = toSteeringParams(settingsStore.get());
    if (exerciseBias !== null) params.biasTurns = exerciseBias;
    steering = setWheelTurns(0, params);
  };
  const straightPanel = createFindStraightPanel(dock.element, instruction, () => {
    exerciseBias = null;
    exerciseMenu.setActive('free');
  });
  const restoreFromParking = (phase: 'intro' | 'play' | 'result') => {
    if (phase === 'intro') return;
    vehicle = spawn();
    travel = 0;
  };
  const parkingPanel = createParallelParkingPanel(dock.element, instruction, (phase) => {
    restoreFromParking(phase);
    exerciseMenu.setActive('free');
  });
  const leaveParking = () => {
    const phase = parkingPanel.exercise()?.snapshot().phase ?? 'intro';
    parkingPanel.dismiss();
    restoreFromParking(phase);
  };
  exerciseMenu = createExerciseMenu(dock.addGroup('Exercice'), (choice) => {
    if (choice === 'free') {
      exercisePanel.dismiss();
      exerciseBias = null;
      straightPanel.dismiss();
      leaveParking();
      return;
    }
    if (choice === 'instructor') {
      exerciseBias = null;
      straightPanel.dismiss();
      leaveParking();
      exercisePanel.open(createInstructorDrill());
      return;
    }
    if (choice === 'straight') {
      exercisePanel.dismiss();
      leaveParking();
      straightPanel.open(createFindStraight());
      return;
    }
    exercisePanel.dismiss();
    exerciseBias = null;
    straightPanel.dismiss();
    parkingPanel.open();
  });
  createHelpOverlay(document.body, browserStorage());
  createSettingsPanel(settingsStore, {
    onResetVehicle: () => {
      vehicle = spawn();
      travel = 0;
      steering = setWheelTurns(0, toSteeringParams(settingsStore.get()));
      tracks.clear();
    },
    onClearTracks: () => tracks.clear(),
  });

  const wheelbase = () => settingsStore.get().vehicle.wheelbase;
  let last = performance.now();
  let activeView = settingsStore.get().display.view;
  renderer.setAnimationLoop((time) => {
    const frameDt = Math.max((time - last) / 1000, 0);
    last = time;
    const input = keyboard.consume(time);

    if (input.pause) {
      settingsStore.update({ simulation: { paused: !settingsStore.get().simulation.paused } });
    }
    if (input.reset && !straightPanel.exercise()?.isCruising()) {
      vehicle = spawn();
      travel = 0;
      steering = setWheelTurns(0, toSteeringParams(settingsStore.get()));
      tracks.clear();
    }
    if (input.mirror) {
      settingsStore.update({ display: { rearMirror: !settingsStore.get().display.rearMirror } });
    }
    if (input.view) {
      const current = settingsStore.get().display.view;
      const view = input.view === 'next' ? nextView(current) : input.view;
      if (view !== current) settingsStore.update({ display: { view } });
    }

    const settings = settingsStore.get();
    const steeringParams = toSteeringParams(settings);
    if (exerciseBias !== null) steeringParams.biasTurns = exerciseBias;
    const straight = straightPanel.exercise();
    const cruising = straight?.isCruising() === true;
    const parking = parkingPanel.exercise();
    const parkingPhase = parking?.snapshot().phase;
    const parkingOn = parkingPhase === 'play';
    const parkingHold = parkingPhase === 'result';
    if (parkingOn && parking?.consumePlace()) {
      const start = parking.course().start;
      vehicle = { ...resetVehicle(start), speed: 0, gear: 'forward' };
      steering = setWheelTurns(0, steeringParams);
      if (settings.display.view !== 'top') settingsStore.update({ display: { view: 'top' } });
    }
    if (cruising && straight) {
      exerciseBias = straight.biasTurns();
      if (straight.consumeReset()) placeOnStraight(true);
    }
    steering = setWheelTurns(steering.wheelTurns, steeringParams);
    for (const intent of input.steering) {
      steering = applySteeringIntent(steering, intent, steeringParams);
    }
    if (pointerTurns !== 0) {
      steering = setWheelTurns(steering.wheelTurns + pointerTurns, steeringParams);
      pointerTurns = 0;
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
        const blocked = parkingOn && parking?.isBlocked() === true;
        const frozen = blocked || parkingHold;
        if (!cruising && !frozen && !keyboard.isSteerHeld() && !pointer.isDragging()) {
          steering = stepAutoCenter(steering, dt, steeringParams);
        }
        const vehicleSettings = toVehicleSettings(settings);
        if (cruising) vehicleSettings.maxForwardKmh = STRAIGHT_SPEED_KMH;
        if (frozen) vehicle = { ...vehicle, speed: 0 };
        vehicle = stepVehicle(
          vehicle,
          {
            throttle: frozen ? false : cruising || input.throttle || pedals.throttle,
            brake: frozen || cruising ? false : input.brake || pedals.brake,
            roadWheelAngle: steering.roadWheelAngle,
          },
          dt,
          vehicleSettings,
        );
        if (cruising && straight) {
          const onTrack = [WHEEL_LATERAL, -WHEEL_LATERAL].every((lateral) =>
            [0, wheelbase()].every((forward) => {
              const point = bodyPoint(vehicle, lateral, forward);
              return isOnTrack(point.x, point.z);
            }),
          );
          straight.update(dt, {
            wheelTurns: steering.wheelTurns,
            maxTurns: steeringParams.maxTurns,
            x: vehicle.x,
            z: vehicle.z,
            onTrack,
          });
          if (straight.consumeReset()) placeOnStraight(false);
        }
        if (parkingOn && parking) {
          parking.update(dt, {
            wheelTurns: steering.wheelTurns,
            maxTurns: steeringParams.maxTurns,
            x: vehicle.x,
            z: vehicle.z,
            heading: vehicle.heading,
            speed: vehicle.speed,
          });
          if (parking.isBlocked()) vehicle = { ...vehicle, speed: 0 };
        }
        travel += vehicle.speed * dt;
      },
    );

    updateCar(player, vehicle, steering.wheelTurns, steering.roadWheelAngle, travel);
    const showGuide = parkingPanel.showGuide();
    parkingGuide.update(showGuide && parking ? parking.course().spot : null);
    trajectory.update(vehicle, steering.roadWheelAngle, settings.display.showTrajectory || showGuide);
    tracks.update(vehicle, travel, settings.display.showTireTracks);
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
      exerciseHidesBias: exerciseBias !== null,
    });

    exercisePanel.update(frameDt, {
      wheelTurns: steering.wheelTurns,
      maxTurns: steeringParams.maxTurns,
    });
    straightPanel.sync();
    parkingPanel.sync();

    menu.setActive(settings.display.view);
    if (settings.display.view === 'chase' && activeView !== 'chase') cameras.resetChase();
    activeView = settings.display.view;
    cameras.update(vehicle, frameDt, settings.display.view, settings.display.topViewOrientation);
    setTopWheelCue(player, cameras.view === 'top' && settings.display.highlightFrontWheels);
    setCabinLight(player, cameras.view === 'cockpit');
    player.cockpit?.update(Math.abs(vehicle.speed), cameras.view === 'cockpit');
    markPlayerOnly(player.root);
    rearMirror.setVisible(settings.display.rearMirror);
    rearMirror.sync();
    const mirrorRect = settings.display.rearMirror ? rearMirror.innerRect() : null;
    if (mirrorRect) mirror.capture(scene, vehicle);
    renderer.render(scene, camera);
    if (mirrorRect) mirror.present(mirrorRect);
  });
}

function attachTopZoom(element: HTMLElement, isTop: () => boolean, zoom: (delta: number) => void): void {
  element.addEventListener(
    'wheel',
    (event) => {
      if (!isTop()) return;
      event.preventDefault();
      zoom(event.deltaY);
    },
    { passive: false },
  );
  let pinch: number | null = null;
  element.addEventListener(
    'touchmove',
    (event) => {
      if (!isTop() || event.touches.length < 2) {
        pinch = null;
        return;
      }
      const first = event.touches[0];
      const second = event.touches[1];
      if (!first || !second) return;
      const distance = Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY);
      if (pinch !== null) zoom(pinch - distance);
      pinch = distance;
      event.preventDefault();
    },
    { passive: false },
  );
  element.addEventListener('touchend', () => {
    pinch = null;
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
