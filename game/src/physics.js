// Pocket Derby Soccer — physics.js
// Ball motion, player-ball contact, pitch walls and goal detection.
// One job: move the ball and decide when it is a goal. No rendering.

import {
  PITCH, GOAL_HALF, GOAL_DEPTH, CENTER,
  BALL_R, PLAYER_R, BALL_FRICTION, BALL_MAX_SPEED,
  KICK_POWER, PASS_POWER, DRIBBLE_PUSH, KICK_COOLDOWN,
} from './config.js';

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// Advance the ball one step: friction, then wall bounces.
// Returns 'left' | 'right' when the ball fully crosses a goal line
// inside the mouth, otherwise null.
export function stepBall(ball, dt) {
  const damp = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += (ball.vx * 0.02 + ball.vy * 0.01) * dt;

  const inMouth = Math.abs(ball.y - CENTER.y) < GOAL_HALF - BALL_R;
  // Goal lines: the ball's centre crossing the line inside the mouth is a goal.
  // This check runs before the net clamp below, so the net can never swallow a goal.
  if (inMouth && ball.x < PITCH.x0) return 'left';
  if (inMouth && ball.x > PITCH.x1) return 'right';
  // Side walls: bounce, except through the open mouth.
  if (ball.x < PITCH.x0 + BALL_R && !inMouth) {
    ball.x = PITCH.x0 + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.7;
  }
  if (ball.x > PITCH.x1 - BALL_R && !inMouth) {
    ball.x = PITCH.x1 - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.7;
  }
  if (ball.y < PITCH.y0 + BALL_R) {
    ball.y = PITCH.y0 + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.7;
  }
  if (ball.y > PITCH.y1 - BALL_R) {
    ball.y = PITCH.y1 - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.7;
  }
  // Net back: the ball stops just past the line inside the goal box.
  if (inMouth) {
    if (ball.x < PITCH.x0 - GOAL_DEPTH + BALL_R) {
      ball.x = PITCH.x0 - GOAL_DEPTH + BALL_R;
      ball.vx = 0;
    }
    if (ball.x > PITCH.x1 + GOAL_DEPTH - BALL_R) {
      ball.x = PITCH.x1 + GOAL_DEPTH - BALL_R;
      ball.vx = 0;
    }
  }
  return null;
}

// Soft contact: a player touching the ball dribbles it along,
// pushing it out of overlap so it never sticks inside a player.
export function collidePlayers(ball, players, dt) {
  for (const p of players) {
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const d = Math.hypot(dx, dy);
    const min = PLAYER_R + BALL_R;
    if (d < min && d > 0.001) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = p.x + nx * min;
      ball.y = p.y + ny * min;
      // Carry some of the player's motion into the ball.
      ball.vx += p.vx * DRIBBLE_PUSH * dt * 0.06 + nx * 26 * dt;
      ball.vy += p.vy * DRIBBLE_PUSH * dt * 0.06 + ny * 26 * dt;
      p.lastTouch = 0;
    }
  }
}

// Can this player kick right now (close enough, cooldown spent)?
export function canKick(player, ball, now) {
  return (
    now - player.lastKick > KICK_COOLDOWN &&
    dist(player.x, player.y, ball.x, ball.y) < PLAYER_R + BALL_R + 14
  );
}

// Strike the ball from a player toward an aim point.
export function kickBall(player, ball, aimX, aimY, power, now) {
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power;
  ball.vy = (dy / d) * power;
  ball.lastKicker = player;
  player.lastKick = now;
  player.kickFlash = 0.18; // brief boot-swing animation timer
}

// Pass to the teammate best aligned with the aim direction.
export function passBall(player, teammates, ball, aimX, aimY, now) {
  let best = null;
  let bestScore = -Infinity;
  const adx = aimX - ball.x;
  const ady = aimY - ball.y;
  const alen = Math.hypot(adx, ady) || 1;
  for (const mate of teammates) {
    if (mate === player) continue;
    const mx = mate.x - ball.x;
    const my = mate.y - ball.y;
    const mlen = Math.hypot(mx, my) || 1;
    const align = (adx * mx + ady * my) / (alen * mlen);
    // Prefer aligned, open teammates; a short safe pass beats a long hopeful one.
    const score = align * 2 - mlen / 500;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  // Lead the receiver slightly along their motion.
  const leadX = best.x + best.vx * 0.25;
  const leadY = best.y + best.vy * 0.25;
  kickBall(player, ball, leadX, leadY, PASS_POWER, now);
  return true;
}

// Shoot at the opponent's goal mouth, aiming near the far post.
export function shootBall(player, ball, goalX, now) {
  const postY = CENTER.y + (ball.y > CENTER.y ? -GOAL_HALF * 0.62 : GOAL_HALF * 0.62);
  kickBall(player, ball, goalX, postY, KICK_POWER, now);
}
