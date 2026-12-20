import Phaser from 'phaser';
import { appStorage } from '../save/storage';
import { COLORS, FONT_BODY_STACK, FONT_DISPLAY_STACK, hex } from '../theme';
import { loadSave } from '../save';
import { addBody, addButton, addMenuBackdrop, addTitle } from '../ui/widgets';
import { createTextInput, type TextInput } from '../ui/text-input';
import { JoinError, NetClient } from '../net/client';
import { isRoomCode, type ServerMsg } from '../net/protocol';
import type { CoopConfig } from './GameScene';

type Stage = 'choose' | 'room';

const ERRORS: Record<string, string> = {
  'not-found': 'No room with that code',
  full: 'That room is full or already started',
  network: 'Can\'t reach the room server. Try again',
};

export class LobbyScene extends Phaser.Scene {
  private stage: Stage = 'choose';
  private net: NetClient | null = null;
  private status = '';
  private busy = false;
  private codeInput: TextInput | null = null;
  private ui: Phaser.GameObjects.GameObject[] = [];
  private resizeTimer: ReturnType<typeof setTimeout> | null = null;
  private startingGame = false;
  private gone = false;

  constructor() {
    super('Lobby');
  }

  init(): void {
    this.stage = 'choose';
    this.net = null;
    this.status = '';
    this.busy = false;
    this.ui = [];
    this.startingGame = false;
    this.gone = false;
  }

  create(): void {
    this.render();
    const onResize = () => {
      if (this.resizeTimer) clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => this.render(), 150);
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => {
      this.gone = true;
      this.scale.off('resize', onResize);
      if (this.resizeTimer) clearTimeout(this.resizeTimer);
      this.codeInput?.destroy();
      this.codeInput = null;
      if (this.net && !this.startingGame) this.net.close();
    });
  }

  // ---- rendering ---------------------------------------------------------

  private render(): void {
    const keep = this.codeInput?.value() ?? '';
    this.codeInput?.destroy();
    this.codeInput = null;
    this.ui.forEach((o) => o.destroy());
    this.ui = [];
    this.children.removeAll(true);
    addMenuBackdrop(this);
    if (this.stage === 'choose') this.renderChoose(keep);
    else this.renderRoom();
  }

  private renderChoose(keepCode: string): void {
    const { width, height } = this.scale;
    const cx = width / 2;
    const bw = Math.min(340, width - 48);
    addTitle(this, cx, height * 0.14, 'Co-op', 52);

    if (!NetClient.available()) {
      addBody(this, cx, height * 0.3, 'Co-op rooms are not online yet.', 22);
      addButton(this, cx, height * 0.45, bw, 58, 'Back', () => this.scene.start('Menu'), 'primary');
      return;
    }

    addBody(this, cx, height * 0.23, 'Climb together with 2 to 4 players', 20);
    addButton(this, cx, height * 0.36, bw, 62, 'Create room', () => void this.create$(), 'primary');
    addBody(this, cx, height * 0.5, 'or join a friend with their code', 20);
    this.codeInput = createTextInput(keepCode, 'ABCD', () => void this.join$(), { maxLength: 4, uppercase: true });
    this.codeInput.place(cx, height * 0.58, Math.min(220, width - 48));
    addButton(this, cx, height * 0.58 + 76, bw, 58, 'Join room', () => void this.join$(), 'secondary');
    if (this.status) {
      this.add.text(cx, height * 0.58 + 130, this.status, { fontFamily: FONT_BODY_STACK, fontSize: '19px', color: hex(0xb4455f), align: 'center', wordWrap: { width: width - 48 } }).setOrigin(0.5, 0);
    }
    addButton(this, cx, height - 48, Math.min(240, bw), 52, 'Back', () => this.scene.start('Menu'), 'quiet');
  }

  private renderRoom(): void {
    const net = this.net!;
    const { width, height } = this.scale;
    const cx = width / 2;
    const bw = Math.min(340, width - 48);
    addBody(this, cx, height * 0.08, 'Room code', 20);
    this.add.text(cx, height * 0.15, this.roomCode, { fontFamily: FONT_DISPLAY_STACK, fontSize: `${Math.min(88, width / 5)}px`, color: hex(COLORS.ink) }).setOrigin(0.5);
    addBody(this, cx, height * 0.23, 'Share this code with your friends', 18);

    let y = height * 0.31;
    for (const p of net.players) {
      this.playerRow(cx, y, Math.min(360, width - 48), p.name, p.host ? 'Host' : p.id === net.id ? 'You' : '');
      y += 46;
    }
    y += 14;

    if (net.host) {
      const half = (bw - 12) / 2;
      this.toggle(cx - half / 2 - 6, y, half, 'Normal', net.mode === 'normal', () => this.changeSettings('normal', net.ropy));
      this.toggle(cx + half / 2 + 6, y, half, 'Hardcore', net.mode === 'hardcore', () => this.changeSettings('hardcore', net.ropy));
      y += 62;
      this.toggle(cx, y, bw, net.ropy ? 'Funny mode Ropy: on' : 'Funny mode Ropy: off', net.ropy, () => this.changeSettings(net.mode, !net.ropy));
      y += 74;
      addButton(this, cx, y, bw, 62, 'Start climb', () => this.tryStart(), 'primary');
      y += 62;
    } else {
      addBody(this, cx, y + 8, `${net.mode === 'hardcore' ? 'Hardcore' : 'Normal'}, Ropy ${net.ropy ? 'on' : 'off'}`, 22);
      addBody(this, cx, y + 48, 'Waiting for the host to start', 20);
      y += 60;
    }
    if (this.status) {
      this.add.text(cx, y + 24, this.status, { fontFamily: FONT_BODY_STACK, fontSize: '19px', color: hex(0xb4455f), align: 'center', wordWrap: { width: width - 48 } }).setOrigin(0.5, 0);
    }
    addButton(this, cx, height - 48, Math.min(240, bw), 52, 'Leave room', () => this.leaveRoom(), 'quiet');
  }

  private roomCode = '';

  private playerRow(cx: number, y: number, w: number, name: string, tag: string): void {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1).fillRoundedRect(cx - w / 2, y - 20, w, 40, 14);
    g.lineStyle(2, COLORS.ink, 1).strokeRoundedRect(cx - w / 2, y - 20, w, 40, 14);
    this.add.text(cx - w / 2 + 16, y, name, { fontFamily: FONT_BODY_STACK, fontSize: '20px', fontStyle: 'bold', color: hex(COLORS.ink) }).setOrigin(0, 0.5);
    if (tag) this.add.text(cx + w / 2 - 14, y, tag, { fontFamily: FONT_BODY_STACK, fontSize: '16px', color: hex(COLORS.ink) }).setOrigin(1, 0.5).setAlpha(0.7);
  }

  private toggle(x: number, y: number, w: number, label: string, on: boolean, onClick: () => void): void {
    const g = this.add.graphics();
    g.fillStyle(on ? COLORS.pink : 0xffffff, 1).fillRoundedRect(x - w / 2, y - 24, w, 48, 16);
    g.lineStyle(on ? 4 : 2, COLORS.ink, 1).strokeRoundedRect(x - w / 2, y - 24, w, 48, 16);
    this.add.text(x, y, label, { fontFamily: FONT_DISPLAY_STACK, fontSize: '22px', color: hex(COLORS.ink) }).setOrigin(0.5);
    this.add.zone(x, y, w, 48).setInteractive({ useHandCursor: true }).on('pointerup', onClick);
  }

  // ---- actions -----------------------------------------------------------

  private async create$(): Promise<void> {
    if (this.busy) return;
    this.setStatus('Creating a room…', true);
    try {
      const code = await NetClient.createRoom();
      await this.enter(code);
    } catch (e) {
      this.fail(e);
    }
  }

  private async join$(): Promise<void> {
    if (this.busy) return;
    const code = (this.codeInput?.value() ?? '').trim().toUpperCase();
    if (!isRoomCode(code)) {
      this.setStatus('Enter the 4-letter code', false);
      return;
    }
    this.setStatus('Joining…', true);
    try {
      await this.enter(code);
    } catch (e) {
      this.fail(e);
    }
  }

  private async enter(code: string): Promise<void> {
    const save = loadSave(appStorage);
    const net = new NetClient();
    await net.connect(code, save.username, { skin: save.equipped.skin, hat: save.equipped.hat });
    if (this.gone) {
      net.close();
      return;
    }
    this.net = net;
    this.roomCode = code;
    net.onMessage = (m) => this.onNet(m);
    net.onClose = () => {
      if (this.startingGame) return;
      this.net = null;
      this.stage = 'choose';
      this.setStatus('Lost the connection to the room', false);
    };
    this.busy = false;
    this.stage = 'room';
    this.status = '';
    this.render();
  }

  private fail(e: unknown): void {
    const reason = e instanceof JoinError ? e.reason : 'network';
    this.setStatus(ERRORS[reason] ?? ERRORS.network!, false);
  }

  private setStatus(text: string, busy: boolean): void {
    if (this.gone) return;
    this.status = text;
    this.busy = busy;
    this.render();
  }

  private onNet(m: ServerMsg): void {
    if (m.t === 'players' || m.t === 'settings') {
      this.render();
    } else if (m.t === 'host-left') {
      this.leaveRoom('The host left the room');
    } else if (m.t === 'start') {
      this.startGame();
    }
  }

  private changeSettings(mode: 'normal' | 'hardcore', ropy: boolean): void {
    this.net?.send({ t: 'settings', mode, ropy });
  }

  private tryStart(): void {
    if (!this.net) return;
    if (this.net.players.length < 2) {
      this.status = 'Wait for at least one more player';
      this.render();
      return;
    }
    this.net.send({ t: 'start' });
  }

  private startGame(): void {
    const net = this.net;
    if (!net || this.startingGame) return;
    this.startingGame = true;
    const coop: CoopConfig = { net, selfId: net.id, isHost: net.host, players: net.players, ropy: net.ropy };
    this.scene.start('Game', { mode: net.mode, coop });
  }

  private leaveRoom(notice?: string): void {
    this.net?.close();
    this.net = null;
    if (notice) {
      this.scene.start('Menu', { notice });
      return;
    }
    this.stage = 'choose';
    this.status = '';
    this.render();
  }
}
