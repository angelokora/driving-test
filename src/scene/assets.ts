import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fitCarModel, SEDAN_MEASURES, type CarFit, type ModelMeasures } from './carModel';

const ROOT = 'assets';

/** Joint la base Vite (`/` ou `/driving-test/`) et un chemin public, sans double barre. */
export function assetUrl(path: string, base: string = import.meta.env.BASE_URL): string {
  const prefix = base.endsWith('/') ? base.slice(0, -1) : base;
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${prefix}${suffix}`;
}

export const TARGET_HEIGHT = 1.45;
export const TARGET_WHEEL_RADIUS = 0.33;

/** Mesures lues sur les glTF (bornes des maillages et translations des roues). */
export const PARKED_MEASURES: Record<string, ModelMeasures> = {
  suv: { frontZ: 0.76, rearZ: -0.56, bodyWidth: 1.5, bodyLength: 2.55, bodyHeight: 1.1, wheelRadius: 0.3 },
  van: { frontZ: 0.76, rearZ: -0.76, bodyWidth: 1.5, bodyLength: 2.75, bodyHeight: 1.2, wheelRadius: 0.3 },
  taxi: { frontZ: 0.76, rearZ: -0.76, bodyWidth: 1.5, bodyLength: 2.7, bodyHeight: 1.1, wheelRadius: 0.3 },
  hatchback: { frontZ: 0.81, rearZ: -0.81, bodyWidth: 1.5, bodyLength: 2.8, bodyHeight: 1.05, wheelRadius: 0.3 },
};

export interface TrackTextureSet {
  asphalt: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  grass: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
}

export interface DrivingAssets {
  sedan: THREE.Object3D;
  sedanFit: CarFit;
  parked: { name: string; model: THREE.Object3D; fit: CarFit }[];
  textures: TrackTextureSet;
}

function configureTexture(
  texture: THREE.Texture,
  colorSpace: THREE.ColorSpace,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.Texture {
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = anisotropy;
  return texture;
}

function loadTexture(
  url: string,
  colorSpace: THREE.ColorSpace,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(
      url,
      (texture) => resolve(configureTexture(texture, colorSpace, repeatX, repeatY, anisotropy)),
      undefined,
      () => reject(new Error(`texture introuvable : ${url}`)),
    );
  });
}

function loadModel(url: string): Promise<THREE.Object3D> {
  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.load(url, (gltf) => resolve(gltf.scene), undefined, () => reject(new Error(`modèle introuvable : ${url}`)));
  });
}

function fitOf(measures: ModelMeasures): CarFit {
  return fitCarModel(measures, {
    wheelbase: 2.5,
    width: 1.75,
    height: TARGET_HEIGHT,
    wheelRadius: TARGET_WHEEL_RADIUS,
    wheelLateral: 0.75,
  });
}

export async function loadDrivingAssets(maxAnisotropy: number): Promise<DrivingAssets> {
  const anisotropy = Math.max(maxAnisotropy, 1);
  const [sedan, suv, van, taxi, hatchback, asphaltColor, asphaltNormal, asphaltRough, grassColor, grassNormal, grassRough] =
    await Promise.all([
      loadModel(assetUrl(`${ROOT}/models/car-kit/sedan.glb`)),
      loadModel(assetUrl(`${ROOT}/models/car-kit/suv.glb`)),
      loadModel(assetUrl(`${ROOT}/models/car-kit/van.glb`)),
      loadModel(assetUrl(`${ROOT}/models/car-kit/taxi.glb`)),
      loadModel(assetUrl(`${ROOT}/models/car-kit/hatchback-sports.glb`)),
      loadTexture(assetUrl(`${ROOT}/textures/asphalt/asphalt031_Color.jpg`), THREE.SRGBColorSpace, 1, 1, anisotropy),
      loadTexture(assetUrl(`${ROOT}/textures/asphalt/asphalt031_NormalGL.jpg`), THREE.NoColorSpace, 1, 1, anisotropy),
      loadTexture(assetUrl(`${ROOT}/textures/asphalt/asphalt031_Roughness.jpg`), THREE.NoColorSpace, 1, 1, anisotropy),
      loadTexture(assetUrl(`${ROOT}/textures/grass/grass004_Color.jpg`), THREE.SRGBColorSpace, 100, 100, anisotropy),
      loadTexture(assetUrl(`${ROOT}/textures/grass/grass004_NormalGL.jpg`), THREE.NoColorSpace, 100, 100, anisotropy),
      loadTexture(assetUrl(`${ROOT}/textures/grass/grass004_Roughness.jpg`), THREE.NoColorSpace, 100, 100, anisotropy),
    ]);
  return {
    sedan,
    sedanFit: fitOf(SEDAN_MEASURES),
    parked: [
      { name: 'suv', model: suv, fit: fitOf(PARKED_MEASURES.suv!) },
      { name: 'van', model: van, fit: fitOf(PARKED_MEASURES.van!) },
      { name: 'taxi', model: taxi, fit: fitOf(PARKED_MEASURES.taxi!) },
      { name: 'hatchback-sports', model: hatchback, fit: fitOf(PARKED_MEASURES.hatchback!) },
    ],
    textures: {
      asphalt: { map: asphaltColor, normalMap: asphaltNormal, roughnessMap: asphaltRough },
      grass: { map: grassColor, normalMap: grassNormal, roughnessMap: grassRough },
    },
  };
}
