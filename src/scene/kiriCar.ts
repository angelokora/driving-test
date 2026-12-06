import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { addFrontWheelArrow, claimMaterials, type CarRig } from './car';
import {
  alignWheels,
  alignmentColumns,
  disableVertexColors,
  isKiriBody,
  isKiriGlass,
  KIRI_TEXTURE_FILES,
  paintsBodyWhite,
  redirectTextureUrl,
  steeringSpin,
  wheelRadiusOf,
  type Vec3,
  type WheelAlign,
} from './kiriModel';
import { markPlayerOnly } from './playerLayer';
import { assetUrl } from './assets';

export const GLASS_OPACITY = 0.25;
/** Appoint chaud, assez fort pour lire le volant sans éclairer la route. */
export const CABIN_LIGHT_INTENSITY = 12;
const ACCENT = 0xffb020;
const MARKER_HEIGHT = 0.08;

const WHEELS = {
  frontLeft: 'kiri86_Wheel_FL',
  frontRight: 'kiri86_Wheel_FR',
  rearLeft: 'kiri86_Wheel_RL',
  rearRight: 'kiri86_Wheel_RR',
} as const;

const STEERING = 'kiri86_Steering_Wheel';

export function loadKiriModel(maxAnisotropy = 1): Promise<THREE.Group> {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => redirectTextureUrl(url, KIRI_TEXTURE_FILES));
  manager.addHandler(/\.(jpg|jpeg|png)$/i, new MarkedTextureLoader(manager));
  const loader = new FBXLoader(manager);
  const modelUrl = assetUrl('assets/models/kiri86/kiri86.fbx');
  loader.setResourcePath(assetUrl('assets/models/kiri86/'));
  return new Promise((resolve, reject) => {
    loader.load(
      modelUrl,
      (group) => {
        const anisotropy = Math.max(maxAnisotropy, 1);
        const materials: THREE.Material[] = [];
        group.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          const meshMaterials = Array.isArray(child.material) ? child.material : [child.material];
          for (const material of meshMaterials) {
            tuneTexture(material, anisotropy);
            whitenBodyPaint(child.name, material);
            materials.push(material);
          }
        });
        disableVertexColors(materials);
        resolve(group);
      },
      undefined,
      () => reject(new Error('modèle introuvable : kiri86.fbx')),
    );
  });
}

/**
 * Voiture de l'élève. Échelle uniforme, pivots au centre de chaque boîte.
 * L'habitacle, le volant et les vitres viennent du modèle : pas de coque primitive.
 * Le compteur code n'est pas ajouté : la planche fait déjà partie de l'intérieur,
 * un cadran supplémentaire flotterait devant le pare-brise.
 */
export function assembleKiriCar(source: THREE.Object3D): CarRig {
  const model = source.clone(true);
  model.updateMatrixWorld(true);
  const frontLeftNode = requireObject(model, WHEELS.frontLeft);
  const frontRightNode = requireObject(model, WHEELS.frontRight);
  const rearLeftNode = requireObject(model, WHEELS.rearLeft);
  const rearRightNode = requireObject(model, WHEELS.rearRight);
  const steeringNode = requireObject(model, STEERING);
  const align = alignWheels(
    {
      frontLeft: boxCenter(frontLeftNode),
      frontRight: boxCenter(frontRightNode),
      rearLeft: boxCenter(rearLeftNode),
      rearRight: boxCenter(rearRightNode),
    },
    wheelRadiusOf(boxSize(frontLeftNode)),
  );

  const root = new THREE.Group();
  const fitted = new THREE.Group();
  fitted.add(model);
  applyAlign(fitted, align);
  root.add(fitted);
  fitted.updateMatrixWorld(true);
  tuneSurfaces(fitted);

  const steerSize = boxSize(steeringNode);
  const spin = steeringSpin(steerSize);
  const rearLeft = mountAtCenter(rearLeftNode, root);
  const rearRight = mountAtCenter(rearRightNode, root);
  const frontLeft = mountAtCenter(frontLeftNode, root);
  const frontRight = mountAtCenter(frontRightNode, root);
  const steering = mountAtCenter(steeringNode, root);
  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.04, MARKER_HEIGHT, 0.03),
    new THREE.MeshBasicMaterial({ color: ACCENT }),
  );
  marker.name = 'steering-marker';
  marker.position.set(0, steerSize.y / 2, -0.03);
  steering.pivot.add(marker);

  const cabinLight = new THREE.PointLight(0xfff1dc, 0, 1.8, 2);
  cabinLight.name = 'cabin-light';
  cabinLight.position.set(0.2, 1.22, 1.25);
  cabinLight.castShadow = false;
  root.add(cabinLight);

  markPlayerOnly(root);
  return {
    root,
    frontLeft: frontLeft.pivot,
    frontRight: frontRight.pivot,
    spinners: [rearLeft.spinner, rearRight.spinner, frontLeft.spinner, frontRight.spinner],
    steeringWheel: steering.pivot,
    cockpit: null,
    frontHighlights: [addFrontWheelArrow(frontLeft.pivot), addFrontWheelArrow(frontRight.pivot)],
    bodyMaterials: bodyMaterials(fitted),
    frontWheelMaterials: [frontLeft.pivot, frontRight.pivot].flatMap((pivot) => claimMaterials(pivot)),
    wheelRadius: align.wheelRadius,
    steerAxis: spin.axis,
    steerSign: spin.sign,
    cabinLight,
  };
}

/** Allume l'appoint seulement en vue habitacle. */
export function setCabinLight(rig: CarRig, enabled: boolean): void {
  if (!rig.cabinLight) return;
  rig.cabinLight.intensity = enabled ? CABIN_LIGHT_INTENSITY : 0;
}

function applyAlign(target: THREE.Object3D, align: WheelAlign): void {
  const [columnX, columnY, columnZ] = alignmentColumns(align);
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(columnX.x, columnX.y, columnX.z),
    new THREE.Vector3(columnY.x, columnY.y, columnY.z),
    new THREE.Vector3(columnZ.x, columnZ.y, columnZ.z),
  );
  basis.scale(new THREE.Vector3(align.scale, align.scale, align.scale));
  const origin = new THREE.Vector3(align.origin.x, align.origin.y, align.origin.z).applyMatrix4(basis);
  basis.setPosition(-origin.x, -origin.y + align.wheelRadius, -origin.z);
  basis.decompose(target.position, target.quaternion, target.scale);
}

function tuneSurfaces(root: THREE.Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;
    if (isKiriGlass(child.name)) {
      for (const material of cloneMaterials(child)) {
        material.transparent = true;
        material.opacity = GLASS_OPACITY;
        material.depthWrite = false;
        material.side = THREE.DoubleSide;
      }
    } else if (child.name === 'kiri86_Interior') {
      for (const material of cloneMaterials(child)) material.side = THREE.DoubleSide;
    } else if (child.name === STEERING) {
      for (const material of cloneMaterials(child)) {
        if (material instanceof THREE.MeshPhongMaterial || material instanceof THREE.MeshStandardMaterial) {
          material.emissive.set(0x3a342c);
        }
      }
    }
  });
}

function bodyMaterials(root: THREE.Object3D): CarRig['bodyMaterials'] {
  const owned: CarRig['bodyMaterials'] = [];
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !isKiriBody(child.name)) return;
    owned.push(...claimMaterials(child));
  });
  return owned;
}

function mountAtCenter(node: THREE.Object3D, parent: THREE.Object3D): { pivot: THREE.Group; spinner: THREE.Group } {
  const center = boxCenter(node);
  const pivot = new THREE.Group();
  const spinner = new THREE.Group();
  pivot.position.set(center.x, center.y, center.z);
  pivot.add(spinner);
  parent.add(pivot);
  spinner.attach(node);
  return { pivot, spinner };
}

function cloneMaterials(mesh: THREE.Mesh): THREE.Material[] {
  const sources = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  const clones = sources.map((material) => material.clone());
  mesh.material = Array.isArray(mesh.material) ? clones : (clones[0] ?? mesh.material);
  return clones;
}

/** Mémorise le nom demandé : FBXLoader écrase `texture.name` juste après. */
class MarkedTextureLoader extends THREE.TextureLoader {
  override load(
    ...args: Parameters<THREE.TextureLoader['load']>
  ): ReturnType<THREE.TextureLoader['load']> {
    const texture = super.load(...args);
    texture.userData.sourceUrl = args[0];
    return texture;
  }
}

function whitenBodyPaint(meshName: string, material: THREE.Material): void {
  if (!('color' in material) || !(material.color instanceof THREE.Color)) return;
  if (!('map' in material) || !(material.map instanceof THREE.Texture)) return;
  const source = material.map.userData.sourceUrl;
  const textureName = typeof source === 'string' ? source : material.map.name;
  if (!paintsBodyWhite(meshName, textureName)) return;
  material.color.set(0xffffff);
}

function tuneTexture(material: THREE.Material, anisotropy: number): void {
  const maps = ['map', 'normalMap', 'bumpMap', 'specularMap', 'aoMap'] as const;
  for (const key of maps) {
    if (!(key in material)) continue;
    const texture = (material as unknown as Record<string, unknown>)[key];
    if (texture instanceof THREE.Texture) texture.anisotropy = anisotropy;
  }
}

function requireObject(root: THREE.Object3D, name: string): THREE.Object3D {
  const node = root.getObjectByName(name);
  if (!node) throw new Error(`pièce introuvable : ${name}`);
  return node;
}

function boxCenter(node: THREE.Object3D): Vec3 {
  node.updateWorldMatrix(true, true);
  const center = new THREE.Box3().setFromObject(node).getCenter(new THREE.Vector3());
  return { x: center.x, y: center.y, z: center.z };
}

function boxSize(node: THREE.Object3D): Vec3 {
  node.updateWorldMatrix(true, true);
  const size = new THREE.Box3().setFromObject(node).getSize(new THREE.Vector3());
  return { x: size.x, y: size.y, z: size.z };
}
