import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector('#game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.autoUpdate = true;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8ba8ac);
scene.fog = new THREE.FogExp2(0x91a9a8, 0.00135);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1800);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1500, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x658f9b) },
      bottomColor: { value: new THREE.Color(0xdbe2cf) },
      offset: { value: 180 },
      exponent: { value: 0.7 }
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
        gl_FragColor = vec4(mix(bottomColor, topColor, pow(max(h, 0.0), exponent)), 1.0);
      }
    `
  })
);
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xd9edf0, 0x4b5035, 2.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1c4, 3.5);
sun.position.set(-180, 260, 120);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -300;
sun.shadow.camera.right = sun.shadow.camera.top = 300;
sun.shadow.camera.far = 700;
scene.add(sun);

function trackCenter(z) {
  return Math.sin(z * 0.011) * 25 + Math.sin(z * 0.029) * 8;
}

function terrainHeight(x, z) {
  const broad = Math.sin(x * 0.018) * 5 + Math.cos(z * 0.016) * 7;
  const detail = Math.sin((x + z) * 0.055) * 1.8 + Math.cos((x - z) * 0.09) * 1.1;
  return 12 + broad + detail - z * 0.018;
}

function trackHeight(z) {
  return terrainHeight(trackCenter(z), z) + 0.5;
}

// Procedural mountain terrain
const terrainSize = 1100;
const terrainGeometry = new THREE.PlaneGeometry(terrainSize, terrainSize, 180, 180);
terrainGeometry.rotateX(-Math.PI / 2);
const terrainPositions = terrainGeometry.attributes.position;
const colors = [];
const low = new THREE.Color(0x687348);
const high = new THREE.Color(0xa8a57a);
for (let i = 0; i < terrainPositions.count; i++) {
  const x = terrainPositions.getX(i);
  const z = terrainPositions.getZ(i);
  let y = terrainHeight(x, z);
  const distanceToTrack = Math.abs(x - trackCenter(z));
  if (distanceToTrack < 22) y = THREE.MathUtils.lerp(y, trackHeight(z) - 0.35, (22 - distanceToTrack) / 22);
  terrainPositions.setY(i, y);
  const shade = THREE.MathUtils.clamp((y - 12) / 30, 0, 1);
  const color = low.clone().lerp(high, shade);
  colors.push(color.r, color.g, color.b);
}
terrainGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
terrainGeometry.computeVertexNormals();
const terrain = new THREE.Mesh(terrainGeometry, new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: 0.96, metalness: 0
}));
terrain.receiveShadow = true;
scene.add(terrain);

// Dirt track ribbon
const trackSegments = 260;
const trackGeometry = new THREE.BufferGeometry();
const trackVertices = [];
const trackIndices = [];
for (let i = 0; i <= trackSegments; i++) {
  const z = 80 - i * (920 / trackSegments);
  const cx = trackCenter(z);
  const tangent = new THREE.Vector2(trackCenter(z - 2) - cx, -2).normalize();
  const normal = new THREE.Vector2(-tangent.y, tangent.x);
  for (const side of [-1, 1]) {
    const x = cx + normal.x * 13 * side;
    const zz = z + normal.y * 13 * side;
    trackVertices.push(x, trackHeight(z) + 0.08, zz);
  }
  if (i < trackSegments) {
    const n = i * 2;
    trackIndices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
  }
}
trackGeometry.setAttribute('position', new THREE.Float32BufferAttribute(trackVertices, 3));
trackGeometry.setIndex(trackIndices);
trackGeometry.computeVertexNormals();
const track = new THREE.Mesh(trackGeometry, new THREE.MeshStandardMaterial({
  color: 0x8a7a5a, roughness: 1
}));
track.receiveShadow = true;
scene.add(track);

// Mountain-bike
const bike = new THREE.Group();
const bikeVisual = new THREE.Group();
bike.add(bikeVisual);
scene.add(bike);

const frameMat = new THREE.MeshStandardMaterial({ color: 0xe5ef74, roughness: 0.42, metalness: 0.25 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0x20292a, roughness: 0.28, metalness: 0.72 });
const rubberMat = new THREE.MeshStandardMaterial({ color: 0x111313, roughness: 0.78 });
const treadMat = new THREE.MeshStandardMaterial({ color: 0x292b28, roughness: 0.92 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0x6c7773, roughness: 0.32, metalness: 0.62 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8b58d, roughness: 0.75 });
const shirtMat = new THREE.MeshStandardMaterial({ color: 0x314e4a, roughness: 0.72 });

function cylinderBetween(a, b, radius, material, radial = 8) {
  const delta = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), radial), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = true;
  return mesh;
}

function addWheel(z, radius = 1.15) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.14, 12, 36), rubberMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.72, 0.035, 8, 32), rimMat);
  rim.rotation.y = Math.PI / 2;
  rim.castShadow = true;
  wheel.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.32, 12), metalMat);
  hub.rotation.z = Math.PI / 2;
  hub.castShadow = true;
  wheel.add(hub);

  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4;
    const spoke = cylinderBetween(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, Math.cos(angle) * radius * 0.72, Math.sin(angle) * radius * 0.72),
      0.018,
      metalMat,
      5
    );
    wheel.add(spoke);
  }

  const treadCount = 28;
  for (let i = 0; i < treadCount; i++) {
    const angle = i * Math.PI * 2 / treadCount;
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.18), treadMat);
    tread.position.set(0, Math.cos(angle) * (radius + 0.12), Math.sin(angle) * (radius + 0.12));
    tread.rotation.x = angle;
    tread.castShadow = true;
    wheel.add(tread);
  }

  wheel.position.set(0, radius, z);
  bikeVisual.add(wheel);
  return wheel;
}

const rearWheel = addWheel(-1.55);
const frontWheel = addWheel(1.75);
bikeVisual.add(cylinderBetween(new THREE.Vector3(0, 1.15, -1.55), new THREE.Vector3(0, 1.65, 0.25), 0.09, frameMat));
bikeVisual.add(cylinderBetween(new THREE.Vector3(0, 1.65, 0.25), new THREE.Vector3(0, 1.15, 1.75), 0.09, frameMat));
bikeVisual.add(cylinderBetween(new THREE.Vector3(0, 1.15, -1.55), new THREE.Vector3(0, 1.15, 1.75), 0.07, frameMat));
bikeVisual.add(cylinderBetween(new THREE.Vector3(0, 1.15, -1.55), new THREE.Vector3(0, 1.65, -0.45), 0.07, frameMat));
bikeVisual.add(cylinderBetween(new THREE.Vector3(0, 1.65, -0.45), new THREE.Vector3(0, 1.15, 0.25), 0.07, frameMat));

const rider = new THREE.Group();
rider.position.set(0, 1.65, -0.3);
const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.75, 5, 8), shirtMat);
torso.position.set(0, 0.95, 0);
torso.rotation.x = -0.5;
torso.castShadow = true;
rider.add(torso);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 10), skinMat);
head.position.set(0, 1.68, 0.22);
head.scale.set(0.9, 1.05, 0.9);
head.castShadow = true;
rider.add(head);
const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.35, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), frameMat);
helmet.position.copy(head.position);
helmet.castShadow = true;
rider.add(helmet);
bikeVisual.add(rider);

// Ramps
const rampPositions = [-155, -355, -575, -790];
const rampList = [];
for (const z of rampPositions) {
  const cx = trackCenter(z);
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(26, 1.2, 42),
    new THREE.MeshStandardMaterial({ color: 0x9aa08a, roughness: 0.75 })
  );
  ramp.position.set(cx, trackHeight(z) + 2.2, z);
  ramp.rotation.x = -0.23;
  ramp.rotation.y = Math.atan2(trackCenter(z - 4) - trackCenter(z + 4), -8);
  ramp.receiveShadow = ramp.castShadow = true;
  scene.add(ramp);
  rampList.push({ z, cx, used: false });
}

// Start and finish arches
function arch(z, color) {
  const cx = trackCenter(z);
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  for (const x of [-14, 14]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(1, 9, 1), mat);
    post.position.set(cx + x, trackHeight(z) + 4.5, z);
    post.castShadow = true;
    group.add(post);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(29, 1.2, 1), mat);
  top.position.set(cx, trackHeight(z) + 9, z);
  top.castShadow = true;
  group.add(top);
  scene.add(group);
}
arch(70, 0xe8ef9a);
arch(-850, 0xe45b42);

// Trees and rocks
const trunkGeo = new THREE.CylinderGeometry(0.25, 0.42, 3.8, 7);
const crownGeo = new THREE.ConeGeometry(2.2, 6.5, 8);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4c4634, roughness: 1 });
const crownMat = new THREE.MeshStandardMaterial({ color: 0x405d43, roughness: 1 });
const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 220);
const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 220);
trunks.castShadow = trunks.receiveShadow = true;
crowns.castShadow = crowns.receiveShadow = true;
const dummy = new THREE.Object3D();
for (let i = 0; i < 220; i++) {
  const z = 50 - Math.random() * 1000;
  let x = (Math.random() - 0.5) * 850;
  if (Math.abs(x - trackCenter(z)) < 38) x += x > trackCenter(z) ? 55 : -55;
  const y = terrainHeight(x, z);
  const scale = 0.7 + Math.random() * 1.25;
  dummy.position.set(x, y + 1.9 * scale, z);
  dummy.scale.set(scale, scale, scale);
  dummy.rotation.y = Math.random() * Math.PI;
  dummy.updateMatrix();
  trunks.setMatrixAt(i, dummy.matrix);
  dummy.position.y = y + 6 * scale;
  dummy.updateMatrix();
  crowns.setMatrixAt(i, dummy.matrix);
}
scene.add(trunks, crowns);

// Dust particles
const dustPositions = new Float32Array(180 * 3);
const dust = new THREE.Points(
  new THREE.BufferGeometry(),
  new THREE.PointsMaterial({ color: 0xd8cfaa, size: 0.35, transparent: true, opacity: 0.45, depthWrite: false })
);
dust.geometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
dust.visible = false;
scene.add(dust);

const keys = {};
window.addEventListener('keydown', (event) => {
  keys[event.code] = true;
  if (event.code === 'Escape') togglePause();
});
window.addEventListener('keyup', (event) => { keys[event.code] = false; });

let running = false;
let paused = false;
let elapsed = 0;
let finished = false;
let speed = 0;
let altitude = 0;
let verticalVelocity = 0;
let grounded = true;
let yaw = 0;
let pitch = 0;
let roll = 0;
let spinAmount = 0;
let spinDirection = 0;
let jumpTrigger = false;
let bikeX = trackCenter(50);
let bikeZ = 50;

const startScreen = document.querySelector('#start-screen');
const hud = document.querySelector('#hud');
const progress = document.querySelector('#progress');
const finishScreen = document.querySelector('#finish');
const pauseScreen = document.querySelector('#pause');
const timeEl = document.querySelector('#time');
const speedEl = document.querySelector('#speed');
const trickEl = document.querySelector('#trick');

function resetGame() {
  bikeX = trackCenter(50);
  bikeZ = 50;
  speed = 0;
  altitude = 0;
  verticalVelocity = 0;
  grounded = true;
  yaw = 0;
  pitch = 0;
  roll = 0;
  spinAmount = 0;
  elapsed = 0;
  finished = false;
  rampList.forEach(ramp => { ramp.used = false; });
  finishScreen.classList.add('hidden');
  trickEl.textContent = 'READY';
}

function startGame() {
  resetGame();
  running = true;
  paused = false;
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  progress.classList.remove('hidden');
  pauseScreen.classList.add('hidden');
}

document.querySelector('#start-button').addEventListener('click', startGame);
document.querySelector('#restart-button').addEventListener('click', startGame);

function togglePause() {
  if (!running || finished) return;
  paused = !paused;
  pauseScreen.classList.toggle('hidden', !paused);
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const hundredths = Math.floor((seconds % 1) * 100);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

function launch() {
  if (!grounded) return;
  grounded = false;
  verticalVelocity = 7.8 + speed * 0.035;
  altitude = 0.05;
  pitch = 0;
  roll = 0;
  spinAmount = 0;
  trickEl.textContent = 'AIR';
  jumpTrigger = true;
}

function updateBike(dt) {
  if (!running || paused) return;
  elapsed += dt;

  const accelerate = keys.KeyW || keys.ArrowUp;
  const brake = keys.KeyS || keys.ArrowDown;
  const left = keys.KeyA || keys.ArrowLeft;
  const right = keys.KeyD || keys.ArrowRight;

  if (accelerate) speed += (18 - speed * 0.06) * dt;
  else speed -= 5.5 * dt;
  if (brake) speed -= 18 * dt;
  speed = THREE.MathUtils.clamp(speed, 0, 62);

  if (grounded) {
    const steer = (right ? 1 : 0) - (left ? 1 : 0);
    yaw += steer * dt * (0.45 + speed * 0.012);
    bikeX += Math.sin(yaw) * speed * dt;
    bikeZ -= Math.cos(yaw) * speed * dt;

    const ground = trackHeight(bikeZ) + altitude;
    bike.position.set(bikeX, ground, bikeZ);

    if (keys.Space && !jumpTrigger) launch();
    if (!keys.Space) jumpTrigger = false;
  } else {
    bikeZ -= Math.cos(yaw) * speed * dt;
    bikeX += Math.sin(yaw) * speed * dt;
    verticalVelocity -= 18.5 * dt;
    altitude += verticalVelocity * dt;

    const steer = (right ? 1 : 0) - (left ? 1 : 0);
    if (steer !== 0) {
      spinDirection = steer;
      pitch += steer * dt * 2.8;
      spinAmount += Math.abs(steer * dt * 2.8);
    }
    yaw += steer * dt * 0.18;
    bike.position.set(bikeX, trackHeight(bikeZ) + altitude + 1.15, bikeZ);

    if (altitude <= 0) {
      const onTrack = Math.abs(bikeX - trackCenter(bikeZ)) < 20;
      if (onTrack) {
        grounded = true;
        altitude = 0;
        verticalVelocity = 0;
        if (spinAmount > 5.4) {
          trickEl.textContent = 'BACKFLIP!';
        } else if (spinAmount > 2.4) {
          trickEl.textContent = 'FLIP!';
        } else {
          trickEl.textContent = 'LAND';
        }
        pitch = 0;
        roll = 0;
      } else {
        verticalVelocity = 0;
        altitude = 0;
        grounded = true;
        speed *= 0.55;
        trickEl.textContent = 'ROUGH LAND';
        pitch = roll = 0;
      }
    }
  }

  // Ramp launches
  if (grounded) {
    for (const ramp of rampList) {
      if (!ramp.used && bikeZ < ramp.z + 18 && bikeZ > ramp.z - 22) {
        ramp.used = true;
        launch();
      }
      if (bikeZ > ramp.z + 30) ramp.used = false;
    }
  }

  // Manual jump on the ground
  if (grounded && keys.Space && !jumpTrigger) launch();
  if (!keys.Space) jumpTrigger = false;

  bike.rotation.set(0, yaw, 0);
  bikeVisual.rotation.set(pitch, 0, roll);
  rearWheel.rotation.x = -bikeZ * 0.08;
  frontWheel.rotation.x = -bikeZ * 0.08;

  if (speed > 8) {
    dust.visible = grounded;
    const arr = dust.geometry.attributes.position.array;
    for (let i = 0; i < 180; i++) {
      arr[i * 3] = bikeX + (Math.random() - 0.5) * 3;
      arr[i * 3 + 1] = bike.position.y - 1 + Math.random();
      arr[i * 3 + 2] = bikeZ + 2 + Math.random() * 5;
    }
    dust.geometry.attributes.position.needsUpdate = true;
  } else dust.visible = false;

  timeEl.textContent = formatTime(elapsed);
  speedEl.textContent = String(Math.round(speed * 1.15));
  const progressValue = THREE.MathUtils.clamp((50 - bikeZ) / 900, 0, 1);
  document.querySelector('#progress-fill').style.width = `${progressValue * 100}%`;

  if (bikeZ < -850 && !finished) {
    finished = true;
    running = false;
    document.querySelector('#finish-time').textContent = formatTime(elapsed);
    finishScreen.classList.remove('hidden');
  }
}

function updateCamera(dt) {
  const target = bike.position.clone();
  target.y += 1.4;
  const behind = new THREE.Vector3(
    -Math.sin(yaw) * 9,
    5.2 + (grounded ? 0 : 1.5),
    Math.cos(yaw) * 11
  );
  const desired = bike.position.clone().add(behind);
  camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
  camera.lookAt(target);
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.033);
  updateBike(dt);
  updateCamera(dt);
  renderer.render(scene, camera);
}

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
window.addEventListener('resize', resize);

bikeX = trackCenter(50);
bikeZ = 50;
bike.position.set(bikeX, trackHeight(50) + 1.15, bikeZ);
camera.position.set(bikeX, bike.position.y + 7, bikeZ + 12);
camera.lookAt(bike.position);
animate();
