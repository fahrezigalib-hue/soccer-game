// Pocket Derby Soccer — world.js
// Match state: teams, players, ball, score, clock and phases.
// One job: own the match (title, play, goal, full time) and its rules.
// Rendering lives in render.js, brains in ai.js, ball in physics.js.

import {
  PITCH, CENTER, MATCH_SECONDS, PLAYER_R,
  TEAMS, FORMATION, PLAYER_NAMES,
} from './config.js';
import { mulberry32, range } from './random.js';
import { stepBall, collidePlayers } from './physics.js';
import { cpuPlayer, pickActivePlayer, clampToPitch } from './ai.js';

export function makePlayer(teamId, slot) {
  return {
    team: teamId,
    slot,
    role: FORMATION[slot].role,
    name: PLAYER_NAMES[slot],
    x: 0, y: 0, vx: 0, vy: 0,
    stamina: 100,
    lastKick: -10,
    kickFlash: 0,
    lastTouch: -1,
    sprinting: false,
    action: 'shape',
  };
}

export function makeBall() {
  return { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, spin: 0, lastKicker: null };
}

export class World {
  constructor(seed = 1) {
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.players = [[], []];
    for (let t = 0; t < 2; t++) {
      for (let s = 0; s < 5; s++) this.players[t].push(makePlayer(t, s));
    }
    this.ball = makeBall();
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.phase = 'title'; // title | play | goal | fulltime
    this.phaseT = 0; // seconds spent in this phase
    this.now = 0; // total match seconds elapsed
    this.lastScorer = -1;
    this.kickoffTeam = 0;
    this.activePlayer = this.players[0][4];
    this.particles = [];
    this.crowdJump = 0; // crowd excitement 0..1, decays after a goal
    this.frozen = false; // staged screenshot scenes do not advance
    this.demo = false; // both teams CPU-controlled
    this.events = []; // text log for the debug readout
    this.setupKickoff(0);
  }

  allPlayers() {
    return [...this.players[0], ...this.players[1]];
  }

  // Place both teams in formation for a kickoff by `team`.
  setupKickoff(team) {
    this.kickoffTeam = team;
    for (let t = 0; t < 2; t++) {
      for (let s = 0; s < 5; s++) {
        const p = this.players[t][s];
        const f = FORMATION[s];
        const attackX = TEAMS[t].attackDir === 1 ? f.x : 1 - f.x;
        p.x = PITCH.x0 + attackX * (PITCH.x1 - PITCH.x0);
        p.y = PITCH.y0 + f.y * (PITCH.y1 - PITCH.y0);
        p.vx = 0;
        p.vy = 0;
        p.stamina = 100;
        p.lastKick = -10;
        p.kickFlash = 0;
      }
    }
    // Kicker stands behind the ball, the rest behind the halfway line.
    const kicker = this.players[team][4];
    kicker.x = CENTER.x - TEAMS[team].attackDir * 26;
    kicker.y = CENTER.y;
    const mate = this.players[team][3];
    mate.x = CENTER.x - TEAMS[team].attackDir * 60;
    mate.y = CENTER.y + 30;
    this.ball = makeBall();
    this.ball.lastKicker = kicker;
    this.activePlayer = kicker;
    this.particles = [];
  }

  startMatch() {
    this.score = [0, 0];
    this.clock = MATCH_SECONDS;
    this.phase = 'play';
    this.phaseT = 0;
    this.setupKickoff(0);
    this.events.push('kickoff');
  }

  // A goal for `team` (0 Crimson, 1 Azure). The conceding team kicks off.
  onGoal(team) {
    this.score[team]++;
    this.lastScorer = team;
    this.phase = 'goal';
    this.phaseT = 0;
    this.crowdJump = 1;
    this.spawnConfetti(team);
    this.events.push(`goal:${team}`);
  }

  spawnConfetti(team) {
    const color = TEAMS[team].color;
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: this.ball.x + range(this.rng, -30, 30),
        y: this.ball.y + range(this.rng, -30, 30),
        vx: range(this.rng, -90, 90),
        vy: range(this.rng, -160, -20),
        size: range(this.rng, 3, 7),
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? color : '#ffd94d',
        life: range(this.rng, 1.2, 2.4),
      });
    }
  }

  // One fixed step of match simulation.
  update(dt, human) {
    // Staged screenshot scenes are frozen: nothing advances, so the same
    // URL always renders the same frame.
    if (this.frozen) return;

    this.now += dt;
    this.phaseT += dt;
    this.crowdJump = Math.max(0, this.crowdJump - dt * 0.35);

    // Confetti and kick flashes always animate, even in staged scenes.
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const p of this.allPlayers()) {
      if (p.kickFlash > 0) p.kickFlash -= dt;
    }

    if (this.phase === 'title' || this.phase === 'fulltime') return;

    if (this.phase === 'goal') {
      // Celebration pause, then the conceding team kicks off.
      if (this.phaseT > 2.6) {
        if (this.clock <= 0) {
          this.phase = 'fulltime';
          this.phaseT = 0;
          this.events.push('fulltime');
        } else {
          this.setupKickoff(1 - this.lastScorer);
          this.phase = 'play';
          this.phaseT = 0;
          this.events.push('kickoff');
        }
      }
      return;
    }

    // Phase 'play': the clock runs and the teams play.
    this.clock = Math.max(0, this.clock - dt);
    const goalSide = stepBall(this.ball, dt);
    if (goalSide === 'left') this.onGoal(1); // Azure attacked left, scored
    else if (goalSide === 'right') this.onGoal(0);
    if (this.phase !== 'play') return; // a goal just happened

    collidePlayers(this.ball, this.allPlayers(), dt);

    // Human team (Crimson): the active player follows input, the rest CPU.
    if (!this.demo) {
      this.activePlayer = pickActivePlayer(this.players[0], this.ball, this.activePlayer);
    }
    for (let t = 0; t < 2; t++) {
      for (const p of this.players[t]) {
        const isHuman = !this.demo && t === 0 && p === this.activePlayer;
        if (isHuman) {
          human(p, this, dt);
        } else {
          p.action = cpuPlayer(p, TEAMS[t], this.players[t], this.players[1 - t], this.ball, this.now, dt, this.rng);
        }
        // Stamina: sprinting drains, everything else recovers.
        if (p.sprinting && p.stamina > 0) p.stamina = Math.max(0, p.stamina - 26 * dt);
        else p.stamina = Math.min(100, p.stamina + 13 * dt);
        clampToPitch(p);
      }
    }

    if (this.clock <= 0) {
      this.phase = 'fulltime';
      this.phaseT = 0;
      this.events.push('fulltime');
    }
  }
}
