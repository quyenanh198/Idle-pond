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
uniform vec3 uShallowColor;
uniform float uIntensity;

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
      o = 0.5 + 0.44 * sin(t + 6.2831 * o);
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
  return pow(clamp(1.0 - edge * 2.55, 0.0, 1.0), 3.1);
}

void main(void) {
  vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  vec2 uv = vTextureCoord * aspect;

  // Multi-layered current drift for hypnotic shimmering caustics
  vec2 driftA = uv * 5.6 + vec2(uTime * 0.16, -uTime * 0.1);
  driftA += 0.2 * vec2(sin(uv.y * 5.5 + uTime * 0.72), cos(uv.x * 5.2 - uTime * 0.58));

  vec2 driftB = uv * 8.4 + vec2(-uTime * 0.12, uTime * 0.14);
  driftB += 0.16 * vec2(cos(uv.y * 7.8 - uTime * 0.52), sin(uv.x * 7.2 + uTime * 0.64));

  float c1 = voronoiCaustic(driftA, uTime * 0.65);
  float c2 = voronoiCaustic(driftB, uTime * 0.54 + 1.9);
  float caustic = clamp(c1 * 0.78 + c2 * 0.58, 0.0, 1.0);

  // Stronger sunlit turquoise-gold caustics in top-right and bottom-left shallows
  // Spec-compliant GLSL smoothstep (edge0 < edge1) to avoid undefined behavior across GPUs
  float dTR = length((vTextureCoord - vec2(0.9, 0.12)) * vec2(1.0, 1.25));
  float dBL = length((vTextureCoord - vec2(0.11, 0.88)) * vec2(1.0, 1.25));
  float maskTR = 1.0 - smoothstep(0.06, 0.56, dTR);
  float maskBL = 1.0 - smoothstep(0.05, 0.52, dBL);
  float shallowBoost = clamp(maskTR * 1.25 + maskBL * 1.25, 0.0, 1.35);

  // Keep deep center calm so koi colors pop vividly
  float strength = mix(0.09, 1.08, clamp(shallowBoost, 0.0, 1.0));
  vec3 tint = mix(uColor, uShallowColor, clamp(shallowBoost * 0.85, 0.0, 1.0));

  float light = caustic * strength * uIntensity;
  finalColor = vec4(tint * light, light * 0.92);
}
`;

interface CausticsPreset {
  color: [number, number, number];
  shallowColor: [number, number, number];
  intensity: number;
}

const TIME_PRESETS: Record<TimeOfDay, CausticsPreset> = {
  morning: {
    color: [0.65, 0.96, 0.9],
    shallowColor: [1.0, 0.96, 0.78],
    intensity: 0.55,
  },
  noon: {
    color: [0.58, 0.98, 0.96],
    shallowColor: [0.96, 1.0, 0.8],
    intensity: 0.68,
  },
  sunset: {
    color: [0.95, 0.72, 0.52],
    shallowColor: [1.0, 0.86, 0.58],
    intensity: 0.56,
  },
  night: {
    color: [0.28, 0.62, 0.85],
    shallowColor: [0.52, 0.84, 0.96],
    intensity: 0.28,
  },
};

/**
 * Layer 1 — Bright sunlit Voronoi caustics concentrated in the rocky shallows.
 */
export class CausticsLayer {
  readonly container = new Container();
  private sprite: Sprite;
  private filter: Filter | null = null;
  private elapsed = 0;
  private width = 1280;
  private height = 720;

  private curColor: [number, number, number] = [...TIME_PRESETS.noon.color];
  private curShallowColor: [number, number, number] = [...TIME_PRESETS.noon.shallowColor];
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
            uShallowColor: {
              value: new Float32Array(this.curShallowColor),
              type: 'vec3<f32>',
            },
            uIntensity: { value: this.curIntensity, type: 'f32' },
          },
        },
      });
      this.sprite.filters = [this.filter];
      this.sprite.alpha = 1;
    } catch {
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
    for (let i = 0; i < 3; i++) {
      this.curColor[i] = lerp(this.curColor[i], this.targetPreset.color[i], blend);
      this.curShallowColor[i] = lerp(
        this.curShallowColor[i],
        this.targetPreset.shallowColor[i],
        blend,
      );
    }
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
      const scol = u.uShallowColor as Float32Array;
      scol[0] = this.curShallowColor[0];
      scol[1] = this.curShallowColor[1];
      scol[2] = this.curShallowColor[2];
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
