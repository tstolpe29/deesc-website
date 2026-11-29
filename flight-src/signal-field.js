// The ribbons are sampled once. Their slow phase drift happens on the GPU.
const fieldVertex = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;
  uniform float uMobile;
  uniform float uPixelRatio;
  uniform float uLine;
  attribute float intensity;
  varying float vAlpha;
  varying float vAccent;

  void main() {
    float u = position.x;
    float v = position.y;
    float side = position.z;
    float t = uTime * 0.12;
    float phase = uProgress * 2.1;
    float strand = v * 0.5 + 0.5;

    // A low, broad sweep with a lifted seam toward screen right.
    float crestDistance = (u - 0.50 + 0.06 * sin(t)) / 0.32;
    float crest = exp(-crestDistance * crestDistance);
    float twist = 6.4 * u + 0.65 * phase + 0.35 * sin(t * 0.6);
    float spine = -3.00 + 0.56 * sin(5.9 * u + 0.35 - 0.40 * t + phase)
                         + 0.36 * sin(10.8 * u + 0.82 + phase) + 0.54 * u;
    float folds = (0.27 + 0.43 * cos(twist)) * v
                  + 0.29 * sin(4.2 * v + twist) + 0.10 * sin(6.0 * v - 2.1 * u);
    vec3 floorPosition = vec3(
      u * 10.9,
      spine + folds + 0.68 * crest,
      -4.3 + v * (0.68 + 1.42 * sin(twist)) + 0.55 * sin(2.3 * u + 1.5 * v)
    );

    // A narrow bank of echoes bends back into the far side of the scene.
    float rise = smoothstep(-0.75, 0.85, u);
    float angle = 3.7 * u + v * 0.42 + 0.12 * sin(t * 0.5 + phase);
    vec3 wallPosition = vec3(
      7.5 + 2.25 * cos(angle) + 0.64 * v,
      -4.6 + 6.9 * rise + 0.51 * sin(4.2 * u + 1.7 * v - t),
      -6.3 + 2.4 * sin(angle) - 1.3 * v
    );
    vec3 fieldPosition = mix(floorPosition, wallPosition, side);
    fieldPosition.x *= mix(1.0, 0.57, uMobile);
    fieldPosition.y -= uMobile * 0.18;
    vec4 viewPosition = modelViewMatrix * vec4(fieldPosition, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp((1.30 + intensity * 1.15) * uPixelRatio
                         * 16.0 / -viewPosition.z, 1.1, 4.1);

    float ends = 1.0 - smoothstep(0.77, 1.0, abs(u));
    float edges = 1.0 - smoothstep(0.82, 1.08, abs(v));
    float seamDistance = (strand - 0.54 - 0.26 * sin(4.1 * u - 0.38 * t + phase)) / 0.18;
    float seam = exp(-seamDistance * seamDistance);
    float centerShade = smoothstep(-0.17, 0.67, u);
    vAccent = clamp(0.18 + 0.70 * seam + 0.22 * centerShade, 0.0, 1.0);
    float shadow = 0.4 + 0.6 * smoothstep(-0.8, 0.70, sin(5.2 * u - 1.62 * v + 0.3));
    vAlpha = ends * edges * intensity * shadow * (0.46 + 0.65 * seam + 0.28 * centerShade);
    vAlpha *= mix(1.0, 0.8, side) * mix(1.0, 0.52, uLine);
    vAlpha *= mix(1.0, 0.76, uMobile);
  }
`;

const fieldFragment = /* glsl */ `
  varying float vAlpha;
  varying float vAccent;
  void main() {
    float alpha = vAlpha;
    #ifdef DOTS
      vec2 p = 2.0 * gl_PointCoord - 1.0;
      alpha *= 1.0 - smoothstep(0.24, 1.0, dot(p, p));
    #endif
    vec3 color = mix(vec3(0.21, 0.49, 0.25), vec3(0.74, 0.99, 0.26), vAccent);
    gl_FragColor = vec4(color, alpha);
  }
`;

function createRibbon(THREE, uniforms, lines) {
  const positions = [];
  const intensities = [];
  for (let side = 0; side < 2; side++) {
    const rows = lines ? (side ? 12 : 19) : side ? 31 : 64;
    const samples = lines ? 160 : side ? 235 : 400;
    for (let row = 0; row < rows; row++) {
      const v = (2 * (row + 0.5)) / rows - 1;
      const rowPhase = 0.23 * Math.sin(row * 1.79);
      for (let j = 0; j < samples; j++) {
        const u = (2 * (j + rowPhase)) / (samples - 1) - 1;
        positions.push(u, v, side);
        const brightness =
          0.64 +
          0.18 * Math.cos(0.06 * j + row * 0.31) +
          0.16 * Math.sin(0.14 * j - row * 0.82);
        intensities.push(brightness);
        if (lines && j > 0 && j < samples - 1) {
          positions.push(u, v, side);
          intensities.push(brightness);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute(
    "intensity",
    new THREE.Float32BufferAttribute(intensities, 1),
  );
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uLine: { value: lines ? 1 : 0 } },
    defines: lines ? {} : { DOTS: 1 },
    vertexShader: fieldVertex,
    fragmentShader: fieldFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const object = lines
    ? new THREE.LineSegments(geometry, material)
    : new THREE.Points(geometry, material);
  // The stored coordinates describe the surface parameters, not its world bounds.
  object.frustumCulled = false;
  object.renderOrder = -3;
  return object;
}

function createGraticule(THREE) {
  const positions = [];
  for (let x = -16; x <= 16; x += 2) {
    positions.push(x, -4.7, -25, x, -4.7, -0.5);
  }
  for (let z = -25; z <= -1; z += 2) {
    positions.push(-16, -4.7, z, 16, -4.7, z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  const material = new THREE.LineBasicMaterial({
    color: 0x82967e,
    transparent: true,
    opacity: 0.046,
    depthWrite: false,
    toneMapped: false,
  });
  const grid = new THREE.LineSegments(geometry, material);
  grid.renderOrder = -4;
  return grid;
}

export function createSignalField(THREE, scene) {
  const uniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uMobile: { value: 0 },
    uPixelRatio: { value: Math.min(globalThis.devicePixelRatio || 1, 2) },
  };
  const group = new THREE.Group();
  group.name = "Oscilloscope field";
  group.add(
    createGraticule(THREE),
    createRibbon(THREE, uniforms, true),
    createRibbon(THREE, uniforms, false),
  );
  scene.add(group);

  return (time, progress, mobile) => {
    uniforms.uTime.value = time;
    uniforms.uProgress.value = progress;
    uniforms.uMobile.value = mobile ? 1 : 0;
  };
}
