// Pocket Derby Soccer — render.js
// Every pixel of the game: stands, pitch, goals, players, ball,
// scoreboard, particles and overlays. One job: draw the world state.

import {
  VIEW_W, VIEW_H, BOARD_H, PITCH, CENTER, GOAL_HALF, GOAL_DEPTH,
  TEAMS, PLAYER_R, BALL_R, MATCH_SECONDS,
} from './config.js';
import { dist } from './physics.js';

function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawWorld(ctx, world) {
  drawStands(ctx, world);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  drawParticles(ctx, world);
  drawScoreboard(ctx, world);
  drawHelpBar(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'fulltime') drawFullTime(ctx, world);
}

// Crowd strips above and below the pitch; they bounce while celebrating.
function drawStands(ctx, world) {
  ctx.fillStyle = '#12291b';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const jump = world.crowdJump;
  for (const [y0, h] of [[0, BOARD_H - 6], [VIEW_H - 16, 16]]) {
    for (let x = 8; x < VIEW_W; x += 14) {
      for (let y = y0 + 4; y < y0 + h - 2; y += 9) {
        const wobble = jump > 0 ? Math.sin((x + y * 3 + world.now * 14) * 0.9) * 3 * jump : 0;
        const shade = ((x * 7 + y * 13) % 5);
        ctx.fillStyle = ['#d94f4f', '#e8c84a', '#4f8fd9', '#e8e8e8', '#7ec850'][shade];
        ctx.fillRect(x, y + wobble, 6, 5);
      }
    }
  }
}

function drawPitch(ctx) {
  const { x0, y0, x1, y1 } = PITCH;
  // Mowing stripes.
  const stripeW = (x1 - x0) / 10;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9150' : '#2a8348';
    ctx.fillRect(x0 + i * stripeW, y0, stripeW + 1, y1 - y0);
  }
  // Boundary and markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(CENTER.x, y0);
  ctx.lineTo(CENTER.x, y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(CENTER.x, CENTER.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const bx = side === 1 ? x0 : x1;
    const dir = side === 1 ? 1 : -1;
    ctx.strokeRect(bx, CENTER.y - 110, 110 * dir, 220);
    ctx.strokeRect(bx, CENTER.y - 60, 52 * dir, 120);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(bx + 74 * dir, CENTER.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs (quarter arcs facing into the pitch).
  const cornerArc = (cx, cy, a0, a1) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 16, a0, a1);
    ctx.stroke();
  };
  cornerArc(x0, y0, 0, Math.PI / 2);
  cornerArc(x1, y0, Math.PI / 2, Math.PI);
  cornerArc(x0, y1, -Math.PI / 2, 0);
  cornerArc(x1, y1, Math.PI, (Math.PI * 3) / 2);
}

function drawGoals(ctx) {
  const { x0, x1 } = PITCH;
  for (const [gx, dir] of [[x0, -1], [x1, 1]]) {
    const gx0 = dir === -1 ? gx - GOAL_DEPTH : gx;
    // Net box.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx0, CENTER.y - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(gx0, CENTER.y - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let y = CENTER.y - GOAL_HALF + 10; y < CENTER.y + GOAL_HALF; y += 10) {
      ctx.beginPath();
      ctx.moveTo(gx0, y);
      ctx.lineTo(gx0 + GOAL_DEPTH, y);
      ctx.stroke();
    }
    for (let x = gx0 + 6; x < gx0 + GOAL_DEPTH; x += 7) {
      ctx.beginPath();
      ctx.moveTo(x, CENTER.y - GOAL_HALF);
      ctx.lineTo(x, CENTER.y + GOAL_HALF);
      ctx.stroke();
    }
    // Posts.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, CENTER.y - GOAL_HALF - 3, 6, 6);
    ctx.fillRect(gx - 3, CENTER.y + GOAL_HALF - 3, 6, 6);
  }
}

function drawPlayers(ctx, world) {
  for (const team of world.players) {
    for (const p of team) {
      const t = TEAMS[p.team];
      const isActive = !world.demo && p.team === 0 && p === world.activePlayer && world.phase === 'play';
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(p.x + 2, p.y + 4, PLAYER_R, PLAYER_R * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      // Active-player ring so the eye finds its own player.
      if (isActive) {
        ctx.strokeStyle = '#ffe14d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Shirt.
      ctx.fillStyle = t.color;
      ctx.strokeStyle = t.dark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Facing tick: points where the player runs.
      const fx = Math.hypot(p.vx, p.vy) > 5 ? p.vx / Math.hypot(p.vx, p.vy) : t.attackDir;
      const fy = Math.hypot(p.vx, p.vy) > 5 ? p.vy / Math.hypot(p.vx, p.vy) : 0;
      ctx.strokeStyle = t.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + fx * (PLAYER_R + 4), p.y + fy * (PLAYER_R + 4));
      ctx.stroke();
      // Boot-swing flash on a kick.
      if (p.kickFlash > 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 4 + (0.18 - p.kickFlash) * 40, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Shirt number.
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.slot + 1), p.x, p.y + 0.5);
      // Stamina arc under a tired sprinter.
      if (p.stamina < 55) {
        ctx.strokeStyle = p.stamina < 25 ? '#ff5a4d' : '#ffd94d';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER_R + 9, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * p.stamina) / 100);
        ctx.stroke();
      }
      // Name tag for the active player.
      if (isActive) {
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(p.x - 22, p.y - PLAYER_R - 20, 44, 14);
        ctx.fillStyle = '#ffe14d';
        ctx.font = 'bold 10px Verdana, sans-serif';
        ctx.fillText(p.name.toUpperCase(), p.x, p.y - PLAYER_R - 12);
      }
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const speed = Math.hypot(b.vx, b.vy);
  // A hard shot lifts: the shadow stays on the grass, the ball rises.
  const lift = Math.min(10, speed / 70);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 4, BALL_R, BALL_R * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(b.x, b.y - lift);
  ctx.rotate(b.spin * 0.4);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 5.5, Math.sin(a) * 5.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 0.6);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = '#0d1f14';
  ctx.fillRect(0, 0, VIEW_W, BOARD_H);
  ctx.fillStyle = '#1d3a28';
  ctx.fillRect(0, BOARD_H - 3, VIEW_W, 3);
  const cx = VIEW_W / 2;
  // Team chips.
  for (const [i, team] of TEAMS.entries()) {
    const left = i === 0;
    const x = left ? cx - 250 : cx + 40;
    ctx.fillStyle = team.color;
    ctx.fillRect(x, 8, 210, 32);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x, 8, 210, 5);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.textAlign = left ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(team.name, left ? x + 10 : x + 200, 25);
    // Score digits.
    ctx.font = 'bold 22px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(world.score[i]), left ? cx - 46 : cx + 46, 25);
  }
  // Clock in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 34, 8, 68, 32);
  ctx.fillStyle = '#0d1f14';
  ctx.font = 'bold 19px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(fmtClock(world.clock), cx, 25);
  // Match label.
  ctx.fillStyle = '#9fd6ae';
  ctx.font = '11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('POCKET DERBY', 14, 25);
  ctx.textAlign = 'right';
  ctx.fillText(world.phase === 'play' ? '2:00 MATCH' : world.phase.toUpperCase(), VIEW_W - 14, 25);
}

function drawHelpBar(ctx, world) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(0, VIEW_H - 22, VIEW_W, 22);
  ctx.fillStyle = '#cfe8d4';
  ctx.font = '12px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const demo = world.demo ? 'DEMO — both teams CPU  •  ' : '';
  ctx.fillText(
    `${demo}WASD / arrows move  •  SPACE or CLICK shoot  •  X pass  •  SHIFT sprint  •  P pause  •  R restart`,
    VIEW_W / 2,
    VIEW_H - 11,
  );
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(6,20,11,0.72)';
  ctx.fillRect(0, BOARD_H, VIEW_W, VIEW_H - BOARD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 54px Verdana, sans-serif';
  ctx.fillText('POCKET DERBY', VIEW_W / 2, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Verdana, sans-serif';
  ctx.fillText('SOCCER', VIEW_W / 2, 246);
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillStyle = '#d9f2e2';
  ctx.fillText('Crimson Comets  vs  Azure Arrows  —  5-a-side, 2:00 on the clock', VIEW_W / 2, 292);
  ctx.fillText('Outrun the press, pick a pass, and bury it in the far corner.', VIEW_W / 2, 318);
  const blink = Math.sin(world.now * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 18px Verdana, sans-serif';
    ctx.fillText('Press ENTER or CLICK to kick off', VIEW_W / 2, 380);
  }
  ctx.fillStyle = '#9fd6ae';
  ctx.font = '13px Verdana, sans-serif';
  ctx.fillText('WASD / arrows move   •   SPACE or CLICK shoot   •   X pass   •   SHIFT sprint', VIEW_W / 2, 424);
}

function drawGoalBanner(ctx, world) {
  const team = TEAMS[world.lastScorer];
  const pop = Math.min(1, world.phaseT * 4);
  ctx.save();
  ctx.translate(VIEW_W / 2, 190);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(-260, -52, 520, 104);
  ctx.fillStyle = team.color;
  ctx.fillRect(-260, -52, 520, 10);
  ctx.fillRect(-260, 42, 520, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -2);
  ctx.font = 'bold 17px Verdana, sans-serif';
  ctx.fillStyle = '#ffe14d';
  ctx.fillText(`${team.full}  ${world.score[0]} – ${world.score[1]}`, 0, 34);
  ctx.restore();
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(6,20,11,0.78)';
  ctx.fillRect(0, BOARD_H, VIEW_W, VIEW_H - BOARD_H);
  ctx.textAlign = 'center';
  const [a, b] = world.score;
  const result =
    a > b ? 'CRIMSON COMETS WIN!' : b > a ? 'AZURE ARROWS WIN!' : 'IT ENDS ALL SQUARE!';
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 40px Verdana, sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText(result, VIEW_W / 2, 252);
  ctx.font = 'bold 44px Verdana, sans-serif';
  ctx.fillText(`${TEAMS[0].short}  ${a} – ${b}  ${TEAMS[1].short}`, VIEW_W / 2, 318);
  ctx.fillStyle = '#d9f2e2';
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillText('Crimson Comets vs Azure Arrows — thanks for playing Pocket Derby.', VIEW_W / 2, 362);
  const blink = Math.sin(world.now * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffe14d';
    ctx.font = 'bold 17px Verdana, sans-serif';
    ctx.fillText('Press R or ENTER for a rematch', VIEW_W / 2, 412);
  }
}
