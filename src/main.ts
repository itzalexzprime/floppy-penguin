import Phaser from 'phaser';
import { COLORS, hex } from './theme';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: hex(COLORS.ice),
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  physics: { default: 'matter', matter: { gravity: { x: 0, y: 1.2 } } },
  scene: [BootScene, GameScene],
});

if (import.meta.env.DEV) (window as unknown as { __fp: Phaser.Game }).__fp = game;
