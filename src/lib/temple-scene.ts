// 3D ink-wash temple. A Hindu temple sits in the top corner with a fire
// shader at its heart. Orange sparks rise on the wind and drift across
// the whole page background, staying visible in the gaps between sections.
import * as THREE from 'three';

type Placement = { size: number; right: number; top: number };

function readPlacement(): Placement {
  const cs = getComputedStyle(document.documentElement);
  const num = (name: string, fallback: number) => {
    const v = parseFloat(cs.getPropertyValue(name));
    return Number.isFinite(v) ? v : fallback;
  };
  return { size: num('--temple-size', 116), right: num('--temple-right', 16), top: num('--temple-top', 20) };
}

const fireVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fireFrag = /* glsl */ `
  precision mediump float;
  uniform float uTime;
  uniform vec3 uHot;
  uniform vec3 uMid;
  uniform vec3 uCool;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i), b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.0; a *= 0.5; }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float t = uTime * 0.55;
    vec2 q = vec2(uv.x * 2.6, uv.y * 5.0 + t);
    float n = fbm(q + vec2(0.0, -t * 1.4));
    float lift = fbm(vec2(uv.x * 3.0, t * 0.8));
    // taper that lets the flame reach high (overlaps the temple), thinning as it rises
    float taper = max(0.0, 1.25 - uv.y * 1.05);
    float flame = n * taper + lift * 0.18 * (1.0 - uv.y);
    flame = max(0.0, flame);
    // edge narrows toward the tip so it reads as a flame, not a block
    float edge = smoothstep(0.0, 0.35, 1.0 - abs(uv.x - 0.5) * 2.0 * (0.6 + 0.8 * uv.y));
    flame *= edge;
    vec3 col = mix(uCool, uMid, smoothstep(0.18, 0.5, flame));
    col = mix(col, uHot, smoothstep(0.5, 0.85, flame));
    col = mix(col, vec3(1.0, 0.6, 0.2), smoothstep(0.82, 1.05, flame));
    float alpha = smoothstep(0.02, 0.12, flame) * smoothstep(1.05, 0.2, uv.y);
    alpha = clamp(alpha * 1.9, 0.0, 1.0);
    // solid hot core near the base — tapers to a point, flickers with time
    float coreMask = smoothstep(0.7, 0.0, uv.y) * smoothstep(0.5, 0.0, abs(uv.x - 0.5) * 2.0 * (0.5 + 0.9 * uv.y));
    float flick = 0.7 + 0.3 * sin(t * 9.0 + uv.x * 8.0);
    float coreA = coreMask * flick * 0.92;
    alpha = max(alpha, coreA);
    col = mix(col, vec3(1.0, 0.52, 0.14), coreMask * 0.7);
    gl_FragColor = vec4(col, alpha);
  }
`;

const sparkVert = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  varying float vLife;
  void main() {
    vLife = aLife;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize;
    gl_Position = projectionMatrix * mv;
  }
`;

const sparkFrag = /* glsl */ `
  precision mediump float;
  uniform vec3 uColor;
  varying float vLife;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float core = smoothstep(0.45, 0.0, d);
    float glow = smoothstep(0.5, 0.12, d);
    // white-hot center fading to orange ember
    vec3 col = mix(uColor, vec3(1.0, 0.96, 0.86), core * core);
    float a = (core + glow * 0.7) * clamp(vLife, 0.0, 1.0);
    gl_FragColor = vec4(col, a);
  }
`;

const MAX = 180;
type P = {
  x: number; y: number; vx: number; vy: number;
  life: number; age: number; size: number; intensity: number; // 0..1
  scatter: number; // per-ember random angle offset so they don't all drift the same way
  turb: number;    // per-ember turbulence phase
};

export function mountTemple(canvas: HTMLCanvasElement): () => void {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.set(0, 0, 100);

  scene.add(new THREE.AmbientLight(0xb0b0c0, 0.95));
  const key = new THREE.DirectionalLight(0xeaf0fa, 1.15);
  key.position.set(-55, 75, 95);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x4a5a78, 0.5);
  fill.position.set(60, 25, 45);
  scene.add(fill);
  const glow = new THREE.PointLight(0xff8a3d, 1.4, 200, 2);
  scene.add(glow);

  // --- Temple: a North-Indian rekha-deul shikhara revolved from a curved
  // profile, sitting on a stepped square mandapa with a dark garbhagriha
  // doorway. Warm sandstone so the fire light reads on its surfaces. ---
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb0906c, roughness: 0.82, metalness: 0, flatShading: true });
  const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x7a5d44, roughness: 0.95, metalness: 0, flatShading: true });
  const stoneLightMat = new THREE.MeshStandardMaterial({ color: 0xd0b58a, roughness: 0.8, metalness: 0, flatShading: true });
  // warm shadowed doorway, not a black box — reads as a dark recess
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 1, metalness: 0 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xff9a4a, roughness: 0.35, metalness: 0.4, emissive: 0xff6a22, emissiveIntensity: 0.8 });

  const temple = new THREE.Group();
  // rekha-deul shikhara: a SQUARE-section tower following a smooth rekha
  // curve (slight outward lower curve, then curving in to the point). A
  // straight taper reads as a minaret; a curved square tower reads as Hindu.
  // Built from stacked 4-sided frustums sampled along the curve so there
  // are no horizontal gaps; surface moulding bands suggest the bhumis.
  const shHeight = 78;
  const rekhaR = (u: number) => Math.max(1.5, 23 * Math.pow(1 - u, 0.4) + 1.2 * Math.sin(Math.PI * u) * (1 - u));
  const segs = 6;
  const shSegs: THREE.Mesh[] = [];
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs, u1 = (i + 1) / segs;
    const r0 = Math.max(1.5, rekhaR(u0)), r1 = Math.max(1.5, rekhaR(u1));
    const h = (u1 - u0) * shHeight;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 4), stoneMat);
    seg.rotation.y = Math.PI / 4; // square faces front/back/left/right
    seg.position.set(0, -25 + (u0 + u1) / 2 * shHeight, 0);
    shSegs.push(seg);
  }
  // thin moulding bands (bhumis) at a few levels
  const bandHeights = [0.25, 0.5, 0.72];
  const bands: THREE.Mesh[] = bandHeights.map((f) => {
    const r = Math.max(1.5, rekhaR(f));
    const band = new THREE.Mesh(new THREE.BoxGeometry(r * 2 + 2, 1.4, r * 2 + 2), stoneLightMat);
    band.rotation.y = Math.PI / 4;
    band.position.set(0, -25 + f * shHeight, 0);
    return band;
  });
  // garbhagriha doorway + vertical niche recesses on the front face, so the
  // shikhara body reads as an ornate Hindu tower, not a plain block
  const door = new THREE.Mesh(new THREE.BoxGeometry(8, 13, 2), darkMat);
  door.position.set(0, -18, 16.6);
  // two thin vertical recess lines flanking the doorway (subsidiary niches)
  const niches: THREE.Mesh[] = [];
  for (const dx of [-7, 7]) {
    const n = new THREE.Mesh(new THREE.BoxGeometry(1.4, 30, 1.2), stoneDarkMat);
    n.position.set(dx, 6, 14);
    niches.push(n);
  }
  // a small central window/niche higher up
  const nicheWin = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 1.2), darkMat);
  nicheWin.position.set(0, 18, 12);
  const amalaka = new THREE.Mesh(new THREE.TorusGeometry(7, 1.6, 8, 12), stoneLightMat);
  amalaka.position.set(0, 53, 0);
  amalaka.rotation.x = Math.PI / 2;
  const kalasha = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 14), goldMat);
  kalasha.position.set(0, 58.5, 0);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 7, 8), goldMat);
  spire.position.set(0, 63.5, 0);
  // dhvaja — a thin flagpole + small orange flag, the unmistakable Hindu
  // temple marker, sitting above the kalasha
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 12, 6), goldMat);
  flagPole.position.set(0, 70, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(6, 4), goldMat);
  flag.position.set(3, 72, 0.2);

  // stepped square mandapa base (adhisthana) with three tiers; the top tier
  // is wider than the shikhara base so the tower sits on a visible ledge
  const baseTiers = [
    new THREE.Mesh(new THREE.BoxGeometry(64, 6, 44), stoneDarkMat),
    new THREE.Mesh(new THREE.BoxGeometry(56, 6, 40), stoneMat),
    new THREE.Mesh(new THREE.BoxGeometry(52, 9, 36), stoneMat),
  ];
  baseTiers[0].position.set(0, -42, 0);
  baseTiers[1].position.set(0, -36, 0);
  baseTiers[2].position.set(0, -28, 0);

  temple.add(...shSegs, ...bands, amalaka, kalasha, spire, flagPole, flag, ...baseTiers, door, ...niches, nicheWin);
  scene.add(temple);

  // --- Hawan kund: a square brick fire-pit sitting in front of the temple
  // (lower on screen). Fire rises from its open top; embers spawn across
  // the whole opening, not a single point. ---
  const kund = new THREE.Group();
  const kundBrick = new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 1, metalness: 0, flatShading: true });
  const kundRimMat = new THREE.MeshStandardMaterial({ color: 0xd0b080, roughness: 0.8, metalness: 0, flatShading: true });
  const kundInnerMat = new THREE.MeshStandardMaterial({ color: 0x140d08, roughness: 1, metalness: 0 });
  const kundW = 36, kundH = 11, wallT = 8;
  const walls = [
    new THREE.Mesh(new THREE.BoxGeometry(kundW, kundH, wallT), kundBrick),
    new THREE.Mesh(new THREE.BoxGeometry(kundW, kundH, wallT), kundBrick),
    new THREE.Mesh(new THREE.BoxGeometry(wallT, kundH, kundW), kundBrick),
    new THREE.Mesh(new THREE.BoxGeometry(wallT, kundH, kundW), kundBrick),
  ];
  walls[0].position.set(0, 0, kundW / 2 - wallT / 2);
  walls[1].position.set(0, 0, -kundW / 2 + wallT / 2);
  walls[2].position.set(kundW / 2 - wallT / 2, 0, 0);
  walls[3].position.set(-kundW / 2 + wallT / 2, 0, 0);
  // dark interior faces so the pit opening reads as a recessed hole, not a flat box
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x100a06, roughness: 1, metalness: 0 });
  const innerWalls = [
    new THREE.Mesh(new THREE.BoxGeometry(kundW - wallT * 2 + 0.4, kundH - 1.5, 0.6), innerMat),
    new THREE.Mesh(new THREE.BoxGeometry(kundW - wallT * 2 + 0.4, kundH - 1.5, 0.6), innerMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.6, kundH - 1.5, kundW - wallT * 2 + 0.4), innerMat),
    new THREE.Mesh(new THREE.BoxGeometry(0.6, kundH - 1.5, kundW - wallT * 2 + 0.4), innerMat),
  ];
  innerWalls[0].position.set(0, 0, kundW / 2 - wallT + 0.3);
  innerWalls[1].position.set(0, 0, -(kundW / 2 - wallT + 0.3));
  innerWalls[2].position.set(kundW / 2 - wallT + 0.3, 0, 0);
  innerWalls[3].position.set(-(kundW / 2 - wallT + 0.3), 0, 0);
  // top rim lip (lighter stone frame around the opening) — a clear 3D ledge
  const rimH = 3, rimOver = 5;
  const rim = [
    new THREE.Mesh(new THREE.BoxGeometry(kundW + rimOver, rimH, wallT + 2), kundRimMat),
    new THREE.Mesh(new THREE.BoxGeometry(kundW + rimOver, rimH, wallT + 2), kundRimMat),
    new THREE.Mesh(new THREE.BoxGeometry(wallT + 2, rimH, kundW + rimOver), kundRimMat),
    new THREE.Mesh(new THREE.BoxGeometry(wallT + 2, rimH, kundW + rimOver), kundRimMat),
  ];
  rim[0].position.set(0, kundH / 2, kundW / 2 - wallT / 2);
  rim[1].position.set(0, kundH / 2, -kundW / 2 + wallT / 2);
  rim[2].position.set(kundW / 2 - wallT / 2, kundH / 2, 0);
  rim[3].position.set(-kundW / 2 + wallT / 2, kundH / 2, 0);
  // dark inner pit floor
  const pitFloor = new THREE.Mesh(new THREE.BoxGeometry(kundW - wallT * 2, 1.5, kundW - wallT * 2), kundInnerMat);
  pitFloor.position.set(0, -kundH / 2 + 0.5, 0);
  kund.add(...walls, ...innerWalls, ...rim, pitFloor);
  scene.add(kund);

  const fireMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uHot: { value: new THREE.Color('#ff8a2a') },
      uMid: { value: new THREE.Color('#ff8a3d') },
      uCool: { value: new THREE.Color('#7a1f06') },
    },
    vertexShader: fireVert,
    fragmentShader: fireFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(20, 28), fireMat);
  fire.position.set(0, 0, 2);
  scene.add(fire);

  // Sparks
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  sparkGeo.setAttribute('aLife', new THREE.BufferAttribute(new Float32Array(MAX), 1));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(MAX), 1));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#ff8a3d') } },
    vertexShader: sparkVert,
    fragmentShader: sparkFrag,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(sparkGeo, sparkMat);
  scene.add(points);
  const particles: P[] = Array.from({ length: MAX }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 1, age: 1, size: 0, intensity: 0, scatter: 0, turb: 0 }));
  let cursor = 0;
  const wind = { x: 0, y: 0, gust: 0, burstCool: 0 };
  let originX = 0;
  let originY = 0;
  let spawnW = 26;

  // embers are born across the whole kund opening (not a single point),
  // in intensity-driven bursts. A strong ember is hotter: it rises higher,
  // lives longer and is carried farther before it cools and settles.
  const spawn = (n: number) => {
    for (let i = 0; i < n; i++) {
      const p = particles[cursor % MAX];
      cursor++;
      p.x = originX + (Math.random() - 0.5) * spawnW;
      p.y = originY + (Math.random() - 0.5) * 4;
      const intensity = 0.35 + Math.pow(Math.random(), 1.6) * 0.65; // mostly dim, a few hot
      p.intensity = intensity;
      // each ember gets its own random drift angle + turbulence phase so
      // gusts scatter them in different directions, not all the same way
      p.scatter = (Math.random() - 0.5) * 2.8; // per-ember spread around the prevailing breeze (±80°)
      p.turb = Math.random() * 100;
      // hot embers rise faster and live longer; scatter scales with heat
      const rise = 10 + intensity * 18; // gentle initial rise (fire flicker), not a rocket
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = rise; // upward (world +y = up on screen)
      p.life = 24 + intensity * 30; // long-lived so embers cross the whole page before fading
      p.age = 0;
      p.size = 3 + intensity * 4.5;
    }
  };

  const place = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.left = -w / 2;
    camera.right = w / 2;
    camera.top = h / 2;
    camera.bottom = -h / 2;
    camera.updateProjectionMatrix();
    const pl = readPlacement();
    const scale = pl.size / 116;
    const cx = w - pl.right - pl.size * 0.5 - 4;
    // anchor: temple spire near the top of the corner; the hawan kund sits
    // OUTSIDE the temple, just below its doorstep and forward in z so the
    // fire rises in front of the structure, never hidden behind it.
    const spireScreenY = pl.top + 2;
    const spireWorldY = h / 2 - spireScreenY;
    // ground plane sits at the temple's base; the kund rests ON the same ground,
    // a little forward (higher z) where the floor has receded slightly lower.
    const groundY = spireWorldY - 112 * scale; // temple base bottom = ground level at the temple
    const kundWorldY = groundY - 48 * scale; // kund sits forward on the receding ground, well clear of the temple
    originX = cx - w / 2;
    originY = kundWorldY + 6 * scale; // embers spawn at the pit opening, just above the rim
    spawnW = 26 * scale;
    // temple local top (spire+flag) is y≈70; position so it meets spireWorldY,
    // and push the temple back in z so the kund/fire render in front.
    temple.scale.setScalar(scale);
    temple.position.set(originX, spireWorldY - 70 * scale, -10);
    temple.rotation.y = -0.32; // slight angle so two faces read as 3D
    kund.scale.setScalar(scale);
    kund.position.set(originX, kundWorldY, 60);
    kund.rotation.y = -0.45; // steeper angle so two walls + the pit opening read as 3D
    fire.scale.setScalar(scale);
    fire.position.set(originX, kundWorldY + 11 * scale, 60 + 17 * scale); // short flame base at pit floor, in front of the kund
    glow.position.set(originX, kundWorldY + 6 * scale, 60 + 20 * scale);
  };
  place();
  window.addEventListener('resize', place);

  let raf = 0;
  let simTime = 0;
  const clock = new THREE.Clock();
  const posArr = sparkGeo.attributes.position.array as Float32Array;
  const lifeArr = sparkGeo.attributes.aLife.array as Float32Array;
  const sizeArr = sparkGeo.attributes.aSize.array as Float32Array;

  const frame = () => {
    raf = 0;
    // Hidden tabs throttle rAF but still wake the GPU. Stop until we're shown.
    if (document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.04);
    // Own clock so a gap while hidden doesn't jump the wind phase or the flame.
    simTime += dt;
    const t = simTime;
    fireMat.uniforms.uTime.value = t;
    if (!reduce) {
      // embers are carried by a gusty breeze whose prevailing direction is
      // left+down (across the page from the top-right kund), slowly shifting,
      // with a per-ember scatter so they spread — not a single thin stream.
      const gust = 0.5 + 0.5 * Math.sin(t * 0.07);
      const prevail = Math.PI + 0.35 + Math.sin(t * 0.05) * 0.5 + Math.sin(t * 0.13) * 0.25; // left + down, drifting
      const windSpeed = (85 + Math.sin(t * 0.11) * 40) * (0.55 + gust); // strong — sweeps embers across the page
      wind.gust = gust;
      wind.burstCool -= dt;
      if (wind.burstCool <= 0 && gust > 0.62) {
        // a burst: count scales with gust strength, then a cooldown
        spawn(5 + Math.round(gust * 7));
        wind.burstCool = 0.45 + Math.random() * 0.6;
      } else if (wind.burstCool <= 0 && Math.random() < 0.16) {
        // low idle sparkle so the fire never looks dead
        spawn(1);
        wind.burstCool = 0.25;
      }
      for (let i = 0; i < MAX; i++) {
        const p = particles[i];
        p.age += dt / p.life;
        if (p.age >= 1) {
          lifeArr[i] = 0;
          sizeArr[i] = 0;
          continue;
        }
        // brief hot flicker upward, then the breeze carries the ember off
        // across the page in a direction that varies per ember + over time.
        const hotFrac = 0.05 + p.intensity * 0.05;
        const heat = p.age < hotFrac ? 1 - p.age / hotFrac : 0;
        const buoy = heat * (8 + p.intensity * 12); // gentle upward flicker
        const dir = prevail + p.scatter + Math.sin(t * 1.1 + p.turb) * 0.22;
        const wx = Math.cos(dir) * windSpeed;
        const wy = Math.sin(dir) * windSpeed * 0.7 - 8 * (0.5 + gust); // settle bias
        const windPull = (1 - heat) * 1.1 + 0.3;
        p.vx += (wx - p.vx) * Math.min(1, dt * 0.8 * windPull);
        p.vy += ((wy - buoy) - p.vy) * Math.min(1, dt * 0.8 * windPull);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        posArr[i * 3] = p.x;
        posArr[i * 3 + 1] = p.y;
        posArr[i * 3 + 2] = 40; // in front of the kund + fire so embers are never occluded
        // embers glow bright while hot, dim as they cool; never vanish early
        const fade = p.age < 0.06 ? p.age / 0.06 : 1 - Math.pow((p.age - 0.06) / 0.94, 1.8);
        lifeArr[i] = Math.max(0, fade) * (0.55 + p.intensity * 0.45);
        sizeArr[i] = p.size;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.aLife.needsUpdate = true;
      sparkGeo.attributes.aSize.needsUpdate = true;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };

  const resume = () => {
    if (document.hidden || raf) return;
    clock.getDelta();
    raf = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  clock.getDelta();
  if (!document.hidden) raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('pageshow', resume);
    window.removeEventListener('resize', place);
    renderer.dispose();
    fireMat.dispose();
    sparkMat.dispose();
    sparkGeo.dispose();
    [stoneMat, stoneDarkMat, stoneLightMat, darkMat, goldMat, kundBrick, kundRimMat, kundInnerMat].forEach((m) => m.dispose());
    [temple, kund].forEach((g) =>
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      })
    );
  };
}
