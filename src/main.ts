import Phaser from 'phaser';
import { COLORS, hex } from './theme';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { WinScene } from './scenes/WinScene';
import { NameScene } from './scenes/NameScene';
import { MenuScene } from './scenes/MenuScene';
import { SettingsScene } from './scenes/SettingsScene';
import { WardrobeScene } from './scenes/WardrobeScene';
import { LobbyScene } from './scenes/LobbyScene';
import { PauseScene } from './scenes/PauseScene';

async function loadFonts(): Promise<void> {
  if (!('fonts' in document)) return;
  const loads = Promise.all([document.fonts.load('28px "Baloo 2"'), document.fonts.load('20px "Nunito"')]);
  const timeout = new Promise((resolve) => setTimeout(resolve, 2000));
  await Promise.race([loads, timeout]).catch(() => undefined);
}

async function start(): Promise<void> {
  await loadFonts();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: hex(COLORS.ice),
    scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
    physics: { default: 'matter', matter: { gravity: { x: 0, y: 1.2 } } },
    scene: [BootScene, NameScene, MenuScene, SettingsScene, WardrobeScene, LobbyScene, GameScene, WinScene, PauseScene],
  });
  if (import.meta.env.DEV) (window as unknown as { __fp: Phaser.Game }).__fp = game;
}

void start();
