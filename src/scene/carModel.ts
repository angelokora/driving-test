/**
 * Mise à l'échelle d'un modèle de voiture vers la simulation.
 * Les roues de la simulation restent la référence : le modèle s'y adapte.
 * Pas de Three.js.
 */

export interface ModelMeasures {
  /** Z du centre des roues avant, dans le repère du modèle. */
  frontZ: number;
  /** Z du centre des roues arrière. */
  rearZ: number;
  bodyWidth: number;
  bodyLength: number;
  bodyHeight: number;
  wheelRadius: number;
}

export interface FitTarget {
  wheelbase: number;
  width: number;
  /** Hauteur de caisse visée. */
  height: number;
  wheelRadius: number;
  /** Demi-voie. Positif = gauche. */
  wheelLateral: number;
}

export interface WheelPlacement {
  x: number;
  y: number;
  z: number;
}

export interface CarFit {
  bodyScale: { x: number; y: number; z: number };
  /** Échelle uniforme : les roues restent rondes. */
  wheelScale: number;
  /**
   * Décalage Z du châssis (après mise à l'échelle) pour que l'essieu arrière
   * du modèle tombe sur l'origine de la simulation.
   */
  shiftZ: number;
  wheels: {
    frontLeft: WheelPlacement;
    frontRight: WheelPlacement;
    rearLeft: WheelPlacement;
    rearRight: WheelPlacement;
  };
  /** Longueur de caisse après étirement, en mètres. */
  length: number;
}

/** Sedan Kenney, mesuré sur les bornes du glTF (caisse 1,5 × 2,55, empattement 1,32). */
export const SEDAN_MEASURES: ModelMeasures = {
  frontZ: 0.66,
  rearZ: -0.66,
  bodyWidth: 1.5,
  bodyLength: 2.55,
  bodyHeight: 1.15,
  wheelRadius: 0.3,
};

export function fitCarModel(measures: ModelMeasures, target: FitTarget): CarFit {
  const modelWheelbase = measures.frontZ - measures.rearZ;
  const scaleZ = target.wheelbase / modelWheelbase;
  const hubY = target.wheelRadius;
  const lateral = target.wheelLateral;
  return {
    bodyScale: {
      x: target.width / measures.bodyWidth,
      y: target.height / measures.bodyHeight,
      z: scaleZ,
    },
    wheelScale: target.wheelRadius / measures.wheelRadius,
    shiftZ: -measures.rearZ * scaleZ,
    wheels: {
      frontLeft: { x: lateral, y: hubY, z: target.wheelbase },
      frontRight: { x: -lateral, y: hubY, z: target.wheelbase },
      rearLeft: { x: lateral, y: hubY, z: 0 },
      rearRight: { x: -lateral, y: hubY, z: 0 },
    },
    length: measures.bodyLength * scaleZ,
  };
}
