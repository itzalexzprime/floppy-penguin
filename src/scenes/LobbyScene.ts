import Phaser from 'phaser';
import { addBody, addButton, addMenuBackdrop, addTitle } from '../ui/widgets';

/** Placeholder until Task 12 replaces it with the real co-op lobby. */
export class LobbyScene extends Phaser.Scene {
  constructor() {
    super('Lobby');
  }
  create(): void {
    const { width, height } = this.scale;
    addMenuBackdrop(this);
    addTitle(this, width / 2, height * 0.3, 'Co-op', 48);
    addBody(this, width / 2, height * 0.4, 'Co-op rooms are coming online soon.', 22);
    addButton(this, width / 2, height * 0.55, 240, 56, 'Back', () => this.scene.start('Menu'), 'primary');
  }
}
