import { DEFAULTS } from './defaults';
import type { SteeringParams } from '../sim/steering';
import type { VehicleSettings } from '../sim/vehicle';

/**
 * Objet de réglages unique. La lecture du stockage est injectée :
 * ce module ne touche ni au DOM ni à localStorage.
 * La dérive reste à 0 tant que le ticket #5 n'est pas fait.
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
}

export interface SettingsPatch {
  steering?: Partial<Settings['steering']>;
  vehicle?: Partial<Settings['vehicle']>;
  simulation?: Partial<Settings['simulation']>;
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

export function mergeSettings(raw: unknown): Settings {
  const defaults = defaultSettings();
  const source = isRecord(raw) ? raw : {};
  const steering = isRecord(source.steering) ? source.steering : {};
  const vehicle = isRecord(source.vehicle) ? source.vehicle : {};
  const simulation = isRecord(source.simulation) ? source.simulation : {};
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
      vehicle: { maxForwardKmh: settings.vehicle.maxForwardKmh },
      simulation: { paused: settings.simulation.paused, timeScale: settings.simulation.timeScale },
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
  return { ...settings.steering, biasTurns: 0 };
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
