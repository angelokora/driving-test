import { isTopOrientation, isViewId, type TopOrientation, type ViewId } from '../cameras/views';
import { DEFAULTS } from './defaults';
import type { SteeringParams } from '../sim/steering';
import type { VehicleSettings } from '../sim/vehicle';

/**
 * Objet de réglages unique. La lecture du stockage est injectée :
 * ce module ne touche ni au DOM ni à localStorage.
 * La dérive est un réglage de la voiture (`vehicle.biasTurns`).
 */

export const STORAGE_KEY = 'driving-test.settings';

export interface Settings {
  steering: {
    maxTurns: number;
    stepTurns: number;
    repeatMs: number;
    steeringRatio: number;
    autoCenter: boolean;
    autoCenterTurnsPerSecond: number;
  };
  vehicle: {
    biasTurns: number;
    maxForwardKmh: number;
    maxReverseKmh: number;
    wheelbase: number;
    acceleration: number;
    braking: number;
    naturalDeceleration: number;
    reverseHoldMs: number;
  };
  simulation: {
    paused: boolean;
    timeScale: number;
    fixedDt: number;
  };
  display: {
    showBias: boolean;
    shadows: boolean;
    view: ViewId;
    topViewOrientation: TopOrientation;
    highlightFrontWheels: boolean;
    rearMirror: boolean;
    showTrajectory: boolean;
    showTireTracks: boolean;
  };
}

export interface SettingsPatch {
  steering?: Partial<Settings['steering']>;
  vehicle?: Partial<Settings['vehicle']>;
  simulation?: Partial<Settings['simulation']>;
  display?: Partial<Settings['display']>;
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SettingsStore {
  get(): Settings;
  update(patch: SettingsPatch): void;
  reset(): void;
  subscribe(listener: (settings: Settings) => void): () => void;
}

export function defaultSettings(): Settings {
  return {
    steering: {
      maxTurns: DEFAULTS.steering.maxTurns,
      stepTurns: DEFAULTS.steering.stepTurns,
      repeatMs: DEFAULTS.steering.repeatMs,
      steeringRatio: DEFAULTS.steering.steeringRatio,
      autoCenter: DEFAULTS.steering.autoCenter,
      autoCenterTurnsPerSecond: DEFAULTS.steering.autoCenterTurnsPerSecond,
    },
    vehicle: {
      biasTurns: DEFAULTS.vehicle.biasTurns,
      maxForwardKmh: DEFAULTS.vehicle.maxForwardKmh,
      maxReverseKmh: DEFAULTS.vehicle.maxReverseKmh,
      wheelbase: DEFAULTS.vehicle.wheelbase,
      acceleration: DEFAULTS.vehicle.acceleration,
      braking: DEFAULTS.vehicle.braking,
      naturalDeceleration: DEFAULTS.vehicle.naturalDeceleration,
      reverseHoldMs: DEFAULTS.vehicle.reverseHoldMs,
    },
    simulation: {
      paused: false,
      timeScale: DEFAULTS.simulation.timeScale,
      fixedDt: DEFAULTS.simulation.fixedDt,
    },
    display: {
      showBias: DEFAULTS.display.showBias,
      shadows: DEFAULTS.display.shadows,
      view: DEFAULTS.display.view,
      topViewOrientation: DEFAULTS.display.topViewOrientation,
      highlightFrontWheels: DEFAULTS.display.highlightFrontWheels,
      rearMirror: DEFAULTS.display.rearMirror,
      showTrajectory: DEFAULTS.display.showTrajectory,
      showTireTracks: DEFAULTS.display.showTireTracks,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value < min - 1e-9 || value > max + 1e-9) return fallback;
  return value;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function numberClamped(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function mergeSettings(raw: unknown): Settings {
  const defaults = defaultSettings();
  const source = isRecord(raw) ? raw : {};
  const steering = isRecord(source.steering) ? source.steering : {};
  const vehicle = isRecord(source.vehicle) ? source.vehicle : {};
  const simulation = isRecord(source.simulation) ? source.simulation : {};
  const display = isRecord(source.display) ? source.display : {};
  return {
    steering: {
      maxTurns: numberInRange(steering.maxTurns, 1, 2, defaults.steering.maxTurns),
      stepTurns: numberInRange(steering.stepTurns, 0.05, 0.5, defaults.steering.stepTurns),
      repeatMs: numberInRange(steering.repeatMs, 50, 500, defaults.steering.repeatMs),
      steeringRatio: numberInRange(steering.steeringRatio, 12, 18, defaults.steering.steeringRatio),
      autoCenter: booleanOr(steering.autoCenter, defaults.steering.autoCenter),
      autoCenterTurnsPerSecond: numberInRange(
        steering.autoCenterTurnsPerSecond,
        0,
        5,
        defaults.steering.autoCenterTurnsPerSecond,
      ),
    },
    vehicle: {
      biasTurns: numberClamped(vehicle.biasTurns, -0.3, 0.3, defaults.vehicle.biasTurns),
      maxForwardKmh: numberInRange(vehicle.maxForwardKmh, 10, 50, defaults.vehicle.maxForwardKmh),
      maxReverseKmh: defaults.vehicle.maxReverseKmh,
      wheelbase: defaults.vehicle.wheelbase,
      acceleration: defaults.vehicle.acceleration,
      braking: defaults.vehicle.braking,
      naturalDeceleration: defaults.vehicle.naturalDeceleration,
      reverseHoldMs: defaults.vehicle.reverseHoldMs,
    },
    simulation: {
      paused: booleanOr(simulation.paused, defaults.simulation.paused),
      timeScale: numberInRange(simulation.timeScale, 0.25, 1, defaults.simulation.timeScale),
      fixedDt: defaults.simulation.fixedDt,
    },
    display: {
      showBias: booleanOr(display.showBias, defaults.display.showBias),
      shadows: booleanOr(display.shadows, defaults.display.shadows),
      view: isViewId(display.view) ? display.view : defaults.display.view,
      topViewOrientation: isTopOrientation(display.topViewOrientation)
        ? display.topViewOrientation
        : defaults.display.topViewOrientation,
      highlightFrontWheels: booleanOr(display.highlightFrontWheels, defaults.display.highlightFrontWheels),
      rearMirror: booleanOr(display.rearMirror, defaults.display.rearMirror),
      showTrajectory: booleanOr(display.showTrajectory, defaults.display.showTrajectory),
      showTireTracks: booleanOr(display.showTireTracks, defaults.display.showTireTracks),
    },
  };
}

export function loadSettings(storage: KeyValueStore): Settings {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return defaultSettings();
    return mergeSettings(JSON.parse(raw));
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(storage: KeyValueStore, settings: Settings): void {
  try {
    const payload = {
      steering: settings.steering,
      vehicle: { maxForwardKmh: settings.vehicle.maxForwardKmh, biasTurns: settings.vehicle.biasTurns },
      simulation: { paused: settings.simulation.paused, timeScale: settings.simulation.timeScale },
      display: {
        showBias: settings.display.showBias,
        shadows: settings.display.shadows,
        view: settings.display.view,
        topViewOrientation: settings.display.topViewOrientation,
        highlightFrontWheels: settings.display.highlightFrontWheels,
        rearMirror: settings.display.rearMirror,
        showTrajectory: settings.display.showTrajectory,
        showTireTracks: settings.display.showTireTracks,
      },
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // stockage indisponible ou plein
  }
}

export function createSettingsStore(storage: KeyValueStore): SettingsStore {
  let current = loadSettings(storage);
  const listeners = new Set<(settings: Settings) => void>();
  const publish = (next: Settings) => {
    current = next;
    saveSettings(storage, current);
    for (const listener of listeners) listener(current);
  };
  return {
    get: () => current,
    update(patch) {
      publish(
        mergeSettings({
          steering: { ...current.steering, ...patch.steering },
          vehicle: { ...current.vehicle, ...patch.vehicle },
          simulation: { ...current.simulation, ...patch.simulation },
          display: { ...current.display, ...patch.display },
        }),
      );
    },
    reset() {
      publish(defaultSettings());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function toSteeringParams(settings: Settings): SteeringParams {
  return { ...settings.steering, biasTurns: settings.vehicle.biasTurns };
}

export function toVehicleSettings(settings: Settings): VehicleSettings {
  return {
    wheelbase: settings.vehicle.wheelbase,
    maxForwardKmh: settings.vehicle.maxForwardKmh,
    maxReverseKmh: settings.vehicle.maxReverseKmh,
    acceleration: settings.vehicle.acceleration,
    braking: settings.vehicle.braking,
    naturalDeceleration: settings.vehicle.naturalDeceleration,
    reverseHoldMs: settings.vehicle.reverseHoldMs,
  };
}
