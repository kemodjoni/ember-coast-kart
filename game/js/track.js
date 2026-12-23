/* track.js — Sunset Sprint circuit geometry.
   One job: own the centreline, the bamboo-bridge shortcut, boost pads,
   item-crate spots and every "where am I on the lap?" question. */
(function () {
  "use strict";
  var EK = (window.EK = window.EK || {});

  var WIDTH = 168;                 // drivable road width in world units
  var SAMPLES = 900;               // centreline samples around the lap

  // Hand-placed control points: start straight (bottom), a fast right
  // sweeper, the Ember hairpin (top right), S-curves through the palms,
  // a lagoon bend, then home. The bridge shortcut cuts the hairpin.
  var CONTROL = [
    [420, 1320], [900, 1360], [1400, 1340], [1850, 1240], [2140, 1020],
    [2220, 720], [2050, 470], [1760, 380], [1620, 560], [1700, 800],
    [1500, 950], [1240, 860], [1080, 640], [1120, 420], [900, 300],
    [620, 360], [430, 580], [520, 830], [360, 1050], [330, 1240]
  ];

  function catmull(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return [
      0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
      0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
    ];
  }

  var points = [];   // {x, y, tx, ty, nx, ny, curve}
  (function buildCentreline() {
    var n = CONTROL.length;
    for (var i = 0; i < SAMPLES; i++) {
      var f = (i / SAMPLES) * n, seg = Math.floor(f), t = f - seg;
      var p = catmull(
        CONTROL[(seg - 1 + n) % n], CONTROL[seg % n],
        CONTROL[(seg + 1) % n], CONTROL[(seg + 2) % n], t);
      points.push({ x: p[0], y: p[1], tx: 1, ty: 0, nx: 0, ny: 1, curve: 0 });
    }
    for (var j = 0; j < SAMPLES; j++) {
      var a = points[(j - 2 + SAMPLES) % SAMPLES];
      var b = points[(j + 2) % SAMPLES];
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      points[j].tx = dx / len; points[j].ty = dy / len;
      points[j].nx = -points[j].ty; points[j].ny = points[j].tx;
    }
    for (var k = 0; k < SAMPLES; k++) {
      var before = points[(k - 14 + SAMPLES) % SAMPLES];
      var after = points[(k + 14) % SAMPLES];
      var dot = before.tx * after.tx + before.ty * after.ty;
      points[k].curve = Math.max(0, Math.min(1, (1 - dot) * 2.4));
    }
  })();

  function at(index, lateral) {
    var p = points[((Math.round(index) % SAMPLES) + SAMPLES) % SAMPLES];
    lateral = lateral || 0;
    return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, point: p };
  }

  /* Nearest centreline sample near a hint index (karts only move a few
     samples per frame, so a windowed search is exact and cheap). */
  function nearest(x, y, hint) {
    var best = hint || 0, bestD = Infinity;
    for (var o = -70; o <= 90; o++) {
      var i = (((hint || 0) + o) % SAMPLES + SAMPLES) % SAMPLES;
      var dx = points[i].x - x, dy = points[i].y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    var p = points[best];
    return {
      index: best,
      distance: Math.sqrt(bestD),
      lateral: (x - p.x) * p.nx + (y - p.y) * p.ny,
      point: p
    };
  }

  function nearestGlobal(x, y) {
    var best = 0, bestD = Infinity;
    for (var i = 0; i < SAMPLES; i += 3) {
      var dx = points[i].x - x, dy = points[i].y - y;
      var d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    return nearest(x, y, best);
  }

  /* Bamboo bridge shortcut: a narrow plank chord across the lagoon that
     skips the Ember hairpin. Narrow and bumpy, but a clean line gains
     roughly two seconds; fall off the planks and the lagoon slows you. */
  var bridgeFrom = at(SAMPLES * 0.335, 0);
  var bridgeTo = at(SAMPLES * 0.475, 0);
  var bridge = {
    ax: bridgeFrom.x, ay: bridgeFrom.y, bx: bridgeTo.x, by: bridgeTo.y,
    halfWidth: 34
  };
  function bridgeDistance(x, y) {
    var vx = bridge.bx - bridge.ax, vy = bridge.by - bridge.ay;
    var t = ((x - bridge.ax) * vx + (y - bridge.ay) * vy) / (vx * vx + vy * vy);
    t = Math.max(0, Math.min(1, t));
    var px = bridge.ax + vx * t, py = bridge.ay + vy * t;
    return { distance: Math.hypot(x - px, y - py), t: t, x: px, y: py };
  }

  /* Surface under a kart: "road" | "bridge" | "sand" | "lagoon".
     Sand and lagoon drag hard, which makes the racing line matter. */
  function surface(x, y, hint) {
    var near = nearest(x, y, hint);
    if (near.distance <= WIDTH / 2) return { kind: "road", near: near };
    var b = bridgeDistance(x, y);
    if (b.distance <= bridge.halfWidth) return { kind: "bridge", near: near, bridge: b };
    if (b.distance <= bridge.halfWidth + 90 && b.t > 0.04 && b.t < 0.96) {
      return { kind: "lagoon", near: near, bridge: b };
    }
    return { kind: "sand", near: near };
  }

  // Boost pads sit on the exit of slow corners and on the home straight,
  // so a good line is rewarded twice.
  var pads = [0.055, 0.205, 0.395, 0.565, 0.735, 0.905].map(function (f) {
    var spot = at(SAMPLES * f, 0);
    return { x: spot.x, y: spot.y, angle: Math.atan2(spot.point.ty, spot.point.tx), index: SAMPLES * f };
  });

  // Spice crates in rows of three: pick a lane, commit to it.
  var crateRows = [0.12, 0.30, 0.52, 0.68, 0.84].map(function (f) {
    return [-52, 0, 52].map(function (lateral) {
      var spot = at(SAMPLES * f, lateral);
      return { x: spot.x, y: spot.y, active: true, timer: 0, bob: Math.random() * 6.28 };
    });
  });
  var crates = [];
  crateRows.forEach(function (row) { row.forEach(function (c) { crates.push(c); }); });

  // Deterministic scenery, kept clear of the road and the bridge.
  var scenery = [];
  (function plantScenery() {
    var seed = 20261222;
    function rand() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
    var kinds = ["palm", "palm", "rock", "umbrella", "torch", "bush"];
    for (var i = 0; i < 260 && scenery.length < 150; i++) {
      var x = 80 + rand() * 2320, y = 90 + rand() * 1420;
      if (nearestGlobal(x, y).distance < WIDTH / 2 + 46) continue;
      if (bridgeDistance(x, y).distance < 70) continue;
      scenery.push({
        kind: kinds[Math.floor(rand() * kinds.length)],
        x: x, y: y, size: 0.75 + rand() * 0.8, lean: rand() * 6.28
      });
    }
  })();

  EK.track = {
    width: WIDTH,
    samples: SAMPLES,
    points: points,
    world: { w: 2480, h: 1600 },
    startIndex: Math.floor(SAMPLES * 0.035),
    at: at,
    nearest: nearest,
    nearestGlobal: nearestGlobal,
    surface: surface,
    bridge: bridge,
    bridgeDistance: bridgeDistance,
    pads: pads,
    crates: crates,
    scenery: scenery,
    /* Signed shortest sample delta, for lap unwrapping. */
    delta: function (from, to) {
      var d = to - from;
      if (d > SAMPLES / 2) d -= SAMPLES;
      if (d < -SAMPLES / 2) d += SAMPLES;
      return d;
    }
  };
})();
