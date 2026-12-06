/**
 * Véhicule cinématique (modèle bicyclette).
 * Position : milieu de l'essieu arrière. Vitesse négative = marche arrière.
 * Le véhicule reçoit `roadWheelAngle` (radians, positif = droite) et ne connaît pas le volant.
 */

export interface VehicleSettings {
  wheelbase: number;
  maxForwardKmh: number;
  maxReverseKmh: number;
  acceleration: number;
  braking: number;
  naturalDeceleration: number;
  reverseHoldMs: number;
}

export interface VehicleInput {
  throttle: boolean;
  brake: boolean;
  roadWheelAngle: number;
}

export interface VehicleState {
  x: number;
  z: number;
  /** Radians. 0 = vers +Z. Diminue quand la voiture tourne à droite en marche avant. */
  heading: number;
  /** m/s. Négatif en marche arrière. */
  speed: number;
  gear: 'forward' | 'reverse';
  /** Temps passé à l'arrêt en tenant la pédale qui change de sens, en millisecondes. */
  holdMs: number;
}

export interface VehiclePose {
  x: number;
  z: number;
  heading: number;
}

export function createVehicleState(): VehicleState {
  return { x: 0, z: 0, heading: 0, speed: 0, gear: 'forward', holdMs: 0 };
}

export function resetVehicle(pose: VehiclePose = { x: 0, z: 0, heading: 0 }): VehicleState {
  return { ...createVehicleState(), x: pose.x, z: pose.z, heading: pose.heading };
}

/** Point du châssis. `lateral` positif = gauche de la voiture (+X local), `forward` vers l'avant. */
export function bodyPoint(pose: VehiclePose, lateral: number, forward: number): { x: number; z: number } {
  return {
    x: pose.x + lateral * Math.cos(pose.heading) + forward * Math.sin(pose.heading),
    z: pose.z - lateral * Math.sin(pose.heading) + forward * Math.cos(pose.heading),
  };
}

export function integrateBicycle(
  state: VehicleState,
  roadWheelAngle: number,
  dt: number,
  wheelbase: number,
): VehicleState {
  const { speed, heading } = state;
  return {
    ...state,
    x: state.x + speed * Math.sin(heading) * dt,
    z: state.z + speed * Math.cos(heading) * dt,
    heading: heading - (speed / wheelbase) * Math.tan(roadWheelAngle) * dt,
  };
}

function kmhToMps(kmh: number): number {
  return kmh / 3.6;
}

export function stepVehicle(
  state: VehicleState,
  input: VehicleInput,
  dt: number,
  settings: VehicleSettings,
): VehicleState {
  const maxForward = kmhToMps(settings.maxForwardKmh);
  const maxReverse = kmhToMps(settings.maxReverseKmh);
  let { speed, gear, holdMs } = state;
  const stopped = Math.abs(speed) <= 1e-8;

  if (stopped) {
    speed = 0;
    if (gear === 'forward' && input.brake && !input.throttle) {
      holdMs += dt * 1000;
      if (holdMs > settings.reverseHoldMs) {
        const extra = (holdMs - settings.reverseHoldMs) / 1000;
        gear = 'reverse';
        holdMs = 0;
        speed = -Math.min(maxReverse, settings.acceleration * extra);
      }
    } else if (gear === 'reverse' && input.throttle && !input.brake) {
      holdMs += dt * 1000;
      if (holdMs > settings.reverseHoldMs) {
        const extra = (holdMs - settings.reverseHoldMs) / 1000;
        gear = 'forward';
        holdMs = 0;
        speed = Math.min(maxForward, settings.acceleration * extra);
      }
    } else if (gear === 'forward' && input.throttle && !input.brake) {
      holdMs = 0;
      speed = Math.min(maxForward, settings.acceleration * dt);
    } else if (gear === 'reverse' && input.brake && !input.throttle) {
      holdMs = 0;
      speed = -Math.min(maxReverse, settings.acceleration * dt);
    } else {
      holdMs = 0;
    }
  } else if (speed > 0) {
    holdMs = 0;
    if (input.brake) {
      speed = Math.max(0, speed - settings.braking * dt);
    } else if (input.throttle) {
      speed = Math.min(maxForward, speed + settings.acceleration * dt);
    } else {
      speed = Math.max(0, speed - settings.naturalDeceleration * dt);
    }
  } else if (input.throttle) {
    holdMs = 0;
    speed = Math.min(0, speed + settings.braking * dt);
  } else if (input.brake) {
    holdMs = 0;
    speed = Math.max(-maxReverse, speed - settings.acceleration * dt);
  } else {
    holdMs = 0;
    speed = Math.min(0, speed + settings.naturalDeceleration * dt);
  }

  return integrateBicycle({ ...state, speed, gear, holdMs }, input.roadWheelAngle, dt, settings.wheelbase);
}
