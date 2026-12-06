import { DEFAULTS } from '../config/defaults';
import { headingError, obbContained, obbIntersects, type Obb } from '../sim/obb';
import { TRACK, type ParkingMark, type Pose, type Track } from '../sim/track';
import { bodyPoint } from '../sim/vehicle';
import type { Exercise, ExerciseResult } from './exercise';

export const PARKING_ANGLE_RADIANS = (5 * Math.PI) / 180;
export const PARKING_STOP_SPEED = 0.05;
const SPOT_WIDTH = 2.5;
const CURB_CLEARANCE = 0.4;
const CURB_HALF_WIDTH = 0.15;

export interface ParkingCourse {
  start: Pose;
  spot: Obb;
  parked: Obb[];
  curb: Obb;
}

export function vehicleBox(pose: Pose, length = DEFAULTS.vehicle.length, width = DEFAULTS.vehicle.width, wheelbase = DEFAULTS.vehicle.wheelbase): Obb {
  const center = bodyPoint(pose, 0, wheelbase / 2);
  return {
    x: center.x,
    z: center.z,
    heading: pose.heading,
    halfLength: length / 2,
    halfWidth: width / 2,
  };
}

/** Place d'environ 7 m entre les deux voitures garées, trottoir à droite. */
export function parkingCourse(track: Track = TRACK): ParkingCourse {
  const origin = track.segments[0]?.start ?? track.start;
  const mark = track.parking;
  const parked = [mark.rearAlong, mark.frontAlong].map((along) => vehicleBox(shift(origin, along, mark.lateral)));
  return {
    start: shift(origin, startAlong(mark), 0),
    spot: spotBox(origin, mark),
    parked,
    curb: curbBox(origin, mark),
  };
}

export function parkingSuccess(box: Obb, speed: number, spot: Obb, obstacles: readonly Obb[]): boolean {
  if (Math.abs(speed) > PARKING_STOP_SPEED) return false;
  if (headingError(box.heading, spot.heading) >= PARKING_ANGLE_RADIANS) return false;
  if (obstacles.some((obstacle) => obbIntersects(box, obstacle))) return false;
  return obbContained(box, spot);
}

export interface ParkingState {
  maneuvers: number;
  wheelTravel: number;
  seconds: number;
  contacts: number;
  previousWheel: number;
  previousSign: number;
  touching: boolean;
  blocked: boolean;
  done: boolean;
}

export function createParkingState(wheelTurns = 0): ParkingState {
  return {
    maneuvers: 0,
    wheelTravel: 0,
    seconds: 0,
    contacts: 0,
    previousWheel: wheelTurns,
    previousSign: 0,
    touching: false,
    blocked: false,
    done: false,
  };
}

export interface ParkingInput {
  box: Obb;
  speed: number;
  wheelTurns: number;
  dt: number;
}

export function stepParking(state: ParkingState, input: ParkingInput, course: ParkingCourse): ParkingState {
  if (state.done) return state;
  const obstacles = [...course.parked, course.curb];
  const touching = obstacles.some((obstacle) => obbIntersects(input.box, obstacle));
  const started = touching && !state.touching;
  const sign = input.speed > PARKING_STOP_SPEED ? 1 : input.speed < -PARKING_STOP_SPEED ? -1 : 0;
  const changed = sign !== 0 && state.previousSign !== 0 && sign !== state.previousSign;
  const next: ParkingState = {
    ...state,
    maneuvers: state.maneuvers + (changed ? 1 : 0),
    wheelTravel: state.wheelTravel + Math.abs(input.wheelTurns - state.previousWheel),
    seconds: state.seconds + Math.max(input.dt, 0),
    contacts: state.contacts + (started ? 1 : 0),
    previousWheel: input.wheelTurns,
    previousSign: sign !== 0 ? sign : state.previousSign,
    touching,
    blocked: started ? true : touching ? state.blocked : false,
  };
  if (parkingSuccess(input.box, input.speed, course.spot, obstacles)) next.done = true;
  return next;
}

export function releaseContact(state: ParkingState): ParkingState {
  return { ...state, blocked: false };
}

export function parkingResult(state: ParkingState): ExerciseResult {
  return {
    lines: [
      `Manœuvres : ${state.maneuvers}`,
      `Tours de volant : ${formatNumber(state.wheelTravel)}`,
      `Temps : ${formatNumber(state.seconds)} s`,
      `Contacts : ${state.contacts}`,
    ],
  };
}

export interface ParkingSnapshot {
  phase: 'intro' | 'play' | 'result';
  blocked: boolean;
  result: ExerciseResult | null;
}

export interface ParallelParking extends Exercise {
  snapshot(): ParkingSnapshot;
  isActive(): boolean;
  course(): ParkingCourse;
  /** La voiture doit être arrêtée tant que c'est vrai. */
  isBlocked(): boolean;
  /** Laisse repartir après un contact, sans effacer le compteur. */
  continue(): void;
  /** Vrai une fois au démarrage : placer la voiture devant la place. */
  consumePlace(): boolean;
}

export function createParallelParking(): ParallelParking {
  const course = parkingCourse();
  let phase: ParkingSnapshot['phase'] = 'intro';
  let run = createParkingState();
  let pendingPlace = false;

  return {
    start(state) {
      run = createParkingState(state.wheelTurns);
      phase = 'play';
      pendingPlace = true;
    },
    update(dt, state) {
      if (phase !== 'play' || run.done) return;
      const pose = { x: state.x ?? course.start.x, z: state.z ?? course.start.z, heading: state.heading ?? course.start.heading };
      run = stepParking(
        run,
        { box: vehicleBox(pose), speed: state.speed ?? 0, wheelTurns: state.wheelTurns, dt },
        course,
      );
      if (run.done) phase = 'result';
    },
    stop() {
      phase = 'intro';
    },
    result() {
      return phase === 'result' ? parkingResult(run) : null;
    },
    snapshot() {
      return {
        phase,
        blocked: run.blocked,
        result: phase === 'result' ? parkingResult(run) : null,
      };
    },
    isActive: () => phase === 'play',
    course: () => course,
    isBlocked: () => phase === 'play' && run.blocked,
    consumePlace() {
      const place = pendingPlace;
      pendingPlace = false;
      return place;
    },
    continue() {
      run = releaseContact(run);
    },
  };
}

function shift(origin: Pose, along: number, lateral: number): Pose {
  const forwardX = Math.sin(origin.heading);
  const forwardZ = Math.cos(origin.heading);
  const rightX = -Math.cos(origin.heading);
  const rightZ = Math.sin(origin.heading);
  return {
    x: origin.x + forwardX * along + rightX * lateral,
    z: origin.z + forwardZ * along + rightZ * lateral,
    heading: origin.heading,
  };
}

function spotBox(origin: Pose, mark: ParkingMark): Obb {
  const wheelbase = DEFAULTS.vehicle.wheelbase;
  const length = DEFAULTS.vehicle.length;
  const rearFront = mark.rearAlong + wheelbase / 2 + length / 2;
  const center = shift(origin, rearFront + mark.gap / 2, mark.lateral);
  return { x: center.x, z: center.z, heading: center.heading, halfLength: mark.gap / 2, halfWidth: SPOT_WIDTH / 2 };
}

function startAlong(mark: ParkingMark): number {
  const wheelbase = DEFAULTS.vehicle.wheelbase;
  const length = DEFAULTS.vehicle.length;
  return mark.frontAlong + wheelbase / 2 + length / 2 + 3;
}

function curbBox(origin: Pose, mark: ParkingMark): Obb {
  const lateral = mark.lateral + SPOT_WIDTH / 2 + CURB_CLEARANCE + CURB_HALF_WIDTH;
  const center = shift(origin, (mark.rearAlong + mark.frontAlong) / 2, lateral);
  const span = mark.frontAlong - mark.rearAlong + DEFAULTS.vehicle.length;
  return {
    x: center.x,
    z: center.z,
    heading: origin.heading,
    halfLength: span / 2,
    halfWidth: CURB_HALF_WIDTH,
  };
}

function formatNumber(value: number): string {
  const hundredths = Math.round(Math.abs(value) * 100);
  const whole = Math.floor(hundredths / 100);
  const frac = hundredths % 100;
  if (frac === 0) return String(whole);
  if (frac % 10 === 0) return `${whole},${frac / 10}`;
  return `${whole},${String(frac).padStart(2, '0')}`;
}
