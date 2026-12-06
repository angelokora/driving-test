/**
 * Alignement de la Kiri 86 à partir des centres de roues.
 * Pas de Three.js : l'orientation et l'échelle ne sont pas supposées.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface WheelCenters {
  frontLeft: Vec3;
  frontRight: Vec3;
  rearLeft: Vec3;
  rearRight: Vec3;
}

export interface WheelAlign {
  /** Avant du modèle, unitaire, en coordonnées modèle. */
  forward: Vec3;
  /** Gauche du modèle (+X voiture), unitaire. */
  left: Vec3;
  /** Haut du modèle, unitaire. Repère direct. */
  up: Vec3;
  /** Milieu de l'essieu arrière, en coordonnées modèle. */
  origin: Vec3;
  scale: number;
  /** Rayon après échelle : hauteur du centre de roue au-dessus du sol. */
  wheelRadius: number;
  wheelbase: number;
}

export type SpinAxis = 'x' | 'y' | 'z';

const BODY_PANELS = new Set([
  'kiri86_Body',
  'kiri86_Hood',
  'kiri86_Bumper_front',
  'kiri86_Bumper_Front_Inner',
  'kiri86_Bumper_rear',
  'kiri86_bumper_rear_inner',
  'kiri86_Trunk_door',
  'kiri86_Trunk_door_inner',
  'kiri86_Bottom',
  'kiri86_Body_Badges',
]);

const GLASS_PANES = new Set([
  'kiri86_Windshield',
  'kiri86_Rear_window',
  'kiri86_Glass_Driver',
  'kiri86_Glass_Passenger',
  'kiri86_Body_Glass',
]);

export function isKiriBody(name: string): boolean {
  return BODY_PANELS.has(name);
}

export function isKiriGlass(name: string): boolean {
  return GLASS_PANES.has(name);
}

export interface VertexColorMaterial {
  vertexColors: boolean;
  needsUpdate: boolean;
}

/**
 * Le FBX active les couleurs de sommets sur un matériau partagé.
 * Les meshes sans attribut `color` sont alors lus en noir.
 */
export function disableVertexColors<T extends VertexColorMaterial>(materials: readonly T[]): T[] {
  for (const material of materials) {
    material.vertexColors = false;
    material.needsUpdate = true;
  }
  return [...materials];
}

/** Peinture de caisse. Le FBX la multiplie par une DiffuseColor très sombre. */
export const BODY_PAINT_TEXTURE = 'Generic_bodymat_dif';

/**
 * Vrai seulement pour une pièce de carrosserie dont la texture diffuse est la peinture.
 * Vitres, pneus et intérieur restent à leur couleur d'origine.
 */
export function paintsBodyWhite(meshName: string, textureName: string | null | undefined): boolean {
  if (!textureName || !isKiriBody(meshName)) return false;
  return stemOf(fileName(textureName)) === stemOf(BODY_PAINT_TEXTURE);
}

/** Demi plus grande arête : le pneu est rond, l'épaisseur est la petite arête. */
export function wheelRadiusOf(size: Vec3): number {
  return Math.max(Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)) / 2;
}

function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function mul(a: Vec3, scale: number): Vec3 {
  return { x: a.x * scale, y: a.y * scale, z: a.z * scale };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

function normalize(a: Vec3): Vec3 {
  const length = Math.hypot(a.x, a.y, a.z);
  if (length === 0) return { x: 0, y: 0, z: 0 };
  return mul(a, 1 / length);
}

function mid(a: Vec3, b: Vec3): Vec3 {
  return mul(add(a, b), 0.5);
}

/**
 * Rotation, échelle uniforme et translation.
 * L'avant va sur +Z, la gauche sur +X, l'empattement sur `targetWheelbase`.
 * Le milieu de l'essieu arrière est à l'origine, les centres de roue à `y = rayon`.
 */
export function alignWheels(centers: WheelCenters, modelWheelRadius: number, targetWheelbase = 2.5): WheelAlign {
  const frontMid = mid(centers.frontLeft, centers.frontRight);
  const rearMid = mid(centers.rearLeft, centers.rearRight);
  const forward = normalize(sub(frontMid, rearMid));
  const across = sub(centers.frontLeft, centers.frontRight);
  const left = normalize(sub(across, mul(forward, dot(across, forward))));
  const up = normalize(cross(forward, left));
  const wheelbase = Math.hypot(frontMid.x - rearMid.x, frontMid.y - rearMid.y, frontMid.z - rearMid.z);
  const scale = targetWheelbase / wheelbase;
  return {
    forward,
    left,
    up,
    origin: rearMid,
    scale,
    wheelRadius: modelWheelRadius * scale,
    wheelbase: targetWheelbase,
  };
}

/** Centre de roue modèle, exprimé dans le repère voiture. */
export function placeWheel(point: Vec3, align: WheelAlign): Vec3 {
  const delta = sub(point, align.origin);
  return {
    x: dot(delta, align.left) * align.scale,
    y: dot(delta, align.up) * align.scale + align.wheelRadius,
    z: dot(delta, align.forward) * align.scale,
  };
}

/**
 * Colonnes de la rotation modèle → voiture, avant échelle.
 * `makeBasis(colonnes)` puis une échelle uniforme reproduisent `placeWheel`.
 */
export function alignmentColumns(align: WheelAlign): [Vec3, Vec3, Vec3] {
  return [
    { x: align.left.x, y: align.up.x, z: align.forward.x },
    { x: align.left.y, y: align.up.y, z: align.forward.y },
    { x: align.left.z, y: align.up.z, z: align.forward.z },
  ];
}

/**
 * Axe de la colonne : la plus petite arête de la boîte, dans le repère voiture.
 * Signe +1 : autour de +Z, le haut du volant part vers −X (la droite, sens horaire pour le conducteur).
 */
export function steeringSpin(size: Vec3): { axis: SpinAxis; sign: number } {
  let axis: SpinAxis = 'z';
  let extent = Math.abs(size.z);
  if (Math.abs(size.x) < extent) {
    axis = 'x';
    extent = Math.abs(size.x);
  }
  if (Math.abs(size.y) < extent) {
    axis = 'y';
  }
  return { axis, sign: 1 };
}

/** Textures présentes à côté du FBX. Le chargeur demande parfois une autre extension. */
export const KIRI_TEXTURE_FILES = [
  'Carbadges_misc_U_dif.png',
  'Generic_bodymat_dif.jpg',
  'Numberplates_Misk_U_Dif.png',
  'Numberplates_Misk_U_Height.png',
  'RB1c_Tire_1k_Dif.jpg',
  'RB1c_Tire_1k_Height.jpg',
  'UCB_BOTTOM_GT_Dif.png',
  'UCB_BOTTOM_GT_NRM.png',
  'UCB_BOTTOM_GT_Spec.png',
  'UCB_Lights_and_Glass_Dif.jpg',
] as const;

/** Pixel transparent : une texture absente ne part pas sur le réseau. */
export const MISSING_TEXTURE_URL =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp']);

function fileName(url: string): string {
  const clean = url.split(/[?#]/)[0] ?? url;
  const slash = Math.max(clean.lastIndexOf('/'), clean.lastIndexOf('\\'));
  return clean.slice(slash + 1);
}

function stemOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return (dot <= 0 ? name : name.slice(0, dot)).toLowerCase();
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot <= 0 ? '' : name.slice(dot + 1).toLowerCase();
}

/**
 * Même nom de base, extension du fichier présent.
 * Une image sans correspondance devient un pixel vide, pour éviter une 404.
 * Les autres URL (le FBX, par exemple) restent inchangées.
 */
export function redirectTextureUrl(url: string, available: readonly string[]): string {
  if (url.startsWith('data:')) return url;
  const file = fileName(url);
  if (available.includes(file)) return url;
  const stem = stemOf(file);
  const match = available.find((name) => stemOf(name) === stem);
  if (match) {
    const index = url.lastIndexOf(file);
    return index < 0 ? url : url.slice(0, index) + match + url.slice(index + file.length);
  }
  if (IMAGE_EXTENSIONS.has(extensionOf(file))) return MISSING_TEXTURE_URL;
  return url;
}
