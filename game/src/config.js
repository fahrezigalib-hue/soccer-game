// Pocket Derby Soccer — config.js
// Every tunable number of the game lives here: pitch geometry, teams,
// match length, physics and stamina. One job: constants, no logic.

export const VIEW_W = 960;
export const VIEW_H = 600;

// Scoreboard strip at the top, pitch below it.
export const BOARD_H = 48;
export const PITCH = { x0: 40, y0: 64, x1: 920, y1: 576 };
export const PITCH_W = PITCH.x1 - PITCH.x0;
export const PITCH_H = PITCH.y1 - PITCH.y0;
export const CENTER = { x: (PITCH.x0 + PITCH.x1) / 2, y: (PITCH.y0 + PITCH.y1) / 2 };

// Goal mouths: centred vertically, 140px tall, 26px deep outside the pitch.
export const GOAL_HALF = 70;
export const GOAL_DEPTH = 26;

export const MATCH_SECONDS = 120; // 2:00 on the clock, then full time.

export const PLAYER_R = 13;
export const BALL_R = 8;

export const WALK_SPEED = 168; // px per second
export const SPRINT_SPEED = 252;
export const SPRINT_DRAIN = 26; // stamina per second while sprinting
export const STAMINA_REGEN = 13; // stamina per second while not sprinting
export const SPRINT_MIN = 20; // below this, no sprint until it recovers

export const BALL_FRICTION = 0.55; // velocity kept per second (exponential)
export const BALL_MAX_SPEED = 720;
export const KICK_POWER = 430; // shot impulse
export const PASS_POWER = 330; // pass impulse
export const DRIBBLE_PUSH = 200; // soft push while carrying the ball
export const KICK_COOLDOWN = 0.35; // seconds between kicks per player

// Teams: Crimson Comets kick off attacking right; Azure Arrows attack left.
export const TEAMS = [
  {
    id: 0, name: 'CRIMSON', short: 'CRI', full: 'Crimson Comets',
    color: '#e23b3b', dark: '#8f1d1d', trim: '#ffd9d9',
    attackDir: 1, // attacks the right-hand goal
  },
  {
    id: 1, name: 'AZURE', short: 'AZU', full: 'Azure Arrows',
    color: '#2f7fe0', dark: '#174a8f', trim: '#d6e9ff',
    attackDir: -1, // attacks the left-hand goal
  },
];

// Formation spots as fractions of the pitch (team attacking right).
// [goalkeeper, defender, defender, midfielder, forward]
export const FORMATION = [
  { x: 0.06, y: 0.50, role: 'GK' },
  { x: 0.26, y: 0.26, role: 'DF' },
  { x: 0.26, y: 0.74, role: 'DF' },
  { x: 0.44, y: 0.50, role: 'MF' },
  { x: 0.60, y: 0.50, role: 'FW' },
];

export const PLAYER_NAMES = ['Vex', 'Milo', 'Juno', 'Pip', 'Rex'];
