// Frostline Curling — match state machine and input.
// Phases: menu → aim → charge → slide → settle → (next stone | endScore) →
// matchOver. The AI skip plans through ai.js; humans aim with the broom,
// charge weight, choose curl, then sweep the stone home.

import { DIFFICULTIES, DRAW_SPEED, MATCH, MAX_SPEED, MIN_SPEED, SHEET, TEAMS, weightLabel } from './config.js';
import { anyMoving, makeStone, markOutOfPlay, simulateShot, speedOf, stepStones } from './physics.js';
import {
  applyFreeGuardZone, applyHogLine, isExtraEnd, matchTotals, matchWinner,
  nextHammer, scoreEnd, shotTeam, snapshotGuards, throwOrder,
} from './rules.js';
import { planShot } from './ai.js';
import { CurlingAudio } from './audio.js';
import { drawScene, worldFromScreen } from './render.js';
import { SHOT_SCENES, coverScene } from './presets.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = new CurlingAudio();

const game = {
  phase: 'menu', mode: 'ai', difficulty: DIFFICULTIES[1],
  stones: [], delivered: null, end: 1, hammerTeam: 1, currentTeam: 0,
  endScores: [], thrownCount: [0, 0], stoneNumber: 1, order: [],
  aimPoint: { x: SHEET.teeX, y: 0 }, chargeSpeed: DRAW_SPEED, chargeDir: 1,
  curl: 1, sweepIntensity: 0, sweepHeld: false, mouseWiggle: 0,
  brushTrail: [], particles: [], banner: null, message: '',
  previewPath: null, previewSwept: null, time: 0, paused: false,
  aiPlan: null, phaseTimer: 0, guardsBefore: [], frozen: false,
};

const statusEl = document.getElementById('status');
function say(text) {
  game.message = text;
  if (statusEl) statusEl.textContent = text;
}

function isAiTurn() {
  return game.mode === 'ai' && game.currentTeam === 1;
}

function startMatch(mode, difficulty) {
  game.mode = mode;
  if (difficulty) game.difficulty = difficulty;
  game.paused = false;
  game.sweepHeld = false;
  game.mouseWiggle = 0;
  game.endScores = [];
  game.end = 1;
  game.hammerTeam = mode === 'ai' ? 1 : 0;
  audio.setSlide(0, 0);
  hideOverlays();
  beginEnd();
  showBanner(`END 1`, `${TEAMS[game.hammerTeam].name} has the hammer — last stone advantage`);
}

function beginEnd() {
  game.stones = [];
  game.delivered = null;
  game.brushTrail = [];
  game.particles = [];
  game.thrownCount = [0, 0];
  game.stoneNumber = 1;
  game.order = throwOrder(game.hammerTeam);
  nextStone();
}

function nextStone() {
  if (game.stoneNumber > MATCH.stonesPerEnd * 2) return finishEnd();
  game.currentTeam = game.order[game.stoneNumber - 1];
  game.delivered = null;
  game.sweepIntensity = 0;
  game.chargeSpeed = DRAW_SPEED;
  const team = TEAMS[game.currentTeam];
  const last = game.stoneNumber === MATCH.stonesPerEnd * 2;
  if (isAiTurn()) {
    game.phase = 'aiThink';
    game.phaseTimer = game.difficulty.thinkMs / 1000;
    say(`${team.name} skip is reading the ice…`);
  } else {
    game.phase = 'aim';
    say(last
      ? `Hammer stone. ${team.name} to play — this one decides the end.`
      : `${team.name} to throw, stone ${game.thrownCount[game.currentTeam] + 1} of ${MATCH.stonesPerEnd}. Aim the broom, hold to charge weight.`);
    refreshPreview();
  }
}

function aimAngle() {
  return Math.atan2(game.aimPoint.y, game.aimPoint.x - SHEET.hackX);
}

function refreshPreview() {
  if (game.phase !== 'aim' && game.phase !== 'charge') return;
  const shot = { team: game.currentTeam, angle: aimAngle(), speed: game.chargeSpeed, curl: game.curl };
  game.previewPath = simulateShot(game.stones, shot, 0).path;
  game.previewSwept = simulateShot(game.stones, shot, 0.85).path;
}

function deliver(shot) {
  game.mouseWiggle = 0;
  game.guardsBefore = snapshotGuards(game.stones);
  const stone = makeStone(shot.team, SHEET.hackX, 0);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.curl;
  stone.thrown = true;
  stone.moving = true;
  game.stones.push(stone);
  game.delivered = stone;
  game.thrownCount[shot.team]++;
  game.phase = 'slide';
  game.sweepIntensity = 0;
  audio.ensure();
  audio.release();
  const team = TEAMS[shot.team];
  say(shot.label
    ? `${team.name}: ${shot.label}. ${isAiTurn() ? 'Watch the sweepers.' : 'Hold and wiggle to sweep it home.'}`
    : `${team.name} delivers — ${weightLabel(shot.speed).toLowerCase()} weight. Hold and wiggle to sweep.`);
}

function settleStone() {
  const delivered = game.delivered;
  markOutOfPlay(game.stones);
  let note = '';
  if (delivered && applyHogLine(delivered)) note = 'Hogged! Short of the hog line — stone removed.';
  if (delivered && applyFreeGuardZone(game.stones, delivered, game.guardsBefore, game.stoneNumber)) {
    note = 'Free-guard zone: the guard is restored and the thrown stone comes off.';
  }
  const holder = shotTeam(game.stones);
  if (!note) {
    note = holder === -1
      ? 'House is empty.'
      : `${TEAMS[holder].name} holds shot${game.stoneNumber > 12 ? ' with the end on the line' : ''}.`;
  }
  say(note);
  game.phase = 'settle';
  game.phaseTimer = 1.05;
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  game.endScores.push(result);
  game.phase = 'endScore';
  game.phaseTimer = 3.0;
  const totals = matchTotals(game.endScores);
  if (result.team === -1) {
    showBanner('BLANK END', `${TEAMS[game.hammerTeam].name} keeps the hammer · ${totals[0]} – ${totals[1]}`);
    audio.score(0);
  } else {
    showBanner(
      `${TEAMS[result.team].name} SCORES ${result.points}`,
      `End ${game.end} · match score ${totals[0]} – ${totals[1]}`,
    );
    audio.score(result.points);
  }
  say(result.team === -1
    ? 'Blank end — no score, hammer stays put.'
    : `${TEAMS[result.team].name} counts ${result.points}. Gold rings mark the counting stones.`);
}

function advanceAfterEnd() {
  const winner = matchWinner(game.endScores, game.end);
  if (winner >= 0) {
    game.phase = 'matchOver';
    const totals = matchTotals(game.endScores);
    showBanner(`${TEAMS[winner].name} WINS`, `Final score ${totals[0]} – ${totals[1]} · Frostline champions`, 6);
    say(`${TEAMS[winner].name} ${TEAMS[winner].mascot} win the Frostline ${totals[0]}–${totals[1]}. Press R or the menu button for a rematch.`);
    audio.win();
    showMenu(true);
    return;
  }
  const result = game.endScores[game.endScores.length - 1];
  game.hammerTeam = nextHammer(game.hammerTeam, result);
  game.end++;
  beginEnd();
  showBanner(
    isExtraEnd(game.endScores, game.end - 1) ? 'EXTRA END' : `END ${game.end}`,
    `${TEAMS[game.hammerTeam].name} has the hammer`,
  );
}

function showBanner(title, subtitle, seconds = 2.2) {
  game.banner = { title, subtitle, alpha: 0, life: seconds };
}

// ---- per-frame update ------------------------------------------------------

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!game.paused && !game.frozen && !helpOpen()) update(dt);
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}

function update(dt) {
  game.time += dt;
  if (game.banner) {
    game.banner.life -= dt;
    game.banner.alpha = Math.min(1, game.banner.alpha + dt * 3, Math.max(0, game.banner.life));
    if (game.banner.life <= 0) game.banner = null;
  }
  for (const mark of game.brushTrail) mark.alpha -= dt * 0.16;
  game.brushTrail = game.brushTrail.filter((m) => m.alpha > 0);
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.2 * dt; p.alpha -= dt * 1.6;
  }
  game.particles = game.particles.filter((p) => p.alpha > 0);

  if (game.phase === 'charge') {
    game.chargeSpeed += game.chargeDir * dt * 3.4;
    if (game.chargeSpeed >= MAX_SPEED) { game.chargeSpeed = MAX_SPEED; game.chargeDir = -1; }
    if (game.chargeSpeed <= MIN_SPEED) { game.chargeSpeed = MIN_SPEED; game.chargeDir = 1; }
    refreshPreview();
  }

  if (game.phase === 'aiThink') {
    game.phaseTimer -= dt;
    if (game.phaseTimer <= 0) {
      game.aiPlan = planShot({
        stones: game.stones, team: game.currentTeam,
        stoneNumber: game.stoneNumber, hammerTeam: game.hammerTeam,
      }, game.difficulty);
      game.curl = game.aiPlan.curl;
      game.chargeSpeed = game.aiPlan.speed;
      deliver(game.aiPlan);
    }
  }

  if (game.phase === 'slide') {
    const delivered = game.delivered;
    const target = isAiTurn()
      ? (game.aiPlan?.sweep ?? 0.4)
      : game.sweepHeld ? Math.min(1, 0.45 + game.mouseWiggle) : 0;
    game.sweepIntensity += (target - game.sweepIntensity) * Math.min(1, dt * 7);
    game.mouseWiggle = Math.max(0, game.mouseWiggle - dt * 2.4);
    const events = stepStones(game.stones, dt, delivered?.id ?? -1, game.sweepIntensity);
    markOutOfPlay(game.stones);
    for (const event of events) {
      audio.clack(event.power);
      burst(event.x, event.y, event.power);
      if (event.power > 2.6) showBanner('TAKE-OUT!', 'Granite on granite — the house changes hands', 1.1);
    }
    if (delivered && !delivered.removed && speedOf(delivered) > 0.3) {
      delivered.trail.push({ x: delivered.x, y: delivered.y });
      if (delivered.trail.length > 90) delivered.trail.shift();
      if (game.sweepIntensity > 0.08) {
        const speed = speedOf(delivered);
        game.brushTrail.push({
          x: delivered.x + (delivered.vx / speed) * 0.62,
          y: delivered.y + (delivered.vy / speed) * 0.62,
          angle: Math.atan2(delivered.vy, delivered.vx),
          alpha: 0.55 + game.sweepIntensity * 0.45,
        });
        if (game.brushTrail.length > 140) game.brushTrail.shift();
      }
    }
    audio.setSlide(delivered && !delivered.removed ? speedOf(delivered) : 0, game.sweepIntensity);
    if (!anyMoving(game.stones)) {
      audio.setSlide(0, 0);
      settleStone();
    }
  }

  if (game.phase === 'settle' || game.phase === 'endScore') {
    game.phaseTimer -= dt;
    if (game.phaseTimer <= 0) {
      if (game.phase === 'settle') {
        game.stoneNumber++;
        nextStone();
      } else advanceAfterEnd();
    }
  }
}

function burst(x, y, power) {
  const count = Math.min(22, 6 + Math.floor(power * 5));
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.4 + Math.random() * power * 0.35;
    game.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.4,
      size: 1.6 + Math.random() * 2.4, alpha: 0.9,
    });
  }
}

// ---- input -----------------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

let lastMouse = null;
canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  if (lastMouse && game.phase === 'slide') {
    game.mouseWiggle = Math.min(0.8, game.mouseWiggle
      + Math.hypot(point.x - lastMouse.x, point.y - lastMouse.y) / 260);
  }
  lastMouse = point;
  if ((game.phase === 'aim' || game.phase === 'charge') && !isAiTurn()) {
    const world = worldFromScreen(point.x, point.y);
    game.aimPoint = {
      x: Math.max(SHEET.hackX + 2, Math.min(SHEET.length - 0.4, world.x)),
      y: Math.max(-SHEET.width / 2, Math.min(SHEET.width / 2, world.y)),
    };
    refreshPreview();
  }
});

function capturePointer(event) {
  try { canvas.setPointerCapture(event.pointerId); } catch (err) { /* pointer already gone */ }
}

canvas.addEventListener('pointerdown', (event) => {
  audio.ensure();
  if (game.frozen || game.paused || helpOpen()) return;
  if (game.phase === 'aim' && !isAiTurn()) {
    game.phase = 'charge';
    game.chargeSpeed = MIN_SPEED;
    game.chargeDir = 1;
    capturePointer(event);
  } else if (game.phase === 'slide' && !isAiTurn()) {
    game.sweepHeld = true;
    capturePointer(event);
  }
});

canvas.addEventListener('pointerup', () => {
  if (!game.paused && !helpOpen() && game.phase === 'charge' && !isAiTurn()) {
    deliver({
      team: game.currentTeam, angle: aimAngle(),
      speed: game.chargeSpeed, curl: game.curl,
    });
  }
  game.sweepHeld = false;
});

canvas.addEventListener('pointercancel', () => {
  if (game.phase === 'charge' && !isAiTurn()) {
    game.phase = 'aim';
    refreshPreview();
  }
  game.sweepHeld = false;
});

window.addEventListener('pointerup', () => {
  if (!game.paused && !helpOpen() && game.phase === 'charge' && !isAiTurn()) {
    deliver({
      team: game.currentTeam, angle: aimAngle(),
      speed: game.chargeSpeed, curl: game.curl,
    });
  }
  game.sweepHeld = false;
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (helpOpen()) {
    if (key === 'h' || key === 'escape') toggleHelp();
    return;
  }
  if (key === 'q' || key === 'e') {
    game.curl = key === 'q' ? -1 : 1;
    refreshPreview();
  } else if (key === 'arrowleft' || key === 'arrowright') {
    game.aimPoint.y += key === 'arrowleft' ? -0.08 : 0.08;
    refreshPreview();
    event.preventDefault();
  } else if (key === 'arrowup' || key === 'arrowdown') {
    game.chargeSpeed = Math.max(MIN_SPEED, Math.min(MAX_SPEED,
      game.chargeSpeed + (key === 'arrowup' ? 0.12 : -0.12)));
    refreshPreview();
    event.preventDefault();
  } else if (key === ' ' && !event.repeat && !game.paused) {
    audio.ensure();
    if (game.phase === 'aim' && !isAiTurn()) {
      game.phase = 'charge';
      game.chargeSpeed = MIN_SPEED;
      game.chargeDir = 1;
    } else if (game.phase === 'slide') game.sweepHeld = true;
    event.preventDefault();
  } else if (key === 'p') togglePause();
  else if (key === 'm') toggleMute();
  else if (key === 'h') toggleHelp();
  else if (key === 'r' && game.phase !== 'menu') startMatch(game.mode, game.difficulty);
});

window.addEventListener('keyup', (event) => {
  if (event.key !== ' ') return;
  if (!game.paused && !helpOpen() && game.phase === 'charge' && !isAiTurn()) {
    deliver({
      team: game.currentTeam, angle: aimAngle(),
      speed: game.chargeSpeed, curl: game.curl,
    });
  }
  game.sweepHeld = false;
});

// ---- overlays --------------------------------------------------------------

const menuEl = document.getElementById('menu');
const helpEl = document.getElementById('help');

function hideOverlays() {
  menuEl?.classList.add('hidden');
  helpEl?.classList.add('hidden');
}

function showMenu(rematch = false) {
  if (!menuEl) return;
  menuEl.classList.remove('hidden');
  const heading = menuEl.querySelector('h1');
  if (heading) heading.textContent = rematch ? 'Rematch?' : 'FROSTLINE';
}

function helpOpen() {
  return helpEl && !helpEl.classList.contains('hidden');
}

function toggleHelp() {
  helpEl?.classList.toggle('hidden');
  if (helpOpen()) audio.setSlide(0, 0);
}

function togglePause() {
  if (game.phase === 'menu') return;
  game.paused = !game.paused;
  if (game.paused) audio.setSlide(0, 0);
  say(game.paused ? 'Paused. Press P to resume.' : 'Back on the ice.');
}

function toggleMute() {
  audio.ensure();
  const muted = audio.toggleMute();
  say(muted ? 'Sound off.' : 'Sound on.');
}

document.querySelectorAll('[data-start]').forEach((button) => {
  button.addEventListener('click', () => {
    audio.ensure();
    audio.ui();
    const [mode, level] = button.dataset.start.split(':');
    const difficulty = DIFFICULTIES.find((d) => d.id === level) ?? DIFFICULTIES[1];
    startMatch(mode, difficulty);
  });
});
document.getElementById('btn-help')?.addEventListener('click', toggleHelp);
document.getElementById('btn-pause')?.addEventListener('click', togglePause);
document.getElementById('btn-mute')?.addEventListener('click', toggleMute);
document.getElementById('btn-menu')?.addEventListener('click', () => {
  audio.setSlide(0, 0);
  game.phase = 'menu';
  coverScene(game);
  game.phase = 'menu';
  showMenu();
});
document.getElementById('btn-close-help')?.addEventListener('click', toggleHelp);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.setSlide(0, 0);
});

// ---- boot ------------------------------------------------------------------

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot && SHOT_SCENES[shot]) {
  SHOT_SCENES[shot](game);
  if (shot === 'aim') refreshPreview();
  game.frozen = true;
  hideOverlays();
} else {
  coverScene(game);
  game.phase = 'menu';
  game.banner = null;
  say('Six ends, eight stones a side, hammer to the last stone. Pick a match to step onto the sheet.');
  showMenu();
}
requestAnimationFrame(frame);
