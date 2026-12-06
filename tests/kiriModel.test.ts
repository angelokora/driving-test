import { describe, expect, it } from 'vitest';
import {
  alignWheels,
  alignmentColumns,
  disableVertexColors,
  isKiriBody,
  isKiriGlass,
  KIRI_TEXTURE_FILES,
  MISSING_TEXTURE_URL,
  paintsBodyWhite,
  placeWheel,
  redirectTextureUrl,
  steeringSpin,
  wheelRadiusOf,
  type Vec3,
  type WheelAlign,
  type WheelCenters,
} from '../src/scene/kiriModel';

function rotY90(point: Vec3): Vec3 {
  return { x: point.z, y: point.y, z: -point.x };
}

function scale(point: Vec3, factor: number): Vec3 {
  return { x: point.x * factor, y: point.y * factor, z: point.z * factor };
}

/** Voiture canonique, puis tournée de 90° et agrandie 100 fois. */
function scrambled(): { centers: WheelCenters; radius: number } {
  const canonical: WheelCenters = {
    frontLeft: { x: 0.75, y: 0.3, z: 2.5 },
    frontRight: { x: -0.75, y: 0.3, z: 2.5 },
    rearLeft: { x: 0.75, y: 0.3, z: 0 },
    rearRight: { x: -0.75, y: 0.3, z: 0 },
  };
  const centers = {
    frontLeft: scale(rotY90(canonical.frontLeft), 100),
    frontRight: scale(rotY90(canonical.frontRight), 100),
    rearLeft: scale(rotY90(canonical.rearLeft), 100),
    rearRight: scale(rotY90(canonical.rearRight), 100),
  };
  return { centers, radius: 0.3 * 100 };
}

function applyColumns(point: Vec3, align: WheelAlign): Vec3 {
  const [columnX, columnY, columnZ] = alignmentColumns(align);
  const factor = align.scale;
  const rotated = {
    x: (columnX.x * point.x + columnY.x * point.y + columnZ.x * point.z) * factor,
    y: (columnX.y * point.x + columnY.y * point.y + columnZ.y * point.z) * factor,
    z: (columnX.z * point.x + columnY.z * point.y + columnZ.z * point.z) * factor,
  };
  const origin = {
    x: (columnX.x * align.origin.x + columnY.x * align.origin.y + columnZ.x * align.origin.z) * factor,
    y: (columnX.y * align.origin.x + columnY.y * align.origin.y + columnZ.y * align.origin.z) * factor,
    z: (columnX.z * align.origin.x + columnY.z * align.origin.y + columnZ.z * align.origin.z) * factor,
  };
  return {
    x: rotated.x - origin.x,
    y: rotated.y - origin.y + align.wheelRadius,
    z: rotated.z - origin.z,
  };
}

/** Centres lus sur le FBX, avant toute rotation. */
const MEASURED: WheelCenters = {
  frontLeft: { x: 1.3232, y: 0.2858, z: -0.7108 },
  frontRight: { x: 1.3232, y: 0.2858, z: 0.7108 },
  rearLeft: { x: -1.1357, y: 0.2858, z: -0.7108 },
  rearRight: { x: -1.1357, y: 0.2858, z: 0.7108 },
};

describe('alignement des roues Kiri', () => {
  it('retrouve la voiture après une rotation de 90° et une échelle 100', () => {
    const { centers, radius } = scrambled();
    const align = alignWheels(centers, radius);
    expect(align.scale).toBeCloseTo(0.01, 6);
    const frontLeft = placeWheel(centers.frontLeft, align);
    const frontRight = placeWheel(centers.frontRight, align);
    const rearLeft = placeWheel(centers.rearLeft, align);
    const rearRight = placeWheel(centers.rearRight, align);
    expect(frontLeft.z).toBeCloseTo(2.5, 5);
    expect(frontRight.z).toBeCloseTo(2.5, 5);
    expect(rearLeft.z).toBeCloseTo(0, 5);
    expect(rearRight.z).toBeCloseTo(0, 5);
    expect(frontLeft.x).toBeCloseTo(0.75, 5);
    expect(frontRight.x).toBeCloseTo(-0.75, 5);
    expect(rearLeft.x).toBeGreaterThan(0);
    expect(rearRight.x).toBeLessThan(0);
    for (const wheel of [frontLeft, frontRight, rearLeft, rearRight]) {
      expect(wheel.y).toBeCloseTo(0.3, 5);
    }
    expect(applyColumns(centers.frontLeft, align).x).toBeCloseTo(frontLeft.x, 6);
    expect(applyColumns(centers.rearRight, align).z).toBeCloseTo(rearRight.z, 6);
  });

  it('pose les roues mesurées sur l’essieu, sans dépendre de l’axe du fichier', () => {
    const align = alignWheels(MEASURED, 0.28575);
    const frontLeft = placeWheel(MEASURED.frontLeft, align);
    const frontRight = placeWheel(MEASURED.frontRight, align);
    const rearLeft = placeWheel(MEASURED.rearLeft, align);
    expect(frontLeft.z).toBeCloseTo(2.5, 3);
    expect(frontRight.z).toBeCloseTo(2.5, 3);
    expect(rearLeft.z).toBeCloseTo(0, 3);
    expect(frontLeft.x).toBeGreaterThan(0.7);
    expect(frontRight.x).toBeLessThan(-0.7);
    expect(frontLeft.y).toBeCloseTo(align.wheelRadius, 5);
    expect(rearLeft.y).toBeCloseTo(align.wheelRadius, 5);
    expect(align.wheelRadius).toBeGreaterThan(0.28);
    expect(align.wheelRadius).toBeLessThan(0.31);
  });

  it('prend le rayon sur la grande arête, pas sur l’épaisseur', () => {
    expect(wheelRadiusOf({ x: 0.57, y: 0.57, z: 0.19 })).toBeCloseTo(0.285);
  });

  it('tourne le volant dans le sens horaire autour de la colonne', () => {
    const align = alignWheels(MEASURED, 0.28575);
    const modelSize = { x: 0.1876, y: 0.2929, z: 0.3331 };
    const [columnX, columnY, columnZ] = alignmentColumns(align);
    const project = (edge: Vec3) => ({
      x: columnX.x * edge.x + columnY.x * edge.y + columnZ.x * edge.z,
      y: columnX.y * edge.x + columnY.y * edge.y + columnZ.y * edge.z,
      z: columnX.z * edge.x + columnY.z * edge.y + columnZ.z * edge.z,
    });
    const alongX = project({ x: modelSize.x, y: 0, z: 0 });
    const alongY = project({ x: 0, y: modelSize.y, z: 0 });
    const alongZ = project({ x: 0, y: 0, z: modelSize.z });
    const carSize = {
      x: Math.abs(alongX.x) + Math.abs(alongY.x) + Math.abs(alongZ.x),
      y: Math.abs(alongX.y) + Math.abs(alongY.y) + Math.abs(alongZ.y),
      z: Math.abs(alongX.z) + Math.abs(alongY.z) + Math.abs(alongZ.z),
    };
    const spin = steeringSpin(carSize);
    expect(spin.axis).toBe('z');
    const angle = 0.2 * spin.sign;
    const topX = -Math.sin(angle);
    expect(topX).toBeLessThan(0);
    expect(isKiriBody('kiri86_Body')).toBe(true);
    expect(isKiriBody('kiri86_Wheel_FL')).toBe(false);
    expect(isKiriGlass('kiri86_Windshield')).toBe(true);
    expect(isKiriGlass('kiri86_Headlights_Glass')).toBe(false);
  });

  it('redirige une texture .png vers le .jpg présent, et n’envoie pas les absentes sur le réseau', () => {
    const png = '/assets/models/kiri86/Generic_bodymat_dif.png';
    expect(redirectTextureUrl(png, KIRI_TEXTURE_FILES)).toBe('/assets/models/kiri86/Generic_bodymat_dif.jpg');
    const jpg = '/assets/models/kiri86/Generic_bodymat_dif.jpg';
    expect(redirectTextureUrl(jpg, KIRI_TEXTURE_FILES)).toBe(jpg);
    const missing = '/assets/models/kiri86/Reflections_1_ENV.jpg';
    expect(redirectTextureUrl(missing, KIRI_TEXTURE_FILES)).toBe(MISSING_TEXTURE_URL);
    expect(MISSING_TEXTURE_URL.startsWith('data:')).toBe(true);
    const model = '/assets/models/kiri86/kiri86.fbx';
    expect(redirectTextureUrl(model, KIRI_TEXTURE_FILES)).toBe(model);
  });

  it('désactive les couleurs de sommets de chaque matériau', () => {
    const shared = { vertexColors: true, needsUpdate: false };
    const glass = { vertexColors: true, needsUpdate: false };
    const result = disableVertexColors([shared, shared, glass]);
    expect(result).toHaveLength(3);
    expect(shared).toEqual({ vertexColors: false, needsUpdate: true });
    expect(glass).toEqual({ vertexColors: false, needsUpdate: true });
  });

  it('blanchit la carrosserie peinte, pas les vitres, les pneus ni l’intérieur', () => {
    expect(paintsBodyWhite('kiri86_Body', 'Generic_bodymat_dif.jpg')).toBe(true);
    expect(paintsBodyWhite('kiri86_Hood', '/assets/models/kiri86/Generic_bodymat_dif.png')).toBe(true);
    expect(paintsBodyWhite('kiri86_Bumper_front', 'Generic_bodymat_dif.jpg')).toBe(true);
    expect(paintsBodyWhite('kiri86_Wheel_FL', 'Generic_bodymat_dif.jpg')).toBe(false);
    expect(paintsBodyWhite('kiri86_Wheel_FR', 'RB1c_Tire_1k_Dif.jpg')).toBe(false);
    expect(paintsBodyWhite('kiri86_Windshield', 'Generic_bodymat_dif.jpg')).toBe(false);
    expect(paintsBodyWhite('kiri86_Glass_Driver', 'UCB_Lights_and_Glass_Dif.jpg')).toBe(false);
    expect(paintsBodyWhite('kiri86_Interior', 'Generic_bodymat_dif.jpg')).toBe(false);
    expect(paintsBodyWhite('kiri86_Interior', 'UCB_BOTTOM_GT_Dif.png')).toBe(false);
    expect(paintsBodyWhite('kiri86_Body', 'RB1c_Tire_1k_Dif.jpg')).toBe(false);
    expect(paintsBodyWhite('kiri86_Body_Badges', 'Carbadges_misc_U_dif.png')).toBe(false);
  });
});
