import { describe, expect, it } from 'vitest';
import {
  createParkingState,
  parkingCourse,
  parkingResult,
  parkingSuccess,
  stepParking,
  vehicleBox,
} from '../src/exercises/parallelParking';
import { DEFAULTS } from '../src/config/defaults';
import { TRACK } from '../src/sim/track';

describe('créneau', () => {
  it('propose les trois places, la normale faisant 7 m', () => {
    expect(TRACK.bays.map((bay) => bay.length)).toEqual([8.5, 7, 6.2]);
    const course = parkingCourse(TRACK, 'normale');
    expect(course.spot.halfLength * 2).toBeCloseTo(7);
    expect(course.parked.length).toBeGreaterThanOrEqual(2);
    expect(parkingCourse(TRACK, 'difficile').spot.halfLength * 2).toBeCloseTo(6.2);
  });

  it('réussit quand la voiture est dans la place, alignée, arrêtée, sans contact', () => {
    const course = parkingCourse();
    const fitted = {
      ...course.spot,
      halfLength: DEFAULTS.vehicle.length / 2,
      halfWidth: DEFAULTS.vehicle.width / 2,
    };
    expect(parkingSuccess(fitted, 0, course.spot, [...course.parked, course.curb])).toBe(true);
    expect(parkingSuccess(fitted, 1, course.spot, [])).toBe(false);
    const askew = { ...fitted, heading: fitted.heading + (6 * Math.PI) / 180 };
    expect(parkingSuccess(askew, 0, course.spot, [])).toBe(false);
    const parked = course.parked[0];
    if (!parked) throw new Error('voiture garée manquante');
    expect(parkingSuccess(parked, 0, course.spot, course.parked)).toBe(false);
  });

  it('compte un contact, un changement de sens et les tours de volant', () => {
    const course = parkingCourse();
    const parked = course.parked[0];
    if (!parked) throw new Error('voiture garée manquante');
    let state = createParkingState(0);
    state = stepParking(state, { box: parked, speed: 1, wheelTurns: 0.4, dt: 1 }, course);
    expect(state.contacts).toBe(1);
    expect(state.blocked).toBe(true);
    expect(state.wheelTravel).toBeCloseTo(0.4);
    state = stepParking(state, { box: parked, speed: -1, wheelTurns: -0.2, dt: 1 }, course);
    expect(state.contacts).toBe(1);
    expect(state.maneuvers).toBe(1);
    expect(state.wheelTravel).toBeCloseTo(1);
    expect(state.seconds).toBeCloseTo(2);
    expect(parkingResult(state).lines[0]).toBe('Manœuvres : 1');
    expect(parkingResult(state).lines[3]).toBe('Contacts : 1');
  });

  it('place la voiture de l’élève devant la place, dans l’axe', () => {
    const course = parkingCourse();
    const box = vehicleBox(course.start);
    expect(box.heading).toBeCloseTo(course.spot.heading);
    expect(Math.hypot(course.start.x - course.spot.x, course.start.z - course.spot.z)).toBeGreaterThan(3);
  });
});
