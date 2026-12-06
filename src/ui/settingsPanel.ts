import GUI from 'lil-gui';
import type { Settings, SettingsStore } from '../config/settings';
import './settingsPanel.css';

export interface SettingsPanelActions {
  onResetVehicle: () => void;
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
  paused: boolean;
  timeScale: number;
}

function readIntoView(view: SettingsView, settings: Settings): void {
  view.stepTurns = settings.steering.stepTurns;
  view.repeatMs = settings.steering.repeatMs;
  view.maxTurns = settings.steering.maxTurns;
  view.steeringRatio = settings.steering.steeringRatio;
  view.autoCenter = settings.steering.autoCenter;
  view.autoCenterTurnsPerSecond = settings.steering.autoCenterTurnsPerSecond;
  view.maxForwardKmh = settings.vehicle.maxForwardKmh;
  view.paused = settings.simulation.paused;
  view.timeScale = settings.simulation.timeScale;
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
    paused: false,
    timeScale: 1,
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
      vehicle: { maxForwardKmh: view.maxForwardKmh },
      simulation: { paused: view.paused, timeScale: view.timeScale },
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

  const simulation = gui.addFolder('Simulation');
  simulation.add(view, 'paused').name('Pause').onChange(commit);
  simulation.add(view, 'timeScale', 0.25, 1, 0.05).name('Ralenti').onChange(commit);
  simulation.add({ replacer: () => actions.onResetVehicle() }, 'replacer').name('Replacer la voiture');
  simulation.add({ defaults: () => store.reset() }, 'defaults').name('Réglages par défaut');

  const unsubscribe = store.subscribe((settings) => {
    readIntoView(view, settings);
    for (const controller of gui.controllersRecursive()) controller.updateDisplay();
  });

  if (window.matchMedia('(max-width: 699px)').matches) gui.close();

  return {
    destroy() {
      unsubscribe();
      gui.destroy();
    },
  };
}
