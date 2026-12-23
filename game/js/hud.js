/* hud.js — everything the driver reads at a glance.
   One job: position, lap counter, item slot, drift meter, standings,
   minimap, toasts, countdown/finish messages and the results card. */
(function () {
  "use strict";
  var EK = (window.EK = window.EK || {});

  var el = {};
  ["position", "lap", "raceTime", "bestLap", "itemIcon", "itemName", "itemHint",
   "speed", "driftFill", "driftLabel", "toast", "bigMessage", "standings",
   "titleCard", "results", "resultTitle", "resultList", "minimap"]
    .forEach(function (id) { el[id] = document.getElementById(id); });

  var toastUntil = 0;

  function ordinal(n) {
    return n + (n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th");
  }
  function clock(seconds) {
    if (!seconds && seconds !== 0) return "—";
    var m = Math.floor(seconds / 60), s = seconds - m * 60;
    return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
  }

  function toast(text, race, sticky) {
    el.toast.textContent = text;
    el.toast.style.opacity = "1";
    toastUntil = sticky ? Infinity : race.time + 2.4;
  }

  function minimap(race) {
    var ctx = el.minimap.getContext("2d");
    var w = el.minimap.width, h = el.minimap.height;
    ctx.clearRect(0, 0, w, h);
    var sx = w / EK.track.world.w, sy = h / EK.track.world.h;
    ctx.strokeStyle = "rgba(255,243,214,0.9)";
    ctx.lineWidth = 7; ctx.lineJoin = "round";
    ctx.beginPath();
    EK.track.points.forEach(function (p, i) {
      if (i % 6) return;
      if (i === 0) ctx.moveTo(p.x * sx, p.y * sy); else ctx.lineTo(p.x * sx, p.y * sy);
    });
    ctx.closePath(); ctx.stroke();
    // Bridge shortcut in bamboo tan.
    var b = EK.track.bridge;
    ctx.strokeStyle = "#e0aa5e"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(b.ax * sx, b.ay * sy); ctx.lineTo(b.bx * sx, b.by * sy); ctx.stroke();
    // Start tick.
    var start = EK.track.at(EK.track.startIndex, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(start.x * sx - 2, start.y * sy - 6, 4, 12);
    race.karts.forEach(function (kart) {
      ctx.fillStyle = kart.spec.body;
      ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(0,0,0,0.45)";
      ctx.lineWidth = kart.isPlayer ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.arc(kart.x * sx, kart.y * sy, kart.isPlayer ? 6 : 4.5, 0, 7);
      ctx.fill(); ctx.stroke();
    });
  }

  function update(race) {
    var player = race.karts[0];
    el.position.textContent = ordinal(player.position);
    el.lap.textContent = "LAP " + Math.min(player.lap, race.laps) + "/" + race.laps +
      (player.lap === race.laps && race.state !== "title" ? " · FINAL LAP" : "");
    el.raceTime.textContent = clock(race.time);
    el.bestLap.textContent = "Best " + (player.bestLap ? clock(player.bestLap) : "—") +
      (player.lastLap ? " · Last " + clock(player.lastLap) : "");
    el.speed.textContent = Math.round(Math.abs(player.speed) * 0.36);

    var charge = player.drifting ? player.driftCharge : 0;
    el.driftFill.style.width = Math.min(100, charge / 1.25 * 100) + "%";
    el.driftLabel.textContent = player.boostTime > 0 ? "BOOST!" :
      charge > 0.85 ? "DRIFT · MAX BOOST READY" :
      charge > 0.42 ? "DRIFT · BOOST READY" :
      player.drifting ? "DRIFTING…" : "DRIFT";

    if (player.item) {
      var item = EK.items.catalog[player.item];
      el.itemIcon.textContent = item.icon;
      el.itemName.textContent = item.name;
      el.itemHint.textContent = item.hint;
    } else if (player.shieldTime > 0) {
      el.itemIcon.textContent = "⭐";
      el.itemName.textContent = "Shield up";
      el.itemHint.textContent = "Blocks the next hit";
    } else {
      el.itemIcon.textContent = "?";
      el.itemName.textContent = "No item";
      el.itemHint.textContent = "Drive through a spice crate";
    }

    var order = race.karts.slice().sort(function (a, b) { return a.position - b.position; });
    el.standings.innerHTML = order.map(function (kart) {
      return "<div class=\"" + (kart.isPlayer ? "me" : "") + "\">" +
        kart.position + ". " + kart.spec.name +
        (kart.finished ? " 🏁" : "") + "</div>";
    }).join("");

    if (race.time > toastUntil) el.toast.style.opacity = "0";
    minimap(race);
  }

  EK.hud = {
    update: update,
    toast: toast,
    ordinal: ordinal,
    clock: clock,
    big: function (text) { el.bigMessage.textContent = text; },
    showTitle: function (show) { el.titleCard.classList.toggle("hidden", !show); },
    showResults: function (race) {
      var order = race.karts.slice().sort(function (a, b) { return a.position - b.position; });
      var player = race.karts[0];
      el.resultTitle.textContent =
        player.position === 1 ? "🏆 You win the Sunset Sprint!" :
        player.position <= 3 ? "Podium — " + ordinal(player.position) + " place!" :
        "Finished " + ordinal(player.position);
      el.resultList.innerHTML = order.map(function (kart) {
        return "<li" + (kart.isPlayer ? " style=\"color:#8ff5d2;font-weight:900\"" : "") + ">" +
          kart.spec.driver + " — " + kart.spec.name +
          (kart.finishTime ? " · " + clock(kart.finishTime) : "") + "</li>";
      }).join("");
      el.results.classList.remove("hidden");
    },
    hideResults: function () { el.results.classList.add("hidden"); }
  };
})();
