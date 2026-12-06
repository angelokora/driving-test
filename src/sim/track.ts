import { DEFAULTS } from '../config/defaults';

/**
 * Circuit en boucle, décrit par des données. Pas de Three.js, pas de DOM.
 * Deux droites d'environ 60 m, un virage large (rayon 18 m) et un virage serré
 * (rayon 6 m, proche du rayon de braquage). Positif = droite.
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

export interface ParkingMark {
  /** Distance du milieu de l'essieu arrière de la voiture du fond, le long de la première droite. */
  rearAlong: number;
  /** Même mesure pour la voiture de devant. L'intervalle libre fait `gap` mètres. */
  frontAlong: number;
  /** Décalage vers la droite de la ligne médiane. */
  lateral: number;
  gap: number;
}

export interface Track {
  width: number;
  segments: TrackSegment[];
  start: Pose;
  parked: ParkedCar[];
  parking: ParkingMark;
}

const TWO_PI = Math.PI * 2;

function headingOf(dx: number, dz: number): number {
  return Math.atan2(dx, dz);
}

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
  return { kind: 'arc', length: radius * angle, radius, angle, start };
}

function poseOnSegment(segment: TrackSegment, distance: number): Pose {
  if (segment.kind === 'straight') return advanceStraight(segment.start, distance);
  return advanceArc(segment.start, segment.radius, distance / segment.radius);
}

/**
 * Boucle fermée par les tangentes externes de deux cercles.
 * Le grand cercle (rayon 18) et le petit (rayon 6) sont distants de 60 m.
 */
export function createTrack(): Track {
  const wideRadius = 18;
  const tightRadius = 6;
  const centerDistance = 60;
  const width = 6;
  const uz = (wideRadius - tightRadius) / centerDistance;
  const ux = Math.sqrt(1 - uz * uz);
  const wideCenter = { x: 0, z: 0 };
  const tightCenter = { x: 0, z: centerDistance };

  const wideNear = { x: wideCenter.x + wideRadius * ux, z: wideCenter.z + wideRadius * uz };
  const tightNear = { x: tightCenter.x + tightRadius * ux, z: tightCenter.z + tightRadius * uz };
  const wideFar = { x: wideCenter.x - wideRadius * ux, z: wideCenter.z + wideRadius * uz };
  const tightFar = { x: tightCenter.x - tightRadius * ux, z: tightCenter.z + tightRadius * uz };

  const angleOf = (point: { x: number; z: number }, center: { x: number; z: number }) =>
    Math.atan2(point.z - center.z, point.x - center.x);
  const tightSweep = mod2pi(angleOf(tightFar, tightCenter) - angleOf(tightNear, tightCenter));
  const wideSweep = mod2pi(angleOf(wideNear, wideCenter) - angleOf(wideFar, wideCenter));

  const start: Pose = {
    x: wideNear.x,
    z: wideNear.z,
    heading: headingOf(tightNear.x - wideNear.x, tightNear.z - wideNear.z),
  };
  const straightLength = Math.hypot(tightNear.x - wideNear.x, tightNear.z - wideNear.z);
  const firstStraight = straightSegment(start, straightLength);
  const afterFirst = poseOnSegment(firstStraight, firstStraight.length);
  const tight = arcSegment(afterFirst, tightRadius, tightSweep);
  const afterTight = poseOnSegment(tight, tight.length);
  const secondStraight = straightSegment(afterTight, straightLength);
  const afterSecond = poseOnSegment(secondStraight, secondStraight.length);
  const wide = arcSegment(afterSecond, wideRadius, wideSweep);

  const rightX = -Math.cos(start.heading);
  const rightZ = Math.sin(start.heading);
  const parking: ParkingMark = {
    rearAlong: 16,
    frontAlong: 16 + 7 + DEFAULTS.vehicle.length,
    lateral: width / 2 + 1.5,
    gap: 7,
  };
  const parked = [parking.rearAlong, parking.frontAlong].map((distance) => {
    const along = advanceStraight(start, distance);
    return {
      x: along.x + rightX * parking.lateral,
      z: along.z + rightZ * parking.lateral,
      heading: along.heading,
    };
  });

  return {
    width,
    segments: [firstStraight, tight, secondStraight, wide],
    start,
    parked,
    parking,
  };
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
  const rightX = -Math.cos(segment.start.heading);
  const rightZ = Math.sin(segment.start.heading);
  const cx = segment.start.x + segment.radius * rightX;
  const cz = segment.start.z + segment.radius * rightZ;
  const startAngle = Math.atan2(segment.start.z - cz, segment.start.x - cx);
  const pointAngle = Math.atan2(pz - cz, px - cx);
  const along = mod2pi(pointAngle - startAngle);
  if (along <= segment.angle + 1e-6) {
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
  return distanceToCenterline(x, z, track) <= track.width / 2 + 1e-6;
}
