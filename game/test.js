// Headless play-test for Neon Breakout. It drives the real engine through
// title -> playing -> win and title -> playing -> lose, with scripted input,
// and fails fast on the first broken expectation.
// Run: node test.js   (exit 0 = every case passed)
const engine = require('./engine.js');
const createGame = engine.createGame;

let passed = 0;

function expect(label, ok) {
  if (!ok) {
    console.error('FAIL: ' + label);
    process.exit(1);
  }
  passed++;
  console.log('pass: ' + label);
}

// A recording context: plain object, no Proxy — it stores every draw call
// the engine makes and ignores the rest, exactly like the canvas would.
function recordingContext() {
  const ctx = {
    calls: [],
    fillStyle: '#000',
    font: '10px monospace',
    textAlign: 'left',
    globalAlpha: 1,
  };
  ctx.save = function () {};
  ctx.restore = function () {};
  ctx.translate = function () {};
  ctx.fillRect = function (x, y, w, h) {
    ctx.calls.push(['fillRect', x, y, w, h]);
  };
  ctx.fillCircle = function (x, y, r) {
    ctx.calls.push(['fillCircle', x, y, r]);
  };
  ctx.fillTriangle = function (x1, y1, x2, y2, x3, y3) {
    ctx.calls.push(['fillTriangle', x1, y1, x2, y2, x3, y3]);
  };
  ctx.fillText = function (s, x, y) {
    ctx.calls.push(['fillText', s, x, y]);
  };
  return ctx;
}

let g = createGame({ seed: 7 });

// Each case is [label, predicate]. Cases run in order; several share the
// game `g` above and build on the state the previous case left behind.
const cases = [
  ['starts on title', function () { return g.state === 'title'; }],
  ['start() -> playing', function () {
    g.draw(recordingContext());
    g.start();
    return g.state === 'playing';
  }],
  ['3 lives at start', function () { return g.lives === 3; }],
  ['score 0 at start', function () { return g.score === 0; }],
  ['40 bricks at start', function () { return g.bricksLeft() === 40; }],
  ['paddle moved right', function () {
    g.input.right = true;
    for (let i = 0; i < 120; i++) g.update(1 / 60);
    g.input.right = false;
    return g.paddle.x > 270;
  }],
  ['paddle clamped in bounds', function () { return g.paddle.x <= 540 - 56; }],
  ['paddle follows pointer', function () {
    g.input.x = 100;
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    g.input.x = null;
    return Math.abs(g.paddle.x - 100) < 20;
  }],
  ['ball stays in bounds', function () {
    let escaped = false;
    for (let i = 0; i < 300; i++) {
      g.input.x = g.ball.x;
      g.update(1 / 60);
      if (g.ball.x < 0 || g.ball.x > 540 || g.ball.y < 0) escaped = true;
      if (g.state !== 'playing') break;
    }
    return !escaped;
  }],
  ['brick hit removes a brick', function () {
    g = createGame({ seed: 7 });
    g.start();
    const before = g.bricksLeft();
    const target = g.bricks[0];
    g.ball.x = target.x + target.w / 2;
    g.ball.y = target.y + target.h + 11;
    g.ball.vx = 0;
    g.ball.vy = -300;
    g.update(1 / 60);
    return g.bricksLeft() === before - 1;
  }],
  ['brick hit scores 10', function () { return g.score === 10; }],
  ['400 pts -> won', function () {
    g = createGame({ seed: 7 });
    g.start();
    for (const brick of g.bricks) brick.alive = false;
    g.score = 400;
    g.update(1 / 60);
    return g.state === 'won';
  }],
  ['3 lost balls -> lost', function () {
    g = createGame({ seed: 7 });
    g.start();
    for (let n = 0; n < 3; n++) {
      g.ball.y = 1000;
      g.ball.vy = 300;
      g.update(1 / 60);
    }
    return g.state === 'lost';
  }],
  ['0 lives after 3 losses', function () { return g.lives === 0; }],
  ['60s + 200 pts -> won', function () {
    g = createGame({ seed: 7 });
    g.start();
    g.score = 200;
    g.t = 59.99;
    g.update(1 / 60);
    return g.state === 'won';
  }],
  ['60s + 40 pts -> lost', function () {
    g = createGame({ seed: 7 });
    g.start();
    g.score = 40;
    g.t = 59.99;
    g.update(1 / 60);
    return g.state === 'lost';
  }],
  ['autopilot run ends won or lost', function () {
    g = createGame({ seed: 20261201 });
    g.start();
    for (let i = 0; i < 3610 && g.state === 'playing'; i++) {
      g.input.x = g.ball.x;
      g.update(1 / 60);
    }
    console.log(
      'autopilot final: state=' + g.state +
      ' score=' + g.score +
      ' bricksLeft=' + g.bricksLeft()
    );
    return g.state === 'won' || g.state === 'lost';
  }],
  ['autopilot scored points', function () { return g.score > 0; }],
];

for (const entry of cases) {
  expect(entry[0], entry[1]());
}

// Draw calls happen in every state.
for (const st of ['title', 'playing', 'won', 'lost']) {
  const gg = createGame({ seed: 3 });
  if (st !== 'title') gg.start();
  if (st === 'won') {
    gg.score = 400;
    gg.update(1 / 60);
  }
  if (st === 'lost') {
    gg.lives = 1;
    gg.ball.y = 1000;
    gg.ball.vy = 300;
    gg.update(1 / 60);
  }
  const ctx = recordingContext();
  gg.draw(ctx);
  expect('draws in state ' + st, ctx.calls.length > 5);
}

console.log('ALL ' + passed + ' CHECKS PASSED');
