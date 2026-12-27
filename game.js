(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const $ = (id) => document.getElementById(id);
  const ui = {
    intro: $('introOverlay'), state: $('stateOverlay'), pause: $('pauseOverlay'), note: $('noteOverlay'),
    start: $('startButton'), again: $('againButton'), pauseButton: $('pauseButton'), resume: $('resumeButton'),
    about: $('aboutButton'), closeNote: $('closeNoteButton'), round: $('roundValue'), petals: $('petalValue'),
    progress: $('journeyProgress'), wick: $('wickValue'), stateKicker: $('stateKicker'), stateTitle: $('stateTitle'), stateCopy: $('stateCopy'),
    finalScore: $('finalScore'), stateSymbol: $('stateSymbol'), toast: $('toast')
  };
  const W = 1120, H = 680, water = { left: 62, right: 1058, top: 142, bottom: 620 };
  const routeData = [
    { goalY: 356, rocks: [[325, 252, 39], [545, 492, 44], [775, 296, 37]], flowers: [[274, 438], [565, 344], [840, 434]], label: 'THE QUIET BEND' },
    { goalY: 290, rocks: [[290, 476, 43], [493, 297, 40], [695, 470, 43], [866, 316, 36]], flowers: [[259, 302], [548, 418], [793, 247]], label: 'THE REED GARDEN' },
    { goalY: 438, rocks: [[287, 286, 38], [470, 477, 44], [675, 299, 42], [858, 477, 40]], flowers: [[258, 425], [557, 325], [786, 397]], label: 'THE LAST LIGHT' }
  ];
  function readBest() {
    try { return Number(localStorage.getItem('lantern-tide-best') || 0); } catch { return 0; }
  }
  const game = {
    mode: 'intro', round: 0, petals: 0, lives: 4, score: 0, elapsed: 0,
    boat: { x: 126, y: 354, vx: 0, vy: 0, angle: 0, grace: 0, bob: 0 },
    gusts: [], pointer: null, currentStroke: [], particles: [], ripples: [], floaters: [], toastTimer: 0,
    lastTime: 0, best: readBest()
  };
  let notePreviousMode = null;

  function seeded(seed) {
    let value = seed >>> 0;
    return () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
  }
  const random = seeded(80421);
  for (let i = 0; i < 90; i++) game.floaters.push({ x: random() * W, y: 150 + random() * 455, phase: random() * Math.PI * 2, speed: 8 + random() * 20, size: 1 + random() * 2.1 });
  const stars = Array.from({ length: 105 }, () => ({ x: random() * W, y: random() * 252, r: .5 + random() * 1.7, phase: random() * 6.28 }));

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas); resizeCanvas();
  function toWorld(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * W / rect.width, y: (event.clientY - rect.top) * H / rect.height };
  }
  function showToast(text) { ui.toast.textContent = text; ui.toast.classList.add('visible'); game.toastTimer = 1.55; }
  function updateHud() {
    ui.round.innerHTML = `${String(Math.min(game.round + 1, 3)).padStart(2, '0')} <i>/ 03</i>`;
    ui.petals.textContent = String(game.petals).padStart(2, '0');
    ui.wick.innerHTML = `${'<span>●</span>'.repeat(game.lives)}${'<span class="wick-out">●</span>'.repeat(4 - game.lives)}`;
    ui.progress.style.width = `${Math.min(100, (game.round * W + game.boat.x) / (3 * W) * 100)}%`;
  }
  function freshGame() {
    game.mode = 'playing'; game.round = 0; game.petals = 0; game.score = 0; game.lives = 4; game.elapsed = 0;
    game.gusts = []; game.particles = []; game.ripples = [];
    routeData.forEach(route => route.flowers.forEach(flower => { flower.taken = false; }));
    launchBoat(); ui.intro.classList.add('hidden'); ui.state.classList.add('hidden'); ui.pause.classList.add('hidden'); updateHud();
    showToast(routeData[0].label);
  }
  function launchBoat() {
    const startingY = [354, 440, 238][game.round] || 354;
    game.boat = { x: 126, y: startingY, vx: 53 + game.round * 4, vy: 0, angle: 0, grace: 1.3, bob: Math.random() * 6.28 };
  }
  function pauseGame() {
    if (game.mode === 'playing') { game.mode = 'paused'; ui.pause.classList.remove('hidden'); }
    else if (game.mode === 'paused') { game.mode = 'playing'; ui.pause.classList.add('hidden'); game.lastTime = performance.now(); }
  }
  function endGame(won) {
    game.mode = won ? 'won' : 'lost'; ui.state.classList.remove('hidden'); ui.pause.classList.add('hidden');
    if (won) {
      game.score += game.lives * 125;
      if (game.score > game.best) {
        game.best = game.score;
        try { localStorage.setItem('lantern-tide-best', String(game.score)); } catch { /* Saving a score is optional. */ }
      }
      ui.stateSymbol.textContent = '✳'; ui.stateKicker.textContent = 'THE RIVER REMEMBERS';
      ui.stateTitle.innerHTML = 'A light<br /><em>found its way.</em>';
      ui.stateCopy.textContent = `Three crossings. ${game.lives} wicks still glowing. Best journey: ${game.best}.`;
    } else {
      ui.stateSymbol.textContent = '☾'; ui.stateKicker.textContent = 'THE CURRENT WILL COME AGAIN';
      ui.stateTitle.innerHTML = 'Rest by the<br /><em>riverbank.</em>';
      ui.stateCopy.textContent = 'Your light can begin another crossing whenever you are ready.';
    }
    ui.finalScore.textContent = String(game.score).padStart(3, '0');
  }

  function pointSegmentDistance(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq)) : 0;
    const x = a.x + t * dx, y = a.y + t * dy;
    return { d: Math.hypot(p.x - x, p.y - y), dx, dy };
  }
  function emit(x, y, color, amount = 8, spread = 1) {
    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2, speed = 18 + Math.random() * 62;
      game.particles.push({ x, y, vx: Math.cos(angle) * speed * spread, vy: Math.sin(angle) * speed * spread, life: .45 + Math.random() * .5, max: .95, size: 1.5 + Math.random() * 2.5, color });
    }
  }
  function addGust(points) {
    if (points.length < 2) return;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length > 5) game.gusts.push({ a, b, dx: (b.x - a.x) / length, dy: (b.y - a.y) / length, life: 2.2, max: 2.2, power: Math.min(1.7, length / 65) });
    }
    if (game.gusts.length > 90) game.gusts.splice(0, game.gusts.length - 90);
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (game.mode !== 'playing') return;
    const p = toWorld(event); game.pointer = p; game.currentStroke = [p]; canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!game.pointer || game.mode !== 'playing') return;
    const p = toWorld(event), prev = game.currentStroke[game.currentStroke.length - 1];
    if (Math.hypot(p.x - prev.x, p.y - prev.y) >= 5) game.currentStroke.push(p);
  });
  function finishStroke() { if (game.pointer) addGust(game.currentStroke); game.pointer = null; game.currentStroke = []; }
  canvas.addEventListener('pointerup', finishStroke); canvas.addEventListener('pointercancel', finishStroke);
  window.addEventListener('keydown', (event) => {
    if (event.key === ' ' && ['playing', 'paused'].includes(game.mode)) { event.preventDefault(); pauseGame(); return; }
    if (game.mode !== 'playing') return;
    const directions = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const [dx, dy] = direction, b = game.boat;
    game.gusts.push({ a: { x: b.x - dx * 20 - dy * 18, y: b.y - dy * 20 + dx * 18 }, b: { x: b.x - dy * 18, y: b.y + dx * 18 }, dx, dy, life: .8, max: .8, power: 1.7 });
  });
  ui.start.addEventListener('click', freshGame); ui.again.addEventListener('click', freshGame);
  ui.pauseButton.addEventListener('click', pauseGame); ui.resume.addEventListener('click', pauseGame);
  function closeFestivalNote() {
    ui.note.classList.add('hidden');
    if (notePreviousMode === 'playing') { game.mode = 'playing'; game.lastTime = performance.now(); }
    notePreviousMode = null;
  }
  ui.about.addEventListener('click', () => {
    notePreviousMode = game.mode;
    if (game.mode === 'playing') game.mode = 'noting';
    ui.note.classList.remove('hidden');
  });
  ui.closeNote.addEventListener('click', closeFestivalNote);
  ui.note.addEventListener('click', (event) => { if (event.target === ui.note) closeFestivalNote(); });

  function update(dt) {
    game.elapsed += dt;
    const b = game.boat, route = routeData[game.round];
    b.bob += dt * 3.5; b.grace = Math.max(0, b.grace - dt);
    b.vx += (55 + game.round * 5 - b.vx) * Math.min(1, dt * 1.2);
    b.vy += Math.sin(game.elapsed * 1.1 + game.round) * 7 * dt;
    for (const gust of game.gusts) {
      const near = pointSegmentDistance(b, gust.a, gust.b), fade = gust.life / gust.max;
      if (near.d < 140) {
        const strength = Math.pow(1 - near.d / 140, 1.7) * gust.power * fade;
        b.vx += gust.dx * 145 * strength * dt; b.vy += gust.dy * 205 * strength * dt;
      }
      gust.life -= dt;
    }
    game.gusts = game.gusts.filter(g => g.life > 0);
    b.vx = Math.max(27, Math.min(130, b.vx)); b.vy = Math.max(-112, Math.min(112, b.vy));
    b.vy *= Math.pow(.976, dt * 60);
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.angle = Math.max(-.32, Math.min(.32, b.vy / 440));
    if (b.y < water.top + 17) { b.y = water.top + 17; b.vy = Math.abs(b.vy) * .45; }
    if (b.y > water.bottom - 18) { b.y = water.bottom - 18; b.vy = -Math.abs(b.vy) * .45; }
    for (const f of game.floaters) { f.x += f.speed * dt; if (f.x > W + 8) f.x = -8; }
    for (const r of game.ripples) r.life -= dt;
    game.ripples = game.ripples.filter(r => r.life > 0);
    for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .98; p.vy *= .98; p.life -= dt; }
    game.particles = game.particles.filter(p => p.life > 0);
    if (game.toastTimer > 0 && (game.toastTimer -= dt) <= 0) ui.toast.classList.remove('visible');

    if (b.grace <= 0) {
      for (const [x, y, r] of route.rocks) {
        if (Math.hypot(b.x - x, b.y - y) < r + 13) {
          game.lives--; game.ripples.push({ x, y: b.y, life: 1.1, max: 1.1 }); emit(b.x, b.y, '#f2a779', 18, 1.2);
          if (game.lives <= 0) endGame(false);
          else { showToast(`${game.lives} WICK${game.lives === 1 ? '' : 'S'} STILL GLOWING`); launchBoat(); }
          break;
        }
      }
    }
    for (let i = 0; i < route.flowers.length; i++) {
      const f = route.flowers[i];
      if (f.taken) continue;
      const fy = f[1] + Math.sin(game.elapsed * 1.2 + i * 2) * 8;
      if (Math.hypot(b.x - f[0], b.y - fy) < 28) {
        f.taken = true; game.petals++; game.score += 100; emit(f[0], fy, '#f8cf91', 16, 1.5); game.ripples.push({ x: f[0], y: fy, life: .7, max: .7 });
        showToast('A BLOSSOM FOR THE WATER');
      }
    }
    if (b.x >= water.right - 35) {
      game.score += 250; game.round++;
      if (game.round >= routeData.length) endGame(true);
      else { routeData[game.round].flowers.forEach(flower => { flower.taken = false; }); launchBoat(); game.gusts = []; showToast(routeData[game.round].label); }
    }
    updateHud();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#10232e'); sky.addColorStop(.37, '#1b3940'); sky.addColorStop(1, '#153b3c');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    drawSky(); drawBanks(); drawWater(); drawFarLights();
    const route = routeData[Math.min(game.round, 2)];
    if (game.mode !== 'won' && game.mode !== 'lost') {
      drawGoal(route.goalY);
      for (const [x, y, r] of route.rocks) drawReeds(x, y, r);
      route.flowers.forEach((f, i) => { if (!f.taken) drawFlower(f[0], f[1] + Math.sin(game.elapsed * 1.2 + i * 2) * 8, game.elapsed + i); });
      drawGusts(); drawParticles(); drawBoat();
    } else { drawCelebration(); }
    drawForeground();
  }
  function drawSky() {
    for (const s of stars) {
      const a = .38 + .35 * Math.sin(game.elapsed * .7 + s.phase);
      ctx.globalAlpha = a; ctx.fillStyle = '#f1dfb3'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const moonX = 837, moonY = 103;
    const glow = ctx.createRadialGradient(moonX, moonY, 9, moonX, moonY, 127); glow.addColorStop(0, 'rgba(238,215,164,.24)'); glow.addColorStop(1, 'rgba(238,215,164,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(moonX, moonY, 127, 0, 7); ctx.fill();
    ctx.fillStyle = '#e9d8ab'; ctx.beginPath(); ctx.arc(moonX, moonY, 27, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(119,126,111,.28)'; ctx.beginPath(); ctx.arc(moonX + 8, moonY - 4, 5, 0, 7); ctx.arc(moonX - 8, moonY + 8, 3.5, 0, 7); ctx.fill();
    drawTemple(125, 111, .72, '#10282d', .8); drawTemple(958, 139, .93, '#102a2d', .85);
    ctx.fillStyle = '#11282c'; ctx.beginPath(); ctx.moveTo(0, 183); ctx.quadraticCurveTo(126, 153, 254, 177); ctx.quadraticCurveTo(390, 193, 512, 169); ctx.quadraticCurveTo(658, 148, 779, 180); ctx.quadraticCurveTo(964, 201, 1120, 167); ctx.lineTo(1120, 237); ctx.lineTo(0, 237); ctx.fill();
  }
  function drawTemple(x, y, scale, color, alpha) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.fillRect(-53, -3, 106, 48); ctx.fillRect(-44, -18, 88, 17); ctx.fillRect(-32, -27, 64, 11); ctx.fillRect(-18, -40, 36, 14);
    for (const roofY of [-45, -30, -15]) {
      ctx.beginPath(); ctx.moveTo(-63, roofY + 5); ctx.lineTo(0, roofY - 12); ctx.lineTo(63, roofY + 5); ctx.lineTo(49, roofY + 4); ctx.lineTo(0, roofY - 5); ctx.lineTo(-49, roofY + 4); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-63, roofY + 5); ctx.lineTo(-74, roofY - 6); ctx.lineTo(-58, roofY + 1); ctx.fill(); ctx.beginPath(); ctx.moveTo(63, roofY + 5); ctx.lineTo(74, roofY - 6); ctx.lineTo(58, roofY + 1); ctx.fill();
    }
    ctx.fillRect(-38, 10, 7, 35); ctx.fillRect(-13, 10, 7, 35); ctx.fillRect(12, 10, 7, 35); ctx.fillRect(36, 10, 7, 35);
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawBanks() {
    ctx.fillStyle = '#182d2d'; ctx.beginPath(); ctx.moveTo(0, 220); ctx.quadraticCurveTo(100, 229, 180, 214); ctx.quadraticCurveTo(250, 204, 320, 224); ctx.lineTo(320, 254); ctx.quadraticCurveTo(170, 267, 0, 247); ctx.fill();
    ctx.beginPath(); ctx.moveTo(800, 218); ctx.quadraticCurveTo(900, 236, 1120, 207); ctx.lineTo(1120, 249); ctx.quadraticCurveTo(940, 272, 800, 248); ctx.fill();
    ctx.fillStyle = '#152c2b'; ctx.fillRect(0, 610, W, 70);
  }
  function drawWater() {
    const waterGradient = ctx.createLinearGradient(0, 224, 0, 630); waterGradient.addColorStop(0, '#255052'); waterGradient.addColorStop(.4, '#1a4548'); waterGradient.addColorStop(1, '#123438');
    ctx.fillStyle = waterGradient; ctx.fillRect(0, 226, W, 420);
    const moonPath = ctx.createLinearGradient(785, 0, 895, 0); moonPath.addColorStop(0, 'rgba(235,209,154,0)'); moonPath.addColorStop(.5, 'rgba(231,207,160,.12)'); moonPath.addColorStop(1, 'rgba(235,209,154,0)');
    ctx.fillStyle = moonPath; ctx.beginPath(); ctx.moveTo(802, 225); ctx.lineTo(873, 225); ctx.lineTo(1012, 624); ctx.lineTo(724, 624); ctx.fill();
    for (let i = 0; i < 67; i++) {
      const x = (i * 137 + game.elapsed * (11 + i % 4 * 3)) % (W + 90) - 45;
      const y = 249 + ((i * 67) % 365) + Math.sin(game.elapsed * .8 + i) * 2;
      const width = 14 + (i % 7) * 5, alpha = .06 + (i % 4) * .025;
      ctx.strokeStyle = `rgba(${i % 5 === 0 ? '229,207,158' : '172,203,183'},${alpha})`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + width * .45, y - 2, x + width, y); ctx.stroke();
    }
    for (const f of game.floaters) {
      ctx.globalAlpha = .24 + Math.sin(game.elapsed + f.phase) * .12; ctx.fillStyle = '#bfd4b2';
      ctx.beginPath(); ctx.ellipse(f.x, f.y, f.size * 2.2, f.size, Math.sin(f.phase), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const ripple of game.ripples) {
      const t = 1 - ripple.life / ripple.max; ctx.globalAlpha = 1 - t; ctx.strokeStyle = '#e9d9aa'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(ripple.x, ripple.y, 7 + 42 * t, 3 + 15 * t, 0, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawFarLights() {
    for (let i = 0; i < 17; i++) {
      const x = 34 + i * 65, y = 219 + Math.sin(i * 3) * 7;
      ctx.fillStyle = '#e3ad69'; ctx.globalAlpha = .6 + Math.sin(game.elapsed * 2 + i) * .2;
      ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  function drawGoal(y) {
    const x = 1035, pulse = .5 + .5 * Math.sin(game.elapsed * 2.3);
    const g = ctx.createRadialGradient(x, y, 2, x, y, 75); g.addColorStop(0, `rgba(247,210,147,${.20 + pulse * .12})`); g.addColorStop(1, 'rgba(247,210,147,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 75, 0, 7); ctx.fill();
    ctx.strokeStyle = `rgba(237,206,151,${.42 + pulse * .3})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 23 + pulse * 3, 0, 7); ctx.stroke();
    ctx.fillStyle = '#efd29a'; ctx.beginPath(); ctx.arc(x, y, 3, 0, 7); ctx.fill();
    ctx.fillStyle = '#9cae97'; ctx.font = '8px "DM Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('LANDING', x, y + 42);
  }
  function drawReeds(x, y, r) {
    const time = game.elapsed;
    ctx.fillStyle = 'rgba(11,32,32,.55)'; ctx.beginPath(); ctx.ellipse(x, y + r * .37, r * 1.22, r * .44, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 10; i++) {
      const angle = (i / 9) * Math.PI - .1, len = r * (.82 + (i % 3) * .12), sway = Math.sin(time * 1.4 + i) * 5;
      ctx.strokeStyle = i % 3 === 0 ? '#6f9778' : '#507b6b'; ctx.lineWidth = i % 3 === 0 ? 2 : 1.4;
      ctx.beginPath(); ctx.moveTo(x + (i - 4.5) * 3, y + r * .3); ctx.quadraticCurveTo(x + Math.cos(angle) * len * .5 + sway, y - len * .15, x + Math.cos(angle) * len + sway, y - Math.sin(angle) * len); ctx.stroke();
      if (i % 3 === 0) { ctx.fillStyle = '#a99b68'; ctx.beginPath(); ctx.ellipse(x + Math.cos(angle) * len + sway, y - Math.sin(angle) * len, 2, 6, angle, 0, 7); ctx.fill(); }
    }
  }
  function drawFlower(x, y, time) {
    const pulse = .5 + .5 * Math.sin(time * 1.8), scale = 1 + pulse * .09;
    ctx.globalAlpha = .22 + pulse * .12; ctx.fillStyle = '#f2c884'; ctx.beginPath(); ctx.arc(x, y, 25, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    for (let i = 0; i < 6; i++) { ctx.rotate(Math.PI / 3); ctx.fillStyle = i % 2 ? '#f0d2a0' : '#e9b979'; ctx.beginPath(); ctx.ellipse(0, -7, 4.2, 9, 0, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#fff0bf'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, 7); ctx.fill(); ctx.restore();
    ctx.strokeStyle = 'rgba(206,220,185,.22)'; ctx.beginPath(); ctx.ellipse(x, y + 12, 22 + pulse * 5, 4, 0, 0, 7); ctx.stroke();
  }
  function drawBoat() {
    const b = game.boat, bob = Math.sin(b.bob) * 2;
    if (b.grace > 0 && Math.floor(game.elapsed * 10) % 2 === 0) ctx.globalAlpha = .48;
    ctx.save(); ctx.translate(b.x, b.y + bob); ctx.rotate(b.angle);
    const light = ctx.createRadialGradient(0, -6, 2, 0, -6, 54); light.addColorStop(0, 'rgba(255,202,123,.34)'); light.addColorStop(1, 'rgba(255,202,123,0)');
    ctx.fillStyle = light; ctx.beginPath(); ctx.arc(0, -6, 54, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(224,203,148,.28)'; ctx.beginPath(); ctx.ellipse(0, 10, 31, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#a86848'; ctx.beginPath(); ctx.moveTo(-23, 1); ctx.quadraticCurveTo(0, 17, 23, 1); ctx.lineTo(14, 9); ctx.quadraticCurveTo(0, 15, -14, 9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d29b65'; ctx.beginPath(); ctx.ellipse(0, 1, 23, 7, 0, Math.PI, 7); ctx.fill();
    for (let i = -2; i <= 2; i++) { ctx.strokeStyle = '#c78658'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(i * 7, 2); ctx.lineTo(i * 5, 8); ctx.stroke(); }
    ctx.fillStyle = '#d7bf8c'; ctx.beginPath(); ctx.ellipse(0, -3, 6.5, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f8cd7a'; ctx.beginPath(); ctx.moveTo(0, -19); ctx.bezierCurveTo(7, -11, 4, -6, 0, -7); ctx.bezierCurveTo(-5, -7, -6, -12, 0, -19); ctx.fill();
    ctx.fillStyle = '#fff2be'; ctx.beginPath(); ctx.arc(0, -10, 2, 0, 7); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawGusts() {
    for (const gust of game.gusts) {
      const alpha = Math.min(1, gust.life / .8) * .4;
      ctx.strokeStyle = `rgba(176,222,204,${alpha})`; ctx.lineWidth = 2.1 * (gust.life / gust.max); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(gust.a.x, gust.a.y); ctx.lineTo(gust.b.x, gust.b.y); ctx.stroke();
      ctx.fillStyle = `rgba(227,227,188,${alpha})`; ctx.beginPath(); ctx.arc(gust.b.x, gust.b.y, 1.8, 0, 7); ctx.fill();
    }
    if (game.currentStroke.length > 1) {
      ctx.strokeStyle = 'rgba(206,234,211,.68)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      game.currentStroke.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
    }
  }
  function drawParticles() {
    for (const p of game.particles) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function drawCelebration() {
    for (let i = 0; i < 8; i++) {
      const x = 140 + i * 126, y = 300 + Math.sin(game.elapsed * .8 + i * 1.3) * (75 + i % 2 * 45);
      drawSmallLantern(x, y, game.elapsed + i);
    }
  }
  function drawSmallLantern(x, y, time) {
    const wave = Math.sin(time * .8) * 4;
    ctx.fillStyle = 'rgba(245,198,120,.09)'; ctx.beginPath(); ctx.arc(x, y + wave, 29, 0, 7); ctx.fill();
    ctx.fillStyle = '#c88957'; ctx.beginPath(); ctx.moveTo(x - 14, y + wave); ctx.quadraticCurveTo(x, y + wave + 12, x + 14, y + wave); ctx.fill();
    ctx.fillStyle = '#f4cb7f'; ctx.beginPath(); ctx.arc(x, y + wave - 7, 3, 0, 7); ctx.fill();
  }
  function drawForeground() {
    ctx.globalAlpha = .38;
    for (let i = 0; i < 15; i++) {
      const x = (i * 91 + Math.sin(i * 2) * 20), y = 630 + (i % 3) * 12;
      ctx.strokeStyle = '#4c806a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, H); ctx.quadraticCurveTo(x + 18, 643, x + 9, 619); ctx.stroke();
      ctx.fillStyle = '#6a9873'; ctx.beginPath(); ctx.ellipse(x + 9, 625, 3, 8, .4, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(6,20,27,.68)'; ctx.fillRect(0, 0, W, 1); ctx.fillRect(0, H - 1, W, 1);
  }

  function frame(time) {
    if (game.lastTime === 0) game.lastTime = time;
    const dt = Math.min(.035, (time - game.lastTime) / 1000); game.lastTime = time;
    if (game.mode === 'playing') update(dt); else game.elapsed += dt * .3;
    draw(); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
