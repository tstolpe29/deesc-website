import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createSignalField } from "./signal-field.js";

import { finishModel } from "./surface.js";
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

// A pose holds screen-relative x, y, width, pitch, yaw, bank and depth.
// Unlisted objects recede between chapters and stop drawing once out of sight.
const rigNames = [
  "drone", "board", "pdb", "fc", "esc", "aeris", "aeris-fc",
  "aeris-esc", "aeris-remote", "aeris-tx", "aeris-rx",
];
const desktop = [
  {
    drone: [0.10, 0.18, 0.35, 0.59, -0.44, -0.12, 0],
    board: [0.15, -0.24, 0.215, 0.83, 0.31, -0.18, 0.3],
    aeris: [0.385, 0.10, 0.175, 0.18, 0.30, -0.10, 0],
  },
  { drone: [0.175, 0.032, 0.56, 0.82, 0.67, -0.13, 0] },
  { pdb: [0.18, 0.013, 0.415, 1.02, 0.34, -0.12, 0] },
  { fc: [0.18, 0.02, 0.405, 0.98, -0.29, 0.16, 0] },
  { esc: [0.173, 0.015, 0.46, 0.96, 0.36, -0.26, 0] },
  { board: [0.17, 0.015, 0.44, 0.98, -0.37, -0.17, 0] },
  { aeris: [0.18, 0, 0.36, 0.18, 0.30, -0.10, 0] },
  { "aeris-fc": [0.18, 0.02, 0.405, 1.03, -0.28, 0.13, 0] },
  { "aeris-esc": [0.18, 0.015, 0.43, 0.96, 0.36, -0.20, 0] },
  { "aeris-remote": [0.18, 0, 0.42, 1.02, -0.22, 0.12, 0] },
  { "aeris-tx": [0.18, 0.02, 0.40, 1.0, -0.30, 0.12, 0] },
  { "aeris-rx": [0.18, 0.02, 0.36, 1.0, 0.30, -0.18, 0] },
];
const portrait = [
  {
    drone: [-0.12, -0.04, 0.64, 0.67, -0.45, -0.16, 0],
    board: [-0.09, -0.27, 0.40, 0.89, 0.31, -0.16, 0.15],
    aeris: [0.29, -0.11, 0.34, 0.18, 0.30, -0.10, 0],
  },
  { drone: [0, -0.085, 0.94, 0.87, 0.65, -0.14, 0] },
  { pdb: [0, -0.085, 0.77, 1.04, 0.34, -0.12, 0] },
  { fc: [0, -0.085, 0.79, 1.05, -0.29, 0.17, 0] },
  { esc: [0, -0.08, 0.85, 0.98, 0.36, -0.26, 0] },
  { board: [0.01, -0.105, 0.79, 0.98, -0.37, -0.17, 0] },
  { aeris: [0, -0.12, 0.92, 0.18, 0.30, -0.10, 0] },
  { "aeris-fc": [0, -0.085, 0.79, 1.05, -0.28, 0.13, 0] },
  { "aeris-esc": [0, -0.085, 0.81, 0.98, 0.36, -0.20, 0] },
  { "aeris-remote": [0, -0.11, 0.88, 1.02, -0.22, 0.12, 0] },
  { "aeris-tx": [0, -0.085, 0.80, 1.05, -0.30, 0.12, 0] },
  { "aeris-rx": [0, -0.085, 0.74, 1.05, 0.30, -0.18, 0] },
];
const outAbove = [0.65, 0.68, 0.095, 0.28, 1.7, -0.55, -4];
const inBelow = [0.62, -0.54, 0.075, 0.24, -1.45, -0.44, -4];
export async function createViewer(canvas, stage) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.z = 12;
  camera.updateMatrixWorld();

  const generator = new THREE.PMREMGenerator(renderer);
  const studio = new RoomEnvironment();
  const reflection = generator.fromScene(studio, 0.04);
  scene.environment = reflection.texture;
  scene.environmentIntensity = 0.4;
  studio.dispose();
  generator.dispose();

  scene.add(new THREE.HemisphereLight(0xe0f6da, 0x273425, 0.42));
  function softbox(color, power, x, y, z) {
    const light = new THREE.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  }
  const key = softbox(0xedffe9, 2.25, -4, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 });
  key.shadow.normalBias = 0.008;
  key.shadow.bias = -0.00015;
  softbox(0xc7ff78, 3.2, 3, 4, -6);
  softbox(0xceebc8, 0.6, 5, -2, 3);
  const updateField = createSignalField(THREE, scene);
  const sweep = { value: 1.05 };
  const loader = new GLTFLoader();
  const rigs = new Map();
  const rotors = [];
  async function loadRig(type) {
    const { scene: model } = await loader.loadAsync(
      new URL("flight/" + type + ".glb" + (type.startsWith("aeris") ? "?v=revb-color" : ""), document.baseURI).href,
    );
    finishModel(model, sweep);
    const cradle = new THREE.Group();
    cradle.rotation.order = "ZXY";
    const swivel = new THREE.Group();
    swivel.add(model);
    cradle.add(swivel);
    cradle.visible = false;
    scene.add(cradle);
    const aircraft = type === "drone" || type === "aeris";
    rigs.set(type, { cradle, swivel, span: aircraft ? 4 : 2 });
    if (aircraft)
      model.traverse((part) => {
        if (part.name.startsWith("Rotor_") && !part.isMesh) rotors.push(part);
      });
    canvas.dataset.models = rigNames.filter((name) => rigs.has(name)).join(" ");
  }
  await Promise.all([loadRig("drone"), loadRig("board"), loadRig("aeris")]);
  const tags = [
    { element: stage.querySelector(".drone-tag"), left: 73, top: 16 },
    { element: stage.querySelector(".board-tag"), left: 72, top: 83 },
    { element: stage.querySelector(".aeris-tag"), left: 83, top: 59 },
  ];
  let width = 1,
    height = 1,
    small = false,
    time = 0,
    scroll = 0,
    dragYaw = 0,
    dragPitch = 0;
  let paused = true,
    visible = true,
    lost = false,
    frame = 0,
    previousTime = 0;
  const frustumHeight =
    2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
  const pending = [];
  const loading = new Set();
  const failed = new Set();

  // Keep the opening responsive. Interior models load two at a time, with
  // a directly selected chapter taking priority over the next chapter.
  function pumpModels() {
    while (loading.size < 2 && pending.length) {
      const type = pending.shift();
      loading.add(type);
      loadRig(type)
        .then(queueFrame)
        .catch((error) => {
          failed.add(type);
          console.warn("Still view available for " + type, error);
        })
        .finally(() => {
          loading.delete(type);
          pumpModels();
        });
    }
  }
  function requestRig(type, priority = false) {
    if (rigs.has(type) || loading.has(type) || failed.has(type)) return;
    const position = pending.indexOf(type);
    if (position !== -1) {
      if (!priority) return;
      pending.splice(position, 1);
    }
    if (priority) pending.unshift(type);
    else pending.push(type);
  }
  function requestShot(value) {
    const index = Math.round(value);
    Object.keys(desktop[index]).forEach((type) => requestRig(type, true));
    for (const next of [Math.floor(value), Math.ceil(value), index + 1]) {
      if (next >= desktop.length) continue;
      Object.keys(desktop[next]).forEach((type) => requestRig(type));
    }
    pumpModels();
  }

  function frameScene() {
    const shots = small ? portrait : desktop;
    const segment = Math.min(shots.length - 2, Math.floor(scroll));
    const blend = THREE.MathUtils.smoothstep(scroll - segment, 0, 1);
    const transition = Math.sin(blend * Math.PI);
    const reading = stage.classList.contains("reading-stage");
    const target = shots[Math.round(scroll)];
    const waiting = Object.keys(target).some((name) => !rigs.has(name));
    stage.classList.toggle("loading-pose", waiting);
    for (let i = 0; i < rigNames.length; i++) {
      const type = rigNames[i];
      const rig = rigs.get(type);
      if (!rig) continue;
      const { cradle, swivel, span } = rig;
      const start = shots[segment][type];
      const end = shots[segment + 1][type];
      cradle.visible = Boolean((start && blend < 1) || (end && blend > 0));
      if (!cradle.visible) continue;
      const at = (k) =>
        lerp((start || inBelow)[k], (end || outAbove)[k], blend);
      const depth = at(6);
      const h =
        (frustumHeight * (camera.position.z - depth)) / camera.position.z;
      const w = h * camera.aspect;
      const maxWidth = small ? w : Math.min(w, 2.25 * h);
      const bob = 0.038 * Math.sin(time * 0.64 + i * 2.1);
      cradle.position.set(
        reading ? 0 : at(0) * w,
        (reading ? 0 : at(1) * h) + bob + transition * (i ? -0.2 : 0.4),
        depth,
      );
      cradle.rotation.x = at(3) + dragPitch + 0.036 * Math.sin(time * 0.33 + i);
      cradle.rotation.z =
        at(5) +
        0.038 * Math.sin(time * 0.42 + i * 3) +
        transition * (i ? -0.32 : 0.25);
      const aircraft = type === "drone" || type === "aeris";
      swivel.rotation.y = at(4) + dragYaw + time * (aircraft ? 0.106 : -0.139);
      cradle.scale.setScalar(
        reading
          ? Math.min(w * 0.82, h * 0.72) / span
          : (at(2) * maxWidth) / span,
      );
    }
    tags.forEach(({ element: tag, left, top }) => {
      if (!tag) return;
      const showTag = scroll < 0.25 && !small && !reading;
      tag.style.display = showTag ? "flex" : "none";
      if (!showTag) return;
      tag.style.left = left + "%";
      tag.style.top = top + "%";
    });
    rotors.forEach((part, i) => {
      part.rotation.y = time * (i % 2 ? -3.5 : 3.5);
    });
    sweep.value = 4.1 * Math.sin(0.24 + time * 0.25 + scroll * 1.5);
    updateField(time, scroll / (shots.length - 1), small);
    renderer.render(scene, camera);
  }

  function draw(now) {
    frame = 0;
    if (!visible || lost) return;
    if (!paused && previousTime)
      time += Math.min((now - previousTime) / 1000, 0.065);
    previousTime = now;
    frameScene();
    if (!paused) queueFrame();
  }
  function queueFrame() {
    if (!frame && visible && !lost) frame = requestAnimationFrame(draw);
  }
  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    small = width <= 750 && height > 480;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, small ? 1.65 : 1.7),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    queueFrame();
  }
  new ResizeObserver(resize).observe(stage);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    lost = true;
    stage.dispatchEvent(new Event("viewer-lost"));
  });
  resize();
  frameScene();
  // Preserve the existing board prefetch; AERIS interiors load as approached.
  for (const type of ["pdb", "fc", "esc"]) requestRig(type);
  pumpModels();
  return {
    setPaused(value) {
      if (value === paused) return;
      paused = value;
      previousTime = 0;
      queueFrame();
    },
    setVisible(value) {
      if (value === visible) return;
      visible = value;
      previousTime = 0;
      if (visible) queueFrame();
      else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    },
    setProgress(value) {
      const next = clamp(value, 0, desktop.length - 1);
      requestShot(next);
      if (scroll !== next) {
        scroll = next;
        queueFrame();
      }
    },
    orbit(yaw, pitch) {
      dragYaw += yaw;
      dragPitch = clamp(dragPitch + pitch, -0.65, 0.65);
      queueFrame();
    },
  };
}
