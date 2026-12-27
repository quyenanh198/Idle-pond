import { Container, Filter, GlProgram, Sprite, Texture } from 'pixi.js';
import type { TimeOfDay } from '../types';
import { lerp } from '../utils/random';

const CAUSTICS_VERTEX = `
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

const CAUSTICS_FRAGMENT = `
precision highp float;

in vec2 vTextureCoord;
out vec4 finalColor;

uniform float uTime;
uniform vec2 uResolution;
uniform vec3 uColor;
uniform float uIntensity;

// Smooth cellular Voronoi distance for realistic sunlit water caustics
vec2 hash22(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453123);
}

float voronoiCaustic(vec2 uv, float t) {
  vec2 n = floor(uv);
  vec2 f = fract(uv);
  float m1 = 8.0;
  float m2 = 8.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.42 * sin(t + 6.2831 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < m1) {
        m2 = m1;
        m1 = d;
      } else if (d < m2) {
        m2 = d;
      }
    }
  }
  float edge = sqrt(m2) - sqrt(m1);
  return pow(clamp(1.0 - edge * 2.2, 0.0, 1.0), 3.4);
}

void main(void) {
  vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  vec2 uv = vTextureCoord * aspect;

  // Gently warp coordinates for organic water surface refraction
  vec2 driftA = uv * 5.2 + vec2(uTime * 0.14, -uTime * 0.09);
  driftA += 0.18 * vec2(sin(uv.y * 6.0 + uTime * 0.7), cos(uv.x * 5.5 - uTime * 0.6));

  vec2 driftB = uv * 7.8 + vec2(-uTime * 0.11, uTime * 0.13);
  driftB += 0.14 * vec2(cos(uv.y * 8.0 - uTime * 0.55), sin(uv.x * 7.5 + uTime * 0.62));

  float c1 = voronoiCaustic(driftA, uTime * 0.62);
  float c2 = voronoiCaustic(driftB, uTime * 0.51 + 1.7);

  float caustic = clamp(c1 * 0.72 + c2 * 0.55, 0.0, 1.0);

  // Softly fade near far edges where shoreline boulders sit
  vec2 centered = (vTextureCoord - 0.5) * 2.0;
  float radial = length(centered * vec2(0.95, 1.0));
  float mask = smoothstep(1.38, 0.35, radial);

  float light = caustic * mask * uIntensity;
  finalColor = vec4(uColor * light, light * 0.85);
}
`;

interface CausticsPreset {
  color: [number, number, number];
  intensity: number;
}

const TIME_PRESETS: Record<TimeOfDay, CausticsPreset> = {
  morning: { color: [0.82, 0.98, 0.92], intensity: 0.36 },
  noon: { color: [0.76, 1.0, 0.98], intensity: 0.44 },
  sunset: { color: [1.0, 0.76, 0.52], intensity: 0.38 },
  night: { color: [0.34, 0.62, 0.82], intensity: 0.2 },
};

/**
 * Layer 1 — Animated Sunlit Caustics via custom PixiJS v8 GLSL shader.
 */
export class CausticsLayer {
  readonly container = new Container();
  private sprite: Sprite;
  private filter: Filter | null = null;
  private elapsed = 0;
  private width = 1280;
  private height = 720;

  private curColor: [number, number, number] = [...TIME_PRESETS.noon.color];
  private curIntensity = TIME_PRESETS.noon.intensity;
  private targetPreset: CausticsPreset = TIME_PRESETS.noon;

  constructor() {
    this.container.label = 'caustics-layer';
    this.sprite = new Sprite(Texture.WHITE);
    this.sprite.blendMode = 'add';
    this.container.addChild(this.sprite);

    try {
      const glProgram = GlProgram.from({
        vertex: CAUSTICS_VERTEX,
        fragment: CAUSTICS_FRAGMENT,
      });
      this.filter = new Filter({
        glProgram,
        resources: {
          causticsUniforms: {
            uTime: { value: 0, type: 'f32' },
            uResolution: { value: new Float32Array([1280, 720]), type: 'vec2<f32>' },
            uColor: {
              value: new Float32Array(this.curColor),
              type: 'vec3<f32>',
            },
            uIntensity: { value: this.curIntensity, type: 'f32' },
          },
        },
      });
      this.sprite.filters = [this.filter];
      this.sprite.alpha = 1;
    } catch {
      // Graceful fallback if custom filter compilation fails
      this.filter = null;
      this.sprite.alpha = 0.04;
      this.sprite.tint = 0x7ff5ea;
    }
  }

  setTimeOfDay(timeOfDay: TimeOfDay): void {
    this.targetPreset = TIME_PRESETS[timeOfDay];
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.sprite.width = this.width;
    this.sprite.height = this.height;

    if (this.filter) {
      const res = this.filter.resources.causticsUniforms.uniforms
        .uResolution as Float32Array;
      res[0] = this.width;
      res[1] = this.height;
    }
  }

  update(dt: number): void {
    this.elapsed += dt;

    const blend = Math.min(1, dt * 1.4);
    this.curColor[0] = lerp(this.curColor[0], this.targetPreset.color[0], blend);
    this.curColor[1] = lerp(this.curColor[1], this.targetPreset.color[1], blend);
    this.curColor[2] = lerp(this.curColor[2], this.targetPreset.color[2], blend);
    this.curIntensity = lerp(
      this.curIntensity,
      this.targetPreset.intensity,
      blend,
    );

    if (this.filter) {
      const u = this.filter.resources.causticsUniforms.uniforms;
      u.uTime = this.elapsed;
      u.uIntensity = this.curIntensity;
      const col = u.uColor as Float32Array;
      col[0] = this.curColor[0];
      col[1] = this.curColor[1];
      col[2] = this.curColor[2];
    }
  }

  destroy(): void {
    if (this.filter) {
      this.filter.destroy();
      this.filter = null;
    }
    this.container.destroy({ children: true });
  }
}
