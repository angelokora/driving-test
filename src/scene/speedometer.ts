/** 0 km/h en bas à gauche, 60 km/h en bas à droite, balayage de 240°. */
const START = (-120 * Math.PI) / 180;
const SWEEP = (240 * Math.PI) / 180;
export const SPEEDO_MAX_KMH = 60;

/** Angle de l’aiguille autour de Z, en radians. Au-delà de 60 km/h, l’aiguille reste en butée. */
export function speedometerAngle(speedMps: number): number {
  const kmh = Math.max(0, speedMps) * 3.6;
  const ratio = Math.min(kmh / SPEEDO_MAX_KMH, 1);
  return START + SWEEP * ratio;
}
