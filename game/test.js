// Headless play-test for Neon Breakout: drives the real engine through
// title -> playing -> win and title -> playing -> lose, with scripted input.
// Run: node test.js   (exit 0 = all assertions passed)
'use strict';
const { createGame } = require('./engine.js');

let pass = 0;
function check(name, cond) {
  if (!cond) { console.error('FAIL: ' + name); process.exit(1); }
  console.log('ok: ' + name); pass++;
}

// Stub canvas context: records calls, draws nothing.
function stubCtx() {
  const calls = [];
  return new Proxy({}, {
    get(t, k) {
      if (k === '__calls') return calls;
      if (k === 'save' || k === 'restore' || k === 'translate') return () => {};
      if (k === 'fillRect' || k === 'fillCircle' || k === 'fillTriangle' || k === 'fillText')
        return (...a) => { calls.push([k, ...a]); };
      return undefined;
    },
    set() { return true; },
  });
}

// 1. Title screen draws, start() enters play with 40 bricks.
let g = createGame({ seed: 7 });
check('starts on title', g.state === 'title');
g.draw(stubCtx());
g.start();
check('start() -> playing', g.state === 'playing');
check('3 lives at start', g.lives === 3);
check('score 0 at start', g.score === 0);
check('40 bricks at start', g.bricksLeft() === 40);

// 2. Paddle moves right with input, stays in bounds.
g.input.right = true;
for (let i = 0; i < 120; i++) g.update(1 / 60);
check('paddle moved right', g.paddle.x > 270);
check('paddle clamped in bounds', g.paddle.x <= 540 - 56);
g.input.right = false;

// 3. Paddle follows pointer target.
g.input.x = 100;
for (let i = 0; i < 60; i++) g.update(1 / 60);
check('paddle follows pointer', Math.abs(g.paddle.x - 100) < 20);
g.input.x = null;

// 4. Ball stays inside the walls over 5 seconds of autopilot.
let out = false;
for (let i = 0; i < 300; i++) {
  g.input.x = g.ball.x;
  g.update(1 / 60);
  if (g.ball.x < 0 || g.ball.x > 540 || g.ball.y < 0) out = true;
  if (g.state !== 'playing') break;
}
check('ball stays in bounds', !out);

// 5. A forced brick hit scores 10 and removes one brick.
g = createGame({ seed: 7 });
g.start();
const before = g.bricksLeft();
const br = g.bricks[0];
g.ball.x = br.x + br.w / 2;
g.ball.y = br.y + br.h + 11;
g.ball.vx = 0; g.ball.vy = -300;
g.update(1 / 60);
check('brick hit removes a brick', g.bricksLeft() === before - 1);
check('brick hit scores 10', g.score === 10);

// 6. Clearing every brick wins.
g = createGame({ seed: 7 });
g.start();
for (const b of g.bricks) { b.alive = false; }
g.score = 400;
g.update(1 / 60);
check('400 pts -> won', g.state === 'won');

// 7. Losing the ball 3 times loses the game.
g = createGame({ seed: 7 });
g.start();
for (let n = 0; n < 3; n++) {
  g.ball.y = 1000; g.ball.vy = 300;
  g.update(1 / 60);
}
check('3 lost balls -> lost', g.state === 'lost');
check('0 lives after 3 losses', g.lives === 0);

// 8. Surviving 60s with >= 150 pts wins; with < 150 loses.
g = createGame({ seed: 7 });
g.start();
g.score = 200;
g.t = 59.99;
g.update(1 / 60);
check('60s + 200 pts -> won', g.state === 'won');
g = createGame({ seed: 7 });
g.start();
g.score = 40;
g.t = 59.99;
g.update(1 / 60);
check('60s + 40 pts -> lost', g.state === 'lost');

// 9. Full 60s autopilot run finishes in a terminal state with a score.
g = createGame({ seed: 20261201 });
g.start();
for (let i = 0; i < 3610 && g.state === 'playing'; i++) {
  g.input.x = g.ball.x;
  g.update(1 / 60);
}
check('autopilot run ends won or lost', g.state === 'won' || g.state === 'lost');
console.log('autopilot final: state=' + g.state + ' score=' + g.score + ' bricksLeft=' + g.bricksLeft());
check('autopilot scored points', g.score > 0);

// 10. Draw calls happen in every state.
for (const st of ['title', 'playing', 'won', 'lost']) {
  const gg = createGame({ seed: 3 });
  if (st !== 'title') gg.start();
  if (st === 'won') { gg.score = 400; gg.update(1 / 60); }
  if (st === 'lost') { gg.lives = 1; gg.ball.y = 1000; gg.ball.vy = 300; gg.update(1 / 60); }
  const c = stubCtx();
  gg.draw(c);
  check('draws in state ' + st, c.__calls.length > 5);
}

console.log('ALL ' + pass + ' CHECKS PASSED');
