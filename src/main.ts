import * as THREE from 'three';
import './styles/tokens.css';

// Squelette du ticket #1 : scène minimale pour vérifier la chaîne de build.
// La boucle de simulation, la voiture et le circuit arrivent dans les tickets suivants.

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('#app introuvable');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5e0);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 6, -10);
camera.lookAt(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xffffff, 0x445533, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(20, 40, -10);
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: 0x4f7a3a }),
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const placeholderCar = new THREE.Mesh(
  new THREE.BoxGeometry(1.75, 1.2, 4),
  new THREE.MeshStandardMaterial({ color: 0xd94040 }),
);
placeholderCar.position.y = 0.6;
scene.add(placeholderCar);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop(() => renderer.render(scene, camera));
