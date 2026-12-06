import { DEFAULTS } from '../config/defaults';
import { pointInObb, type Obb } from './obb';

/**
 * Circuit en boucle, décrit par des données. Pas de Three.js, pas de DOM.
 * Parking de départ, longue droite, virage large, rue de créneau, chicane,
 * épingle et virage à angle droit. Positif = droite.
 */

export interface Pose {
  x: number;
  z: number;
  heading: number;
}

export interface TrackSegment {
  kind: 'straight' | 'arc';
  /** Longueur le long de la ligne médiane, en mètres. */
  length: number;
  /** Rayon de l'arc. 0 pour une droite. */
  radius: number;
  /** Angle horaire en radians. 0 pour une droite. Positif = virage à droite. */
  angle: number;
  start: Pose;
}

export interface ParkedCar {
  x: number;
  z: number;
  heading: number;
}

export type BayId = 'facile' | 'normale' | 'difficile';

export interface ParkingBay {
  id: BayId;
  label: string;
  length: number;
  /** Centre de la place, cap de la rue. */
  pose: Pose;
}

export interface Track {
  width: number;
  segments: TrackSegment[];
  /** Place libre du parking, nez vers la voie de circulation. */
  start: Pose;
  parked: ParkedCar[];
  /** Rectangles roulables en plus de la chaussée : parking, allée, bande de stationnement. */
  zones: Obb[];
  bays: ParkingBay[];
}

const TWO_PI = Math.PI * 2;

function mod2pi(angle: number): number {
  const wrapped = angle % TWO_PI;
  return wrapped < 0 ? wrapped + TWO_PI : wrapped;
}

export function advanceStraight(pose: Pose, length: number): Pose {
  return {
    x: pose.x + Math.sin(pose.heading) * length,
    z: pose.z + Math.cos(pose.heading) * length,
    heading: pose.heading,
  };
}

/** Arc horaire (à droite) de `angle` radians autour du centre situé à droite. */
export function advanceArc(pose: Pose, radius: number, angle: number): Pose {
  const rightX = -Math.cos(pose.heading);
  const rightZ = Math.sin(pose.heading);
  const cx = pose.x + radius * rightX;
  const cz = pose.z + radius * rightZ;
  const vx = pose.x - cx;
  const vz = pose.z - cz;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: cx + vx * cos - vz * sin,
    z: cz + vx * sin + vz * cos,
    heading: pose.heading - angle,
  };
}

function straightSegment(start: Pose, length: number): TrackSegment {
  return { kind: 'straight', length, radius: 0, angle: 0, start };
}

function arcSegment(start: Pose, radius: number, angle: number): TrackSegment {
  return { kind: 'arc', length: radius * Math.abs(angle), radius, angle, start };
}

/** `angle` positif = droite. Un angle négatif tourne à gauche, centre à gauche. */
export function advanceTurn(pose: Pose, radius: number, angle: number): Pose {
  const magnitude = Math.abs(angle);
  if (magnitude < 1e-8) return { ...pose };
  const sign = angle >= 0 ? 1 : -1;
  const sideX = sign * -Math.cos(pose.heading);
  const sideZ = sign * Math.sin(pose.heading);
  const cx = pose.x + radius * sideX;
  const cz = pose.z + radius * sideZ;
  const vx = pose.x - cx;
  const vz = pose.z - cz;
  const cos = Math.cos(magnitude);
  const sin = Math.sin(magnitude);
  return {
    x: cx + vx * cos - vz * sin * sign,
    z: cz + vx * sin * sign + vz * cos,
    heading: pose.heading - angle,
  };
}

function poseOnSegment(segment: TrackSegment, distance: number): Pose {
  if (segment.kind === 'straight') return advanceStraight(segment.start, distance);
  const sign = segment.angle < 0 ? -1 : 1;
  return advanceTurn(segment.start, segment.radius, sign * (distance / segment.radius));
}

const RIGHT_ANGLE = Math.PI / 2;
const CHICANE = Math.PI / 3;
/** Progression le long de la rue d'une chicane gauche-droite-droite-gauche de rayon 12. */
const CHICANE_ALONG = 41.569219381653056;
const STREET_SLOT = 110;
const STREET_BEFORE = 8;

/**
 * Rectangle aux coins arrondis. La chicane et l'épingle reviennent sur la même ligne,
 * donc la boucle se referme sur le départ de la longue droite.
 */
export function createTrack(): Track {
  const width = 6;
  const streetAfter = STREET_SLOT - STREET_BEFORE - CHICANE_ALONG;
  const steps: Array<{ kind: 'straight'; length: number } | { kind: 'arc'; radius: number; angle: number }> = [
    { kind: 'straight', length: 84 },
    { kind: 'arc', radius: 18, angle: RIGHT_ANGLE },
    { kind: 'straight', length: STREET_BEFORE },
    { kind: 'arc', radius: 12, angle: -CHICANE },
    { kind: 'arc', radius: 12, angle: CHICANE },
    { kind: 'arc', radius: 12, angle: CHICANE },
    { kind: 'arc', radius: 12, angle: -CHICANE },
    { kind: 'straight', length: streetAfter },
    { kind: 'arc', radius: 8, angle: RIGHT_ANGLE },
    { kind: 'straight', length: 84 },
    { kind: 'arc', radius: 18, angle: RIGHT_ANGLE },
    { kind: 'straight', length: 20 },
    { kind: 'arc', radius: 6, angle: Math.PI },
    { kind: 'arc', radius: 6, angle: Math.PI },
    { kind: 'straight', length: STREET_SLOT - 20 },
    { kind: 'arc', radius: 8, angle: RIGHT_ANGLE },
  ];

  const segments: TrackSegment[] = [];
  let cursor: Pose = { x: 0, z: 0, heading: 0 };
  for (const step of steps) {
    const segment =
      step.kind === 'straight' ? straightSegment(cursor, step.length) : arcSegment(cursor, step.radius, step.angle);
    segments.push(segment);
    cursor = poseOnSegment(segment, segment.length);
  }

  const street = segments.find(
    (segment) => segment.kind === 'straight' && segment.length > 40 && Math.sin(segment.start.heading) < -0.5,
  );
  if (!street) throw new Error('rue de créneau introuvable');
  const lot = layoutLot();
  const streetLayout = layoutStreet(street);

  return {
    width,
    segments,
    start: lot.spawn,
    parked: [...lot.cars, ...streetLayout.cars],
    zones: [lotZone(), alleyZone(), bandZone(street, width)],
    bays: streetLayout.bays,
  };
}

function shift(origin: Pose, along: number, lateral: number): Pose {
  return {
    x: origin.x + Math.sin(origin.heading) * along + -Math.cos(origin.heading) * lateral,
    z: origin.z + Math.cos(origin.heading) * along + Math.sin(origin.heading) * lateral,
    heading: origin.heading,
  };
}

const LOT_CENTER_X = 30;
const LOT_CENTER_Z = 0;
const LOT_HALF_X = 12;
const LOT_HALF_Z = 8;
const STALL_WIDTH = 2.5;
const STALL_DEPTH = 5.5;
const STALL_COUNT = 6;

function lotZone(): Obb {
  return { x: LOT_CENTER_X, z: LOT_CENTER_Z, heading: 0, halfLength: LOT_HALF_Z, halfWidth: LOT_HALF_X };
}

function alleyZone(): Obb {
  const lotWest = LOT_CENTER_X - LOT_HALF_X;
  return { x: lotWest / 2, z: LOT_CENTER_Z, heading: 0, halfLength: LOT_HALF_Z, halfWidth: lotWest / 2 };
}

function bandZone(street: TrackSegment, width: number): Obb {
  const center = shift(street.start, street.length / 2, width / 2 + 1.1);
  return { x: center.x, z: center.z, heading: street.start.heading, halfLength: street.length / 2, halfWidth: 1.1 };
}

/** Séparations des places en bataille, le long du bord est du parking. */
export function stallDividerMarks(): Obb[] {
  const lotEast = LOT_CENTER_X + LOT_HALF_X;
  const centerX = lotEast - STALL_DEPTH / 2;
  const firstZ = LOT_CENTER_Z - (STALL_COUNT * STALL_WIDTH) / 2;
  return Array.from({ length: STALL_COUNT + 1 }, (_, index) => ({
    x: centerX,
    z: firstZ + index * STALL_WIDTH,
    heading: Math.PI / 2,
    halfLength: STALL_DEPTH / 2,
    halfWidth: 0.06,
  }));
}

function layoutLot(): { spawn: Pose; cars: ParkedCar[] } {
  const rearOverhang = (DEFAULTS.vehicle.length - DEFAULTS.vehicle.wheelbase) / 2;
  const lotEast = LOT_CENTER_X + LOT_HALF_X;
  const rearX = lotEast - 0.25 - rearOverhang;
  const firstZ = LOT_CENTER_Z - (STALL_COUNT * STALL_WIDTH) / 2 + STALL_WIDTH / 2;
  const occupied = new Set([0, 2, 4]);
  const cars: ParkedCar[] = [];
  let spawn: Pose = { x: rearX, z: firstZ, heading: -Math.PI / 2 };
  for (let index = 0; index < STALL_COUNT; index += 1) {
    const pose = { x: rearX, z: firstZ + index * STALL_WIDTH, heading: -Math.PI / 2 };
    if (occupied.has(index)) cars.push(pose);
    if (index === 1) spawn = pose;
  }
  return { spawn, cars };
}

function layoutStreet(street: TrackSegment): { bays: ParkingBay[]; cars: ParkedCar[] } {
  const specs: Array<{ id: BayId; label: string; length: number }> = [
    { id: 'facile', label: 'Facile', length: 8.5 },
    { id: 'normale', label: 'Normale', length: 7 },
    { id: 'difficile', label: 'Difficile', length: 6.2 },
  ];
  const car = DEFAULTS.vehicle.length;
  const lateral = 4.1;
  let cursor = 6;
  const bays: ParkingBay[] = [];
  const cars: ParkedCar[] = [];
  const placeCar = () => {
    cars.push(shift(street.start, cursor + car / 2 - DEFAULTS.vehicle.wheelbase / 2, lateral));
    cursor += car;
  };
  placeCar();
  for (const spec of specs) {
    bays.push({ ...spec, pose: shift(street.start, cursor + spec.length / 2, lateral) });
    cursor += spec.length;
    placeCar();
  }
  return { bays, cars };
}

export const TRACK = createTrack();

export function trackLength(track: Track = TRACK): number {
  return track.segments.reduce((sum, segment) => sum + segment.length, 0);
}

export function poseAlong(track: Track, distance: number): Pose {
  let remaining = Math.max(distance, 0);
  for (const segment of track.segments) {
    if (remaining <= segment.length) return poseOnSegment(segment, remaining);
    remaining -= segment.length;
  }
  const last = track.segments[track.segments.length - 1];
  return last ? poseOnSegment(last, last.length) : { x: 0, z: 0, heading: 0 };
}

export function sampleCenterline(track: Track, step: number): Pose[] {
  const poses: Pose[] = [];
  const total = trackLength(track);
  const safeStep = Math.max(step, 0.25);
  for (let distance = 0; distance < total - 1e-6; distance += safeStep) {
    poses.push(poseAlong(track, distance));
  }
  return poses;
}

function distanceToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lengthSquared = abx * abx + abz * abz;
  const t =
    lengthSquared === 0
      ? 0
      : Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lengthSquared));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

function distanceToArc(px: number, pz: number, segment: TrackSegment): number {
  const end = poseOnSegment(segment, segment.length);
  const sign = segment.angle >= 0 ? 1 : -1;
  const rightX = -Math.cos(segment.start.heading);
  const rightZ = Math.sin(segment.start.heading);
  const cx = segment.start.x + segment.radius * rightX * sign;
  const cz = segment.start.z + segment.radius * rightZ * sign;
  const startAngle = Math.atan2(segment.start.z - cz, segment.start.x - cx);
  const pointAngle = Math.atan2(pz - cz, px - cx);
  const along = sign > 0 ? mod2pi(pointAngle - startAngle) : mod2pi(startAngle - pointAngle);
  if (along <= Math.abs(segment.angle) + 1e-6) {
    return Math.abs(Math.hypot(px - cx, pz - cz) - segment.radius);
  }
  return Math.min(
    Math.hypot(px - segment.start.x, pz - segment.start.z),
    Math.hypot(px - end.x, pz - end.z),
  );
}

export function distanceToCenterline(x: number, z: number, track: Track = TRACK): number {
  let best = Infinity;
  for (const segment of track.segments) {
    const end = poseOnSegment(segment, segment.length);
    const distance =
      segment.kind === 'straight'
        ? distanceToSegment(x, z, segment.start.x, segment.start.z, end.x, end.z)
        : distanceToArc(x, z, segment);
    if (distance < best) best = distance;
  }
  return best;
}

export function isOnTrack(x: number, z: number, track: Track = TRACK): boolean {
  if (distanceToCenterline(x, z, track) <= track.width / 2 + 1e-6) return true;
  return track.zones.some((zone) => pointInObb({ x, z }, zone));
}
