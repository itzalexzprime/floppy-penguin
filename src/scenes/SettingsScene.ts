import Phaser from 'phaser';
import { appStorage } from '../save/storage';
import { loadSave } from '../save';
import { addBody, addButton, addMenuBackdrop, addTitle, onResizeRestart } from '../ui/widgets';
import { isMuted, setMuted, unlockAudio } from '../audio/hub';

export class SettingsScene extends Phaser.Scene {
  constructor() {
    super('Settings');
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    addMenuBackdrop(this);
    const save = loadSave(appStorage);
    addTitle(this, cx, height * 0.16, 'Settings', 48);
    const bw = Math.min(340, width - 48);

    addBody(this, cx, height * 0.3, `Username: ${save.username}`, 22);
    addButton(this, cx, height * 0.3 + 70, bw, 58, 'Change username', () => this.scene.start('Name', { settings: true }), 'secondary');

    const soundLabel = () => (isMuted() ? 'Sound: off' : 'Sound: on');
    const sound = addButton(this, cx, height * 0.3 + 150, bw, 58, soundLabel(), () => {
      setMuted(!isMuted());
      if (!isMuted()) unlockAudio();
      (sound.list[1] as Phaser.GameObjects.Text).setText(soundLabel());
    }, 'secondary');

    addButton(this, cx, height * 0.3 + 250, bw, 58, 'Back', () => this.scene.start('Menu'), 'primary');
    onResizeRestart(this);
  }
}
