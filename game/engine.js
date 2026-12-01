// NEON BREAKOUT — a tiny browser game, built from one prompt.
// Pure logic: no DOM here, so the same code drives the browser canvas
// and the headless demo/test runners. draw() only calls the small set of
// canvas-2d methods the renderers implement: fillRect, fillCircle (custom),
// fillTriangle, fillText, and the fillStyle / font / textAlign properties.
'use strict';

const W = 540, H = 960;
const PADDLE_Y = 880, PADDLE_W = 112, PADDLE_H = 16;
const BALL_R = 10;
const COLS = 8, ROWS = 5, BRICK_W = 58, BRICK_H = 26, BRICK_GAP = 6;
const BRICK_TOP = 150;
const WIN_SCORE = 400; // 40 bricks x 10 points
const GAME_SECONDS = 60;

const ROW_COLORS = ['#ff5a7a', '#ff9f43', '#ffd23f', '#7dff8a', '#4dc3ff'];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createGame(opts) {
  opts = opts || {};
  const rand = mulberry32(opts.seed == null ? 20261201 : opts.seed);
  const gameSeconds = opts.gameSeconds || GAME_SECONDS;
  const winScore = opts.winScore || WIN_SCORE;

  const g = {
    W, H, state: 'title', // title | playing | won | lost
    t: 0, score: 0, lives: 3,
    paddle: { x: W / 2, w: PADDLE_W },
    ball: { x: W / 2, y: 700, vx: 0, vy: 0 },
    bricks: [], parts: [],
    shake: 0, flash: 0, msg: '', msgT: 0,
    input: { left: false, right: false, x: null },
    gameSeconds, winScore,
  };

  function buildBricks() {
    g.bricks = [];
    const totalW = COLS * BRICK_W + (COLS - 1) * BRICK_GAP;
    const x0 = (W - totalW) / 2;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        g.bricks.push({
          x: x0 + c * (BRICK_W + BRICK_GAP), y: BRICK_TOP + r * (BRICK_H + BRICK_GAP),
          w: BRICK_W, h: BRICK_H, color: ROW_COLORS[r], alive: true,
        });
      }
    }
  }

  function serve() {
    g.ball.x = g.paddle.x;
    g.ball.y = PADDLE_Y - BALL_R - 2;
    const a = -Math.PI / 2 + (rand() - 0.5) * 1.2;
    const sp = 520;
    g.ball.vx = Math.cos(a) * sp;
    g.ball.vy = Math.sin(a) * sp;
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = rand() * 6.28, sp = 60 + rand() * 220;
      g.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + rand() * 0.4, color, r: 2 + rand() * 4 });
    }
  }

  function loseLife() {
    g.lives -= 1;
    g.shake = 14; g.flash = 0.35;
    burst(g.ball.x, g.ball.y, '#ff5a5a', 26);
    if (g.lives <= 0) {
      g.state = 'lost';
      g.msg = ''; g.msgT = 0;
    } else {
      g.msg = 'BALL LOST! ' + g.lives + (g.lives === 1 ? ' LIFE LEFT' : ' LIVES LEFT');
      g.msgT = 1.2;
      serve();
    }
  }

  g.start = function () {
    buildBricks();
    g.state = 'playing'; g.t = 0; g.score = 0; g.lives = 3;
    g.parts = [];
    g.paddle.x = W / 2;
    g.msg = 'BREAK THEM ALL!'; g.msgT = 1.6;
    serve();
  };

  g.update = function (dt) {
    if (g.state !== 'playing') return;
    g.t += dt;
    if (g.score >= g.winScore) { g.state = 'won'; return; }
    if (g.t >= g.gameSeconds) {
      g.state = g.score >= 150 ? 'won' : 'lost';
      return;
    }

    // Paddle: keys move it, pointer drags it.
    const accel = 3200, maxV = 680;
    if (g.input.x != null) {
      const prev = g.paddle.x;
      g.paddle.x += (g.input.x - g.paddle.x) * Math.min(1, dt * 16);
      g.paddle.vx = (g.paddle.x - prev) / Math.max(dt, 1e-6);
    } else {
      g.paddle.vx = g.paddle.vx || 0;
      if (g.input.left) g.paddle.vx -= accel * dt;
      if (g.input.right) g.paddle.vx += accel * dt;
      if (!g.input.left && !g.input.right) g.paddle.vx *= Math.max(0, 1 - dt * 8);
      g.paddle.vx = Math.max(-maxV, Math.min(maxV, g.paddle.vx));
      g.paddle.x += g.paddle.vx * dt;
    }
    g.paddle.x = Math.max(PADDLE_W / 2, Math.min(W - PADDLE_W / 2, g.paddle.x));

    // Ball.
    const b = g.ball;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < BALL_R) { b.x = BALL_R; b.vx = Math.abs(b.vx); }
    if (b.x > W - BALL_R) { b.x = W - BALL_R; b.vx = -Math.abs(b.vx); }
    if (b.y < BALL_R + 70) { b.y = BALL_R + 70; b.vy = Math.abs(b.vy); }

    // Paddle bounce.
    if (b.vy > 0 && b.y + BALL_R >= PADDLE_Y - PADDLE_H / 2 && b.y + BALL_R <= PADDLE_Y + PADDLE_H / 2 + 12
        && Math.abs(b.x - g.paddle.x) <= PADDLE_W / 2 + BALL_R) {
      const off = (b.x - g.paddle.x) / (PADDLE_W / 2); // -1..1
      const sp = Math.min(640, Math.hypot(b.vx, b.vy) + 6);
      const ang = -Math.PI / 2 + off * 1.1;
      b.vx = Math.cos(ang) * sp;
      b.vy = Math.sin(ang) * sp;
      b.y = PADDLE_Y - PADDLE_H / 2 - BALL_R - 1;
    }

    // Brick hits.
    for (const br of g.bricks) {
      if (!br.alive) continue;
      if (b.x + BALL_R > br.x && b.x - BALL_R < br.x + br.w
          && b.y + BALL_R > br.y && b.y - BALL_R < br.y + br.h) {
        br.alive = false;
        g.score += 10;
        burst(br.x + br.w / 2, br.y + br.h / 2, br.color, 10);
        // Bounce off the side the ball came from.
        const prevY = b.y - b.vy * dt;
        if (prevY + BALL_R <= br.y || prevY - BALL_R >= br.y + br.h) b.vy = -b.vy;
        else b.vx = -b.vx;
        break;
      }
    }

    // Ball lost.
    if (b.y - BALL_R > H) loseLife();

    // Particles.
    for (const p of g.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    }
    g.parts = g.parts.filter(p => p.life > 0);
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 40);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt);
    if (g.msgT > 0) g.msgT -= dt;
  };

  g.bricksLeft = function () { return g.bricks.filter(b => b.alive).length; };

  g.draw = function (ctx) {
    const shx = g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    const shy = g.shake > 0 ? (Math.random() - 0.5) * g.shake : 0;
    ctx.save();
    ctx.translate(shx, shy);
    // Background.
    ctx.fillStyle = '#0b1026';
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // Top HUD.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('SCORE ' + g.score, 24, 52);
    ctx.textAlign = 'right';
    ctx.fillText('LIVES ' + g.lives, W - 24, 52);
    ctx.fillStyle = '#2a3560';
    ctx.fillRect(24, 66, W - 48, 4);
    ctx.fillStyle = '#4dc3ff';
    ctx.fillRect(24, 66, (W - 48) * Math.min(1, g.t / g.gameSeconds), 4);

    if (g.state === 'title') {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 64px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NEON', W / 2, 400);
      ctx.fillText('BREAKOUT', W / 2, 480);
      ctx.fillStyle = '#ffffff';
      ctx.font = '28px monospace';
      ctx.fillText('one prompt. one game.', W / 2, 560);
      ctx.fillStyle = '#9aa3ff';
      ctx.fillText('tap / press any key to play', W / 2, 640);
      ctx.fillStyle = '#7dff8a';
      ctx.fillText('break all 40 bricks — 400 pts', W / 2, 700);
      ctx.restore();
      return;
    }

    // Bricks.
    for (const br of g.bricks) {
      if (!br.alive) continue;
      ctx.fillStyle = br.color;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(br.x, br.y, br.w, 5);
      ctx.globalAlpha = 1;
    }
    // Particles.
    for (const p of g.parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 2));
      ctx.fillStyle = p.color;
      ctx.fillCircle(p.x, p.y, p.r);
    }
    ctx.globalAlpha = 1;
    // Paddle.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(g.paddle.x - PADDLE_W / 2, PADDLE_Y - PADDLE_H / 2, PADDLE_W, PADDLE_H);
    ctx.fillStyle = '#4dc3ff';
    ctx.fillRect(g.paddle.x - PADDLE_W / 2, PADDLE_Y - PADDLE_H / 2, PADDLE_W, 5);
    // Ball with glow trail.
    ctx.fillStyle = '#ffd23f';
    ctx.fillCircle(g.ball.x, g.ball.y, BALL_R + 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillCircle(g.ball.x, g.ball.y, BALL_R);

    if (g.msgT > 0 && g.msg) {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(g.msg, W / 2, 520);
    }
    if (g.state === 'won' || g.state === 'lost') {
      ctx.fillStyle = g.state === 'won' ? '#7dff8a' : '#ff5a5a';
      ctx.font = 'bold 72px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(g.state === 'won' ? 'YOU WIN!' : 'GAME OVER', W / 2, 500);
      ctx.fillStyle = '#ffffff';
      ctx.font = '30px monospace';
      ctx.fillText('score ' + g.score + ' — ' + g.bricksLeft() + ' bricks left', W / 2, 560);
    }
    if (g.flash > 0) {
      ctx.globalAlpha = g.flash;
      ctx.fillStyle = '#ff5a5a';
      ctx.fillRect(-20, -20, W + 40, H + 40);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  return g;
}

if (typeof module !== 'undefined') module.exports = { createGame, W, H };
