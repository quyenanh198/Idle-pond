import { Filter, GlProgram } from 'pixi.js';
import { graphicsConfig } from '../config/graphicsConfig';

const REFRACTION_VERTEX = `
in vec2 aPosition;
out vec2 vTextureCoord;

uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;

vec4 filterVertexPosition(void) {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  return vec4(position, 0.0, 1.0);
}

vec2 filterTextureCoord(void) {
  return aPosition * (uOutputFrame.zw * uInputSize.zw);
}

void main(void) {
  gl_Position = filterVertexPosition();
  vTextureCoord = filterTextureCoord();
}
`;

const REFRACTION_FRAGMENT = `
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform sampler2D uTexture;
uniform float uTime;
uniform float uPixelAmplitude;
uniform vec4 uInputSize;

void main(void) {
  vec2 uv = vTextureCoord;
  vec2 safeSize = max(uInputSize.xy, vec2(1.0));
  float aspect = safeSize.x / safeSize.y;
  vec2 p = vec2(uv.x * aspect, uv.y);

  float waveX =
    sin(p.y * 16.0 + uTime * 1.45) * 0.55 +
    sin(p.y * 29.0 - p.x * 11.0 + uTime * 2.1) * 0.3 +
    cos(p.x * 14.0 + p.y * 8.0 - uTime * 1.15) * 0.15;

  float waveY =
    cos(p.x * 15.0 - uTime * 1.35) * 0.52 +
    sin(p.x * 27.0 + p.y * 13.0 + uTime * 1.85) * 0.32 +
    sin(p.y * 18.0 - uTime * 1.05) * 0.16;

  // Convert pixel amplitude into UV units for consistent strength across 1x/2x DPR
  vec2 uvAmp = vec2(uPixelAmplitude) / safeSize;
  vec2 offset = vec2(waveX, waveY) * uvAmp;
  vec2 sampleUv = clamp(uv + offset, vec2(0.001), vec2(0.999));

  vec4 color = texture(uTexture, sampleUv);

  // Faint moving specular current shimmer across the water plane
  float crest = sin(p.x * 12.0 + p.y * 9.0 - uTime * 1.25 + waveX * 1.4);
  float shimmer = smoothstep(0.76, 1.0, crest) * 0.025;
  color.rgb += vec3(0.42, 0.88, 0.85) * shimmer;

  finalColor = color;
}
`;

/**
 * Custom PixiJS v8 GLSL filter that creates a gentle, continuous
 * living water-current refraction (làn nước gợn lăn tăn) in pixel units.
 */
export function createWaterRefractionFilter(): Filter | null {
  try {
    const glProgram = GlProgram.from({
      vertex: REFRACTION_VERTEX,
      fragment: REFRACTION_FRAGMENT,
    });
    return new Filter({
      glProgram,
      padding: 6,
      resources: {
        waterUniforms: {
          uTime: { value: 0, type: 'f32' },
          uPixelAmplitude: { value: graphicsConfig.refractionPx, type: 'f32' },
        },
      },
    });
  } catch {
    return null;
  }
}

export function updateWaterRefractionFilter(
  filter: Filter | null,
  elapsed: number,
  pixelAmplitude = graphicsConfig.refractionPx,
): void {
  if (!filter) return;
  const u = filter.resources.waterUniforms.uniforms;
  u.uTime = elapsed;
  u.uPixelAmplitude = pixelAmplitude;
}
