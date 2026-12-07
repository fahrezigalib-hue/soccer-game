// Pocket Derby Soccer — ai.js
// CPU brains for both teams, plus the human's active-player pick.
// One job: decide where each CPU player runs and when they kick.
// Human control lives in main.js; this file only moves CPU players.

import { PITCH, CENTER, GOAL_HALF, FORMATION, WALK_SPEED, SPRINT_SPEED } from './config.js';
import { dist, clamp, canKick, kickBall, passBall } from './physics.js';
import { range } from './random.js';

// Formation spot for a player, shifted toward the ball so the team
// presses up the pitch instead of standing on painted dots.
export function formationSpot(player, team, ball) {
  const f = FORMATION[player.slot];
  const attackX = team.attackDir === 1 ? f.x : 1 - f.x;
  let x = PITCH.x0 + attackX * (PITCH.x1 - PITCH.x0);
  let y = PITCH.y0 + f.y * (PITCH.y1 - PITCH.y0);
  const shift = 0.22; // how far the shape leans toward the ball
  x += (ball.x - CENTER.x) * shift * (f.role === 'GK' ? 0.15 : 1);
  y += (ball.y - CENTER.y) * shift * 0.45;
  if (f.role === 'GK') {
    // Keeper hugs the goal line and tracks the ball's height.
    const goalX = team.attackDir === 1 ? PITCH.x0 + 26 : PITCH.x1 - 26;
    x = goalX;
    y = clamp(CENTER.y + (ball.y - CENTER.y) * 0.55, CENTER.y - GOAL_HALF - 10, CENTER.y + GOAL_HALF + 10);
  }
  return { x, y };
}

// Nearest player of a team to a point (used for chasing and switching).
export function nearestTo(players, x, y) {
  let best = players[0];
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Move a player toward a target at a speed; returns nothing, sets velocity.
export function runToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  player.vx = (dx / d) * s;
  player.vy = (dy / d) * s;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
}

// One CPU decision tick for a single player. `rng` is the world's seeded
// RNG: every choice that is not forced takes a seeded wobble, so matches
// with different seeds play out differently but reproducibly.
export function cpuPlayer(player, team, mates, foes, ball, now, dt, rng) {
  const goalX = team.attackDir === 1 ? PITCH.x1 : PITCH.x0;
  const chaser = nearestTo(mates, ball.x, ball.y);
  const isChaser = chaser === player;
  const hasBall = dist(player.x, player.y, ball.x, ball.y) < 34 && ball.lastKicker?.team === team.id;
  const ballNear = dist(player.x, player.y, ball.x, ball.y) < 40;
  const myGoalX = team.attackDir === 1 ? PITCH.x0 : PITCH.x1;

  // Goalkeeper: stay home, rush only a loose ball in the box — or a shot
  // flying at the goal. A keeper glued to the line concedes every shot,
  // so one that is close and coming at the goal gets charged down.
  if (player.slot === 0) {
    const goalLineX = team.attackDir === 1 ? PITCH.x0 : PITCH.x1;
    const distToMyGoal = Math.abs(ball.x - goalLineX);
    const ballComing = team.attackDir === 1 ? ball.vx < -40 : ball.vx > 40;
    const inMyBox =
      (team.attackDir === 1 && ball.x < PITCH.x0 + 130) ||
      (team.attackDir === -1 && ball.x > PITCH.x1 - 130);
    if (inMyBox && ballNear && canKick(player, ball, now)) {
      // Clear it upfield, away from danger.
      kickBall(player, ball, CENTER.x + team.attackDir * 300, CENTER.y + (ball.y > CENTER.y ? -80 : 80), 380, now);
      return 'clear';
    }
    if (distToMyGoal < 250 && ballComing) {
      runToward(
        player,
        goalLineX + (team.attackDir === 1 ? 24 : -24),
        clamp(ball.y, CENTER.y - GOAL_HALF - 20, CENTER.y + GOAL_HALF + 20),
        SPRINT_SPEED,
        dt,
      );
      return 'gk-rush';
    }
    const spot = formationSpot(player, team, ball);
    runToward(player, spot.x, spot.y, WALK_SPEED, dt);
    return 'gk';
  }

  if (hasBall || (isChaser && ballNear && ball.lastKicker?.team !== team.id)) {
    // I have the ball, or I can win it: dribble at the goal.
    const distToGoal = Math.abs(goalX - ball.x);
    const nearestFoe = nearestTo(foes, ball.x, ball.y);
    const foeClose = dist(nearestFoe.x, nearestFoe.y, ball.x, ball.y) < 55;
    if (canKick(player, ball, now)) {
      if (distToGoal < 250) {
        // Shoot at a far-post spot picked from the seed: same seed,
        // same finish; a new seed, a new choice of corner.
        const postY = CENTER.y + (rng() < 0.5 ? -1 : 1) * range(rng, 28, 58);
        kickBall(player, ball, goalX, postY, 430, now);
        return 'shoot';
      }
      if (foeClose) {
        passBall(player, mates, ball, goalX, CENTER.y, now);
        return 'pass';
      }
    }
    // Dribble: run at the goal, veering away from the nearest defender
    // with a seeded wobble so runs do not all take the same lane.
    let tx = goalX;
    let ty = CENTER.y + (ball.y - CENTER.y) * 0.4 + range(rng, -36, 36);
    if (foeClose) ty += ball.y > nearestFoe.y ? 60 : -60;
    runToward(player, tx, ty, SPRINT_SPEED * 0.92, dt);
    return 'dribble';
  }

  if (isChaser) {
    // Chase the ball; sprint when it is loose in midfield.
    const loose = ball.lastKicker?.team !== team.id;
    runToward(player, ball.x, ball.y, loose ? SPRINT_SPEED * 0.9 : WALK_SPEED, dt);
    return 'chase';
  }

  // Off the ball: hold the shifted formation shape.
  const spot = formationSpot(player, team, ball);
  runToward(player, spot.x, spot.y, WALK_SPEED, dt);
  return 'shape';
}

// The human team's active player: nearest to the ball, but keep the
// carrier while our team has it so control never flickers mid-dribble.
export function pickActivePlayer(teamPlayers, ball, current) {
  if (
    current &&
    ball.lastKicker?.team === 0 &&
    dist(current.x, current.y, ball.x, ball.y) < 60
  ) {
    return current;
  }
  return nearestTo(teamPlayers, ball.x, ball.y);
}

// Keep every player inside the pitch (keepers may step into the goal box).
export function clampToPitch(player) {
  player.x = clamp(player.x, PITCH.x0 + 6, PITCH.x1 - 6);
  player.y = clamp(player.y, PITCH.y0 + 6, PITCH.y1 - 6);
}
