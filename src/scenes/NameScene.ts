import Phaser from 'phaser';
import { appStorage } from '../save/storage';
import { COLORS, FONT_BODY_STACK, hex } from '../theme';
import { loadSave, rename, writeSave } from '../save';
import { createTextInput, type TextInput } from '../ui/text-input';
import { addBody, addButton, addMenuBackdrop, addTitle, onResizeRestart } from '../ui/widgets';
import { drawPenguin } from '../art/penguin-art';

export type NameData = { settings?: boolean };

export class NameScene extends Phaser.Scene {
  private input$: TextInput | null = null;
  private error!: Phaser.GameObjects.Text;
  private fromSettings = false;

  constructor() {
    super('Name');
  }

  init(data: NameData): void {
    this.fromSettings = data?.settings === true;
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    addMenuBackdrop(this);
    const save = loadSave(appStorage);

    const peng = this.add.graphics().setPosition(cx, height * 0.2);
    drawPenguin(peng, { skin: save.equipped.skin, hat: save.equipped.hat }, { squashX: 2, squashY: 2, facing: 1, charge: 0 });
    this.tweens.add({ targets: peng, y: peng.y - 10, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    addTitle(this, cx, height * 0.36, this.fromSettings ? 'Change your name' : 'Pick a username', 44);
    addBody(this, cx, height * 0.43, this.fromSettings ? 'Other players see this in co-op' : 'No email needed. You can change it later in settings.', 20);

    const inputW = Math.min(360, width - 48);
    this.input$ = createTextInput(save.username, 'Username', () => this.submit());
    this.input$.place(cx, height * 0.53, inputW);
    this.input$.focus();
    this.error = this.add.text(cx, height * 0.53 + 46, '', { fontFamily: FONT_BODY_STACK, fontSize: '18px', color: hex(0xb4455f) }).setOrigin(0.5);

    addButton(this, cx, height * 0.53 + 110, Math.min(300, width - 48), 60, this.fromSettings ? 'Save name' : 'Start climbing', () => this.submit(), 'primary');
    if (this.fromSettings) addButton(this, cx, height * 0.53 + 186, Math.min(300, width - 48), 52, 'Cancel', () => this.leave(), 'quiet');

    this.events.once('shutdown', () => { this.input$?.destroy(); this.input$ = null; });
    onResizeRestart(this, { settings: this.fromSettings });
    void COLORS;
  }

  private submit(): void {
    const next = rename(loadSave(appStorage), this.input$?.value() ?? '');
    if (!next) {
      this.error.setText('Enter a name');
      this.input$?.focus();
      return;
    }
    writeSave(appStorage, next);
    this.leave();
  }

  private leave(): void {
    this.scene.start(this.fromSettings ? 'Settings' : 'Menu');
  }
}
