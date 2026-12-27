import { Container, Sprite, type Texture } from 'pixi.js';

const GRID_W = 128;
const GRID_H = 72;

/**
 * The leaves, flowers and rocks painted into a pond background, lifted off by `blender/banks.py`. They stand above
 * the water, so koi and turtles swim beneath them.
 */
export class BankLayer {
  readonly container = new Container();
  private sprite: Sprite | null = null;
  private solid: Uint8ClampedArray | null = null;
  private width = 1;
  private height = 1;

  setTexture(texture: Texture | null): void {
    this.sprite?.destroy();
    this.sprite = null;
    this.solid = null;
    if (!texture) return;
    this.sprite = new Sprite(texture);
    this.sprite.anchor.set(0.5);
    this.container.addChild(this.sprite);

    // A small copy tells where the banks are.
    const canvas = document.createElement('canvas');
    canvas.width = GRID_W;
    canvas.height = GRID_H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const picture = texture.source.resource as CanvasImageSource | undefined;
    if (ctx && picture) {
      ctx.drawImage(picture, 0, 0, GRID_W, GRID_H);
      this.solid = ctx.getImageData(0, 0, GRID_W, GRID_H).data;
    }
    this.fit();
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.fit();
  }

  /** Covers the screen exactly as the background does. */
  private fit(): void {
    if (!this.sprite) return;
    const { texture } = this.sprite;
    this.sprite.scale.set(Math.max(this.width / texture.width, this.height / texture.height));
    this.sprite.position.set(this.width / 2, this.height / 2);
  }

  /** True where a bank stands at this place on the screen. */
  covers(x: number, y: number): boolean {
    if (!this.sprite || !this.solid) return false;
    const u = (x - this.sprite.x) / this.sprite.width + 0.5;
    const v = (y - this.sprite.y) / this.sprite.height + 0.5;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
    return this.solid[(Math.floor(v * GRID_H) * GRID_W + Math.floor(u * GRID_W)) * 4 + 3] > 110;
  }
}
