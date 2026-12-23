/* render.js — draws the whole sunset coast, every frame, from code.
   One job: island, lagoon, road with clear edges, bridge, crates, pads,
   hazards, karts (distinct by colour), drift smoke/sparks, boost flames
   and the monsoon gust. No image files anywhere. */
(function () {
  "use strict";
  var EK = (window.EK = window.EK || {});

  function ribbon(ctx, halfWidth, style) {
    var pts = EK.track.points;
    ctx.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var x = p.x + p.nx * halfWidth, y = p.y + p.ny * halfWidth;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (var j = pts.length - 1; j >= 0; j--) {
      var q = pts[j];
      ctx.lineTo(q.x - q.nx * halfWidth, q.y - q.ny * halfWidth);
    }
    ctx.closePath();
    ctx.fillStyle = style;
    ctx.fill();
  }

  function kerbs(ctx) {
    // Alternating teal/cream kerb blocks: the track edge reads instantly.
    var pts = EK.track.points, half = EK.track.width / 2;
    for (var i = 0; i < pts.length; i += 9) {
      var p = pts[i], q = pts[(i + 9) % pts.length];
      ctx.fillStyle = (Math.floor(i / 9) % 2 === 0) ? "#0e7c86" : "#fff3d6";
      [-1, 1].forEach(function (side) {
        ctx.beginPath();
        ctx.moveTo(p.x + p.nx * half * side, p.y + p.ny * half * side);
        ctx.lineTo(q.x + q.nx * half * side, q.y + q.ny * half * side);
        ctx.lineTo(q.x + q.nx * (half + 15) * side, q.y + q.ny * (half + 15) * side);
        ctx.lineTo(p.x + p.nx * (half + 15) * side, p.y + p.ny * (half + 15) * side);
        ctx.closePath(); ctx.fill();
      });
    }
  }

  function centreDashes(ctx) {
    var pts = EK.track.points;
    ctx.strokeStyle = "rgba(255,243,214,0.5)";
    ctx.lineWidth = 5; ctx.setLineDash([26, 34]);
    ctx.beginPath();
    pts.forEach(function (p, i) { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
  }

  function island(ctx, time) {
    var w = EK.track.world.w, h = EK.track.world.h;
    var sea = ctx.createLinearGradient(0, 0, w, h);
    sea.addColorStop(0, "#0b6e7e"); sea.addColorStop(0.55, "#0e8a94"); sea.addColorStop(1, "#12a3a0");
    ctx.fillStyle = sea; ctx.fillRect(-400, -400, w + 800, h + 800);

    // Sun glitter on the water.
    ctx.fillStyle = "rgba(255,214,150,0.20)";
    for (var i = 0; i < 90; i++) {
      var gx = ((i * 379) % (w + 300)) - 150 + Math.sin(time * 0.7 + i) * 9;
      var gy = ((i * 521) % (h + 300)) - 150;
      ctx.fillRect(gx, gy, 34 + (i % 4) * 12, 3);
    }

    // Sand island, then grass interior.
    function blob(inset, style) {
      ctx.beginPath();
      var cx = w / 2, cy = h / 2;
      for (var a = 0; a <= Math.PI * 2 + 0.01; a += 0.12) {
        var r = 1 + Math.sin(a * 3 + 1.2) * 0.045 + Math.cos(a * 5) * 0.03;
        var x = cx + Math.cos(a) * (w / 2 - inset) * r;
        var y = cy + Math.sin(a) * (h / 2 - inset) * r;
        if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.fillStyle = style; ctx.fill();
    }
    blob(6, "#f2d492");
    blob(64, "#79b657");
    blob(120, "#8cc464");

    // Lagoon pool under the bridge shortcut.
    var b = EK.track.bridge;
    ctx.save();
    ctx.translate((b.ax + b.bx) / 2, (b.ay + b.by) / 2);
    ctx.rotate(Math.atan2(b.by - b.ay, b.bx - b.ax));
    var lagoon = ctx.createRadialGradient(0, 0, 40, 0, 0, 430);
    lagoon.addColorStop(0, "#19b8b2"); lagoon.addColorStop(1, "rgba(25,184,178,0)");
    ctx.fillStyle = lagoon;
    ctx.beginPath(); ctx.ellipse(0, 0, 450, 235, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function bridge(ctx) {
    var b = EK.track.bridge;
    var angle = Math.atan2(b.by - b.ay, b.bx - b.ax);
    var length = Math.hypot(b.bx - b.ax, b.by - b.ay);
    ctx.save();
    ctx.translate(b.ax, b.ay); ctx.rotate(angle);
    ctx.fillStyle = "rgba(60,35,10,0.35)";
    ctx.fillRect(6, -b.halfWidth + 10, length, b.halfWidth * 2);
    for (var x = 0; x < length; x += 30) {
      ctx.fillStyle = (Math.floor(x / 30) % 2 === 0) ? "#c99a58" : "#b98742";
      ctx.fillRect(x, -b.halfWidth, 27, b.halfWidth * 2);
      ctx.fillStyle = "rgba(90,55,18,0.55)";
      ctx.fillRect(x, -b.halfWidth, 3, b.halfWidth * 2);
    }
    ctx.fillStyle = "#7c5527";
    ctx.fillRect(0, -b.halfWidth - 7, length, 8);
    ctx.fillRect(0, b.halfWidth - 1, length, 8);
    ctx.restore();

    // Shortcut sign at the bridge mouth.
    ctx.save();
    ctx.translate(b.ax, b.ay - 74);
    ctx.fillStyle = "#6a4520"; ctx.fillRect(-4, 0, 8, 44);
    ctx.fillStyle = "#fff3d6";
    ctx.beginPath(); ctx.roundRect(-86, -34, 172, 38, 9); ctx.fill();
    ctx.strokeStyle = "#c7511f"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#8a3b12";
    ctx.font = "900 19px Trebuchet MS, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("SHORTCUT →", 0, -14);
    ctx.restore();
  }

  function startLine(ctx) {
    var track = EK.track;
    var spot = track.at(track.startIndex, 0);
    var p = spot.point, half = track.width / 2;
    ctx.save();
    ctx.translate(spot.x, spot.y);
    ctx.rotate(Math.atan2(p.ty, p.tx));
    var cell = 21;
    for (var row = 0; row < 2; row++) {
      for (var col = 0; col < Math.floor(track.width / cell); col++) {
        ctx.fillStyle = (row + col) % 2 === 0 ? "#17262b" : "#fffaf0";
        ctx.fillRect(-cell + row * cell, -half + col * cell, cell, cell);
      }
    }
    // Gantry posts + banner so the finish reads from far away.
    ctx.fillStyle = "#5a3d12";
    ctx.fillRect(-9, -half - 34, 18, 40);
    ctx.fillRect(-9, half - 6, 18, 40);
    ctx.restore();

    ctx.save();
    ctx.translate(spot.x, spot.y - half - 58);
    ctx.fillStyle = "#c7511f";
    ctx.beginPath(); ctx.roundRect(-150, -27, 300, 54, 14); ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4; ctx.stroke();
    ctx.fillStyle = "#fff7e8";
    ctx.font = "1000 30px Trebuchet MS, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("START · FINISH", 0, 1);
    ctx.restore();
  }

  function scenery(ctx, time) {
    EK.track.scenery.forEach(function (item) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.scale(item.size, item.size);
      if (item.kind === "palm") {
        ctx.strokeStyle = "#7c5527"; ctx.lineWidth = 7; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 14);
        ctx.quadraticCurveTo(Math.sin(item.lean) * 10, -14, Math.sin(item.lean) * 18, -34);
        ctx.stroke();
        ctx.strokeStyle = "#2e8b47"; ctx.lineWidth = 6;
        for (var i = 0; i < 6; i++) {
          var a = i / 6 * Math.PI * 2 + item.lean + Math.sin(time * 1.3 + item.x) * 0.04;
          ctx.beginPath();
          ctx.moveTo(Math.sin(item.lean) * 18, -34);
          ctx.quadraticCurveTo(
            Math.sin(item.lean) * 18 + Math.cos(a) * 26, -34 + Math.sin(a) * 18 - 12,
            Math.sin(item.lean) * 18 + Math.cos(a) * 44, -34 + Math.sin(a) * 30 + 8);
          ctx.stroke();
        }
        ctx.fillStyle = "#8a5a2b";
        ctx.beginPath(); ctx.arc(Math.sin(item.lean) * 18 - 6, -28, 6, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(Math.sin(item.lean) * 18 + 7, -27, 6, 0, 7); ctx.fill();
      } else if (item.kind === "rock") {
        ctx.fillStyle = "#8d99ae";
        ctx.beginPath();
        ctx.moveTo(-24, 12); ctx.lineTo(-12, -16); ctx.lineTo(10, -22);
        ctx.lineTo(26, 4); ctx.lineTo(16, 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#aebbd0";
        ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(10, -22); ctx.lineTo(14, -2); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill();
      } else if (item.kind === "umbrella") {
        ctx.strokeStyle = "#fff3d6"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(0, 16); ctx.lineTo(3, -18); ctx.stroke();
        for (var s = 0; s < 6; s++) {
          ctx.fillStyle = s % 2 ? "#ff8fa3" : "#fff3d6";
          ctx.beginPath(); ctx.moveTo(3, -20);
          ctx.arc(3, -20, 34, s * Math.PI / 3, (s + 1) * Math.PI / 3);
          ctx.closePath(); ctx.fill();
        }
      } else if (item.kind === "torch") {
        ctx.fillStyle = "#6a4520"; ctx.fillRect(-3, -6, 6, 30);
        var flicker = 1 + Math.sin(time * 11 + item.x * 0.1) * 0.18;
        var flame = ctx.createRadialGradient(0, -16, 2, 0, -16, 22 * flicker);
        flame.addColorStop(0, "rgba(255,236,170,0.95)");
        flame.addColorStop(0.45, "rgba(255,140,50,0.8)");
        flame.addColorStop(1, "rgba(255,90,40,0)");
        ctx.fillStyle = flame;
        ctx.beginPath(); ctx.arc(0, -16, 22 * flicker, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = "#3f9142";
        [[0, 0, 20], [-16, 6, 14], [16, 6, 15], [0, -12, 14]].forEach(function (c) {
          ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, 7); ctx.fill();
        });
        ctx.fillStyle = "#ff8fa3";
        [[-8, -4], [9, 2], [0, -14]].forEach(function (c) {
          ctx.beginPath(); ctx.arc(c[0], c[1], 3.4, 0, 7); ctx.fill();
        });
      }
      ctx.restore();
    });
  }

  function padsAndCrates(ctx, time) {
    EK.track.pads.forEach(function (pad) {
      ctx.save();
      ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
      var pulse = 0.75 + Math.sin(time * 6) * 0.25;
      ctx.fillStyle = "rgba(20,60,70,0.85)";
      ctx.beginPath(); ctx.roundRect(-40, -46, 80, 92, 14); ctx.fill();
      ctx.strokeStyle = "#57ccff"; ctx.lineWidth = 3; ctx.stroke();
      for (var i = 0; i < 3; i++) {
        ctx.strokeStyle = "rgba(87,204,255," + (pulse - i * 0.22) + ")";
        ctx.lineWidth = 9; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-24 + i * 22, -26); ctx.lineTo(-6 + i * 22, 0); ctx.lineTo(-24 + i * 22, 26);
        ctx.stroke();
      }
      ctx.restore();
    });

    EK.track.crates.forEach(function (crate) {
      if (!crate.active) return;
      var bob = Math.sin(time * 3.2 + crate.bob) * 4;
      ctx.save();
      ctx.translate(crate.x, crate.y + bob);
      var glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, "rgba(255,209,102,0.75)");
      glow.addColorStop(1, "rgba(255,209,102,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
      ctx.rotate(Math.sin(time * 2 + crate.bob) * 0.14);
      ctx.fillStyle = "#b5651d";
      ctx.beginPath(); ctx.roundRect(-21, -21, 42, 42, 8); ctx.fill();
      ctx.strokeStyle = "#7c3f0e"; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = "#e09a4e"; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-21, -7); ctx.lineTo(21, -7);
      ctx.moveTo(-21, 8); ctx.lineTo(21, 8);
      ctx.moveTo(-7, -21); ctx.lineTo(-7, 21);
      ctx.moveTo(8, -21); ctx.lineTo(8, 21);
      ctx.stroke();
      ctx.font = "24px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🌶", 0, 1);
      ctx.restore();
    });
  }

  function hazards(ctx, race, time) {
    race.hazards.forEach(function (hazard) {
      ctx.save();
      ctx.translate(hazard.x, hazard.y);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.beginPath(); ctx.ellipse(3, 6, 20, 9, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "#4c956c";
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
      ctx.strokeStyle = "#2d6a4f"; ctx.lineWidth = 3;
      for (var i = 0; i < 12; i++) {
        var a = i / 12 * Math.PI * 2 + time * 0.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
        ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
        ctx.stroke();
      }
      ctx.font = "900 15px Trebuchet MS, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff7e8";
      ctx.fillText("!", 0, -26 + Math.sin(time * 5) * 2);
      ctx.restore();
    });
  }

  function kart(ctx, k, time) {
    ctx.save();
    ctx.translate(k.x, k.y);

    // Contact shadow stays on the ground while the kart hops/spins.
    ctx.fillStyle = "rgba(20,30,25,0.32)";
    ctx.beginPath(); ctx.ellipse(4, 9, 30, 15, k.angle, 0, 7); ctx.fill();

    ctx.rotate(k.angle + k.spinAngle + (k.drifting ? k.driftDir * 0.38 : 0));

    // Boost flames first, so the body sits over their roots.
    if (k.boostTime > 0) {
      [-11, 11].forEach(function (side) {
        var flicker = 54 + Math.sin(time * 46 + side) * 16;
        var flame = ctx.createLinearGradient(-24, side, -24 - flicker - 26, side);
        flame.addColorStop(0, "#fff3b0");
        flame.addColorStop(0.35, "#ffb347");
        flame.addColorStop(1, "rgba(255,77,45,0)");
        ctx.fillStyle = flame;
        ctx.beginPath();
        ctx.moveTo(-23, side - 7);
        ctx.lineTo(-24 - flicker - 28, side);
        ctx.lineTo(-23, side + 7);
        ctx.closePath(); ctx.fill();
      });
    }

    // Wheels (front pair visibly steers).
    ctx.fillStyle = "#1d2529";
    [[15, -17, k.steerVisual * 0.45], [15, 17, k.steerVisual * 0.45], [-16, -18, 0], [-16, 18, 0]]
      .forEach(function (wheel) {
        ctx.save();
        ctx.translate(wheel[0], wheel[1]); ctx.rotate(wheel[2]);
        ctx.beginPath(); ctx.roundRect(-8, -5, 16, 10, 4); ctx.fill();
        ctx.fillStyle = "#cfd8dc";
        ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill();
        ctx.fillStyle = "#1d2529";
        ctx.restore();
      });

    // Body: nose, cockpit tub, side pods, rear wing — one clear silhouette.
    ctx.fillStyle = k.spec.body;
    ctx.strokeStyle = "rgba(20,25,30,0.55)"; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, -13, 12, -15);
    ctx.lineTo(-14, -16); ctx.quadraticCurveTo(-26, -15, -26, -6);
    ctx.lineTo(-26, 6); ctx.quadraticCurveTo(-26, 15, -14, 16);
    ctx.lineTo(12, 15); ctx.quadraticCurveTo(28, 13, 30, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = k.spec.trim;
    ctx.beginPath(); ctx.roundRect(6, -6, 22, 12, 6); ctx.fill();      // nose stripe
    ctx.fillStyle = "rgba(18,30,36,0.92)";
    ctx.beginPath(); ctx.ellipse(-4, 0, 14, 11, 0, 0, 7); ctx.fill(); // cockpit

    // Driver: helmet + visor, colour-matched to the kart.
    ctx.fillStyle = k.spec.helmet;
    ctx.beginPath(); ctx.arc(-4, 0, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(20,25,30,0.4)"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = "#17323a";
    ctx.beginPath(); ctx.ellipse(1, 0, 5, 6.5, 0, -1.25, 1.25); ctx.fill();

    // Rear wing on struts.
    ctx.fillStyle = k.spec.trim;
    ctx.strokeStyle = "rgba(20,25,30,0.5)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-34, -19, 9, 38, 4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = k.spec.body;
    ctx.fillRect(-27, -13, 5, 5); ctx.fillRect(-27, 8, 5, 5);

    // Held item rides above the wing so rivals can read it coming.
    if (k.item) {
      ctx.save();
      ctx.rotate(-(k.angle + k.spinAngle));
      ctx.translate(0, -34 + Math.sin(time * 4 + k.slot) * 2);
      ctx.fillStyle = "rgba(255,247,232,0.95)";
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill();
      ctx.strokeStyle = "#c7511f"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.font = "17px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(EK.items.catalog[k.item].icon, 0, 1);
      ctx.restore();
    }
    ctx.restore();

    // Shield bubble + name plate (screen-aligned, always readable).
    if (k.shieldTime > 0) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.strokeStyle = "rgba(140,240,255,0.9)"; ctx.lineWidth = 3.5;
      ctx.fillStyle = "rgba(140,240,255,0.16)";
      ctx.beginPath(); ctx.arc(0, 0, 36 + Math.sin(time * 5) * 2, 0, 7);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(k.x, k.y - 40);
    ctx.font = "900 13px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    var label = k.isPlayer ? "▼ YOU" : k.spec.name;
    var w = ctx.measureText(label).width + 14;
    ctx.fillStyle = k.isPlayer ? "rgba(199,81,31,0.92)" : "rgba(18,38,44,0.72)";
    ctx.beginPath(); ctx.roundRect(-w / 2, -11, w, 20, 9); ctx.fill();
    ctx.fillStyle = "#fff7e8";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }

  function particles(ctx, race) {
    race.particles.forEach(function (p) {
      var life = p.life / p.maxLife;
      if (p.kind === "smoke") {
        ctx.fillStyle = "rgba(245,245,240," + (0.42 * life) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.7 - life), 0, 7); ctx.fill();
      } else if (p.kind === "spark") {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = life;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (p.kind === "splash") {
        ctx.fillStyle = "rgba(190,245,255," + (0.8 * life) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
      } else if (p.kind === "leaf") {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.spin);
        ctx.fillStyle = "rgba(90,180,90," + (0.9 * life) + ")";
        ctx.beginPath(); ctx.ellipse(0, 0, 8, 4, 0, 0, 7); ctx.fill();
        ctx.restore();
      } else if (p.kind === "ring") {
        ctx.strokeStyle = "rgba(255,209,102," + (0.85 * life) + ")";
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - life), 0, 7); ctx.stroke();
      }
    });
  }

  /* Camera follows the player with look-ahead; zoom breathes out a
     little at boost speed so the next corner is always in frame. */
  function draw(ctx, race, view) {
    var player = race.karts[0];
    var speedRatio = Math.min(1, Math.abs(player.speed) / 540);
    var zoom = race.zoom || (1.02 - speedRatio * 0.16);
    var camX = race.camX != null ? race.camX :
      player.x + Math.cos(player.angle) * player.speed * 0.22;
    var camY = race.camY != null ? race.camY :
      player.y + Math.sin(player.angle) * player.speed * 0.22;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#0b6e7e";
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.translate(view.w / 2, view.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-camX, -camY);

    island(ctx, race.time);
    ribbon(ctx, EK.track.width / 2 + 26, "#e8cf9a");          // sandy shoulder
    ribbon(ctx, EK.track.width / 2 + 15, "#8a6f4d");          // kerb bed
    kerbs(ctx);
    var asphalt = ctx.createLinearGradient(0, 0, EK.track.world.w, EK.track.world.h);
    asphalt.addColorStop(0, "#46525c"); asphalt.addColorStop(0.5, "#525f6a"); asphalt.addColorStop(1, "#414e59");
    ribbon(ctx, EK.track.width / 2, asphalt);
    centreDashes(ctx);
    bridge(ctx);
    startLine(ctx);
    padsAndCrates(ctx, race.time);
    hazards(ctx, race, race.time);
    scenery(ctx, race.time);

    // Karts sorted by y so overlaps read correctly.
    race.karts.slice().sort(function (a, b) { return a.y - b.y; })
      .forEach(function (k) { kart(ctx, k, race.time); });
    particles(ctx, race);

    // Monsoon gust: streaking wind across the whole view.
    if (race.gustTime > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.strokeStyle = "rgba(220,250,255,0.55)";
      ctx.lineWidth = 3; ctx.lineCap = "round";
      for (var i = 0; i < 26; i++) {
        var y = ((i * 173 + race.time * 900) % (view.h + 120)) - 60;
        var x = ((i * 311 + race.time * 1500) % (view.w + 300)) - 150;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 90, y - 14); ctx.stroke();
      }
    }

    // Warm sunset vignette.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var vignette = ctx.createRadialGradient(
      view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
    vignette.addColorStop(0, "rgba(255,150,60,0)");
    vignette.addColorStop(1, "rgba(120,40,60,0.20)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, view.w, view.h);
  }

  EK.render = { draw: draw };
})();
