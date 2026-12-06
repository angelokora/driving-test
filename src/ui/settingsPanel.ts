import GUI from 'lil-gui';
import type { TopOrientation, ViewId } from '../cameras/views';
import type { Settings, SettingsStore } from '../config/settings';
import { randomBias } from '../sim/steering';
import { mountCreditsControl } from './credits';
import './settingsPanel.css';

export interface SettingsPanelActions {
  onResetVehicle: () => void;
  onClearTracks: () => void;
}

export interface SettingsPanel {
  destroy(): void;
}

interface SettingsView {
  stepTurns: number;
  repeatMs: number;
  maxTurns: number;
  steeringRatio: number;
  autoCenter: boolean;
  autoCenterTurnsPerSecond: number;
  maxForwardKmh: number;
  biasTurns: number;
  paused: boolean;
  timeScale: number;
  showBias: boolean;
  shadows: boolean;
  cameraView: ViewId;
  topViewOrientation: TopOrientation;
  highlightFrontWheels: boolean;
  rearMirror: boolean;
  showTrajectory: boolean;
  showTireTracks: boolean;
}

function readIntoView(view: SettingsView, settings: Settings): void {
  view.stepTurns = settings.steering.stepTurns;
  view.repeatMs = settings.steering.repeatMs;
  view.maxTurns = settings.steering.maxTurns;
  view.steeringRatio = settings.steering.steeringRatio;
  view.autoCenter = settings.steering.autoCenter;
  view.autoCenterTurnsPerSecond = settings.steering.autoCenterTurnsPerSecond;
  view.maxForwardKmh = settings.vehicle.maxForwardKmh;
  view.biasTurns = settings.vehicle.biasTurns;
  view.paused = settings.simulation.paused;
  view.timeScale = settings.simulation.timeScale;
  view.showBias = settings.display.showBias;
  view.shadows = settings.display.shadows;
  view.cameraView = settings.display.view;
  view.topViewOrientation = settings.display.topViewOrientation;
  view.highlightFrontWheels = settings.display.highlightFrontWheels;
  view.rearMirror = settings.display.rearMirror;
  view.showTrajectory = settings.display.showTrajectory;
  view.showTireTracks = settings.display.showTireTracks;
}

export function createSettingsPanel(store: SettingsStore, actions: SettingsPanelActions): SettingsPanel {
  const view: SettingsView = {
    stepTurns: 0,
    repeatMs: 0,
    maxTurns: 0,
    steeringRatio: 0,
    autoCenter: false,
    autoCenterTurnsPerSecond: 0,
    maxForwardKmh: 0,
    biasTurns: 0,
    paused: false,
    timeScale: 1,
    showBias: false,
    shadows: true,
    cameraView: 'chase',
    topViewOrientation: 'car',
    highlightFrontWheels: true,
    rearMirror: false,
    showTrajectory: true,
    showTireTracks: true,
  };
  readIntoView(view, store.get());

  const gui = new GUI({ title: 'Réglages', width: 340 });
  gui.domElement.classList.add('driving-settings');

  const commit = () => {
    store.update({
      steering: {
        stepTurns: view.stepTurns,
        repeatMs: view.repeatMs,
        maxTurns: view.maxTurns,
        steeringRatio: view.steeringRatio,
        autoCenter: view.autoCenter,
        autoCenterTurnsPerSecond: view.autoCenterTurnsPerSecond,
      },
      vehicle: { maxForwardKmh: view.maxForwardKmh, biasTurns: view.biasTurns },
      simulation: { paused: view.paused, timeScale: view.timeScale },
      display: {
        showBias: view.showBias,
        shadows: view.shadows,
        view: view.cameraView,
        topViewOrientation: view.topViewOrientation,
        highlightFrontWheels: view.highlightFrontWheels,
        rearMirror: view.rearMirror,
        showTrajectory: view.showTrajectory,
        showTireTracks: view.showTireTracks,
      },
    });
  };

  const steering = gui.addFolder('Volant');
  steering.add(view, 'stepTurns', 0.05, 0.5, 0.05).name('Pas (tours)').onChange(commit);
  steering.add(view, 'repeatMs', 50, 500, 10).name('Répétition (ms)').onChange(commit);
  steering.add(view, 'maxTurns', 1, 2, 0.1).name('Butée (tours)').onChange(commit);
  steering.add(view, 'steeringRatio', 12, 18, 1).name('Démultiplication').onChange(commit);
  steering.add(view, 'autoCenter').name('Retour au centre').onChange(commit);
  steering.add(view, 'autoCenterTurnsPerSecond', 0, 5, 0.1).name('Vitesse de retour (tours/s)').onChange(commit);

  const vehicle = gui.addFolder('Voiture');
  vehicle.add(view, 'maxForwardKmh', 10, 50, 1).name('Vitesse max (km/h)').onChange(commit);
  vehicle.add(view, 'biasTurns', -0.3, 0.3, 0.01).name('Dérive (tours)').onChange(commit);
  vehicle
    .add(
      {
        randomBias() {
          view.biasTurns = randomBias(-0.25, 0.25, Math.random);
          commit();
        },
      },
      'randomBias',
    )
    .name('Dérive aléatoire');

  const display = gui.addFolder('Affichage');
  display.add(view, 'showBias').name('Afficher la dérive').onChange(commit);
  display.add(view, 'shadows').name('Ombres').onChange(commit);
  display
    .add(view, 'cameraView', { Dessus: 'top', Habitacle: 'cockpit', Arrière: 'chase' })
    .name('Vue')
    .onChange(commit);
  display
    .add(view, 'topViewOrientation', { Voiture: 'car', Nord: 'north' })
    .name('Orientation (dessus)')
    .onChange(commit);
  display.add(view, 'highlightFrontWheels').name('Roues avant en évidence').onChange(commit);
  display.add(view, 'showTrajectory').name('Trajectoire prévue').onChange(commit);
  display.add(view, 'showTireTracks').name('Traces de pneus').onChange(commit);
  display.add(view, 'rearMirror').name('Rétroviseur').onChange(commit);
  display.add({ clear: () => actions.onClearTracks() }, 'clear').name('Effacer les traces');

  const simulation = gui.addFolder('Simulation');
  simulation.add(view, 'paused').name('Pause').onChange(commit);
  simulation.add(view, 'timeScale', 0.25, 1, 0.05).name('Ralenti').onChange(commit);
  simulation.add({ replacer: () => actions.onResetVehicle() }, 'replacer').name('Replacer la voiture');
  simulation.add({ defaults: () => store.reset() }, 'defaults').name('Réglages par défaut');

  const unsubscribe = store.subscribe((settings) => {
    readIntoView(view, settings);
    for (const controller of gui.controllersRecursive()) controller.updateDisplay();
  });

  const credits = mountCreditsControl(gui.domElement);
  gui.close();

  return {
    destroy() {
      unsubscribe();
      credits.destroy();
      gui.destroy();
    },
  };
}
