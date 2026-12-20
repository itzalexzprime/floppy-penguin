import Phaser from 'phaser';
import { COLORS, FONT_BODY_STACK, FONT_DISPLAY_STACK, hex } from '../theme';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

export function addButton(
  scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, onClick: () => void, variant: ButtonVariant = 'secondary',
): Phaser.GameObjects.Container {
  const fill = variant === 'primary' ? COLORS.pink : variant === 'secondary' ? 0xffffff : COLORS.ice;
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear();
    const dy = pressed ? 3 : 0;
    if (!pressed) g.fillStyle(COLORS.ink, 0.18).fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 18);
    g.fillStyle(fill, 1).fillRoundedRect(-w / 2, -h / 2 + dy, w, h, 18);
    g.lineStyle(3, COLORS.ink, 1).strokeRoundedRect(-w / 2, -h / 2 + dy, w, h, 18);
  };
  draw(false);
  const text = scene.add.text(0, 0, label, { fontFamily: FONT_DISPLAY_STACK, fontSize: `${Math.min(30, h * 0.5)}px`, color: hex(COLORS.ink) }).setOrigin(0.5);
  if (text.width > w - 24) text.setScale((w - 24) / text.width);
  const hit = scene.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
  const box = scene.add.container(x, y, [g, text, hit]);
  hit.on('pointerdown', () => { draw(true); text.y = 3; });
  hit.on('pointerout', () => { draw(false); text.y = 0; });
  hit.on('pointerup', () => { draw(false); text.y = 0; onClick(); });
  return box;
}

export function addTitle(scene: Phaser.Scene, x: number, y: number, text: string, size: number): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, { fontFamily: FONT_DISPLAY_STACK, fontSize: `${size}px`, color: hex(COLORS.ink) }).setOrigin(0.5);
}

export function addBody(scene: Phaser.Scene, x: number, y: number, text: string, size = 20, align = 'center'): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, { fontFamily: FONT_BODY_STACK, fontSize: `${size}px`, color: hex(COLORS.ink), align }).setOrigin(0.5);
}

/** Pastel mountains and sky so menus feel part of the same world as the climb. */
export function addMenuBackdrop(scene: Phaser.Scene): void {
  const { width, height } = scene.scale;
  scene.cameras.main.setBackgroundColor(hex(COLORS.ice));
  const g = scene.add.graphics().setDepth(-10);
  const layers: [number, number, number][] = [
    [COLORS.backdrop1, 0.62, 170],
    [COLORS.backdrop2, 0.74, 120],
    [COLORS.backdrop3, 0.86, 80],
  ];
  layers.forEach(([color, baseK, amp], li) => {
    g.fillStyle(color, 1);
    const base = height * baseK;
    g.fillRect(0, base, width, height - base);
    const step = 110 - li * 20;
    for (let x = -step; x < width + step; x += step) {
      const peak = base - amp * (0.4 + (((x * 7 + li * 13) % 17) / 17) * 0.6);
      g.fillTriangle(x - step * 0.15, base + 2, x + step * 1.15, base + 2, x + step / 2, peak);
    }
  });
}

export function onResizeRestart(scene: Phaser.Scene, data?: object): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const handler = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => scene.scene.restart(data), 150);
  };
  scene.scale.on('resize', handler);
  scene.events.once('shutdown', () => {
    if (timer) clearTimeout(timer);
    scene.scale.off('resize', handler);
  });
}
