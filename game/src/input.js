// Pocket Derby Soccer — input.js
// Keyboard and mouse state. One job: read the player's controls.
// WASD / arrows move, Space shoots, X or K passes, Shift sprints,
// mouse click shoots toward the click, P pauses, R restarts, Enter starts.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered: cleared once per frame
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
  }

  // -1/0/1 movement axis from WASD or arrow keys.
  axis() {
    const k = this.keys;
    const x = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
    const y = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
    return { x, y };
  }

  sprinting() {
    return this.keys.has('shift');
  }

  // Edge-triggered helpers: true only on the frame the key went down.
  shootPressed() {
    return this.pressed.has(' ') || this.mouse.clicked;
  }

  passPressed() {
    return this.pressed.has('x') || this.pressed.has('k');
  }

  pausePressed() {
    return this.pressed.has('p') || this.pressed.has('escape');
  }

  restartPressed() {
    return this.pressed.has('r');
  }

  startPressed() {
    return this.pressed.has('enter') || this.mouse.clicked;
  }

  // Call at the end of each frame: edge triggers live for exactly one frame.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
