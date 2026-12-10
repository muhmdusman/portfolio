import { Vector3 } from "three";
import { Sky } from "three/addons/objects/Sky.js";

/**
 * Daylight sky: three.js' Preetham sky with its built-in cloud layer, which
 * drifts with `time`. The output is scaled to sit under ACES tone mapping
 * at the scene's exposure (the stock shader assumes an exposure of ~0.5).
 */

/** Late-morning sun from the south-east, about 38 degrees up. */
export const SUN_DIRECTION = new Vector3(0.42, 0.62, 0.66).normalize();

export function createSky(mobile: boolean) {
  const sky = new Sky();
  sky.name = "sky";
  sky.scale.setScalar(900);
  sky.frustumCulled = false;
  const material = sky.material;
  material.fragmentShader = material.fragmentShader
    .replace("uniform float time;", "uniform float time;\n\t\tuniform float skyExposure;")
    .replace("gl_FragColor = vec4( texColor, 1.0 );", "gl_FragColor = vec4( texColor * skyExposure, 1.0 );");
  if (mobile) material.fragmentShader = material.fragmentShader.replace("i < 4; i ++", "i < 3; i ++");
  const u = material.uniforms;
  u.skyExposure = { value: 0.58 };
  u.turbidity.value = 2.6;
  u.rayleigh.value = 1.25;
  u.mieCoefficient.value = 0.0045;
  u.mieDirectionalG.value = 0.84;
  u.sunPosition.value.copy(SUN_DIRECTION);
  u.cloudCoverage.value = 0.46;
  u.cloudDensity.value = 0.6;
  u.cloudElevation.value = 0.6;
  u.cloudScale.value = 0.00022;
  // fast enough that the clouds visibly drift while you stand on the roof
  u.cloudSpeed.value = 0.00006;
  material.needsUpdate = true;
  return {
    mesh: sky,
    update(time: number, cameraPosition: Vector3) {
      u.time.value = time;
      sky.position.copy(cameraPosition);
    },
    dispose() {
      sky.geometry.dispose();
      material.dispose();
    },
  };
}

export type SkyParts = ReturnType<typeof createSky>;
