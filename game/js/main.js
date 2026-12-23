/* main.js — race direction.
   One job: own the race state (title → countdown → racing → results),
   lap/position bookkeeping, boost pads, particles and the frame loop.
   Also stages the ?scene= demo views used for screenshots. */
(function () {
  "use strict";
  var EK = window.EK;
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var view = { w: canvas.width, h: canvas.height };
  var LAP_LENGTH = EK.track.samples * 4.4;

  var race = {
    state: "title",            // title | countdown | racing | finished | demo
    time: 0, countdown: 0, laps: 3,
    karts: EK.karts.roster.map(function (spec, i) { return EK.karts.makeKart(spec, i); }),
    hazards: [], particles: [], gustTime: 0,
    camX: null, camY: null, zoom: null, demo: null
  };
  var player = race.karts[0];
  EK.race = race;   // exposed for play-testing and debugging
  var lastCountShown = 99;

  EK.input.bindMouse(canvas);

  function resetRace() {
    race.time = 0; race.hazards = []; race.particles = []; race.gustTime = 0;
    race.camX = null; race.camY = null; race.zoom = null;
    EK.track.crates.forEach(function (crate) { crate.active = true; crate.timer = 0; });
    race.karts.forEach(function (kart) {
      kart.bestLap = 0; kart.lastLap = 0; kart.lapStart = 0; kart.finishTime = 0;
    });
    EK.karts.grid(race.karts);
    updatePositions();
  }

  function startCountdown() {
    EK.audio.unlock();
    resetRace();
    race.state = "countdown";
    race.countdown = 3.6;
    lastCountShown = 99;
    EK.hud.showTitle(false);
    EK.hud.hideResults();
    EK.hud.toast("3 laps · drift the hairpin · bridge shortcut is risky", race);
  }

  function updatePositions() {
    var order = race.karts.slice().sort(function (a, b) {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    order.forEach(function (kart, i) { kart.position = i + 1; });
  }

  function trackLaps(kart) {
    var lap = Math.max(1, Math.floor(kart.progress / LAP_LENGTH) + 1);
    if (lap > kart.lap && !kart.finished) {
      var lapTime = race.time - kart.lapStart;
      kart.lastLap = lapTime;
      if (!kart.bestLap || lapTime < kart.bestLap) kart.bestLap = lapTime;
      kart.lapStart = race.time;
      kart.lap = lap;
      if (kart.isPlayer && race.state === "racing") {
        if (lap === race.laps) { EK.hud.toast("🔔 FINAL LAP!", race); EK.audio.lap(); }
        else if (lap <= race.laps) {
          EK.hud.toast("Lap " + lap + "/" + race.laps + " · " + EK.hud.clock(lapTime), race);
          EK.audio.lap();
        }
      }
    }
    if (!kart.finished && kart.progress >= race.laps * LAP_LENGTH) {
      kart.finished = true;
      kart.finishTime = race.time;
      kart.lap = race.laps;
      if (kart.isPlayer) {
        race.state = "finished";
        EK.audio.finish();
        EK.hud.big("");
        EK.hud.showResults(race);
      } else if (race.state === "finished") {
        EK.hud.showResults(race);
      }
    }
  }

  function spawnParticles(dt) {
    race.karts.forEach(function (kart) {
      var backX = kart.x - Math.cos(kart.angle) * 24;
      var backY = kart.y - Math.sin(kart.angle) * 24;
      if (kart.drifting && Math.random() < 0.85) {
        race.particles.push({
          kind: "smoke", x: backX + (Math.random() - 0.5) * 22,
          y: backY + (Math.random() - 0.5) * 22,
          vx: -kart.vx * 0.12, vy: -kart.vy * 0.12 - 14,
          size: 9 + Math.random() * 8, life: 0.75, maxLife: 0.75
        });
        var tier = kart.driftCharge > 0.85 ? "#ff5d47" :
          kart.driftCharge > 0.42 ? "#ffd166" : "#57ccff";
        race.particles.push({
          kind: "spark", x: backX, y: backY, color: tier,
          vx: -kart.vx * 0.35 + (Math.random() - 0.5) * 130,
          vy: -kart.vy * 0.35 + (Math.random() - 0.5) * 130,
          size: 2.6 + Math.random() * 2.4, life: 0.4, maxLife: 0.4
        });
      }
      if (kart.boostTime > 0 && Math.random() < 0.7) {
        race.particles.push({
          kind: "spark", x: backX, y: backY, color: "#ffb347",
          vx: -Math.cos(kart.angle) * 190 + (Math.random() - 0.5) * 60,
          vy: -Math.sin(kart.angle) * 190 + (Math.random() - 0.5) * 60,
          size: 3.4, life: 0.34, maxLife: 0.34
        });
      }
      if (kart.surfaceKind === "lagoon" && Math.abs(kart.speed) > 60 && Math.random() < 0.8) {
        race.particles.push({
          kind: "splash", x: kart.x + (Math.random() - 0.5) * 30,
          y: kart.y + (Math.random() - 0.5) * 30,
          vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 70,
          size: 3 + Math.random() * 3, life: 0.5, maxLife: 0.5
        });
      }
      if (kart.spinTime > 0 && Math.random() < 0.6) {
        race.particles.push({
          kind: "spark", x: kart.x, y: kart.y - 18, color: "#ffe66d",
          vx: (Math.random() - 0.5) * 160, vy: -60,
          size: 3, life: 0.45, maxLife: 0.45
        });
      }
    });
    if (race.gustTime > 0 && Math.random() < 0.9) {
      race.particles.push({
        kind: "leaf", x: player.x - 520 + Math.random() * 240,
        y: player.y - 320 + Math.random() * 640,
        vx: 620, vy: -90, spin: Math.random() * 6.28,
        size: 8, life: 1.1, maxLife: 1.1
      });
    }
    for (var i = race.particles.length - 1; i >= 0; i--) {
      var p = race.particles[i];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === "splash") p.vy += 320 * dt;
      if (p.kind === "leaf") p.spin += dt * 9;
      if (p.life <= 0) race.particles.splice(i, 1);
    }
    if (race.particles.length > 700) race.particles.splice(0, race.particles.length - 700);
  }

  function onItemEvent(kind, kart, used) {
    if (kind === "pickup") {
      var item = EK.items.catalog[kart.item];
      EK.hud.toast(item.icon + " " + item.name + " — press E", race);
      race.particles.push({ kind: "ring", x: kart.x, y: kart.y, vx: 0, vy: 0, size: 34, life: 0.55, maxLife: 0.55 });
    } else if (kind === "spin") {
      if (kart.isPlayer) { EK.hud.toast("💫 Durian! You spun out", race); EK.audio.spin(); }
      else EK.hud.toast("💫 " + kart.spec.name + " spun on a durian!", race);
    } else if (kind === "shieldBlock") {
      EK.hud.toast(kart.isPlayer ? "⭐ Shield blocked the durian!" :
        "⭐ " + kart.spec.name + "'s shield blocked it", race);
      if (kart.isPlayer) EK.audio.shield();
    } else if (kind === "rivalUse" && used === "monsoon") {
      EK.hud.toast("🌬 " + kart.spec.name + " called a monsoon gust!", race);
    }
  }

  function stepRace(dt) {
    var playerScreen = { x: view.w / 2, y: view.h / 2 };
    var control = EK.input.poll(playerScreen, player.angle);

    if (control.actions.mute) toggleSound();
    if (control.actions.start && race.state === "title") startCountdown();
    if (control.actions.reset && race.state === "racing") {
      var spot = EK.track.at(player.index, 0);
      player.x = spot.x; player.y = spot.y;
      player.angle = Math.atan2(spot.point.ty, spot.point.tx);
      player.vx = 0; player.vy = 0; player.drifting = false; player.driftCharge = 0;
      EK.hud.toast("Back on the racing line", race);
    }
    if (control.actions.item && race.state === "racing") {
      var used = EK.items.use(player, race);
      if (used === "monsoon") EK.hud.toast("🌬 Monsoon gust — leaders slowed!", race);
      if (used === "durian") EK.hud.toast("🟢 Durian dropped behind you", race);
    }

    if (race.state === "countdown") {
      race.countdown -= dt;
      var shown = Math.ceil(race.countdown - 0.6);
      if (shown !== lastCountShown && shown >= 0) {
        lastCountShown = shown;
        EK.hud.big(shown === 0 ? "GO!" : String(shown));
        EK.audio.countBeep(shown === 0);
      }
      if (race.countdown <= 0.6 && race.state === "countdown") {
        race.state = "racing";
        race.karts.forEach(function (kart) { kart.lapStart = 0; });
        setTimeout(function () { if (race.state === "racing") EK.hud.big(""); }, 650);
      }
      // Revving on the grid: exhaust puffs while waiting for GO.
      race.karts.forEach(function (kart) {
        if (Math.random() < 0.3) {
          race.particles.push({
            kind: "smoke", x: kart.x - Math.cos(kart.angle) * 26,
            y: kart.y - Math.sin(kart.angle) * 26, vx: -30, vy: -18,
            size: 7, life: 0.6, maxLife: 0.6
          });
        }
      });
      spawnParticles(dt);
      return;
    }
    if (race.state !== "racing" && race.state !== "finished") return;

    race.time += dt;
    race.gustTime = Math.max(0, race.gustTime - dt);

    race.karts.forEach(function (kart) {
      var c = kart.isPlayer
        ? (race.state === "finished" || race.autopilot
            ? EK.karts.rivalControl(kart, race, dt)
            : control)
        : EK.karts.rivalControl(kart, race, dt);
      EK.karts.step(kart, c, race, dt);

      // Boost pads: a clean line over the chevrons pays out instantly.
      EK.track.pads.forEach(function (pad) {
        if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.boostTime < 0.35) {
          kart.boostTime = 0.95;
          if (kart.isPlayer) { EK.audio.pad(); EK.hud.toast("⚡ Boost pad!", race); }
        }
      });
      trackLaps(kart);
    });
    EK.karts.collide(race.karts);
    EK.items.step(race, dt, onItemEvent);
    updatePositions();
    spawnParticles(dt);
    EK.audio.engine(player.speed / 545, player.boostTime > 0, race.state === "racing");
  }

  /* ---- Demo scenes (?scene=grid|drift|boost|items) -------------------
     Real game state, staged: the same karts, physics flags, particles
     and HUD the race uses, held in a readable moment for screenshots. */
  function place(kart, frac, lateral, extra) {
    var spot = EK.track.at(EK.track.samples * frac, lateral || 0);
    kart.x = spot.x; kart.y = spot.y;
    kart.angle = Math.atan2(spot.point.ty, spot.point.tx);
    kart.index = EK.track.nearestGlobal(kart.x, kart.y).index;
    kart.progress = frac * LAP_LENGTH;
    Object.assign(kart, extra || {});
  }

  function stageDemo(scene) {
    race.demo = scene;
    race.state = "demo";
    resetRace();
    race.state = "demo";
    EK.hud.showTitle(scene === "grid");
    race.time = 42.6;

    if (scene === "grid") {
      race.time = 0;
      race.zoom = 0.72;
      var start = EK.track.at(EK.track.startIndex, 0);
      race.camX = start.x - 70; race.camY = start.y - 115;
      player.item = null;
    } else if (scene === "drift") {
      // Ember hairpin, player mid-drift at max charge, rivals in tow.
      place(player, 0.392, -18, {
        drifting: true, driftDir: 1, driftCharge: 1.05, speed: 318,
        vx: 240, vy: -180, item: "chili", lap: 2, position: 3, bestLap: 38.4
      });
      place(race.karts[1], 0.382, 34, { drifting: true, driftDir: 1, driftCharge: 0.7, speed: 300, position: 4, item: "shield" });
      place(race.karts[2], 0.402, 30, { speed: 330, position: 2, item: "durian" });
      place(race.karts[3], 0.412, -36, { speed: 342, position: 1, shieldTime: 6 });
      place(race.karts[4], 0.372, -30, { speed: 288, position: 5 });
      place(race.karts[5], 0.362, 26, { speed: 276, position: 6, item: "monsoon" });
      place(race.karts[6], 0.352, -12, { speed: 264, position: 7 });
      place(race.karts[7], 0.342, 18, { speed: 252, position: 8 });
      race.zoom = 0.98; race.camX = player.x + 40; race.camY = player.y - 30;
      EK.hud.toast("🔥 DRIFT! Release Shift for MAX BOOST", race, true);
    } else if (scene === "boost") {
      // Home straight, final lap: boost flames, finish banner ahead.
      place(player, 0.012, -24, {
        boostTime: 1.2, speed: 512, vx: 512, vy: 0, item: "shield",
        lap: 3, position: 1, bestLap: 36.9, lastLap: 37.8
      });
      place(race.karts[1], 0.998, 38, { boostTime: 0.8, speed: 470, position: 2, item: "chili" });
      place(race.karts[2], 0.984, -40, { speed: 402, position: 3, shieldTime: 5 });
      place(race.karts[3], 0.970, 22, { speed: 388, position: 4 });
      place(race.karts[4], 0.956, -18, { speed: 371, position: 5, item: "durian" });
      place(race.karts[5], 0.942, 44, { speed: 358, position: 6 });
      place(race.karts[6], 0.928, -44, { speed: 344, position: 7 });
      place(race.karts[7], 0.914, 8, { speed: 330, position: 8, item: "monsoon" });
      race.zoom = 0.84; race.camX = player.x + 230; race.camY = player.y - 20;
      EK.hud.toast("⚡ BOOST! Final lap — hold the lead!", race, true);
    } else if (scene === "items") {
      // Spice-crate row: fresh pickup, a durian spin, a shield up.
      place(player, 0.512, 0, {
        speed: 356, vx: -120, vy: 330, item: "monsoon",
        lap: 2, position: 6, bestLap: 39.2
      });
      place(race.karts[1], 0.528, -44, { speed: 338, position: 5, item: "chili" });
      place(race.karts[2], 0.500, 46, { speed: 60, position: 7, spinTime: 0.55, spinAngle: 2.4 });
      place(race.karts[3], 0.545, 18, { speed: 372, position: 4, shieldTime: 7 });
      place(race.karts[4], 0.562, -30, { speed: 384, position: 3, item: "durian" });
      place(race.karts[5], 0.580, 30, { speed: 396, position: 2 });
      place(race.karts[6], 0.598, -16, { speed: 405, position: 1, item: "shield" });
      place(race.karts[7], 0.476, -34, { speed: 322, position: 8, item: "chili" });
      var hazardSpot = EK.track.at(EK.track.samples * 0.503, 46);
      race.hazards.push({ x: hazardSpot.x, y: hazardSpot.y, owner: race.karts[4], age: 2, life: 22 });
      var hazardSpot2 = EK.track.at(EK.track.samples * 0.535, -8);
      race.hazards.push({ x: hazardSpot2.x, y: hazardSpot2.y, owner: race.karts[3], age: 2, life: 22 });
      race.zoom = 0.90; race.camX = player.x + 30; race.camY = player.y - 60;
      EK.hud.toast("💨 Monsoon Gust picked up — comeback time!", race, true);
    }
    // Pre-fill particles so the first frame already reads as motion.
    for (var i = 0; i < 40; i++) spawnParticles(1 / 60);
  }

  function toggleSound() {
    var muted = EK.audio.setMuted(!EK.audio.isMuted());
    document.getElementById("soundButton").textContent = "Sound: " + (muted ? "off" : "on");
    if (!muted) EK.audio.unlock();
  }

  document.getElementById("startButton").addEventListener("click", startCountdown);
  document.getElementById("againButton").addEventListener("click", startCountdown);
  document.getElementById("soundButton").addEventListener("click", toggleSound);
  document.getElementById("itemBox").addEventListener("click", function () {
    if (race.state === "racing") EK.items.use(player, race);
  });

  var params = new URLSearchParams(window.location.search);
  var scene = params.get("scene");
  race.autopilot = params.get("autopilot") === "1";
  if (scene && ["grid", "drift", "boost", "items"].indexOf(scene) >= 0) {
    stageDemo(scene);
  } else if (race.autopilot) {
    startCountdown();
  } else {
    resetRace();
    race.state = "title";
    var startSpot = EK.track.at(EK.track.startIndex, 0);
    race.zoom = 0.72; race.camX = startSpot.x - 70; race.camY = startSpot.y - 115;
  }

  var last = performance.now(), accumulator = 0;
  function frame(now) {
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (race.state === "demo") {
      race.time += dt;
      spawnParticles(dt);
    } else {
      accumulator += dt;
      var step = 1 / 120;
      while (accumulator >= step) { stepRace(step); accumulator -= step; }
    }
    EK.render.draw(ctx, race, view);
    EK.hud.update(race);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
