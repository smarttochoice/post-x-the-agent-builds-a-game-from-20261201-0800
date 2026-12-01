// NEON BREAKOUT — a tiny browser game, built from one prompt.
//
// The logic lives apart from any screen: no DOM, no canvas, no browser
// APIs in here. The browser page, the headless play-test and the demo
// runner all drive the same object through the same four verbs — start,
// update, draw, bricksLeft — and the renderer behind draw() only needs a
// handful of 2d calls: fillRect, fillCircle, fillTriangle, fillText, plus
// the fillStyle / font / textAlign / globalAlpha settings.
//
// A round: 40 bricks in 5 rows of 8, 10 points a brick, 400 points wins,
// 3 balls, 60 seconds on the clock. Survive the clock with 150+ points
// and that counts as a win too.

const ARENA_W = 540;
const ARENA_H = 960;
const PADDLE_ROW = 880;
const PADDLE_SPAN = 112;
const PADDLE_THICK = 16;
const BALL_R = 10;
const GRID_COLS = 8;
const GRID_ROWS = 5;
const CELL_W = 58;
const CELL_H = 26;
const CELL_GAP = 6;
const GRID_TOP = 150;
const TARGET_SCORE = 400;
const ROUND_SECONDS = 60;
const SAVE_SCORE = 150;

const INK = '#0b1026';
const PAPER = '#ffffff';
const CYAN = '#4dc3ff';
const AMBER = '#ffd23f';
const MINT = '#7dff8a';
const LILAC = '#9aa3ff';
const RAIL = '#2a3560';
const ALARM = '#ff5a5a';
const ROW_PAINT = ['#ff5a7a', '#ff9f43', '#ffd23f', '#7dff8a', '#4dc3ff'];

const FONT_HUD = 'bold 30px monospace';
const FONT_TITLE = 'bold 64px monospace';
const FONT_PLAIN = '28px monospace';
const FONT_NOTE = '30px monospace';
const FONT_SHOUT = 'bold 34px monospace';
const FONT_BANNER = 'bold 72px monospace';

// Small deterministic PRNG (mulberry32): the demo and the tests replay the
// same serve angles and particle bursts from a seed, run after run.
function makeDice(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 1831565813) | 0;
    let m = Math.imul(s ^ (s >>> 15), s | 1);
    m = (m + Math.imul(m ^ (m >>> 7), m | 61)) ^ m;
    return ((m ^ (m >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function createGame(opts) {
  const cfg = opts || {};
  const dice = makeDice(cfg.seed == null ? 20261201 : cfg.seed);
  const roundSeconds = cfg.gameSeconds || ROUND_SECONDS;
  const targetScore = cfg.winScore || TARGET_SCORE;

  const table = {
    W: ARENA_W,
    H: ARENA_H,
    state: 'title', // title | playing | won | lost
    t: 0,
    score: 0,
    lives: 3,
    paddle: { x: ARENA_W / 2, w: PADDLE_SPAN, vx: 0 },
    ball: { x: ARENA_W / 2, y: 700, vx: 0, vy: 0 },
    bricks: [],
    parts: [],
    shake: 0,
    flash: 0,
    msg: '',
    msgT: 0,
    input: { left: false, right: false, x: null },
    gameSeconds: roundSeconds,
    winScore: targetScore,
  };

  function layBricks() {
    const span = GRID_COLS * CELL_W + (GRID_COLS - 1) * CELL_GAP;
    const left = (ARENA_W - span) / 2;
    const fresh = [];
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        fresh.push({
          x: left + col * (CELL_W + CELL_GAP),
          y: GRID_TOP + row * (CELL_H + CELL_GAP),
          w: CELL_W,
          h: CELL_H,
          color: ROW_PAINT[row],
          alive: true,
        });
      }
    }
    table.bricks = fresh;
  }

  function launchBall() {
    table.ball.x = table.paddle.x;
    table.ball.y = PADDLE_ROW - BALL_R - 2;
    const spread = -Math.PI / 2 + (dice() - 0.5) * 1.2;
    const pace = 520;
    table.ball.vx = Math.cos(spread) * pace;
    table.ball.vy = Math.sin(spread) * pace;
  }

  function spray(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const dir = dice() * 6.28;
      const pace = 60 + dice() * 220;
      table.parts.push({
        x: x,
        y: y,
        vx: Math.cos(dir) * pace,
        vy: Math.sin(dir) * pace,
        life: 0.5 + dice() * 0.4,
        color: color,
        r: 2 + dice() * 4,
      });
    }
  }

  function dropBall() {
    table.lives -= 1;
    table.shake = 14;
    table.flash = 0.35;
    spray(table.ball.x, table.ball.y, ALARM, 26);
    if (table.lives <= 0) {
      table.state = 'lost';
      table.msg = '';
      table.msgT = 0;
      return;
    }
    const left = table.lives === 1 ? ' LIFE LEFT' : ' LIVES LEFT';
    table.msg = 'BALL LOST! ' + table.lives + left;
    table.msgT = 1.2;
    launchBall();
  }

  function movePaddle(dt) {
    const pad = table.paddle;
    if (table.input.x != null) {
      const was = pad.x;
      pad.x += (table.input.x - pad.x) * Math.min(1, dt * 16);
      pad.vx = (pad.x - was) / Math.max(dt, 1e-6);
    } else {
      const push = 3200;
      const top = 680;
      if (table.input.left) pad.vx -= push * dt;
      if (table.input.right) pad.vx += push * dt;
      if (!table.input.left && !table.input.right) {
        pad.vx *= Math.max(0, 1 - dt * 8);
      }
      pad.vx = clamp(pad.vx, -top, top);
      pad.x += pad.vx * dt;
    }
    const half = PADDLE_SPAN / 2;
    pad.x = clamp(pad.x, half, ARENA_W - half);
  }

  function moveBall(dt) {
    const b = table.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < BALL_R) {
      b.x = BALL_R;
      b.vx = Math.abs(b.vx);
    }
    if (b.x > ARENA_W - BALL_R) {
      b.x = ARENA_W - BALL_R;
      b.vx = -Math.abs(b.vx);
    }
    if (b.y < BALL_R + 70) {
      b.y = BALL_R + 70;
      b.vy = Math.abs(b.vy);
    }
  }

  function bounceOffPaddle() {
    const b = table.ball;
    const pad = table.paddle;
    const touching =
      b.vy > 0 &&
      b.y + BALL_R >= PADDLE_ROW - PADDLE_THICK / 2 &&
      b.y + BALL_R <= PADDLE_ROW + PADDLE_THICK / 2 + 12 &&
      Math.abs(b.x - pad.x) <= PADDLE_SPAN / 2 + BALL_R;
    if (!touching) return;
    const off = (b.x - pad.x) / (PADDLE_SPAN / 2);
    const pace = Math.min(640, Math.hypot(b.vx, b.vy) + 6);
    const angle = -Math.PI / 2 + off * 1.1;
    b.vx = Math.cos(angle) * pace;
    b.vy = Math.sin(angle) * pace;
    b.y = PADDLE_ROW - PADDLE_THICK / 2 - BALL_R - 1;
  }

  function smashBricks(dt) {
    const b = table.ball;
    for (const brick of table.bricks) {
      if (!brick.alive) continue;
      const overlaps =
        b.x + BALL_R > brick.x &&
        b.x - BALL_R < brick.x + brick.w &&
        b.y + BALL_R > brick.y &&
        b.y - BALL_R < brick.y + brick.h;
      if (!overlaps) continue;
      brick.alive = false;
      table.score += 10;
      spray(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color, 10);
      // Deflect off the face the ball arrived through.
      const cameFromY = b.y - b.vy * dt;
      const hitTopOrBottom =
        cameFromY + BALL_R <= brick.y || cameFromY - BALL_R >= brick.y + brick.h;
      if (hitTopOrBottom) b.vy = -b.vy;
      else b.vx = -b.vx;
      return;
    }
  }

  function stepParts(dt) {
    for (const p of table.parts) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    table.parts = table.parts.filter((p) => p.life > 0);
    if (table.shake > 0) table.shake = Math.max(0, table.shake - dt * 40);
    if (table.flash > 0) table.flash = Math.max(0, table.flash - dt);
    if (table.msgT > 0) table.msgT -= dt;
  }

  table.start = function () {
    layBricks();
    table.state = 'playing';
    table.t = 0;
    table.score = 0;
    table.lives = 3;
    table.parts = [];
    table.paddle.x = ARENA_W / 2;
    table.msg = 'BREAK THEM ALL!';
    table.msgT = 1.6;
    launchBall();
  };

  table.update = function (dt) {
    if (table.state !== 'playing') return;
    table.t += dt;
    if (table.score >= table.winScore) {
      table.state = 'won';
      return;
    }
    if (table.t >= table.gameSeconds) {
      table.state = table.score >= SAVE_SCORE ? 'won' : 'lost';
      return;
    }
    movePaddle(dt);
    moveBall(dt);
    bounceOffPaddle();
    smashBricks(dt);
    if (table.ball.y - BALL_R > ARENA_H) dropBall();
    stepParts(dt);
  };

  table.bricksLeft = function () {
    let n = 0;
    for (const brick of table.bricks) if (brick.alive) n++;
    return n;
  };

  table.draw = function (pen) {
    const jx = table.shake > 0 ? (Math.random() - 0.5) * table.shake : 0;
    const jy = table.shake > 0 ? (Math.random() - 0.5) * table.shake : 0;
    pen.save();
    pen.translate(jx, jy);
    pen.fillStyle = INK;
    pen.fillRect(-20, -20, ARENA_W + 40, ARENA_H + 40);
    pen.fillStyle = PAPER;
    pen.font = FONT_HUD;
    pen.textAlign = 'left';
    pen.fillText('SCORE ' + table.score, 24, 52);
    pen.textAlign = 'right';
    pen.fillText('LIVES ' + table.lives, ARENA_W - 24, 52);
    pen.fillStyle = RAIL;
    pen.fillRect(24, 66, ARENA_W - 48, 4);
    pen.fillStyle = CYAN;
    pen.fillRect(24, 66, (ARENA_W - 48) * Math.min(1, table.t / table.gameSeconds), 4);

    if (table.state === 'title') {
      pen.fillStyle = AMBER;
      pen.font = FONT_TITLE;
      pen.textAlign = 'center';
      pen.fillText('NEON', ARENA_W / 2, 400);
      pen.fillText('BREAKOUT', ARENA_W / 2, 480);
      pen.fillStyle = PAPER;
      pen.font = FONT_PLAIN;
      pen.fillText('one prompt. one game.', ARENA_W / 2, 560);
      pen.fillStyle = LILAC;
      pen.fillText('tap / press any key to play', ARENA_W / 2, 640);
      pen.fillStyle = MINT;
      pen.fillText('break all 40 bricks — 400 pts', ARENA_W / 2, 700);
      pen.restore();
      return;
    }

    for (const brick of table.bricks) {
      if (!brick.alive) continue;
      pen.fillStyle = brick.color;
      pen.fillRect(brick.x, brick.y, brick.w, brick.h);
      pen.globalAlpha = 0.25;
      pen.fillStyle = PAPER;
      pen.fillRect(brick.x, brick.y, brick.w, 5);
      pen.globalAlpha = 1;
    }
    for (const p of table.parts) {
      pen.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      pen.fillStyle = p.color;
      pen.fillCircle(p.x, p.y, p.r);
    }
    pen.globalAlpha = 1;
    const pad = table.paddle;
    pen.fillStyle = PAPER;
    pen.fillRect(pad.x - PADDLE_SPAN / 2, PADDLE_ROW - PADDLE_THICK / 2, PADDLE_SPAN, PADDLE_THICK);
    pen.fillStyle = CYAN;
    pen.fillRect(pad.x - PADDLE_SPAN / 2, PADDLE_ROW - PADDLE_THICK / 2, PADDLE_SPAN, 5);
    pen.fillStyle = AMBER;
    pen.fillCircle(table.ball.x, table.ball.y, BALL_R + 6);
    pen.fillStyle = PAPER;
    pen.fillCircle(table.ball.x, table.ball.y, BALL_R);

    if (table.msgT > 0 && table.msg) {
      pen.fillStyle = AMBER;
      pen.font = FONT_SHOUT;
      pen.textAlign = 'center';
      pen.fillText(table.msg, ARENA_W / 2, 520);
    }
    if (table.state === 'won' || table.state === 'lost') {
      const won = table.state === 'won';
      pen.fillStyle = won ? MINT : ALARM;
      pen.font = FONT_BANNER;
      pen.textAlign = 'center';
      pen.fillText(won ? 'YOU WIN!' : 'GAME OVER', ARENA_W / 2, 500);
      pen.fillStyle = PAPER;
      pen.font = FONT_NOTE;
      pen.fillText('score ' + table.score + ' — ' + table.bricksLeft() + ' bricks left', ARENA_W / 2, 560);
    }
    if (table.flash > 0) {
      pen.globalAlpha = table.flash;
      pen.fillStyle = ALARM;
      pen.fillRect(-20, -20, ARENA_W + 40, ARENA_H + 40);
      pen.globalAlpha = 1;
    }
    pen.restore();
  };

  return table;
}

if (typeof module !== 'undefined') {
  module.exports = { createGame: createGame, W: ARENA_W, H: ARENA_H };
}
