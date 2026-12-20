import Phaser from 'phaser';
import { appStorage } from '../save/storage';
import { COLORS, FONT_BODY_STACK, hex } from '../theme';
import { equipHat, equipSkin, loadSave, lockHint, writeSave, type HatId, type SkinId } from '../save';
import { addBody, addButton, addMenuBackdrop, addTitle, onResizeRestart } from '../ui/widgets';
import { drawPenguin } from '../art/penguin-art';

const HATS: { id: HatId | null; label: string }[] = [
  { id: null, label: 'No hat' }, { id: 'beanie', label: 'Bobble beanie' }, { id: 'crown', label: 'Tiny crown' },
];
const SKINS: { id: SkinId; label: string }[] = [
  { id: 'classic', label: 'Classic' }, { id: 'mint', label: 'Mint' }, { id: 'lilac', label: 'Lilac' }, { id: 'golden', label: 'Golden belly' },
];

export class WardrobeScene extends Phaser.Scene {
  constructor() {
    super('Wardrobe');
  }

  create(): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    addMenuBackdrop(this);
    const save = loadSave(appStorage);
    addTitle(this, cx, height * 0.09, 'Wardrobe', 44);

    const peng = this.add.graphics().setPosition(cx, height * 0.2);
    const k = Math.min(3, width / 170, height / 260);
    drawPenguin(peng, { skin: save.equipped.skin, hat: save.equipped.hat }, { squashX: k, squashY: k, facing: 1, charge: 0 });

    const bw = Math.min(360, width - 48);
    let y = height * 0.37;
    const rowH = Math.max(34, Math.min(50, (height - 110 - y - 120) / 7));
    addBody(this, cx, y, 'Hats', 22);
    y += 38;
    for (const hat of HATS) {
      const owned = hat.id === null || save.hats.includes(hat.id);
      const on = save.equipped.hat === hat.id;
      this.row(cx, y, bw, rowH - 8, hat.label, owned, on, owned ? '' : lockHint('hat'), () => {
        writeSave(appStorage, equipHat(loadSave(appStorage), hat.id));
        this.scene.restart();
      });
      y += rowH;
    }
    y += 12;
    addBody(this, cx, y, 'Skins', 22);
    y += 38;
    for (const skin of SKINS) {
      const owned = save.skins.includes(skin.id);
      const on = save.equipped.skin === skin.id;
      this.row(cx, y, bw, rowH - 8, skin.label, owned, on, owned ? '' : lockHint('skin'), () => {
        writeSave(appStorage, equipSkin(loadSave(appStorage), skin.id));
        this.scene.restart();
      });
      y += rowH;
    }
    addButton(this, cx, height - 40, Math.min(240, bw), 52, 'Back', () => this.scene.start('Menu'), 'primary');
    onResizeRestart(this);
  }

  private row(cx: number, y: number, w: number, h: number, label: string, owned: boolean, equipped: boolean, hint: string, onPick: () => void): void {
    const g = this.add.graphics();
    g.fillStyle(equipped ? COLORS.pink : owned ? 0xffffff : COLORS.ice, 1).fillRoundedRect(cx - w / 2, y - h / 2, w, h, 14);
    g.lineStyle(equipped ? 3 : 2, COLORS.ink, owned ? 1 : 0.45).strokeRoundedRect(cx - w / 2, y - h / 2, w, h, 14);
    this.add.text(cx - w / 2 + 16, y, label, { fontFamily: FONT_BODY_STACK, fontSize: '20px', color: hex(COLORS.ink) }).setOrigin(0, 0.5).setAlpha(owned ? 1 : 0.55);
    const right = equipped ? 'Equipped' : hint;
    if (right) this.add.text(cx + w / 2 - 14, y, right, { fontFamily: FONT_BODY_STACK, fontSize: '15px', color: hex(COLORS.ink) }).setOrigin(1, 0.5).setAlpha(0.75);
    if (owned && !equipped) {
      const hit = this.add.zone(cx, y, w, h).setInteractive({ useHandCursor: true });
      hit.on('pointerup', onPick);
    }
  }
}
