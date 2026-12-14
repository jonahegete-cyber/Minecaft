import * as THREE from "three";

const launcher = document.querySelector("#launcher");
const game = document.querySelector("#game");
const playButton = document.querySelector("#playButton");
const exitButton = document.querySelector("#exitButton");
const pauseOverlay = document.querySelector("#pauseOverlay");
const resumeButton = document.querySelector("#resumeButton");
const pauseMenuButton = document.querySelector("#pauseMenuButton");
const canvasHost = document.querySelector("#gameCanvas");
const coordsLabel = document.querySelector("#coords");
const hotbar = document.querySelector("#hotbar");

let renderer, scene, camera, worldGroup, animationId;
let isRunning = false;
let yaw = 0, pitch = 0;
let selectedBlock = "grass";
let velocityY = 0;
let onGround = false;
const keys = new Set();
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);
const blocks = new Map();
const meshes = [];
const blockMaterials = {
  grass: new THREE.MeshLambertMaterial({ color: 0x66ad43 }),
  dirt: new THREE.MeshLambertMaterial({ color: 0x80552f }),
  stone: new THREE.MeshLambertMaterial({ color: 0x858b8e }),
  wood: new THREE.MeshLambertMaterial({ color: 0x956331 }),
  leaves: new THREE.MeshLambertMaterial({ color: 0x438b3d })
};
const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
const keyOf = (x, y, z) => `${x},${y},${z}`;
const terrainHeight = (x, z) => Math.floor(4 + Math.sin(x * 0.19) * 1.7 + Math.cos(z * 0.16) * 1.5 + Math.sin((x + z) * 0.11) * 1.2);

function addBlock(x, y, z, type) {
  blocks.set(keyOf(x, y, z), { x, y, z, type });
}
function removeBlock(x, y, z) {
  blocks.delete(keyOf(x, y, z));
}
function createWorld() {
  blocks.clear();
  for (let x = -24; x <= 24; x++) {
    for (let z = -24; z <= 24; z++) {
      const top = terrainHeight(x, z);
      for (let y = 0; y <= top; y++) {
        const type = y === top ? "grass" : y >= top - 2 ? "dirt" : "stone";
        addBlock(x, y, z, type);
      }
    }
  }
  // Small tree clusters give the world a recognizable block-world look.
  for (const [tx, tz] of [[-8, -5], [8, 7], [14, -10], [-15, 12], [3, -17]]) {
    const base = terrainHeight(tx, tz) + 1;
    for (let y = 0; y < 4; y++) addBlock(tx, base + y, tz, "wood");
    for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
      for (let dy = 2; dy <= 4; dy++) {
        if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy - 3) < 5 && !(dx === 0 && dz === 0 && dy < 4)) {
          addBlock(tx + dx, base + dy, tz + dz, "leaves");
        }
      }
    }
  }
  rebuildMeshes();
}
function rebuildMeshes() {
  for (const mesh of meshes) worldGroup.remove(mesh);
  meshes.length = 0;
  const grouped = { grass: [], dirt: [], stone: [], wood: [], leaves: [] };
  for (const block of blocks.values()) grouped[block.type].push(block);
  for (const [type, list] of Object.entries(grouped)) {
    if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(cubeGeometry, blockMaterials[type], list.length);
    mesh.userData.blockType = type;
    const dummy = new THREE.Object3D();
    list.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.userData.positions = list;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    worldGroup.add(mesh);
    meshes.push(mesh);
  }
}
function initScene() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87c9ed);
  scene.fog = new THREE.Fog(0x87c9ed, 25, 68);
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvasHost.replaceChildren(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xe4f5ff, 0x647344, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1d2, 2.2);
  sun.position.set(-20, 35, 18);
  scene.add(sun);
  worldGroup = new THREE.Group();
  scene.add(worldGroup);
  createWorld();
  const spawnY = terrainHeight(0, 0) + 2.15;
  camera.position.set(0, spawnY, 0);
  yaw = 0;
  pitch = 0;
  camera.rotation.order = "YXZ";
  camera.rotation.set(0, 0, 0);
}
function updateCamera() {
  camera.rotation.set(pitch, yaw, 0, "YXZ");
}
function getGroundY(x, z) {
  return terrainHeight(Math.round(x), Math.round(z)) + 1.62;
}
function setSelected(type) {
  selectedBlock = type;
  document.querySelectorAll(".slot").forEach(slot => slot.classList.toggle("selected", slot.dataset.block === type));
}
function targetBlock() {
  raycaster.setFromCamera(center, camera);
  const hits = raycaster.intersectObjects(meshes, false);
  return hits.find(hit => hit.distance <= 6) || null;
}
function handleMine() {
  const hit = targetBlock();
  if (!hit || hit.instanceId === undefined) return;
  const b = hit.object.userData.positions[hit.instanceId];
  if (!b || b.y <= 0) return;
  removeBlock(b.x, b.y, b.z);
  rebuildMeshes();
}
function handlePlace() {
  const hit = targetBlock();
  if (!hit || !hit.face || hit.instanceId === undefined) return;
  const b = hit.object.userData.positions[hit.instanceId];
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  const x = b.x + Math.round(normal.x);
  const y = b.y + Math.round(normal.y);
  const z = b.z + Math.round(normal.z);
  if (y < 0 || y > 30 || (Math.abs(x - camera.position.x) < 0.8 && Math.abs(z - camera.position.z) < 0.8 && Math.abs(y + 0.5 - camera.position.y) < 1.2)) return;
  if (blocks.has(keyOf(x, y, z))) return;
  addBlock(x, y, z, selectedBlock);
  rebuildMeshes();
}
function lockPointer() {
  if (renderer?.domElement?.requestPointerLock) renderer.domElement.requestPointerLock();
}
function startGame() {
  launcher.classList.add("hidden");
  game.classList.remove("hidden");
  if (!renderer) initScene();
  isRunning = true;
  pauseOverlay.classList.add("hidden");
  lockPointer();
  animate();
}
function stopGame() {
  isRunning = false;
  cancelAnimationFrame(animationId);
  if (document.pointerLockElement) document.exitPointerLock();
  game.classList.add("hidden");
  launcher.classList.remove("hidden");
  keys.clear();
}
function animate() {
  if (!isRunning) return;
  animationId = requestAnimationFrame(animate);
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();
  if (keys.has("KeyW")) move.add(forward);
  if (keys.has("KeyS")) move.sub(forward);
  if (keys.has("KeyD")) move.add(right);
  if (keys.has("KeyA")) move.sub(right);
  if (move.lengthSq()) {
    move.normalize().multiplyScalar(keys.has("ShiftLeft") ? 0.13 : 0.085);
    camera.position.add(move);
  }
  const ground = getGroundY(camera.position.x, camera.position.z);
  if (keys.has("Space") && onGround) {
    velocityY = 0.19;
    onGround = false;
  }
  velocityY -= 0.009;
  camera.position.y += velocityY;
  if (camera.position.y <= ground) {
    camera.position.y = ground;
    velocityY = 0;
    onGround = true;
  }
  camera.position.x = THREE.MathUtils.clamp(camera.position.x, -23.5, 23.5);
  camera.position.z = THREE.MathUtils.clamp(camera.position.z, -23.5, 23.5);
  coordsLabel.textContent = `X ${Math.round(camera.position.x)} · Y ${Math.round(camera.position.y)} · Z ${Math.round(camera.position.z)}`;
  renderer.render(scene, camera);
}
playButton.addEventListener("click", startGame);
exitButton.addEventListener("click", stopGame);
pauseMenuButton.addEventListener("click", stopGame);
resumeButton.addEventListener("click", lockPointer);
hotbar.addEventListener("click", event => {
  const slot = event.target.closest(".slot");
  if (slot) setSelected(slot.dataset.block);
});
window.addEventListener("keydown", event => {
  if (["Space", "ArrowUp", "ArrowDown"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (/Digit[1-5]/.test(event.code)) {
    const slot = hotbar.querySelector(`[data-block="${["grass","dirt","stone","wood","leaves"][Number(event.code.slice(-1)) - 1]}"]`);
    if (slot) setSelected(slot.dataset.block);
  }
});
window.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
window.addEventListener("mousemove", event => {
  if (!isRunning || document.pointerLockElement !== renderer?.domElement) return;
  yaw -= event.movementX * 0.0022;
  pitch -= event.movementY * 0.0022;
  pitch = THREE.MathUtils.clamp(pitch, -Math.PI / 2 + 0.02, Math.PI / 2 - 0.02);
  updateCamera();
});
window.addEventListener("mousedown", event => {
  if (!isRunning || document.pointerLockElement !== renderer?.domElement) return;
  if (event.button === 0) handleMine();
  if (event.button === 2) handlePlace();
});
window.addEventListener("contextmenu", event => {
  if (game.contains(event.target)) event.preventDefault();
});
document.addEventListener("pointerlockchange", () => {
  if (!isRunning) return;
  const paused = document.pointerLockElement !== renderer?.domElement;
  pauseOverlay.classList.toggle("hidden", !paused);
  if (paused) keys.clear();
});
window.addEventListener("resize", () => {
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
setSelected("grass");
