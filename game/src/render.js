// Broadcast-style rendering: the whole sheet from above, a scoreboard in the
// sport's own spirit, and stones you can read at a glance when shrunk.
// Everything is drawn with canvas paths — no images, no fonts to load.

import { MATCH, SHEET, STONE, TEAMS, VIEW, weightLabel } from './config.js';
import { countingStones, scoreEnd, shotTeam } from './rules.js';
import { themeById } from './themes.js';
import { ROSTER, ROUND_NAMES } from './tournament.js';

// The two rinks on the sheet: Ember always, the opponent varies by mode.
export const teamsOf = (game) => game.teams ?? TEAMS;
export const themeOf = (game) => themeById(game.themeId ?? 'classic');

export const SCALE = 46;
export const SHEET_X = 42;
export const CENTRE_Y = 320;

export const px = (x) => SHEET_X + x * SCALE;
export const py = (y) => CENTRE_Y + y * SCALE;
export const worldFromScreen = (sx, sy) => ({
  x: (sx - SHEET_X) / SCALE,
  y: (sy - CENTRE_Y) / SCALE,
});

const INK = '#eaf4ff';
const DIM = '#9db8d6';

export function drawScene(ctx, game) {
  drawArena(ctx, game);
  drawScoreboard(ctx, game);
  drawSheet(ctx, game);
  drawBrushTrail(ctx, game);
  drawStoneTrails(ctx, game);
  if (game.phase === 'aim' || game.phase === 'charge') drawAimPreview(ctx, game);
  for (const stone of game.stones) if (!stone.removed) drawStone(ctx, stone, game);
  drawShotMarker(ctx, game);
  if (game.phase === 'slide') drawSweepers(ctx, game);
  drawParticles(ctx, game);
  drawBottomPanel(ctx, game);
  if (game.phase === 'bracket') drawBracket(ctx, game);
  if (game.fxText) drawFxText(ctx, game);
  if (game.banner) drawBanner(ctx, game);
  if (game.phase === 'menu') drawMenuBackdrop(ctx, game);
}

function drawArena(ctx, game) {
  const theme = themeOf(game);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, theme.arena[0]);
  grad.addColorStop(0.55, theme.arena[1]);
  grad.addColorStop(1, theme.arena[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (theme.aurora) drawAurora(ctx, game);
  if (theme.neon) drawNeonSigns(ctx, game, theme);
  // Arena light pools and a hint of crowd above the far boards. The crowd
  // bounces when something big happens (game.crowd decays after a roar).
  for (const cx of [220, 640, 1060]) {
    const pool = ctx.createRadialGradient(cx, 120, 10, cx, 120, 340);
    pool.addColorStop(0, theme.glow);
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.fillRect(cx - 340, 0, 680, 460);
  }
  const excitement = game.crowd ?? 0;
  for (let i = 0; i < 260; i++) {
    const x = seeded(i * 3 + 1) * VIEW.width;
    const bounce = excitement > 0.02
      ? Math.abs(Math.sin(game.time * 9 + i * 1.7)) * 7 * excitement : 0;
    const y = 6 + seeded(i * 7 + 2) * 26 - bounce;
    ctx.fillStyle = excitement > 0.4 && i % 5 === 0 ? theme.accent : theme.crowd;
    ctx.fillRect(x, y, 3, 3);
  }
}

// Neon signage glow along the arena roofline for the Neon Showdown sheet.
function drawNeonSigns(ctx, game, theme) {
  ctx.save();
  ctx.shadowColor = theme.accent;
  ctx.shadowBlur = 18 + Math.sin(game.time * 2.4) * 5;
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2.5;
  for (const y of [18, 34]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
    ctx.stroke();
  }
  ctx.restore();
}

// Ribbons of aurora over the arena roof, slowly breathing.
function drawAurora(ctx, game) {
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 32) {
      const y = 26 + band * 22
        + Math.sin(x / 210 + game.time * 0.35 + band * 1.9) * 16
        + Math.sin(x / 67 + band) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(94,242,184,${0.20 - band * 0.05})`;
    ctx.lineWidth = 13 - band * 3;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

// Big broadcast callouts — DOUBLE TAKEOUT!, STOLEN!, CHAMPIONS! — that
// punch in, hold, and fade over the house.
function drawFxText(ctx, game) {
  const fx = game.fxText;
  const scale = fx.age < 0.16 ? 0.6 + (fx.age / 0.16) * 0.5 : 1.1 - Math.min(0.1, (fx.age - 0.16) * 0.1);
  const alpha = Math.max(0, Math.min(1, fx.life));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.rotate(-0.03);
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(4,14,28,0.85)';
  ctx.strokeText(fx.text, 0, 0);
  const grad = ctx.createLinearGradient(-260, 0, 260, 0);
  grad.addColorStop(0, '#ffb454');
  grad.addColorStop(0.5, '#ffffff');
  grad.addColorStop(1, themeOf(game).accent);
  ctx.fillStyle = grad;
  ctx.fillText(fx.text, 0, 0);
  if (fx.sub) {
    ctx.font = '700 20px system-ui, sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(4,14,28,0.85)';
    ctx.strokeText(fx.sub, 0, 40);
    ctx.fillStyle = '#d9ecff';
    ctx.fillText(fx.sub, 0, 40);
  }
  ctx.restore();
}

function seeded(n) {
  const v = Math.sin(n * 127.1) * 43758.5453;
  return v - Math.floor(v);
}

// ---- scoreboard -----------------------------------------------------------

function drawScoreboard(ctx, game) {
  const totals = [0, 0];
  for (const end of game.endScores) if (end.team >= 0) totals[end.team] += end.points;

  panel(ctx, 42, 44, 1196, 104, 16);
  ctx.textBaseline = 'middle';

  // Title block
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('FROSTLINE', 68, 76);
  ctx.fillStyle = DIM;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('CHAMPIONSHIP CURLING', 69, 104);
  ctx.fillStyle = themeOf(game).accent;
  ctx.font = '700 13px system-ui, sans-serif';
  const endLabel = game.contextLabel
    ?? (game.end > MATCH.ends ? `EXTRA END` : `END ${game.end} / ${MATCH.ends}`);
  ctx.fillText(endLabel, 69, 128);

  // Per-end table
  const tableX = 372, colW = 52, rowY = [76, 116];
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  for (let e = 0; e < MATCH.ends; e++) ctx.fillText(String(e + 1), tableX + e * colW + colW / 2, 58);
  ctx.fillText('TOTAL', tableX + MATCH.ends * colW + 38, 58);
  teamsOf(game).forEach((team, t) => {
    const y = rowY[t];
    drawTeamBadge(ctx, tableX - 118, y, team, game.hammerTeam === t);
    for (let e = 0; e < MATCH.ends; e++) {
      const cellX = tableX + e * colW;
      ctx.fillStyle = e === game.end - 1 ? 'rgba(127,231,220,0.16)' : 'rgba(255,255,255,0.045)';
      roundRect(ctx, cellX + 3, y - 17, colW - 6, 34, 7);
      ctx.fill();
      const scored = game.endScores[e];
      ctx.fillStyle = scored && scored.team === t ? INK : 'rgba(157,184,214,0.55)';
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillText(scored ? String(scored.team === t ? scored.points : 0) : '·', cellX + colW / 2, y + 1);
    }
    ctx.fillStyle = team.accent;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(String(totals[t]), tableX + MATCH.ends * colW + 38, y + 1);
  });

  // Stones remaining this end
  const pipX = 1092;
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('STONES LEFT', pipX, 58);
  teamsOf(game).forEach((team, t) => {
    const thrown = game.thrownCount[t];
    for (let i = 0; i < MATCH.stonesPerEnd; i++) {
      const x = pipX + i * 17, y = rowY[t];
      ctx.beginPath();
      ctx.arc(x + 6, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = i < MATCH.stonesPerEnd - thrown ? team.stone : 'rgba(255,255,255,0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.stroke();
    }
  });
}

function drawTeamBadge(ctx, x, y, team, hasHammer) {
  ctx.beginPath();
  ctx.arc(x + 13, y, 13, 0, Math.PI * 2);
  ctx.fillStyle = team.stone;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 13, y, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = '#e8eef4';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = INK;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(team.name, x + 34, y - 8);
  ctx.fillStyle = DIM;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText(hasHammer ? `${team.mascot} · HAMMER` : team.mascot, x + 34, y + 11);
  if (hasHammer) drawHammerIcon(ctx, x + 116, y - 9, team.accent);
}

function drawHammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = colour;
  roundRect(ctx, -3, -12, 16, 8, 2); ctx.fill();
  roundRect(ctx, 2, -5, 5, 16, 2); ctx.fill();
  ctx.restore();
}

// ---- the sheet ------------------------------------------------------------

function drawSheet(ctx, game) {
  const x0 = px(0), x1 = px(SHEET.length);
  const y0 = py(-SHEET.width / 2), y1 = py(SHEET.width / 2);

  const theme = themeOf(game);
  // Boards
  ctx.fillStyle = theme.board;
  roundRect(ctx, x0 - 14, y0 - 26, x1 - x0 + 28, y1 - y0 + 52, 14);
  ctx.fill();
  ctx.fillStyle = theme.boardText;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 6; i++) {
    ctx.fillText('F R O S T L I N E', x0 + 110 + i * 200, y0 - 13);
    ctx.fillText('F R O S T L I N E', x0 + 110 + i * 200, y1 + 14);
  }

  // Ice
  const ice = ctx.createLinearGradient(0, y0, 0, y1);
  ice.addColorStop(0, theme.ice[0]);
  ice.addColorStop(0.5, theme.ice[1]);
  ice.addColorStop(1, theme.ice[2]);
  ctx.fillStyle = ice;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Pebbled texture, deterministic so the ice never shimmers.
  ctx.fillStyle = 'rgba(120,165,205,0.20)';
  for (let i = 0; i < 900; i++) {
    const x = x0 + seeded(i * 13 + 5) * (x1 - x0);
    const y = y0 + seeded(i * 29 + 9) * (y1 - y0);
    ctx.fillRect(x, y, 2, 2);
  }
  // Lane shading either side of the centre line
  ctx.fillStyle = 'rgba(90,150,210,0.07)';
  ctx.fillRect(x0, y0, x1 - x0, (y1 - y0) / 4);
  ctx.fillRect(x0, y1 - (y1 - y0) / 4, x1 - x0, (y1 - y0) / 4);

  drawHouse(ctx, theme);
  drawSheetLines(ctx, x0, x1, y0, y1);
  // Free-guard zone tint and a watermark so the delivery half reads as arena ice.
  ctx.fillStyle = 'rgba(46,127,217,0.08)';
  ctx.fillRect(px(SHEET.farHogX), y0, px(SHEET.teeX - SHEET.houseRadius) - px(SHEET.farHogX), y1 - y0);
  ctx.fillStyle = 'rgba(46,110,180,0.55)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FREE-GUARD ZONE', (px(SHEET.farHogX) + px(SHEET.teeX - SHEET.houseRadius)) / 2, y1 - 12);
  ctx.save();
  ctx.translate(px(8.6), py(0));
  ctx.rotate(-0.045);
  ctx.fillStyle = theme.watermark;
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('FROSTLINE', 0, 0);
  ctx.restore();
  drawStoneRacks(ctx, game);
}

// Remaining stones wait in racks beside the hack, as they do on a real sheet.
function drawStoneRacks(ctx, game) {
  teamsOf(game).forEach((team, t) => {
    ctx.fillStyle = 'rgba(46,110,180,0.12)';
    roundRect(ctx, px(0.62) - 16, py(t === 0 ? -2.55 : 1.55) - 16, 56, 104, 10);
    ctx.fill();
    const remaining = MATCH.stonesPerEnd - game.thrownCount[t];
    for (let i = 0; i < remaining; i++) {
      const x = px(0.62) + (i % 2) * 24;
      const y = py(t === 0 ? -2.55 : 1.55) + Math.floor(i / 2) * 24;
      ctx.beginPath();
      ctx.arc(x, y, 9.5, 0, Math.PI * 2);
      ctx.fillStyle = '#c9d4de';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = team.stone;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = team.stoneDark;
      ctx.fill();
    }
  });
}

function drawHouse(ctx, theme) {
  const cx = px(SHEET.teeX), cy = py(0);
  const ringColours = theme.rings;
  SHEET.rings.forEach((radius, i) => {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * SCALE, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,80,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#123a5e';
  ctx.fill();
}

function drawSheetLines(ctx, x0, x1, y0, y1) {
  ctx.lineWidth = 2;
  const line = (x, colour, width = 2) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(px(x), y0);
    ctx.lineTo(px(x), y1);
    ctx.stroke();
  };
  line(SHEET.nearHogX, '#e33f4e', 5);
  line(SHEET.farHogX, '#e33f4e', 5);
  line(SHEET.teeX, 'rgba(18,58,94,0.55)');
  line(SHEET.backX, 'rgba(18,58,94,0.55)');
  // Centre line
  ctx.strokeStyle = 'rgba(18,58,94,0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, py(0));
  ctx.lineTo(x1, py(0));
  ctx.stroke();
  // The hack
  ctx.fillStyle = '#123a5e';
  roundRect(ctx, px(SHEET.hackX) - 16, py(0) - 5, 26, 10, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(18,58,94,0.65)';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', px(SHEET.farHogX), y0 + 14);
  ctx.fillText('TEE', px(SHEET.teeX), y1 - 12);
}

// ---- stones, trails, sweepers --------------------------------------------

function drawStone(ctx, stone, game) {
  const x = px(stone.x), y = py(stone.y), r = STONE.radius * SCALE;
  const team = teamsOf(game)[stone.team];
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, r, r * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,35,60,0.28)';
  ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.2, x, y, r);
  body.addColorStop(0, '#f4f7fa');
  body.addColorStop(0.65, '#c9d4de');
  body.addColorStop(1, '#8fa3b5');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,45,70,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Coloured band — the team's identity, readable across the sheet.
  ctx.beginPath();
  ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = team.stone;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.52, 0, Math.PI * 2);
  const cap = ctx.createRadialGradient(x - 3, y - 4, 2, x, y, r * 0.55);
  cap.addColorStop(0, team.stoneLight);
  cap.addColorStop(1, team.stoneDark);
  ctx.fillStyle = cap;
  ctx.fill();
  // Handle, rotated by the stone's spin so curl is visible.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(stone.angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.42, 0);
  ctx.quadraticCurveTo(0, -r * 0.3, r * 0.42, 0);
  ctx.stroke();
  ctx.restore();
  if (game.delivered && stone.id === game.delivered.id && game.phase === 'slide') {
    ctx.beginPath();
    ctx.arc(x, y, r + 5 + Math.sin(game.time * 6) * 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,180,84,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawShotMarker(ctx, game) {
  const counting = countingStones(game.stones);
  if (!counting.length || game.phase === 'menu') return;
  const shot = counting[0];
  const x = px(shot.x), y = py(shot.y) - STONE.radius * SCALE - 12;
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.moveTo(x, y + 8);
  ctx.lineTo(x - 7, y - 3);
  ctx.lineTo(x + 7, y - 3);
  ctx.closePath();
  ctx.fill();
  if (game.phase === 'endScore' || game.phase === 'matchOver') {
    const result = scoreEnd(game.stones);
    counting.slice(0, result.points).forEach((stone) => {
      ctx.beginPath();
      ctx.arc(px(stone.x), py(stone.y), STONE.radius * SCALE + 6, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,180,84,0.95)';
      ctx.lineWidth = 3;
      ctx.stroke();
    });
  }
}

function drawStoneTrails(ctx, game) {
  for (const stone of game.stones) {
    if (stone.trail.length < 2) continue;
    ctx.beginPath();
    stone.trail.forEach((point, i) => {
      const x = px(point.x), y = py(point.y);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = 'rgba(90,150,210,0.30)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.stroke();
    // The delivered stone leaves a glowing wake in its team colour.
    if (game.delivered && stone.id === game.delivered.id && game.phase === 'slide') {
      ctx.strokeStyle = teamsOf(game)[stone.team].accent;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

function drawBrushTrail(ctx, game) {
  for (const mark of game.brushTrail) {
    ctx.save();
    ctx.translate(px(mark.x), py(mark.y));
    ctx.rotate(mark.angle);
    ctx.fillStyle = `rgba(255,255,255,${0.55 * mark.alpha})`;
    roundRect(ctx, -21, -5, 42, 10, 5);
    ctx.fill();
    ctx.restore();
  }
}

function drawSweepers(ctx, game) {
  const stone = game.delivered;
  if (!stone || stone.removed) return;
  const team = teamsOf(game)[stone.team];
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 0.2) return;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const intensity = game.sweepIntensity;
  [-1, 1].forEach((side, index) => {
    // Brush works the ice just ahead of the stone; the sweeper runs beside it.
    const ahead = 0.58;
    const brushLateral = side * 0.13;
    const bx = px(stone.x + ux * ahead - uy * brushLateral);
    const by = py(stone.y + uy * ahead + ux * brushLateral);
    const bodyLateral = side * 0.52;
    const x = px(stone.x + ux * (ahead - 0.08) - uy * bodyLateral);
    const bob = Math.sin(game.time * (6 + intensity * 9) + index * 2.4) * (2 + intensity * 4);
    const y = py(stone.y + uy * (ahead - 0.08) + ux * bodyLateral) + bob * 0.35;
    const swing = Math.sin(game.time * (7 + intensity * 11) + index * 1.7) * (3 + intensity * 8);
    // Shadow, legs in stride, team jacket, head with cap.
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 14, 13, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,35,60,0.25)';
    ctx.fill();
    ctx.strokeStyle = '#20344a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x - 8 + bob, y + 16);
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x + 8 - bob, y + 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - 3, 11, 0, Math.PI * 2);
    ctx.fillStyle = team.stone;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y - 3, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y - 17, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c9a0';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 19, 6.5, Math.PI, Math.PI * 2);
    ctx.fillStyle = team.stoneDark;
    ctx.fill();
    // Arms down to the brush handle, brush head scrubbing across the line.
    ctx.strokeStyle = team.stoneDark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(bx + swing * 0.4, by);
    ctx.stroke();
    ctx.save();
    ctx.translate(bx + swing, by);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = intensity > 0.05 ? '#ffb454' : '#5b7a99';
    roundRect(ctx, -19, -5, 38, 10, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,10,0.65)';
    ctx.lineWidth = 1.6;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 5, -5);
      ctx.lineTo(i * 5, 5);
      ctx.stroke();
    }
    ctx.restore();
  });
  if (intensity > 0.05) {
    ctx.fillStyle = '#ffb454';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(intensity > 0.75 ? 'HARD! HARD!' : 'SWEEPING', px(stone.x), py(stone.y) - 44);
  }
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.colour ?? `rgba(255,255,255,${p.alpha})`;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- aim and bottom panel -------------------------------------------------

function drawAimPreview(ctx, game) {
  const drawPath = (path, colour, width) => {
    if (!path || path.length < 2) return;
    ctx.beginPath();
    path.forEach((point, i) => {
      const x = px(point.x), y = py(point.y);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
    const end = path[path.length - 1];
    ctx.beginPath();
    ctx.arc(px(end.x), py(end.y), STONE.radius * SCALE, 0, Math.PI * 2);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  drawPath(game.previewSwept, 'rgba(255,160,40,0.55)', 6);
  drawPath(game.previewPath, 'rgba(18,90,160,0.8)', 3);
  // The skip's broom at the aim point.
  const bx = px(game.aimPoint.x), by = py(game.aimPoint.y);
  ctx.strokeStyle = '#123a5e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx, by - 26);
  ctx.lineTo(bx, by + 6);
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  roundRect(ctx, bx - 13, by + 4, 26, 8, 3);
  ctx.fill();
  // Stone waiting in the hack.
  const waiting = { x: SHEET.hackX, y: 0, team: game.currentTeam, angle: game.curl * 0.7, id: -99 };
  drawStone(ctx, waiting, game);
}

function drawBottomPanel(ctx, game) {
  panel(ctx, 42, 496, 1196, 196, 16);
  const team = teamsOf(game)[game.currentTeam];
  ctx.textBaseline = 'middle';

  // Who is throwing
  ctx.textAlign = 'left';
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(game.challenge
    ? `PUZZLE END ${game.challengeIndex + 1} / 6 · ${game.challenge.throws - game.challengeThrown} STONE${game.challenge.throws - game.challengeThrown === 1 ? '' : 'S'} LEFT`
    : game.phase === 'menu' ? 'WELCOME TO THE SHEET' : 'NOW THROWING', 68, 526);
  ctx.fillStyle = team.accent;
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText(game.challenge
    ? game.challenge.title.toUpperCase()
    : game.phase === 'menu' ? 'FROSTLINE' : `${team.name} ${team.mascot.toUpperCase()}`, 68, 556);
  if (game.challenge) {
    const earned = game.challengeStars?.[game.challenge.id] ?? 0;
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffb454';
    ctx.fillText('★'.repeat(earned) + '☆'.repeat(3 - earned), 68, 660);
  } else if (game.opponentSkip && game.currentTeam === 1) {
    ctx.fillStyle = DIM;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`Skip ${game.opponentSkip.name} · ${game.opponentSkip.style}`, 68, 660);
  }
  ctx.fillStyle = INK;
  ctx.font = '600 15px system-ui, sans-serif';
  wrapText(ctx, game.message, 68, 592, 400, 21);

  // Weight meter with curling's own vocabulary on it.
  const meterX = 520, meterY = 548, meterW = 430;
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('WEIGHT', meterX, 526);
  ctx.fillStyle = INK;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(weightLabel(game.chargeSpeed), meterX + meterW, 526);
  ctx.textAlign = 'left';
  const bands = [
    { from: 4.6, to: 5.65, colour: '#3f9db8', label: 'GUARD' },
    { from: 5.65, to: 6.25, colour: '#39b87a', label: 'DRAW' },
    { from: 6.25, to: 6.95, colour: '#ffb454', label: 'HIT+ROLL' },
    { from: 6.95, to: 9.2, colour: '#e33f4e', label: 'TAKEOUT' },
  ];
  for (const band of bands) {
    const x = meterX + ((band.from - 4.6) / 4.6) * meterW;
    const w = ((band.to - band.from) / 4.6) * meterW;
    ctx.fillStyle = band.colour;
    ctx.globalAlpha = 0.32;
    roundRect(ctx, x + 1, meterY, w - 2, 22, 5);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(234,244,255,0.85)';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(band.label, x + w / 2, meterY + 36);
    ctx.textAlign = 'left';
  }
  const fill = Math.max(0, Math.min(1, (game.chargeSpeed - 4.6) / 4.6));
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, meterX + fill * meterW - 3, meterY - 5, 6, 32, 3);
  ctx.fill();

  // Curl selector
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('CURL  (Q / E)', meterX, 622);
  const curlLabel = game.curl < 0 ? '◀ IN-TURN' : 'OUT-TURN ▶';
  ctx.fillStyle = '#7fe7dc';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(curlLabel, meterX + 110, 622);
  ctx.fillStyle = DIM;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('Sweeping straightens the line and carries the stone farther.', meterX, 652);

  // Controls legend
  const legendX = 1000;
  ctx.fillStyle = DIM;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('CONTROLS', legendX, 526);
  ctx.fillStyle = INK;
  ctx.font = '600 13.5px system-ui, sans-serif';
  const lines = [
    'Mouse — aim the broom',
    'Hold + release — weight',
    'Q / E — curl direction',
    'Hold while sliding — sweep',
    'P pause · M mute · H help',
  ];
  lines.forEach((text, i) => ctx.fillText(text, legendX, 552 + i * 24));
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawBanner(ctx, game) {
  const { title, subtitle, alpha } = game.banner;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.fillStyle = 'rgba(6,18,34,0.72)';
  roundRect(ctx, 390, 238, 500, 118, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,231,220,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(title, 640, 282);
  ctx.fillStyle = '#bfe0ff';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(subtitle, 640, 322);
  ctx.restore();
}

function drawMenuBackdrop(ctx, game) {
  ctx.fillStyle = 'rgba(5,14,28,0.45)';
  ctx.fillRect(0, 148, VIEW.width, 348);
}

// The Frostline Cup bracket: three rounds, eight rinks, one trophy.
// Drawn over the sheet between tournament matches.
function drawBracket(ctx, game) {
  const cup = game.tournament;
  if (!cup) return;
  ctx.fillStyle = 'rgba(4,12,24,0.82)';
  ctx.fillRect(0, 148, VIEW.width, 348);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('🏆  THE FROSTLINE CUP', 640, 186);
  const columns = [
    { x: 92, w: 300, title: ROUND_NAMES[0] },
    { x: 490, w: 300, title: ROUND_NAMES[1] },
    { x: 888, w: 300, title: ROUND_NAMES[2] },
  ];
  columns.forEach((column, round) => {
    ctx.fillStyle = themeOf(game).accent;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(column.title, column.x + column.w / 2, 222);
    const matches = cup.rounds[round];
    const slotH = 248 / Math.max(1, matches.length || (round === 0 ? 4 : round === 1 ? 2 : 1));
    const count = matches.length || (round === 0 ? 4 : round === 1 ? 2 : 1);
    for (let i = 0; i < count; i++) {
      const y = 238 + i * slotH + slotH / 2;
      drawBracketMatch(ctx, game, matches[i], column.x, y, column.w, round === cup.round);
    }
    // Connector lines toward the next round.
    if (round < 2) {
      ctx.strokeStyle = 'rgba(127,190,235,0.4)';
      ctx.lineWidth = 2;
      for (let i = 0; i < count; i++) {
        const y = 238 + i * slotH + slotH / 2;
        const nextSlotH = 248 / (count / 2);
        const ny = 238 + Math.floor(i / 2) * nextSlotH + nextSlotH / 2;
        ctx.beginPath();
        ctx.moveTo(column.x + column.w, y);
        ctx.lineTo(column.x + column.w + 49, y);
        ctx.lineTo(column.x + column.w + 49, ny);
        ctx.lineTo(columns[round + 1].x, ny);
        ctx.stroke();
      }
    }
  });
  // Next opponent card / champion line under the bracket.
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#d9ecff';
  if (cup.champion === 0) {
    ctx.fillText('EMBER FOXES — FROSTLINE CUP CHAMPIONS!  Press Enter for the menu.', 640, 478);
  } else if (game.tournamentOut) {
    ctx.fillText('Knocked out of the Cup. Press Enter to return to the menu.', 640, 478);
  } else {
    const opponent = game.nextOpponent;
    if (opponent) {
      ctx.fillText(`Next: EMBER vs ${opponent.name} ${opponent.mascot.toUpperCase()} — Skip ${opponent.skip} (${opponent.style})`, 640, 470);
      ctx.font = 'italic 600 16px system-ui, sans-serif';
      ctx.fillStyle = DIM;
      ctx.fillText(`“${opponent.tagline}” · Click or press Enter to play`, 640, 492);
    }
  }
}

function drawBracketMatch(ctx, game, match, x, centreY, w, isCurrentRound) {
  const h = 52;
  const involvesPlayer = match && (match.a === 0 || match.b === 0);
  panel(ctx, x, centreY - h / 2, w, h, 12);
  if (involvesPlayer && isCurrentRound && match.winner < 0) {
    ctx.strokeStyle = '#ffb454';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x, centreY - h / 2, w, h, 12);
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  if (!match) {
    ctx.fillStyle = DIM;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('— to be decided —', x + 18, centreY);
    return;
  }
  [match.a, match.b].forEach((teamIndex, row) => {
    const team = ROSTER[teamIndex];
    const y = centreY + (row === 0 ? -13 : 14);
    const won = match.winner === teamIndex;
    const lost = match.winner >= 0 && !won;
    ctx.beginPath();
    ctx.arc(x + 22, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = team.stone;
    ctx.globalAlpha = lost ? 0.35 : 1;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = lost ? 'rgba(157,184,214,0.55)' : '#eaf4ff';
    ctx.font = `${won || teamIndex === 0 ? '900' : '700'} 16px system-ui, sans-serif`;
    ctx.fillText(`${team.name} ${team.mascot}${teamIndex === 0 ? ' (you)' : ''}`, x + 40, y);
    ctx.textAlign = 'right';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillStyle = won ? '#ffb454' : DIM;
    ctx.fillText(match.winner >= 0 ? String(row === 0 ? match.scoreA : match.scoreB) : '·', x + w - 16, y);
    ctx.textAlign = 'left';
  });
}

function panel(ctx, x, y, w, h, radius) {
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(18,44,74,0.92)');
  grad.addColorStop(1, 'rgba(10,28,50,0.94)');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,190,235,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
