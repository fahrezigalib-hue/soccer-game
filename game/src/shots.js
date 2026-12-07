// Pocket Derby Soccer — shots.js
// Staged screenshot scenes, driven by ?shot=<name>&seed=<n>.
// One job: put the world into a fixed, reproducible pose for a screenshot.
// Scenes are frozen (the clock and physics do not advance) so the same
// URL always renders the same frame.

import { PITCH, CENTER, GOAL_HALF } from './config.js';
import { mulberry32, range } from './random.js';

function jitter(rng, v) {
  return range(rng, -v, v);
}

// Kickoff formation, 0–0, clock on 2:00.
function sceneStart(world, seed) {
  const rng = mulberry32(seed);
  world.startMatch();
  world.frozen = true;
  // A little life: nudge the forwards a step off their dots.
  for (const t of [0, 1]) {
    for (const p of world.players[t]) {
      p.x += jitter(rng, 6);
      p.y += jitter(rng, 6);
    }
  }
  world.ball.x = CENTER.x;
  world.ball.y = CENTER.y;
}

// Mid-play: Crimson carry the ball into the Azure box, defenders closing,
// clock at 1:23, still 0–0.
function sceneAction(world, seed) {
  const rng = mulberry32(seed);
  world.startMatch();
  world.clock = 83;
  world.frozen = true;
  const B = world.ball;
  B.x = PITCH.x1 - 150;
  B.y = CENTER.y - 40;
  B.vx = 260;
  B.vy = 60;
  B.lastKicker = world.players[0][4];
  // Crimson forward on the ball, midfielder supporting.
  const fw = world.players[0][4];
  fw.x = B.x - 26;
  fw.y = B.y + 8;
  fw.vx = 200;
  fw.vy = 40;
  const mf = world.players[0][3];
  mf.x = B.x - 130;
  mf.y = B.y + 70;
  // Azure keeper set, two defenders pressing.
  const gk = world.players[1][0];
  gk.x = PITCH.x1 - 30;
  gk.y = CENTER.y - 20;
  const d1 = world.players[1][1];
  d1.x = B.x + 40;
  d1.y = B.y - 46;
  const d2 = world.players[1][2];
  d2.x = B.x - 10;
  d2.y = B.y + 64;
  // The rest hold a loose shape with a seeded wobble.
  for (const t of [0, 1]) {
    for (const p of world.players[t]) {
      if (p === fw || p === mf || p === gk || p === d1 || p === d2) continue;
      p.x += jitter(rng, 24);
      p.y += jitter(rng, 24);
    }
  }
  world.activePlayer = fw;
}

// A goal moment: the ball is in the Azure net, GOAL! banner up,
// confetti frozen mid-air, 1–0 to Crimson, clock 0:47.
function sceneGoal(world, seed) {
  const rng = mulberry32(seed);
  world.startMatch();
  world.clock = 47;
  world.frozen = true;
  world.ball.x = PITCH.x1 + 14;
  world.ball.y = CENTER.y - GOAL_HALF * 0.4;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.onGoal(0);
  world.frozen = true; // onGoal does not unfreeze; keep the scene still
  world.phaseT = 0.9; // banner fully popped
  // Re-seed the confetti so it sits in a fixed burst around the goal.
  world.particles = [];
  for (let i = 0; i < 70; i++) {
    world.particles.push({
      x: PITCH.x1 - 40 + range(rng, -90, 60),
      y: CENTER.y + range(rng, -110, 110),
      vx: 0,
      vy: 0,
      size: range(rng, 3, 7),
      color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#e23b3b' : '#ffd94d',
      life: 2,
    });
  }
  // Scorer wheels away in celebration; keeper beaten on the turf.
  const fw = world.players[0][4];
  fw.x = PITCH.x1 - 190;
  fw.y = CENTER.y - 90;
  fw.vx = 120;
  fw.vy = -60;
  const gk = world.players[1][0];
  gk.x = PITCH.x1 - 44;
  gk.y = CENTER.y + GOAL_HALF * 0.55;
  for (const t of [0, 1]) {
    for (const p of world.players[t]) {
      if (p === fw || p === gk) continue;
      p.x += jitter(rng, 18);
      p.y += jitter(rng, 18);
    }
  }
  world.activePlayer = fw;
}

const SCENES = { start: sceneStart, action: sceneAction, goal: sceneGoal };

// Apply a staged scene from the URL, or return false for normal play.
export function applyShot(world, params) {
  const name = params.get('shot');
  if (!name || !SCENES[name]) return false;
  const seed = Number.parseInt(params.get('seed') || '1', 10) || 1;
  SCENES[name](world, seed);
  return true;
}

// Demo / autoplay: both teams CPU, the clock runs, for play-testing.
export function applyDemo(world, params) {
  if (params.get('demo') !== '1') return false;
  world.demo = true;
  world.startMatch();
  return true;
}

// Test hook for headless verification: the ball rolls into an open goal.
export function applyTest(world, params) {
  if (params.get('test') !== 'score') return false;
  world.demo = true;
  world.startMatch();
  world.ball.x = CENTER.x + 200;
  world.ball.y = CENTER.y;
  world.ball.vx = 500;
  world.ball.vy = 0;
  world.ball.lastKicker = world.players[0][4];
  // Park the keeper out of the way so the shot is unopposed.
  world.players[1][0].y = CENTER.y + 120;
  return true;
}
