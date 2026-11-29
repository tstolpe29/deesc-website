import { Color } from "three";

// Distinct surface finishes let the two assemblies read at a glance in the green studio light.
const finishes = {
  "Graphite laminate": "#303e3b",
  "Plate edge": "#82908c",
  "Brushed aluminum": "#869694",
  "Molded composite": "#37433f",
  "Rotor bell": "#525957",
  "Battery sleeve": "#47534b",
  "Woven band": "#212a26",
  "Ceramic lens": "#172920",
  "Blue optical glass": "#467b72",
  "Ice marker": "#d1ff6b",
  "Warm metal": "#b9713e",
  "Smoked blades": "#5a6960",
  Laminate: "#285b47",
  Rim: "#9d9c56",
  Bronze: "#b78f4e",
  Graphite: "#303633",
  Metal: "#9da9a1",
  "Dark port": "#131916",
  Carbon: "#2a302c",
  Ivory: "#cbbfa2",
  Indicator: "#cdff89",
  Ceramic: "#a87552",
};
export function finishModel(model, sweep) {
  const seen = new Set();
  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    const material = object.material;
    if (seen.has(material)) return;
    seen.add(material);
    if (finishes[material.name])
      material.color = new Color(finishes[material.name]);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.sweep = sweep;
      shader.vertexShader =
        "varying vec3 scanPosition;\n" +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nscanPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;",
        );
      shader.fragmentShader =
        "uniform float sweep; varying vec3 scanPosition;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        float edge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.3);
        float scanDistance = abs(scanPosition.y + scanPosition.x * 0.16 - sweep);
        float sweepLight = exp(-scanDistance * 13.0);
        float line = pow(0.5 + 0.5 * cos(scanPosition.y * 245.0), 6.0);
        outgoingLight += vec3(0.23,0.37,0.10) * edge * 0.63;
        outgoingLight += vec3(0.45,0.92,0.14) * sweepLight * (0.23 + line * 0.86);
        #include <opaque_fragment>`,
        );
    };
  });
}
