import type Phaser from 'phaser';

type Placeable = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Transform;

/** Pins an object to a screen position even when the main camera is zoomed. */
export function placeHud(scene: Phaser.Scene, obj: Placeable, screenX: number, screenY: number): void {
  const cam = scene.cameras.main;
  const z = cam.zoom;
  obj.setScrollFactor(0);
  obj.setScale(1 / z);
  obj.setPosition(cam.width / 2 + (screenX - cam.width / 2) / z, cam.height / 2 + (screenY - cam.height / 2) / z);
}
