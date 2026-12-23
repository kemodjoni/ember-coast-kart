/* items.js — spice crates and the four things inside them.
   One job: comeback-weighted item rolls, pickups, using an item, and
   dropped durian hazards. Every item reads at a glance before it lands. */
(function () {
  "use strict";
  var EK = (window.EK = window.EK || {});

  var CATALOG = {
    chili:    { icon: "🌶", name: "Chili Boost",    hint: "Press E — fiery straight-line boost" },
    shield:   { icon: "⭐", name: "Starfruit Shield", hint: "Press E — blocks one hit" },
    durian:   { icon: "🟢", name: "Durian Drop",    hint: "Press E — spiky hazard behind you" },
    monsoon:  { icon: "💨", name: "Monsoon Gust",   hint: "Press E — headwind for the leaders" }
  };

  /* Comeback weighting: the further back you are, the stronger the roll.
     The leader mostly gets a shield to defend with; last place gets the
     weather itself. */
  function roll(position, fieldSize) {
    var back = (position - 1) / Math.max(1, fieldSize - 1);   // 0 leader → 1 last
    var weights = {
      chili: 34 + back * 26,
      shield: 42 - back * 22,
      durian: 24 + back * 4,
      monsoon: back * back * 34
    };
    var total = 0, key;
    for (key in weights) total += weights[key];
    var pick = Math.random() * total;
    for (key in weights) { pick -= weights[key]; if (pick <= 0) return key; }
    return "chili";
  }

  function use(kart, race) {
    if (!kart.item || kart.spinTime > 0) return null;
    var kind = kart.item;
    kart.item = null;
    if (kind === "chili") {
      kart.boostTime = Math.max(kart.boostTime, 1.5);
    } else if (kind === "shield") {
      kart.shieldTime = 9;
    } else if (kind === "durian") {
      race.hazards.push({
        x: kart.x - Math.cos(kart.angle) * 44,
        y: kart.y - Math.sin(kart.angle) * 44,
        owner: kart, age: 0, life: 22
      });
    } else if (kind === "monsoon") {
      race.karts.forEach(function (other) {
        if (other !== kart && other.position < kart.position && other.position <= 3) {
          if (other.shieldTime > 0) other.shieldTime = 0;
          else other.slowTime = Math.max(other.slowTime, 2.6);
        }
      });
      race.gustTime = 1.6;
    }
    if (kart.isPlayer) EK.audio.itemUse(kind);
    return kind;
  }

  /* Per-frame item world: crate respawns, pickups, hazard hits.
     A hazard spins its victim exactly once, then it is spent; a shield
     eats the hit instead and both disappear. */
  function step(race, dt, onEvent) {
    EK.track.crates.forEach(function (crate) {
      if (!crate.active) {
        crate.timer -= dt;
        if (crate.timer <= 0) crate.active = true;
      }
    });

    race.karts.forEach(function (kart) {
      if (kart.item || kart.finished) return;
      for (var i = 0; i < EK.track.crates.length; i++) {
        var crate = EK.track.crates[i];
        if (!crate.active) continue;
        if (Math.hypot(kart.x - crate.x, kart.y - crate.y) < 34) {
          crate.active = false;
          crate.timer = 6;
          kart.item = roll(kart.position, race.karts.length);
          if (kart.isPlayer) { EK.audio.pickup(); onEvent("pickup", kart); }
          break;
        }
      }
    });

    for (var h = race.hazards.length - 1; h >= 0; h--) {
      var hazard = race.hazards[h];
      hazard.age += dt;
      if (hazard.age > hazard.life) { race.hazards.splice(h, 1); continue; }
      for (var k = 0; k < race.karts.length; k++) {
        var victim = race.karts[k];
        if (victim === hazard.owner && hazard.age < 1.2) continue;
        if (victim.invulnTime > 0 || victim.spinTime > 0 || victim.finished) continue;
        if (Math.hypot(victim.x - hazard.x, victim.y - hazard.y) < 30) {
          race.hazards.splice(h, 1);
          if (victim.shieldTime > 0) {
            victim.shieldTime = 0;
            victim.invulnTime = 1.2;
            onEvent("shieldBlock", victim);
          } else {
            victim.spinTime = 0.9;
            victim.spinAngle = 0;
            victim.drifting = false;
            victim.driftCharge = 0;
            onEvent("spin", victim);
          }
          break;
        }
      }
    }

    // Rivals use what they picked up after a short, human delay.
    race.karts.forEach(function (kart) {
      if (kart.isPlayer || !kart.item || race.state !== "racing") return;
      kart.itemCooldown -= dt;
      if (kart.itemCooldown <= 0 && Math.random() < dt * 0.45) {
        var used = use(kart, race);
        if (used) onEvent("rivalUse", kart, used);
        kart.itemCooldown = 2.5;
      }
    });
  }

  EK.items = { catalog: CATALOG, roll: roll, use: use, step: step };
})();
