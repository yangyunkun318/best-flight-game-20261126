// Keyboard and mouse input, read once per frame.
// Arrow keys / WASD pitch and roll, Shift / W throttle up, Ctrl / S
// throttle down, Space airbrake, P pause, R restart, Enter start.
// The mouse steers too: hold the left button and the plane banks toward
// the pointer; moving the pointer up and down pitches.
export const keys = Object.create(null);
export const mouse = { x: 0.5, y: 0.5, down: false, seen: false };

let pressed = Object.create(null);

export function bindInput(canvas) {
  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    if (!keys[e.key]) pressed[e.key] = true;
    keys[e.key] = true;
  });
  addEventListener('keyup', (e) => {
    keys[e.key] = false;
  });
  addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    mouse.down = false;
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.seen = true;
  });
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true;
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.seen = true;
    e.preventDefault();
  });
  addEventListener('pointerup', () => {
    mouse.down = false;
  });
}

// True once for the frame the key went down.
export function wasPressed(key) {
  return !!pressed[key];
}

export function endFrame() {
  pressed = Object.create(null);
}

// Normalised pilot input for this frame: pitch/roll in [-1, 1],
// throttle in [-1, 1], plus discrete actions.
export function readPilot() {
  let pitch = 0;
  let roll = 0;
  if (keys.ArrowUp || keys.w) pitch += 1;
  if (keys.ArrowDown || keys.s) pitch -= 1;
  if (keys.ArrowLeft || keys.a) roll -= 1;
  if (keys.ArrowRight || keys.d) roll += 1;
  let throttle = 0;
  if (keys.Shift) throttle += 1;
  if (keys.Control) throttle -= 1;
  if (mouse.down && mouse.seen) {
    roll += (mouse.x - 0.5) * 2.4;
    pitch += (0.5 - mouse.y) * 2.0;
  }
  return {
    pitch: Math.max(-1, Math.min(1, pitch)),
    roll: Math.max(-1, Math.min(1, roll)),
    throttle: Math.max(-1, Math.min(1, throttle)),
    brake: !!keys[' '],
    pause: wasPressed('p') || wasPressed('P'),
    restart: wasPressed('r') || wasPressed('R'),
    start: wasPressed('Enter'),
  };
}
