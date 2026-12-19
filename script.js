/* Trace car: rides the fixed copper rail as the page scrolls. */
(function () {
  var car = document.getElementById("traceCar");
  var line = document.querySelector(".trace-line");
  if (!car || !line) return;
  var ticking = false;
  function update() {
    ticking = false;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    /* Keep the car on screen: near the top at the start, near the bottom at the end. */
    var y = window.scrollY + 130 + progress * Math.max(0, window.innerHeight - 190);
    car.style.top = y.toFixed(1) + "px";
    line.style.height = y.toFixed(1) + "px";
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  window.addEventListener("resize", update);
  update();
})();

/* PID lab: generic second-order plant, interactive recreation only.
   G(s) = 4.86 / (s^2 + 1.44s + 3.24)  (wn = 1.8, zeta = 0.4, DC gain 1.5) */
(function () {
  var canvas = document.getElementById("pidCanvas");
  if (!canvas) return;
  var inputs = {
    kp: document.getElementById("kp"),
    ki: document.getElementById("ki"),
    kd: document.getElementById("kd")
  };
  var outputs = {
    kp: document.getElementById("kpOut"),
    ki: document.getElementById("kiOut"),
    kd: document.getElementById("kdOut")
  };
  var simOvershoot = document.getElementById("simOvershoot");
  var simSettling = document.getElementById("simSettling");
  var presets = document.querySelectorAll(".presets button");
  if (!inputs.kp || !inputs.ki || !inputs.kd) return;

  var WN = 1.8, ZETA = 0.4, DC = 1.5, DT = 0.005, T_END = 6;
  var WN2 = WN * WN, A = 2 * ZETA * WN;

  function simulate(kp, ki, kd) {
    var x1 = 0, x2 = 0, integ = 0, prevE = 0, peak = -Infinity, lastBad = -1;
    var points = [], steps = Math.round(T_END / DT);
    for (var k = 0; k <= steps; k++) {
      var t = k * DT;
      var e = 1 - x1;
      var deriv = k > 0 ? (e - prevE) / DT : 0;
      var u = kp * e + ki * integ + kd * deriv;
      u = Math.max(-3, Math.min(3, u));
      integ = Math.max(-2, Math.min(2, integ + e * DT));
      prevE = e;
      var dx1 = x2;
      var dx2 = -WN2 * x1 - A * x2 + DC * WN2 * u;
      x1 += dx1 * DT;
      x2 += dx2 * DT;
      if (k % 4 === 0) points.push([t, x1]);
      if (x1 > peak) peak = x1;
      if (Math.abs(x1 - 1) > 0.02) lastBad = t;
    }
    return {
      points: points,
      overshoot: Math.max(0, (peak - 1) * 100),
      settling: lastBad < 0 ? 0 : (lastBad < T_END ? lastBad + DT : null)
    };
  }

  function draw(result) {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var w = canvas.clientWidth || 640;
    var h = Math.round(w * 9 / 16);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var padL = 44, padR = 14, padT = 14, padB = 30;
    var plotW = w - padL - padR, plotH = h - padT - padB;
    var yMin = -0.2, yMax = 1.7;
    function X(t) { return padL + (t / T_END) * plotW; }
    function Y(v) { return padT + ((yMax - v) / (yMax - yMin)) * plotH; }
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#081a12";
    ctx.fillRect(0, 0, w, h);
    /* 2% settling band */
    ctx.fillStyle = "rgba(143,240,181,.12)";
    ctx.fillRect(padL, Y(1.02), plotW, Y(0.98) - Y(1.02));
    /* Grid + axis labels */
    ctx.strokeStyle = "#2f5c46";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#c9d6cc";
    ctx.font = "12px 'IBM Plex Mono', monospace";
    ctx.textAlign = "right";
    [0, 0.5, 1, 1.5].forEach(function (v) {
      ctx.beginPath(); ctx.moveTo(padL, Y(v)); ctx.lineTo(padL + plotW, Y(v)); ctx.stroke();
      ctx.fillText(v.toFixed(1), padL - 8, Y(v) + 4);
    });
    ctx.textAlign = "center";
    [0, 2, 4, 6].forEach(function (t) {
      ctx.beginPath(); ctx.moveTo(X(t), padT); ctx.lineTo(X(t), padT + plotH); ctx.stroke();
      ctx.fillText(t + " s", X(t), padT + plotH + 20);
    });
    /* Setpoint */
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = "#f4f1e6";
    ctx.beginPath(); ctx.moveTo(padL, Y(1)); ctx.lineTo(padL + plotW, Y(1)); ctx.stroke();
    ctx.setLineDash([]);
    /* Response */
    ctx.strokeStyle = "#e6a35c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    result.points.forEach(function (p, i) {
      if (i === 0) ctx.moveTo(X(p[0]), Y(p[1])); else ctx.lineTo(X(p[0]), Y(p[1]));
    });
    ctx.stroke();
  }

  function refresh() {
    var kp = parseFloat(inputs.kp.value), ki = parseFloat(inputs.ki.value), kd = parseFloat(inputs.kd.value);
    outputs.kp.textContent = kp.toFixed(1);
    outputs.ki.textContent = ki.toFixed(1);
    outputs.kd.textContent = kd.toFixed(1);
    var result = simulate(kp, ki, kd);
    draw(result);
    simOvershoot.textContent = result.overshoot.toFixed(1) + "%";
    simSettling.textContent = result.settling === null ? "Not settled in 6 s" : result.settling.toFixed(2) + " s";
  }

  function clearPresets() {
    presets.forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
  }
  Object.keys(inputs).forEach(function (key) {
    inputs[key].addEventListener("input", function () { clearPresets(); refresh(); });
  });
  presets.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var values = { P: [2.5, 0, 0], PI: [2, 1, 0], PID: [3, 2, 0.6] }[btn.dataset.preset];
      if (!values) return;
      inputs.kp.value = values[0];
      inputs.ki.value = values[1];
      inputs.kd.value = values[2];
      clearPresets();
      btn.setAttribute("aria-pressed", "true");
      refresh();
    });
  });
  var metrics = document.querySelector(".metrics");
  if (metrics) metrics.setAttribute("aria-live", "polite");
  refresh();
})();
