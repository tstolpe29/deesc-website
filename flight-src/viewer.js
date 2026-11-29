import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createSignalField } from "./signal-field.js";

import { finishModel } from "./surface.js";
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

// Screen-relative positions keep the camera choreography framed on wide and narrow screens.
// Each row gives center x/y, width, pitch, yaw and bank, then the object's depth.
const desktop = {
  drone: [
    [0.176, 0.122, 0.445, 0.59, -0.44, -0.12, 0],
    [0.175, 0.032, 0.56, 0.82, 0.67, -0.13, 0],
    [0.62, 0.58, 0.12, 0.3, 2.2, -0.6, -5],
  ],
  board: [
    [0.209, -0.206, 0.208, 0.83, 0.31, -0.18, 0.3],
    [0.6, -0.43, 0.1, 0.3, -1.4, -0.5, -4],
    [0.17, 0.015, 0.44, 0.98, -0.37, -0.17, 0],
  ],
};
const portrait = {
  drone: [
    [-0.023, -0.025, 0.78, 0.67, -0.45, -0.16, 0],
    [0, -0.085, 0.94, 0.87, 0.65, -0.14, 0],
    [0.78, 0.05, 0.22, 0.35, 2.2, -0.65, -5],
  ],
  board: [
    [0.145, -0.258, 0.43, 0.89, 0.31, -0.16, 0.15],
    [0.76, -0.44, 0.18, 0.4, -1.3, -0.6, -4],
    [0.01, -0.105, 0.79, 0.98, -0.37, -0.17, 0],
  ],
};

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
  const assets = await Promise.all(
    ["drone", "board"].map((name) =>
      loader.loadAsync(
        new URL("flight/" + name + ".glb", document.baseURI).href,
      ),
    ),
  );
  const rigs = assets.map(({ scene: model }, index) => {
    // Yaw around the object's up-axis before applying its screen-space pitch and bank.
    finishModel(model, sweep);
    const cradle = new THREE.Group();
    cradle.rotation.order = "ZXY";
    const swivel = new THREE.Group();
    swivel.add(model);
    cradle.add(swivel);
    scene.add(cradle);
    return {
      cradle,
      swivel,
      model,
      type: index === 0 ? "drone" : "board",
      span: index === 0 ? 4 : 2,
    };
  });
  const rotors = [];
  rigs[0].model.traverse((part) => {
    if (part.name.startsWith("Rotor_") && !part.isMesh) rotors.push(part);
  });
  const tags = [
    stage.querySelector(".drone-tag"),
    stage.querySelector(".board-tag"),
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

  function frameScene() {
    const segment = Math.min(1, Math.floor(scroll));
    const blend = THREE.MathUtils.smoothstep(scroll - segment, 0, 1);
    const transition = Math.sin(blend * Math.PI);
    for (let i = 0; i < rigs.length; i++) {
      const { cradle, swivel, type, span } = rigs[i];
      const shots = (small ? portrait : desktop)[type];
      const at = (k) => lerp(shots[segment][k], shots[segment + 1][k], blend);
      const depth = at(6);
      const h =
        (frustumHeight * (camera.position.z - depth)) / camera.position.z;
      const w = h * camera.aspect;
      const maxWidth = small ? w : Math.min(w, 2.25 * h);
      const bob = 0.038 * Math.sin(time * 0.64 + i * 2.1);
      cradle.position.set(
        at(0) * w,
        at(1) * h + bob + transition * (i ? -0.2 : 0.4),
        depth,
      );
      cradle.rotation.x = at(3) + dragPitch + 0.036 * Math.sin(time * 0.33 + i);
      cradle.rotation.z =
        at(5) +
        0.038 * Math.sin(time * 0.42 + i * 3) +
        transition * (i ? -0.32 : 0.25);
      swivel.rotation.y = at(4) + dragYaw + time * (i ? -0.139 : 0.106);
      cradle.scale.setScalar((at(2) * maxWidth) / span);
      const tag = tags[i];
      const showTag = scroll < 0.25 && !small;
      tag.style.display = showTag ? "flex" : "none";
      if (showTag) {
        const labelX = i ? 0.77 : 0.79;
        const labelY = i ? 0.81 : 0.192;
        tag.style.left = labelX * 100 + "%";
        tag.style.top = labelY * 100 + "%";
      }
    }
    rotors.forEach((part, i) => {
      part.rotation.y = time * (i % 2 ? -3.5 : 3.5);
    });
    sweep.value = 4.1 * Math.sin(0.24 + time * 0.25 + scroll * 1.5);
    updateField(time, scroll * 0.5, small);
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
  canvas.dataset.models = "drone board";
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
      if (scroll !== value) {
        scroll = value;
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
