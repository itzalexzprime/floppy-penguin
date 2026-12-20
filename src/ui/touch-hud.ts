export type Rect = { x: number; y: number; w: number; h: number };
export type HudLayout = { pauseBtn: Rect; muteBtn: Rect; safeInset: number };

const BTN = 48;
const MARGIN = 16;
const GAP = 12;

export function orientationOf(viewW: number, viewH: number): 'portrait' | 'landscape' {
  return viewH > viewW ? 'portrait' : 'landscape';
}

export function layoutHud(viewW: number, viewH: number, inset = 0): HudLayout {
  const top = inset + MARGIN;
  const pauseX = Math.max(0, viewW - inset - MARGIN - BTN);
  const muteX = Math.max(0, pauseX - GAP - BTN);
  void viewH;
  return {
    pauseBtn: { x: pauseX, y: top, w: BTN, h: BTN },
    muteBtn: { x: muteX, y: top, w: BTN, h: BTN },
    safeInset: inset,
  };
}

/** Reads the device safe-area inset (notches, rounded corners) once, in CSS pixels. */
export function readSafeInset(): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;padding-top:env(safe-area-inset-top, 0px);visibility:hidden';
  document.body.appendChild(probe);
  const px = parseFloat(getComputedStyle(probe).paddingTop) || 0;
  probe.remove();
  return px;
}

export type HudButtons = { place(viewW: number, viewH: number): void; setMuted(muted: boolean): void; destroy(): void };

const ICONS = {
  pause: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#34426B" stroke-width="3" stroke-linecap="round"><path d="M9 6v12M15 6v12"/></svg>',
  soundOn: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#34426B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/></svg>',
  soundOff: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#34426B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
};

function makeButton(label: string, svg: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.innerHTML = svg;
  Object.assign(b.style, {
    position: 'fixed', width: `${BTN}px`, height: `${BTN}px`, display: 'grid', placeItems: 'center',
    background: '#FFFFFF', border: '3px solid #34426B', borderRadius: '16px', padding: '0', cursor: 'pointer',
    zIndex: '5', touchAction: 'manipulation', boxShadow: '0 4px 0 rgba(52,66,107,0.18)',
  } satisfies Partial<CSSStyleDeclaration>);
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', onClick);
  return b;
}

/** Pause and mute as real DOM buttons: always tappable, never blocked by canvas zoom. */
export function createHudButtons(onPause: () => void, onToggleMute: () => void, muted: boolean): HudButtons {
  const pause = makeButton('Pause', ICONS.pause, onPause);
  const mute = makeButton(muted ? 'Turn sound on' : 'Turn sound off', muted ? ICONS.soundOff : ICONS.soundOn, onToggleMute);
  document.body.append(pause, mute);
  const inset = readSafeInset();
  return {
    place(viewW, viewH) {
      const l = layoutHud(viewW, viewH, inset);
      pause.style.left = `${l.pauseBtn.x}px`;
      pause.style.top = `${l.pauseBtn.y}px`;
      mute.style.left = `${l.muteBtn.x}px`;
      mute.style.top = `${l.muteBtn.y}px`;
    },
    setMuted(m) {
      mute.innerHTML = m ? ICONS.soundOff : ICONS.soundOn;
      mute.setAttribute('aria-label', m ? 'Turn sound on' : 'Turn sound off');
    },
    destroy() {
      pause.remove();
      mute.remove();
    },
  };
}
