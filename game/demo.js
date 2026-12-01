// Headless demo runner: plays Neon Breakout with a simple autopilot and dumps
// every 2nd frame's draw calls as JSON, so the video renderer can paint the
// real game (same engine, same positions, same score) frame by frame.
// Run: node demo.js <seconds> <out.json>   (default 16 video/demo-frames.json)
'use strict';
const fs = require('node:fs');
const { createGame } = require('./engine.js');

const seconds = parseFloat(process.argv[2] || '16');
const outFile = process.argv[3] || 'demo-frames.json';

// Recording context: implements exactly the canvas surface the engine uses,
// logging every draw op with the style in force at the time.
function recordCtx() {
  return {
    ops: [],
    fillStyle: '#000', font: '10px monospace', textAlign: 'left', globalAlpha: 1,
    save() { this.ops.push(['save']); },
    restore() { this.ops.push(['restore']); },
    translate(x, y) { this.ops.push(['tr', x, y]); },
    fillRect(x, y, w, h) { this.ops.push(['rect', x, y, w, h, this.fillStyle, this.globalAlpha]); },
    fillCircle(x, y, r) { this.ops.push(['circle', x, y, r, this.fillStyle, this.globalAlpha]); },
    fillTriangle(x1, y1, x2, y2, x3, y3) { this.ops.push(['tri', x1, y1, x2, y2, x3, y3, this.fillStyle, this.globalAlpha]); },
    fillText(s, x, y) { this.ops.push(['text', String(s), x, y, this.fillStyle, this.font, this.textAlign, this.globalAlpha]); },
    reset() { this.ops.length = 0; },
  };
}

const g = createGame({ seed: 20261201 });
g.start();
const ctx = recordCtx();

const frames = [];
const steps = Math.round(seconds * 60);
for (let i = 0; i < steps; i++) {
  // Autopilot: paddle tracks the ball; when the ball moves up, drift toward
  // the lowest remaining brick column so the next serve starts well placed.
  g.input.x = Math.max(56, Math.min(540 - 56, g.ball.x));
  g.update(1 / 60);
  if (i % 2 === 0) {
    ctx.reset();
    g.draw(ctx);
    frames.push(ctx.ops.slice());
  }
  if (g.state !== 'playing') break;
}
fs.writeFileSync(outFile, JSON.stringify(frames));
console.log('frames:', frames.length, 'final state:', g.state, 'score:', g.score, 'bricks left:', g.bricksLeft());
