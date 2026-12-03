// Keyboard, mouse and on-screen touch input. Held keys give steering and
// pedals; one-shot presses (start, pause, restart, mute) are queued as
// flags and taken once by the loop, so a press between frames is never lost.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const DRIFT = new Set(['Space']);
const NITRO = new Set(['ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  // Touch / mouse buttons, set by pointer position on the canvas.
  const touch = { left: false, right: false, up: false, down: false, nitro: false };

  function onKey(code, down) {
    if (down) keys.add(code);
    else keys.delete(code);
  }
  window.addEventListener('keydown', (event) => {
    if ([...LEFT, ...RIGHT, ...UP, ...DOWN, ...DRIFT].some((c) => event.code === c)) event.preventDefault();
    if (event.repeat) return;
    onKey(event.code, true);
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
  });
  window.addEventListener('keyup', (event) => onKey(event.code, false));
  window.addEventListener('blur', () => keys.clear());

  function touchZones(w, h) {
    // Buttons drawn by the renderer, bottom corners. Same geometry here.
    return {
      left: { x: 18, y: h - 108, w: 84, h: 84 },
      right: { x: 114, y: h - 108, w: 84, h: 84 },
      down: { x: 18, y: h - 200, w: 84, h: 84 },
      up: { x: w - 210, y: h - 108, w: 84, h: 84 },
      nitro: { x: w - 114, y: h - 200, w: 84, h: 84 },
    };
  }
  function setTouch(event, down) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const z = touchZones(canvas.width, canvas.height);
    const hit = (r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    touch.left = down && hit(z.left);
    touch.right = down && hit(z.right);
    touch.down = down && hit(z.down);
    touch.up = down && hit(z.up);
    touch.nitro = down && hit(z.nitro);
    return touch.left || touch.right || touch.up || touch.down || touch.nitro;
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (!setTouch(event, true)) actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => { touch.left = touch.right = touch.up = touch.down = touch.nitro = false; });
  canvas.addEventListener('pointercancel', () => { touch.left = touch.right = touch.up = touch.down = touch.nitro = false; });

  const has = (set) => [...set].some((c) => keys.has(c));
  return {
    steer() {
      return ((has(RIGHT) || touch.right) ? 1 : 0) - ((has(LEFT) || touch.left) ? 1 : 0);
    },
    throttle() {
      return (has(UP) || touch.up) ? 1 : 0;
    },
    brake() {
      return (has(DOWN) || touch.down) ? 1 : 0;
    },
    drift() {
      return has(DRIFT);
    },
    nitro() {
      return has(NITRO) || touch.nitro;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
