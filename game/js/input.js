/* input.js — keyboard and mouse, translated into one control shape.
   One job: {steer, throttle, brake, drift} plus edge-triggered actions. */
(function () {
  "use strict";
  var EK = (window.EK = window.EK || {});

  var keys = {};
  var mouse = { down: false, x: 0, y: 0 };
  var pressed = {};   // actions queued since last poll

  var KEYMAP = {
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down",
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ShiftLeft: "drift", ShiftRight: "drift",
    KeyE: "item", Space: "item",
    KeyR: "reset", KeyM: "mute", Enter: "start"
  };

  window.addEventListener("keydown", function (event) {
    var action = KEYMAP[event.code];
    if (!action) return;
    if (["up", "down", "left", "right", "drift", "item"].indexOf(action) >= 0) {
      event.preventDefault();
    }
    if (!keys[action]) pressed[action] = true;
    keys[action] = true;
  });
  window.addEventListener("keyup", function (event) {
    var action = KEYMAP[event.code];
    if (action) keys[action] = false;
  });
  window.addEventListener("blur", function () { keys = {}; mouse.down = false; });

  function bindMouse(canvas) {
    function locate(event) {
      var rect = canvas.getBoundingClientRect();
      mouse.x = (event.clientX - rect.left) / rect.width * canvas.width;
      mouse.y = (event.clientY - rect.top) / rect.height * canvas.height;
    }
    canvas.addEventListener("mousedown", function (event) {
      locate(event); mouse.down = true;
    });
    canvas.addEventListener("mousemove", locate);
    window.addEventListener("mouseup", function () { mouse.down = false; });
  }

  /* playerScreen is where the player's kart sits on screen; holding the
     mouse steers toward the cursor and keeps the throttle open, so the
     whole race is playable one-handed. Keyboard always wins ties. */
  function poll(playerScreen, playerAngle) {
    var steer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    var throttle = keys.up ? 1 : 0;
    var brake = keys.down ? 1 : 0;

    if (mouse.down && steer === 0) {
      var dx = mouse.x - playerScreen.x, dy = mouse.y - playerScreen.y;
      if (Math.hypot(dx, dy) > 26) {
        var wanted = Math.atan2(dy, dx);
        var diff = EK.karts.angleWrap(wanted - playerAngle);
        steer = Math.max(-1, Math.min(1, diff * 1.9));
        throttle = Math.abs(diff) > 2.4 ? 0 : 1;
        brake = Math.abs(diff) > 2.4 ? 1 : 0;
      }
    }

    var actions = pressed;
    pressed = {};
    return {
      steer: steer,
      throttle: throttle,
      brake: brake,
      drift: !!keys.drift,
      actions: actions
    };
  }

  EK.input = { bindMouse: bindMouse, poll: poll, mouse: mouse };
})();
