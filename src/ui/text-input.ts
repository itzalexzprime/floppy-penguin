export type TextInput = {
  value(): string;
  setValue(v: string): void;
  focus(): void;
  place(centerX: number, centerY: number, width: number): void;
  destroy(): void;
};

/** A real DOM input floated over the canvas, so phone keyboards, paste and IME all work. */
export type TextInputOpts = { maxLength?: number; uppercase?: boolean };

export function createTextInput(initial: string, placeholder: string, onEnter: () => void, opts: TextInputOpts = {}): TextInput {
  const el = document.createElement('input');
  el.type = 'text';
  el.maxLength = opts.maxLength ?? 16;
  el.autocomplete = 'off';
  el.spellcheck = false;
  el.placeholder = placeholder;
  el.value = initial;
  el.setAttribute('aria-label', placeholder);
  Object.assign(el.style, {
    position: 'fixed',
    boxSizing: 'border-box',
    height: '52px',
    padding: '0 16px',
    font: '700 22px Nunito, system-ui, sans-serif',
    color: '#34426B',
    background: '#FFFFFF',
    border: '3px solid #34426B',
    borderRadius: '16px',
    outline: 'none',
    textAlign: 'center',
    zIndex: '10',
    userSelect: 'text',
    touchAction: 'auto',
  } satisfies Partial<CSSStyleDeclaration>);
  el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') onEnter();
  });
  el.addEventListener('keyup', (e) => e.stopPropagation());
  if (opts.uppercase) {
    el.style.textTransform = 'uppercase';
    el.style.letterSpacing = '0.3em';
    el.addEventListener('input', () => { el.value = el.value.toUpperCase(); });
  }
  document.body.appendChild(el);
  return {
    value: () => el.value,
    setValue: (v) => { el.value = v; },
    focus: () => el.focus(),
    place: (cx, cy, w) => {
      el.style.width = `${w}px`;
      el.style.left = `${cx - w / 2}px`;
      el.style.top = `${cy - 26}px`;
    },
    destroy: () => el.remove(),
  };
}
