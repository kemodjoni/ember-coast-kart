/* karts.js — the eight racers and how a kart moves.
   One job: kart state, arcade physics (grip, drift, boost, spin) and
   the rival drivers' racing-line brains. */
(function () {
  "use strict";
  var EK = (window.EK = window.EK || {});

  // Distinct silhouettes by colour, each with a trade-off the player can feel.
  var ROSTER = [
    { name: "YOU",    driver: "Marco",  body: "#ff5d47", trim: "#ffd166", helmet: "#fff3d6", top: 1.00, accel: 1.00, grip: 1.00 },
    { name: "SARI",   driver: "Sari",   body: "#2ec4b6", trim: "#e8fff9", helmet: "#083b3a", top: 0.99, accel: 1.04, grip: 1.03 },
    { name: "BIMO",   driver: "Bimo",   body: "#4361ee", trim: "#b8c6ff", helmet: "#ffd166", top: 1.03, accel: 0.95, grip: 0.97 },
    { name: "LUNA",   driver: "Luna",   body: "#9b5de5", trim: "#f1c0ff", helmet: "#ffffff", top: 1.01, accel: 1.01, grip: 1.01 },
    { name: "KOBAR",  driver: "Kobar",  body: "#f15bb5", trim: "#ffe3f3", helmet: "#3a0ca3", top: 0.98, accel: 1.07, grip: 1.05 },
    { name: "TIRTA",  driver: "Tirta",  body: "#00bbf9", trim: "#dff7ff", helmet: "#073b4c", top: 1.04, accel: 0.93, grip: 0.96 },
    { name: "RIMBA",  driver: "Rimba",  body: "#55a630", trim: "#e9ffb8", helmet: "#5a3d12", top: 0.99, accel: 1.03, grip: 1.06 },
    { name: "SENJA",  driver: "Senja",  body: "#fb8500", trim: "#fff0d6", helmet: "#6a040f", top: 1.02, accel: 0.98, grip: 1.00 }
  ];

  function makeKart(spec, slot) {
    return {
      spec: spec, slot: slot, isPlayer: slot === 0,
      x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
      steerVisual: 0, driftDir: 0, driftCharge: 0, drifting: false,
      boostTime: 0, spinTime: 0, spinAngle: 0, invulnTime: 0,
      shieldTime: 0, slowTime: 0, item: null, itemCooldown: 0,
      index: 0, progress: 0, lap: 1, lapStart: 0, lastLap: 0, bestLap: 0,
      finished: false, finishTime: 0, position: slot + 1,
      lane: 0, skill: 0.94 + Math.random() * 0.09, wobble: Math.random() * 6.28,
      offroad: false, surfaceKind: "road"
    };
  }

  /* Place the field on the start grid: two columns behind the line,
     player at the back so the whole field is there to chase. */
  function grid(karts) {
    var track = EK.track;
    karts.forEach(function (kart, i) {
      var row = Math.floor((karts.length - 1 - i) / 2);
      var col = (karts.length - 1 - i) % 2;
      var back = 46 + row * 62 + col * 20;   // staggered, so places are distinct
      var lateral = col === 0 ? -42 : 42;
      var spot = track.at(track.startIndex - back / 4.4, lateral);
      kart.x = spot.x; kart.y = spot.y;
      kart.angle = Math.atan2(spot.point.ty, spot.point.tx);
      kart.vx = 0; kart.vy = 0; kart.speed = 0;
      kart.index = track.nearestGlobal(kart.x, kart.y).index;
      kart.progress = -back;
      kart.lap = 1; kart.finished = false; kart.item = null;
      kart.driftCharge = 0; kart.drifting = false; kart.boostTime = 0;
      kart.spinTime = 0; kart.shieldTime = 0; kart.slowTime = 0;
      kart.lane = lateral * 0.7;
    });
  }

  function angleWrap(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  /* Rival brain: aim at a point up the racing line, brake for curvature,
     drift the tight ones, take the bridge when feeling brave, and use
     items with a human-ish delay. Mild rubber-banding keeps the pack
     honest without ever teleporting anyone. */
  function rivalControl(kart, race, dt) {
    var track = EK.track;
    var look = 46 + kart.speed * 0.16;
    var targetIndex = kart.index + look / 4.4;
    var curve = track.points[((Math.round(targetIndex) % track.samples) + track.samples) % track.samples].curve;

    // Racing line: swing wide before a corner, clip the inside at apex.
    var apexLane = Math.max(-52, Math.min(52, -curve * 90 * Math.sign(Math.sin(kart.index * 0.011 + kart.slot))));
    kart.lane += ((apexLane + Math.sin(race.time * 0.35 + kart.wobble) * 16) - kart.lane) * Math.min(1, dt * 0.8);

    var target = track.at(targetIndex, kart.lane);
    // Brave rivals (and anyone far behind) take the bamboo bridge.
    var frac = ((kart.index % track.samples) + track.samples) % track.samples / track.samples;
    var wantsBridge = kart.slot % 3 === 1 || kart.position >= 7;
    if (wantsBridge && frac > 0.315 && frac < 0.40) {
      target = { x: track.bridge.bx, y: track.bridge.by };
    }

    var wanted = Math.atan2(target.y - kart.y, target.x - kart.x);
    var diff = angleWrap(wanted - kart.angle);
    var steer = Math.max(-1, Math.min(1, diff * 2.1));

    var topSpeed = 392 * kart.spec.top * kart.skill;
    if (kart.position === 1) topSpeed *= 0.985;          // leader eases off a touch
    if (kart.position >= 6) topSpeed *= 1.025;           // tail gets a tow
    var cornerSpeed = topSpeed * (1 - curve * 0.42);
    var throttle = kart.speed < cornerSpeed ? 1 : 0.25;
    var brake = kart.speed > cornerSpeed + 55 ? 1 : 0;

    var drift = curve > 0.34 && kart.speed > 235 && Math.abs(diff) > 0.22;
    return { steer: steer, throttle: throttle, brake: brake, drift: drift, useItem: false };
  }

  /* Arcade kart physics. Velocity is split into forward/lateral parts;
     grip kills the lateral part. Drifting loosens grip on purpose and
     charges a boost that fires when the drift is released — drift with
     intent, boost you can read. A hit spins the kart exactly once. */
  function step(kart, control, race, dt) {
    var track = EK.track;
    var surf = track.surface(kart.x, kart.y, kart.index);
    kart.surfaceKind = surf.kind;
    kart.offroad = surf.kind === "sand" || surf.kind === "lagoon";

    kart.boostTime = Math.max(0, kart.boostTime - dt);
    kart.invulnTime = Math.max(0, kart.invulnTime - dt);
    kart.shieldTime = Math.max(0, kart.shieldTime - dt);
    kart.slowTime = Math.max(0, kart.slowTime - dt);
    kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);

    var fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    var forward = kart.vx * fx + kart.vy * fy;
    var lateral = -kart.vx * fy + kart.vy * fx;
    kart.speed = forward;

    if (kart.spinTime > 0) {
      kart.spinTime -= dt;
      kart.spinAngle += dt * Math.PI * 2 / 0.9;   // one full turn, then grip returns
      forward *= Math.max(0, 1 - dt * 3.2);
      lateral *= Math.max(0, 1 - dt * 3.2);
      if (kart.spinTime <= 0) { kart.spinAngle = 0; kart.invulnTime = 1.6; }
    } else {
      var maxSpeed = 398 * kart.spec.top;
      if (kart.boostTime > 0) maxSpeed = 545;
      if (kart.slowTime > 0) maxSpeed *= 0.55;
      if (surf.kind === "sand") maxSpeed = Math.min(maxSpeed, 175);
      if (surf.kind === "lagoon") maxSpeed = Math.min(maxSpeed, 120);
      if (surf.kind === "bridge") maxSpeed = Math.min(maxSpeed, 430);

      if (control.throttle > 0 && forward < maxSpeed) {
        forward += 315 * kart.spec.accel * control.throttle * dt *
          (kart.boostTime > 0 ? 1.7 : 1);
      }
      if (control.brake > 0) forward -= (forward > 8 ? 430 : 150) * dt;
      forward -= forward * (kart.offroad ? 0.85 : 0.16) * dt;
      if (forward > maxSpeed) forward -= (forward - maxSpeed) * Math.min(1, dt * 2.4);
      forward = Math.max(-95, forward);

      // Steering authority grows with speed, then settles at the top end.
      var authority = Math.min(1, Math.abs(forward) / 150) *
        (1 - Math.min(0.35, Math.abs(forward) / 1600));
      var turnRate = 2.55 * kart.spec.grip * authority * (forward < 0 ? -1 : 1);

      var wantsDrift = control.drift && Math.abs(forward) > 205 &&
        Math.abs(control.steer) > 0.25 && !kart.offroad;
      if (wantsDrift && !kart.drifting) {
        kart.drifting = true;
        kart.driftDir = Math.sign(control.steer);
        kart.driftCharge = 0;
      }
      if (kart.drifting) {
        if (!control.drift || Math.abs(forward) < 120 || kart.offroad) {
          // Release: charged tiers become a boost you can see and hear.
          if (kart.driftCharge > 0.85) kart.boostTime = Math.max(kart.boostTime, 1.15);
          else if (kart.driftCharge > 0.42) kart.boostTime = Math.max(kart.boostTime, 0.65);
          if (kart.isPlayer && kart.driftCharge > 0.42) EK.audio.boost();
          kart.drifting = false; kart.driftCharge = 0; kart.driftDir = 0;
        } else {
          kart.driftCharge = Math.min(1.25, kart.driftCharge + dt * 0.72);
          kart.angle += kart.driftDir * turnRate * 0.92 * dt;
          kart.angle += control.steer * turnRate * 0.38 * dt;
          forward -= forward * 0.10 * dt;
        }
      } else {
        kart.angle += control.steer * turnRate * dt;
      }
      kart.steerVisual += ((control.steer || 0) - kart.steerVisual) * Math.min(1, dt * 10);

      // Grip: kill sideways slide, less of it while drifting.
      var grip = kart.drifting ? 2.1 : 9.5 * kart.spec.grip;
      lateral *= Math.exp(-grip * dt);
      if (kart.drifting) lateral += kart.driftDir * Math.abs(forward) * 0.55 * dt;
    }

    fx = Math.cos(kart.angle); fy = Math.sin(kart.angle);
    kart.vx = fx * forward - fy * lateral;
    kart.vy = fy * forward + fx * lateral;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    kart.x = Math.max(30, Math.min(track.world.w - 30, kart.x));
    kart.y = Math.max(30, Math.min(track.world.h - 30, kart.y));

    // Lap progress from centreline movement (bridge counts via its ends).
    var near = track.nearest(kart.x, kart.y, kart.index);
    var moved = track.delta(kart.index, near.index);
    if (Math.abs(moved) < 120) kart.progress += moved * 4.4;
    kart.index = near.index;
  }

  /* Kart-to-kart contact: a firm shove, never a spin — spins are for items. */
  function collide(karts) {
    for (var i = 0; i < karts.length; i++) {
      for (var j = i + 1; j < karts.length; j++) {
        var a = karts[i], b = karts[j];
        var dx = b.x - a.x, dy = b.y - a.y;
        var d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < 34 * 34) {
          var d = Math.sqrt(d2), push = (34 - d) / 2;
          var ux = dx / d, uy = dy / d;
          a.x -= ux * push; a.y -= uy * push;
          b.x += ux * push; b.y += uy * push;
          var rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
          if (rel < 0) {
            a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
            b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
          }
        }
      }
    }
  }

  EK.karts = {
    roster: ROSTER,
    makeKart: makeKart,
    grid: grid,
    rivalControl: rivalControl,
    step: step,
    collide: collide,
    angleWrap: angleWrap
  };
})();
