/* 3D hero: an illustrative PCB built in code with Three.js.
   If the CDN, WebGL or anything else fails, the static SVG fallback
   already in the HTML stays visible and nothing else changes. */
(async function () {
  var canvas = document.getElementById("sceneCanvas");
  var fallback = document.querySelector(".scene-fallback");
  var host = document.querySelector(".hero-scene");
  if (!canvas || !host) return;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var THREE;
  try {
    THREE = await import("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js");
  } catch (err) {
    return; /* Fallback SVG remains. */
  }

  try {
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  } catch (err) {
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(40, 1.6, 0.1, 100);
  camera.position.set(0, 3.6, 6.4);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 1.8));
  var key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(4, 6, 5);
  scene.add(key);
  var rim = new THREE.DirectionalLight(0xe6a35c, 1.6);
  rim.position.set(-4, 2, -3);
  scene.add(rim);

  var board = new THREE.Group();
  scene.add(board);

  function box(w, h, d, color, x, y, z, rough) {
    var mesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: color, roughness: rough == null ? 0.55 : rough, metalness: 0.15 })
    );
    mesh.position.set(x, y, z);
    board.add(mesh);
    return mesh;
  }
  /* Board, solder-mask green. */
  box(4.8, 0.12, 3.6, 0x1c7a50, 0, 0, 0, 0.7);
  box(4.9, 0.04, 3.7, 0xb98a4a, 0, -0.08, 0, 0.8);

  /* Copper traces: thin strips on the board surface. */
  var traceMat = new THREE.MeshStandardMaterial({ color: 0xe6a35c, roughness: 0.35, metalness: 0.25 });
  function trace(w, d, x, z, rotY) {
    var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), traceMat);
    mesh.position.set(x, 0.075, z);
    mesh.rotation.y = rotY || 0;
    board.add(mesh);
  }
  trace(3.6, 0.09, 0, -1.2);
  trace(0.09, 2.6, -1.6, 0);
  trace(2.4, 0.09, 0.6, 0.7);
  trace(0.09, 1.6, 1.9, -0.3, 0.5);
  trace(3.0, 0.09, -0.4, 1.35);

  /* Pads: small copper cylinders at trace ends. */
  var padGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20);
  [[-1.8, -1.2], [1.8, -1.2], [-1.6, 1.2], [1.9, 0.7], [-1.9, 1.35], [1.1, 1.35]].forEach(function (p) {
    var pad = new THREE.Mesh(padGeo, traceMat);
    pad.position.set(p[0], 0.08, p[1]);
    board.add(pad);
  });

  /* Components (illustrative, not Tiger's boards). */
  box(1.5, 0.32, 1.0, 0x23282b, -0.7, 0.22, -0.55); /* main chip */
  box(0.9, 0.24, 0.7, 0x2c3236, 1.15, 0.18, 0.55);   /* second chip */
  box(0.55, 0.2, 0.3, 0x2a4d3a, -1.6, 0.16, 0.35);  /* resistor */
  box(0.55, 0.2, 0.3, 0x2a4d3a, -1.6, 0.16, -0.05); /* resistor */
  box(1.0, 0.22, 0.35, 0x8a5a24, 0.5, 0.17, -1.25);  /* connector */
  for (var i = 0; i < 4; i++) {
    var cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 0.34, 18),
      new THREE.MeshStandardMaterial({ color: 0xb8a06a, roughness: 0.35, metalness: 0.2 })
    );
    cap.position.set(1.6, 0.23, -1.05 + i * 0.28);
    board.add(cap);
  }

  var targetRot = { x: 0.3, y: -0.35 };
  var baseRot = { x: 0.3, y: -0.35 };

  function resize() {
    var rect = host.getBoundingClientRect();
    var w = Math.max(280, rect.width - 32);
    var h = Math.round(w * 0.68);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function render() {
    board.rotation.x += (targetRot.x - board.rotation.x) * 0.06;
    board.rotation.y += (targetRot.y - board.rotation.y) * 0.06;
    renderer.render(scene, camera);
  }

  function drawOnce() { /* Reduced motion: one static frame. */
    board.rotation.set(baseRot.x, baseRot.y, 0);
    render();
  }

  if (reduceMotion) {
    resize();
    if (fallback) fallback.setAttribute("hidden", "");
    canvas.hidden = false;
    drawOnce();
    return;
  }

  var visible = false, raf = 0;
  function loop() {
    raf = 0;
    if (!visible || document.hidden) return;
    render();
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); }
  function stop() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }

  if (fallback) fallback.setAttribute("hidden", "");
  canvas.hidden = false;
  resize();
  render(); /* First frame so the canvas is not blank before the loop. */

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      visible ? start() : stop();
    }, { threshold: 0.05 }).observe(host);
  } else {
    visible = true;
    start();
  }
  document.addEventListener("visibilitychange", function () { document.hidden ? stop() : start(); });

  host.addEventListener("pointermove", function (event) {
    var rect = host.getBoundingClientRect();
    var nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    var ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    targetRot.y = baseRot.y + nx * 0.35;
    targetRot.x = baseRot.x + ny * 0.2;
  });
  host.addEventListener("pointerleave", function () { targetRot = { x: baseRot.x, y: baseRot.y }; });

  var scrollTicking = false;
  window.addEventListener("scroll", function () {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () {
      scrollTicking = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      targetRot.y = baseRot.y + progress * 0.45;
    });
  }, { passive: true });

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(host);
  window.addEventListener("resize", resize);
})();
