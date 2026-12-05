import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b5d9);
scene.fog = new THREE.Fog(0x87b5d9, 40, 90);

const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 200);
camera.position.set(18, 11, 22);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2, 0);
controls.enableDamping = true;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.6;

scene.add(new THREE.HemisphereLight(0xdbeaff, 0x3a5a40, 0.9));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(10, 20, 8);
scene.add(sun);

const flat = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 });

// Sea
const seaGeo = new THREE.CircleGeometry(60, 48);
seaGeo.rotateX(-Math.PI / 2);
const sea = new THREE.Mesh(seaGeo, flat(0x2f6f9f));
scene.add(sea);

// Island: a squashed low-poly dome with sand and grass
const island = new THREE.Mesh(new THREE.SphereGeometry(8, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), flat(0x6a9a4a));
island.scale.set(1, 0.35, 1);
scene.add(island);
const beach = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 0.4, 20), flat(0xe2cf96));
beach.position.y = 0.1;
scene.add(beach);

// Rocks and trees
for (let i = 0; i < 6; i++) {
  const a = i * 1.1 + 0.4, r = 4 + (i % 3);
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.2, 6), flat(0x6b4a2b));
  trunk.position.y = 0.6;
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.8, 7), flat(0x2f6b3a));
  crown.position.y = 1.8;
  tree.add(trunk, crown);
  tree.position.set(Math.cos(a) * r, 2.2 - r * 0.18, Math.sin(a) * r);
  scene.add(tree);
}

// Lighthouse: white tower with red bands and a yellow lamp
const lighthouse = new THREE.Group();
const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 6, 12), flat(0xf4f1ea));
tower.position.y = 3;
lighthouse.add(tower);
for (const y of [1.5, 3.5]) {
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.86 - y * 0.03, 0.9 - y * 0.03, 0.7, 12), flat(0xc8323a));
  band.position.y = y;
  lighthouse.add(band);
}
const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.8, 10), new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc94a, emissiveIntensity: 1.5 }));
lamp.position.y = 6.4;
const roof = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.9, 10), flat(0xc8323a));
roof.position.y = 7.25;
lighthouse.add(lamp, roof);
lighthouse.position.set(-2, 2.4, -1.5);
scene.add(lighthouse);

// Boat: orange hull, white sail, bobbing on the sea
const boat = new THREE.Group();
const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.6, 1.0), flat(0xe0782f));
hull.position.y = 0.3;
const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), flat(0x5a3d22));
mast.position.y = 1.5;
const sailGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.7, 0), new THREE.Vector3(0, 2.6, 0), new THREE.Vector3(1.1, 0.8, 0)]);
sailGeo.computeVertexNormals();
const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({ color: 0xfaf6ec, side: THREE.DoubleSide, flatShading: true }));
boat.add(hull, mast, sail);
scene.add(boat);

const clock = new THREE.Clock();
function loop() {
  const t = clock.getElapsedTime();
  boat.position.set(Math.cos(t * 0.15) * 14, Math.sin(t * 1.3) * 0.12, Math.sin(t * 0.15) * 14);
  boat.rotation.y = -t * 0.15;
  lamp.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.4;
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
