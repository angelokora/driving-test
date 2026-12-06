import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../src/config/defaults';
import {
  createSettingsStore,
  loadSettings,
  mergeSettings,
  saveSettings,
  toSteeringParams,
  type KeyValueStore,
} from '../src/config/settings';

function memory(initial?: string): KeyValueStore & { raw: () => string | null } {
  let value = initial ?? null;
  return {
    getItem: () => value,
    setItem: (_key, next) => {
      value = next;
    },
    raw: () => value,
  };
}

describe('réglages', () => {
  it('fusionne champ par champ et retombe sur les défauts', () => {
    const merged = mergeSettings({
      steering: { stepTurns: 0.2, repeatMs: 49, autoCenter: 'oui' },
      vehicle: { maxForwardKmh: 80 },
      simulation: { timeScale: 0.25, fixedDt: 1 },
    });
    expect(merged.steering.stepTurns).toBe(0.2);
    expect(merged.steering.repeatMs).toBe(DEFAULTS.steering.repeatMs);
    expect(merged.steering.autoCenter).toBe(false);
    expect(merged.steering.maxTurns).toBe(DEFAULTS.steering.maxTurns);
    expect(merged.vehicle.maxForwardKmh).toBe(DEFAULTS.vehicle.maxForwardKmh);
    expect(merged.vehicle.wheelbase).toBe(DEFAULTS.vehicle.wheelbase);
    expect(merged.simulation.timeScale).toBe(0.25);
    expect(merged.simulation.fixedDt).toBe(DEFAULTS.simulation.fixedDt);
    expect(merged.simulation.paused).toBe(false);
  });

  it('garde les bornes valides', () => {
    const merged = mergeSettings({
      steering: { maxTurns: 2, stepTurns: 0.05, repeatMs: 500, steeringRatio: 12, autoCenterTurnsPerSecond: 0 },
      vehicle: { maxForwardKmh: 10 },
      simulation: { timeScale: 1, paused: true },
    });
    expect(merged.steering.maxTurns).toBe(2);
    expect(merged.steering.stepTurns).toBe(0.05);
    expect(merged.steering.repeatMs).toBe(500);
    expect(merged.steering.steeringRatio).toBe(12);
    expect(merged.steering.autoCenterTurnsPerSecond).toBe(0);
    expect(merged.vehicle.maxForwardKmh).toBe(10);
    expect(merged.simulation.paused).toBe(true);
  });

  it('un JSON corrompu ou un stockage qui jette redonne les défauts', () => {
    expect(loadSettings(memory('{'))).toMatchObject({
      steering: { stepTurns: DEFAULTS.steering.stepTurns },
      vehicle: { maxForwardKmh: DEFAULTS.vehicle.maxForwardKmh },
    });
    expect(loadSettings(memory())).toMatchObject({ simulation: { paused: false } });
    const throwing: KeyValueStore = {
      getItem() {
        throw new Error('bloqué');
      },
      setItem() {
        throw new Error('bloqué');
      },
    };
    expect(loadSettings(throwing).steering.stepTurns).toBe(DEFAULTS.steering.stepTurns);
    expect(() => saveSettings(throwing, loadSettings(memory()))).not.toThrow();
  });

  it('enregistre, relit, notifie et réinitialise', () => {
    const store = memory();
    const settings = createSettingsStore(store);
    const seen: number[] = [];
    settings.subscribe((next) => seen.push(next.steering.stepTurns));
    settings.update({ steering: { stepTurns: 0.3 }, vehicle: { maxForwardKmh: 20 } });
    expect(seen).toEqual([0.3]);
    expect(store.raw()).toContain('0.3');
    const reloaded = loadSettings(store);
    expect(reloaded.steering.stepTurns).toBe(0.3);
    expect(reloaded.vehicle.maxForwardKmh).toBe(20);
    expect(reloaded.vehicle.wheelbase).toBe(DEFAULTS.vehicle.wheelbase);
    settings.reset();
    expect(settings.get().steering.stepTurns).toBe(DEFAULTS.steering.stepTurns);
    expect(settings.get().vehicle.maxForwardKmh).toBe(DEFAULTS.vehicle.maxForwardKmh);
    expect(loadSettings(store).simulation.timeScale).toBe(DEFAULTS.simulation.timeScale);
  });

  it('borne la dérive et la transmet au volant', () => {
    expect(mergeSettings({ vehicle: { biasTurns: 1 } }).vehicle.biasTurns).toBe(0.3);
    expect(mergeSettings({ vehicle: { biasTurns: -1 } }).vehicle.biasTurns).toBe(-0.3);
    expect(mergeSettings({ vehicle: { biasTurns: -0.12 } }).vehicle.biasTurns).toBe(-0.12);
    expect(mergeSettings({ vehicle: { biasTurns: 'trop' } }).vehicle.biasTurns).toBe(DEFAULTS.vehicle.biasTurns);
    expect(mergeSettings({}).display.showBias).toBe(false);
    expect(toSteeringParams(mergeSettings({})).biasTurns).toBe(DEFAULTS.vehicle.biasTurns);

    const store = memory();
    const settings = createSettingsStore(store);
    settings.update({ vehicle: { biasTurns: 0.2 }, display: { showBias: true } });
    const reloaded = loadSettings(store);
    expect(reloaded.vehicle.biasTurns).toBe(0.2);
    expect(reloaded.display.showBias).toBe(true);
    expect(reloaded.display.view).toBe('chase');
    expect(reloaded.display.highlightFrontWheels).toBe(true);
    expect(reloaded.display.rearMirror).toBe(false);

    settings.update({ display: { view: 'cockpit', topViewOrientation: 'north', highlightFrontWheels: false } });
    const views = loadSettings(store);
    expect(views.display.view).toBe('cockpit');
    expect(views.display.topViewOrientation).toBe('north');
    expect(views.display.highlightFrontWheels).toBe(false);
    expect(mergeSettings({}).display.rearMirror).toBe(false);
    expect(DEFAULTS.display.showTireTracks).toBe(false);
    expect(mergeSettings({}).display.showTireTracks).toBe(false);
    expect(mergeSettings({ display: { showTireTracks: true } }).display.showTireTracks).toBe(true);
    expect(mergeSettings({ display: { showTireTracks: 'oui' } }).display.showTireTracks).toBe(false);
    settings.update({ display: { showTireTracks: true } });
    expect(loadSettings(store).display.showTireTracks).toBe(true);
    expect(mergeSettings({ display: { rearMirror: true } }).display.rearMirror).toBe(true);
    settings.update({ display: { rearMirror: true } });
    expect(loadSettings(store).display.rearMirror).toBe(true);
    expect(mergeSettings({ display: { rearMirror: 'oui' } }).display.rearMirror).toBe(false);
    expect(mergeSettings({ display: { view: 'ailleurs', topViewOrientation: 'sud' } }).display.view).toBe('chase');
    expect(mergeSettings({ display: { view: 'ailleurs', topViewOrientation: 'sud' } }).display.topViewOrientation).toBe('car');
  });
});
