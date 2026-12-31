// Tia Miris — Layer 0: oceano contínuo em three.js (DESIGN-2, storyboard §1–§5).
// Gerado para /assets/js/ocean.js com `npm run build` (esbuild, só o que é usado do three).
//
// - Fundo + FogExp2 interpolam #1AB6E8 → #072235 conforme o scroll (0m → 45m).
// - Câmera desce no Y (0 → -72) com suavização equivalente a scrub ~1.2s e balanço ±0.15.
// - Bolhas (InstancedMesh 180/60), cardumes (InstancedMesh) e partículas bioluminescentes
//   ficam SEMPRE em loop desde t=0, independentes do scroll. Sem feixes/raios de luz:
//   só uma luz difusa suave na superfície.
// - DPR ≤ 1.5, sem antialias < 768px, 5 draw calls, pausa com document.hidden.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  FogExp2,
  InstancedMesh,
  MeshBasicMaterial,
  Mesh,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  Shape,
  ShapeGeometry,
  ShaderMaterial,
  SphereGeometry,
  WebGLRenderer
} from "three";

const DEPTH_Y = -72;
const STOPS = [
  [0.0, "#1AB6E8"], [0.1, "#0099D6"], [0.2, "#0082BA"], [0.32, "#006B9E"], [0.42, "#065B88"],
  [0.52, "#084E75"], [0.62, "#094568"], [0.72, "#0B3E5C"], [0.82, "#0B3954"], [0.91, "#082D44"], [1.0, "#072235"]
].map(([p, c]) => [p, new Color(c)]);

function depthColor(p, out) {
  for (let i = 1; i < STOPS.length; i++) {
    if (p <= STOPS[i][0]) {
      const [p0, c0] = STOPS[i - 1];
      const [p1, c1] = STOPS[i];
      return out.copy(c0).lerp(c1, (p - p0) / (p1 - p0));
    }
  }
  return out.copy(STOPS[STOPS.length - 1][1]);
}

function scrollProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function rand(a, b) { return a + Math.random() * (b - a); }

function fishGeometry() {
  // Silhueta simples de peixe virada para +x (corpo + cauda).
  const s = new Shape();
  s.moveTo(0.5, 0);
  s.quadraticCurveTo(0.2, 0.22, -0.2, 0.08);
  s.lineTo(-0.5, 0.2);
  s.lineTo(-0.42, 0);
  s.lineTo(-0.5, -0.2);
  s.lineTo(-0.2, -0.08);
  s.quadraticCurveTo(0.2, -0.22, 0.5, 0);
  return new ShapeGeometry(s);
}

export function startOcean(canvas) {
  const mobile = window.innerWidth < 768;
  const renderer = new WebGLRenderer({ canvas, antialias: !mobile, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight, false);

  const scene = new Scene();
  const bg = depthColor(scrollProgress(), new Color());
  scene.background = bg;
  scene.fog = new FogExp2(bg.getHex(), 0.022);

  const camera = new PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, DEPTH_Y * scrollProgress(), 30);

  const halfW = () => Math.tan((camera.fov * Math.PI) / 360) * 30 * camera.aspect;

  // --- Luz difusa da superfície (sem raios): brilho suave no topo, some ao descer.
  const surface = new Mesh(
    new PlaneGeometry(160, 26),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader:
        "uniform float uTime; varying vec2 vUv;" +
        "void main(){ float v = smoothstep(0.0, 1.0, vUv.y);" +
        " float ripple = 0.5 + 0.5 * sin(vUv.x * 18.0 + uTime * 0.6) * sin(vUv.x * 7.0 - uTime * 0.4);" +
        " float a = v * v * (0.22 + 0.06 * ripple);" +
        " gl_FragColor = vec4(vec3(0.85, 0.96, 1.0) * a, a); }"
    })
  );
  surface.position.set(0, 6, -12);
  scene.add(surface);

  // --- Bolhas: InstancedMesh com brilho de borda (fresnel), subindo em loop.
  const BUBBLES = mobile ? 60 : 180;
  const TOP = 16, BOTTOM = DEPTH_Y - 20;
  const bubbleMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      "varying vec3 vN; varying vec3 vV;" +
      "void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.0);" +
      " vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz);" +
      " gl_Position = projectionMatrix * mv; }",
    fragmentShader:
      "varying vec3 vN; varying vec3 vV;" +
      "void main(){ float rim = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0);" +
      " float hi = smoothstep(0.82, 0.98, dot(normalize(vN), normalize(vec3(-0.4,0.6,0.7))));" +
      " float a = 0.06 + 0.75 * pow(rim, 2.4) + 0.7 * hi;" +
      " gl_FragColor = vec4(mix(vec3(0.88,0.97,1.0), vec3(1.0), hi), a); }"
  });
  const bubbles = new InstancedMesh(new SphereGeometry(1, 14, 10), bubbleMat, BUBBLES);
  bubbles.instanceMatrix.setUsage(DynamicDrawUsage);
  bubbles.frustumCulled = false;
  scene.add(bubbles);
  const bData = [];
  for (let i = 0; i < BUBBLES; i++) {
    const r = Math.pow(Math.random(), 2.2) * 0.38 + 0.06;
    bData.push({ x: rand(-1, 1), y: rand(BOTTOM, TOP), z: rand(-18, 8), r, speed: 1.4 + r * 5, phase: rand(0, 6.28), drift: rand(0.2, 0.6) });
  }

  // --- Cardumes: distante (0.25x, opacidade 0.30) e intermediário (0.45x, 0.55).
  const fishGeo = fishGeometry();
  const makeSchool = (count, opacity, color) => {
    const m = new InstancedMesh(fishGeo, new MeshBasicMaterial({ color, transparent: true, opacity, side: DoubleSide, depthWrite: false }), count);
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    m.frustumCulled = false;
    scene.add(m);
    return m;
  };
  const schools = [
    // dir: 1 = esquerda→direita; follow: quanto acompanha a câmera (1 - parallax)
    { mesh: makeSchool(36, 0.3, 0xcfeefa), baseOpacity: 0.3, groups: 3, per: 12, z: -26, dir: 1, period: 9, follow: 0.75, band: [0, 0.68], scale: 0.9 },
    { mesh: makeSchool(14, 0.55, 0xe6f7ff), baseOpacity: 0.55, groups: 1, per: 14, z: -10, dir: -1, period: 9.2, follow: 0.55, band: [0.08, 0.4], scale: 0.75 }
  ];
  schools.forEach((s) => {
    s.fish = [];
    for (let g = 0; g < s.groups; g++) {
      const gy = rand(-6, 7), offset = rand(0, 1);
      for (let k = 0; k < s.per; k++) {
        s.fish.push({ g, gy, offset, dx: rand(-3.2, 3.2), dy: rand(-1.1, 1.1), dz: rand(-1.5, 1.5), ph: rand(0, 6.28), sc: rand(0.75, 1.15) });
      }
    }
  });

  // --- Partículas bioluminescentes (#14C6B8 e #FFB800) abaixo de ~25m.
  const PARTS = mobile ? 110 : 240;
  const pos = new Float32Array(PARTS * 3), col = new Float32Array(PARTS * 3), seed = new Float32Array(PARTS);
  const turq = new Color("#14C6B8"), sun = new Color("#FFB800");
  for (let i = 0; i < PARTS; i++) {
    pos[i * 3] = rand(-34, 34);
    pos[i * 3 + 1] = rand(DEPTH_Y - 16, DEPTH_Y * 0.52);
    pos[i * 3 + 2] = rand(-20, 6);
    const c = Math.random() < 0.6 ? turq : sun;
    col.set([c.r, c.g, c.b], i * 3);
    seed[i] = Math.random();
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute("position", new BufferAttribute(pos, 3));
  pGeo.setAttribute("aColor", new BufferAttribute(col, 3));
  pGeo.setAttribute("seed", new BufferAttribute(seed, 1));
  const particles = new Points(
    pGeo,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uScale: { value: renderer.getPixelRatio() } },
      vertexShader:
        "attribute vec3 aColor; attribute float seed; uniform float uTime; uniform float uScale; varying vec3 vC; varying float vA;" +
        "void main(){ float sp = 2.8 + seed * 2.7; float ph = seed * 6.2831 + uTime * 6.2831 / sp;" +
        " vec3 p = position + vec3(sin(ph * 0.5) * 0.45, sin(ph) * 0.9, 0.0);" +
        " vec4 mv = modelViewMatrix * vec4(p, 1.0);" +
        " vA = 0.15 + 0.85 * (0.5 + 0.5 * sin(ph)); vC = aColor;" +
        " gl_PointSize = (1.6 + seed * 2.4) * uScale * (60.0 / -mv.z); gl_Position = projectionMatrix * mv; }",
      fragmentShader:
        "varying vec3 vC; varying float vA;" +
        "void main(){ float d = length(gl_PointCoord - 0.5); float a = (1.0 - smoothstep(0.0, 0.5, d)) * vA; gl_FragColor = vec4(vC * a, a); }"
    })
  );
  particles.frustumCulled = false;
  scene.add(particles);

  // --- Loop
  const dummy = new Object3D();
  let camY = camera.position.y;
  let last = performance.now();
  let t = 0;
  let raf = 0;
  let first = true;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    const p = scrollProgress();
    camY += (DEPTH_Y * p - camY) * (1 - Math.exp(-dt / 0.4));
    camera.position.y = camY + Math.sin(t * 0.6) * 0.15;
    const sp = Math.min(1, Math.max(0, camY / DEPTH_Y));
    depthColor(sp, bg);
    scene.fog.color.copy(bg);

    surface.material.uniforms.uTime.value = t;
    particles.material.uniforms.uTime.value = t;

    const hw = halfW() + 4;
    for (let i = 0; i < BUBBLES; i++) {
      const b = bData[i];
      b.y += b.speed * dt;
      if (b.y > TOP) { b.y = BOTTOM; b.x = rand(-1, 1); }
      dummy.position.set(b.x * hw + Math.sin(t * b.drift + b.phase) * 0.5, b.y, b.z);
      dummy.scale.setScalar(b.r);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bubbles.setMatrixAt(i, dummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;

    for (const s of schools) {
      const fade = sp < s.band[0] ? 0 : sp > s.band[1] ? Math.max(0, 1 - (sp - s.band[1]) * 8) : Math.min(1, (sp - s.band[0]) * 10 + (s.band[0] === 0 ? 1 : 0));
      s.mesh.material.opacity = s.baseOpacity * fade;
      s.mesh.visible = fade > 0.01;
      if (!s.mesh.visible) continue;
      const span = hw * 2.6;
      for (let i = 0; i < s.fish.length; i++) {
        const f = s.fish[i];
        const u = ((t / s.period + f.offset + f.g * 0.37) % 1 + 1) % 1;
        const x = s.dir * (u * span - span / 2) + f.dx;
        const y = camY * s.follow + f.gy + f.dy + Math.sin(t * 1.4 + f.ph + u * 6.28) * 0.6;
        dummy.position.set(x, y, s.z + f.dz);
        dummy.rotation.set(0, 0, Math.sin(t * 3 + f.ph) * 0.08);
        dummy.scale.set(s.dir * s.scale * f.sc, s.scale * f.sc * (1 + Math.sin(t * 8 + f.ph) * 0.04), 1);
        dummy.updateMatrix();
        s.mesh.setMatrixAt(i, dummy.matrix);
      }
      s.mesh.instanceMatrix.needsUpdate = true;
    }

    renderer.render(scene, camera);
    if (first) { first = false; canvas.classList.add("is-live"); }
    raf = requestAnimationFrame(frame);
  }

  // stopped = desligado de vez (movimento reduzido ligado durante o uso): nada
  // volta a desenhar, nem ao retornar de uma aba oculta.
  let stopped = false;
  function play() { if (!stopped && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function pause() { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  const onVisibility = () => (document.hidden ? pause() : play());
  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  };
  function stop() {
    stopped = true;
    pause();
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", pause);
    window.removeEventListener("pageshow", play);
    window.removeEventListener("resize", onResize);
    canvas.classList.remove("is-live");
    renderer.dispose();
  }

  // O canvas é fixo (sempre na viewport): "fora da tela" é aba oculta, janela
  // minimizada ou página saindo para o bfcache.
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", pause);
  window.addEventListener("pageshow", play);
  window.addEventListener("resize", onResize, { passive: true });

  play();
  return { pause, play, stop };
}
