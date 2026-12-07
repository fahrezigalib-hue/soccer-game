// Pocket Derby Soccer — main.js
// Entry point: wires canvas, input, sound and the world together,
// runs the fixed-timestep loop, and owns the human player's controls.
// One job: glue. Game rules live in world.js, brains in ai.js.

import { VIEW_W, VIEW_H, PITCH, CENTER, WALK_SPEED, SPRINT_SPEED, SPRINT_MIN } from './config.js';
import { World } from './world.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawWorld } from './render.js';
import { applyShot, applyDemo, applyTest } from './shots.js';
import { clamp, canKick, kickBall, passBall, shootBall } from './physics.js';
import { clampToPitch } from './ai.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const debugEl = document.getElementById('debug');
const params = new URLSearchParams(window.location.search);

// Capture page errors into the debug readout for headless verification.
const errors = [];
window.addEventListener('error', (e) => {
  errors.push(String(e.message || e.error || 'error'));
});
window.addEventListener('unhandledrejection', (e) => {
  errors.push(`rejection: ${String(e.reason)}`);
});

const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const world = new World(seed);
const input = new Input(canvas);
const sounds = new SoundBank();

// Human control for the active Crimson player: run, sprint, pass, shoot.
// Mouse click shoots toward the click; Space shoots toward the goal.
function humanControl(player, w, dt) {
  const axis = input.axis();
  const wantSprint = input.sprinting() && player.stamina > SPRINT_MIN;
  const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  player.sprinting = wantSprint && (axis.x !== 0 || axis.y !== 0);

  let vx = 0;
  let vy = 0;
  if (axis.x !== 0 || axis.y !== 0) {
    const len = Math.hypot(axis.x, axis.y);
    vx = (axis.x / len) * speed;
    vy = (axis.y / len) * speed;
  }
  player.vx = vx;
  player.vy = vy;
  player.x = clamp(player.x + vx * dt, PITCH.x0 + 6, PITCH.x1 - 6);
  player.y = clamp(player.y + vy * dt, PITCH.y0 + 6, PITCH.y1 - 6);

  const ball = w.ball;
  if (canKick(player, ball, w.now)) {
    if (input.shootPressed()) {
      if (input.mouse.clicked) {
        kickBall(player, ball, input.mouse.x, input.mouse.y, 430, w.now);
      } else {
        shootBall(player, ball, PITCH.x1, w.now);
      }
      sounds.kick(1);
    } else if (input.passPressed()) {
      const aimX = PITCH.x1;
      const aimY = CENTER.y + (axis.y !== 0 ? axis.y * 160 : 0);
      if (passBall(player, w.players[0], ball, aimX, aimY, w.now)) {
        sounds.kick(0.6);
      }
    }
  }
}

// Fixed timestep: 60 simulation steps per second, decoupled from paint.
const STEP = 1 / 60;

// Scene selection: a staged shot, a demo match, a scoring test, or play.
const staged = applyShot(world, params);
if (!staged) {
  if (!applyTest(world, params)) {
    applyDemo(world, params);
  }
}

// Headless self-test hook: ?sim=<steps> fast-forwards the match by that
// many fixed steps (7200 = a full 2:00 match) at load, CPU vs CPU, so a
// headless dump can read the end state from the debug readout.
const simSteps = Number.parseInt(params.get('sim') || '0', 10) || 0;
if (params.get('test') === 'human') {
  // Synthetic-input drill: hold D + Shift so the active Comet sprints
  // right, then put the ball at his feet and tap Space to shoot.
  // Proves the human-control path runs without errors.
  world.startMatch();
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'd' }));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }));
  for (let i = 0; i < 60; i++) world.update(STEP, humanControl);
  world.ball.x = world.activePlayer.x + 10;
  world.ball.y = world.activePlayer.y;
  world.ball.vx = 0;
  world.ball.vy = 0;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
  for (let i = 0; i < 30; i++) world.update(STEP, humanControl);
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'd' }));
  window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift' }));
} else if (simSteps > 0 && !staged) {
  world.demo = true;
  if (world.phase === 'title') world.startMatch();
  for (let i = 0; i < simSteps; i++) world.update(STEP, humanControl);
}

let acc = 0;
let last = performance.now();
let paused = false;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.25) dt = 0.25;
  acc += dt;

  // Global keys: pause, restart, start from title / full time.
  if (input.pausePressed() && world.phase === 'play') paused = !paused;
  if (input.restartPressed() && world.phase !== 'title') {
    world.startMatch();
    paused = false;
    sounds.click();
  }
  if ((world.phase === 'title' || world.phase === 'fulltime') && input.startPressed()) {
    sounds.unlock();
    sounds.whistle(world.phase === 'fulltime');
    world.startMatch();
  }
  if (world.phase === 'play' && !paused && input.mouse.down) sounds.unlock();

  const wasScore = world.score[0] + world.score[1];
  while (acc >= STEP) {
    acc -= STEP;
    if (!paused) world.update(STEP, humanControl);
  }
  const nowScore = world.score[0] + world.score[1];
  if (nowScore > wasScore) sounds.cheer();
  if (world.phase === 'fulltime' && world.phaseT <= STEP) sounds.whistle(true);

  drawWorld(ctx, world);
  input.endFrame();

  // Debug readout (off-screen div + window hook) for headless checks.
  // Written every frame: cheap, and populated even if the dumper stops early.
  const state = {
    phase: world.phase,
    clock: Math.round(world.clock * 10) / 10,
    score: world.score,
    ball: { x: Math.round(world.ball.x), y: Math.round(world.ball.y) },
    active: {
      x: Math.round(world.activePlayer.x),
      y: Math.round(world.activePlayer.y),
      stamina: Math.round(world.activePlayer.stamina),
    },
    events: world.events.slice(-6),
    errors,
  };
  debugEl.textContent = JSON.stringify(state);
  window.__soccer = state;
}

requestAnimationFrame(frame);

// Keep the canvas crisp on the page it is served from.
canvas.width = VIEW_W;
canvas.height = VIEW_H;
drawWorld(ctx, world);
