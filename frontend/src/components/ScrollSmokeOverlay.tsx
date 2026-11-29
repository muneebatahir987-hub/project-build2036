import React, { useEffect, useRef } from 'react';

interface ScrollSmokeOverlayProps {
  tone?: 'dark-backdrop' | 'light-backdrop';
  showAmbientBank?: boolean;
  /** 0..1 overall opacity/strength multiplier (e.g., 1.0 on landing, 0.24 on inner pages) */
  intensity?: number;
}

interface TrailNode {
  x: number; // normalized 0..1
  y: number; // normalized 0..1 (0 = bottom, 1 = top in WebGL)
  vx: number;
  vy: number;
  radius: number;
  grow: number;
  strength: number;
  life: number;
  maxLife: number;
  curlPhase: number;
}

interface ClearZone {
  x: number;
  y: number;
  radius: number;
  grow: number;
  strength: number;
  life: number;
  maxLife: number;
}

const MAX_NODES = 24;
const MAX_CLEARS = 14;

const VERTEX_SHADER = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

/**
 * Full-resolution GPU Domain-Warped 5-Octave FBM Photographic Smoke Shader:
 * - Renders rolling cinematic smoke banks on the Welcome Splash & gentle scroll mist on inner pages.
 * - Hovering & clicking dynamically parts and clears smoke around the cursor/click with organic curled edges.
 */
const FRAGMENT_SHADER = `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uResolution;
  uniform float uTime;
  uniform float uIsDark;
  uniform float uIntensity;
  uniform float uAmbientBank;
  uniform float uScrollSurge;
  uniform float uScrollDir;
  uniform float uGlobalClear;
  uniform vec4 uHover; // xy = cursor pos (0..1), z = radius, w = clear strength (0..1)
  uniform int uNodeCount;
  uniform vec4 uNodePos[${MAX_NODES}];   // xy = pos (0..1), z = radius, w = strength
  uniform vec4 uNodeVel[${MAX_NODES}];   // xy = velocity dir, z = age (0..1), w = curlPhase
  uniform int uClearCount;
  uniform vec4 uClearZones[${MAX_CLEARS}]; // xy = pos (0..1), z = radius, w = strength (0..1)

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Rotated 5-octave FBM eliminates grid artifacts for silky photographic smoke
  const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = ROT * p * 2.04 + vec2(11.3, 7.1);
      a *= 0.50;
    }
    return v;
  }

  void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 uv = vUv;

    // Gently push smoke coordinates outward around cursor & click clearing zones
    vec2 pushOffset = vec2(0.0);
    float clearMask = 0.0;

    if (uHover.w > 0.005) {
      vec2 hd = uv - uHover.xy;
      hd.x *= aspect;
      float hDist = length(hd);
      float hRad = max(uHover.z, 0.001);
      float hFalloff = exp(-(hDist * hDist) / (hRad * hRad * 0.68));
      clearMask = max(clearMask, hFalloff * uHover.w);
      if (hDist > 0.0005) {
        pushOffset -= (hd / hDist) * hFalloff * 0.055 * uHover.w;
      }
    }

    for (int i = 0; i < ${MAX_CLEARS}; i++) {
      if (i >= uClearCount) break;
      vec4 cz = uClearZones[i];
      if (cz.w <= 0.005) continue;
      vec2 cd = uv - cz.xy;
      cd.x *= aspect;
      float cDist = length(cd);
      float cRad = max(cz.z, 0.001);
      float cFalloff = exp(-(cDist * cDist) / (cRad * cRad * 0.72));
      clearMask = max(clearMask, cFalloff * cz.w);
      if (cDist > 0.0005) {
        pushOffset -= (cd / cDist) * cFalloff * 0.07 * cz.w;
      }
    }

    vec2 p = vec2(uv.x * aspect, uv.y) + pushOffset;

    // Double domain-warped FBM: produces authentic swirling photographic smoke tendrils
    vec2 flow = vec2(uTime * 0.075, -uTime * 0.11);
    vec2 q = vec2(
      fbm(p * 2.3 + flow),
      fbm(p * 2.3 + vec2(5.2, 1.3) + flow * 0.85)
    );
    vec2 r = vec2(
      fbm(p * 2.4 + 2.5 * q + vec2(1.7, 9.2) + vec2(-uTime * 0.09, -uTime * 0.14)),
      fbm(p * 2.4 + 2.5 * q + vec2(8.3, 2.8) + vec2(uTime * 0.07, -uTime * 0.12))
    );
    float f = fbm(p * 2.6 + 2.35 * r);
    // Fine high-frequency wispy filament detail
    float detail = fbm(p * 5.8 + 1.8 * r - vec2(0.0, uTime * 0.22));
    float smokeTex = clamp(f * 0.72 + detail * 0.42, 0.0, 1.0);
    float filaments = smoothstep(0.24, 0.88, smokeTex);

    // 1. Cinematic Rolling Smoke Bank (Welcome Splash)
    float bankMask = 0.0;
    if (uAmbientBank > 0.005) {
      float bottomRise = smoothstep(0.86, 0.02, uv.y + (q.y - 0.5) * 0.38);
      float rightSweep = smoothstep(0.02, 0.78, uv.x + (q.x - 0.5) * 0.35);
      float shaped = max(bottomRise * 0.92, bottomRise * rightSweep * 1.15);
      bankMask = shaped * smoothstep(0.30, 0.86, smokeTex + 0.08 * r.x) * uAmbientBank;
    }

    // 2. Scroll-Driven Rolling Curtain Smoke
    float scrollMask = 0.0;
    if (uScrollSurge > 0.005) {
      float edgeY = uScrollDir >= 0.0
        ? smoothstep(0.68, 0.0, uv.y + (q.y - 0.5) * 0.40)
        : smoothstep(0.32, 1.0, uv.y + (q.y - 0.5) * 0.40);
      float sideBillow = (smoothstep(0.32, 0.0, uv.x) + smoothstep(0.68, 1.0, uv.x)) * 0.50;
      float env = clamp(edgeY + sideBillow * 0.55, 0.0, 1.0);
      scrollMask = env * smoothstep(0.30, 0.86, smokeTex + 0.1 * r.y) * uScrollSurge;
    }

    // 3. Scroll-injected drifting wisps
    float trailField = 0.0;
    for (int i = 0; i < ${MAX_NODES}; i++) {
      if (i >= uNodeCount) break;
      vec4 np = uNodePos[i];
      vec4 nv = uNodeVel[i];
      float str = np.w;
      if (str <= 0.001) continue;

      vec2 diff = uv - np.xy;
      diff.x *= aspect;

      vec2 curlWarp = (r - 0.5) * (0.045 + nv.z * 0.14);
      vec2 warped = diff + curlWarp;

      float dist = length(warped);
      float rad = max(np.z, 0.001);
      float falloff = exp(-(dist * dist) / (rad * rad * 0.52));

      float edgeThreshold = mix(0.20, 0.56, nv.z);
      float wispyCut = smoothstep(edgeThreshold, 0.90, smokeTex + 0.22 * falloff);
      trailField += falloff * wispyCut * str;
    }

    // Combine all smoke layers cleanly
    float combined = clamp(bankMask * 0.70 + scrollMask * 0.62 + trailField * 0.75, 0.0, 1.0);

    // Organic wispy-edged clearing where user hovers or clicks
    float organicClear = smoothstep(0.08, 0.62, clearMask + (smokeTex - 0.5) * 0.22 * clearMask);
    combined *= (1.0 - clamp(organicClear * 1.15, 0.0, 1.0));
    combined *= (1.0 - uGlobalClear);

    if (combined < 0.003) {
      gl_FragColor = vec4(0.0);
      return;
    }

    // Volumetric lighting: brighter feathery crests, soft smoky interior depth
    float crest = smoothstep(0.32, 0.92, f * 0.65 + detail * 0.55);
    float highlight = pow(crest, 1.55);

    // Dark backdrop: photographic luminous silver-white & warm ivory smoke
    vec3 darkShadow = vec3(0.46, 0.50, 0.47);
    vec3 darkMid    = vec3(0.80, 0.83, 0.80);
    vec3 darkCrest  = vec3(0.98, 0.98, 0.96);
    vec3 darkColor  = mix(darkShadow, darkMid, filaments);
    darkColor       = mix(darkColor, darkCrest, highlight * 0.85);

    // Light backdrop fallback
    vec3 lightShadow = vec3(0.19, 0.25, 0.21);
    vec3 lightMid    = vec3(0.44, 0.51, 0.46);
    vec3 lightCrest  = vec3(0.84, 0.88, 0.85);
    vec3 lightColor  = mix(lightShadow, lightMid, filaments);
    lightColor       = mix(lightColor, lightCrest, highlight * 0.55);

    vec3 finalColor = mix(lightColor, darkColor, uIsDark);
    float maxAlpha = mix(0.42, 0.56, uIsDark) * uIntensity;
    float alpha = clamp(pow(combined, 0.94) * maxAlpha, 0.0, maxAlpha);

    // Premultiplied alpha output for crisp blending over UI
    gl_FragColor = vec4(finalColor * alpha, alpha);
  }
`;

export const ScrollSmokeOverlay: React.FC<ScrollSmokeOverlayProps> = ({
  tone = 'light-backdrop',
  showAmbientBank = false,
  intensity = 1.0,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const toneRef = useRef(tone);
  toneRef.current = tone;
  const ambientRef = useRef(showAmbientBank);
  ambientRef.current = showAmbientBank;
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl =
      canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      }) ||
      canvas.getContext('webgl2', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });

    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    gl.useProgram(program);

    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uResolution = gl.getUniformLocation(program, 'uResolution');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uIsDark = gl.getUniformLocation(program, 'uIsDark');
    const uIntensity = gl.getUniformLocation(program, 'uIntensity');
    const uAmbientBank = gl.getUniformLocation(program, 'uAmbientBank');
    const uScrollSurge = gl.getUniformLocation(program, 'uScrollSurge');
    const uScrollDir = gl.getUniformLocation(program, 'uScrollDir');
    const uGlobalClear = gl.getUniformLocation(program, 'uGlobalClear');
    const uHover = gl.getUniformLocation(program, 'uHover');
    const uNodeCount = gl.getUniformLocation(program, 'uNodeCount');
    const uNodePos = gl.getUniformLocation(program, 'uNodePos');
    const uNodeVel = gl.getUniformLocation(program, 'uNodeVel');
    const uClearCount = gl.getUniformLocation(program, 'uClearCount');
    const uClearZones = gl.getUniformLocation(program, 'uClearZones');

    const posArr = new Float32Array(MAX_NODES * 4);
    const velArr = new Float32Array(MAX_NODES * 4);
    const clearArr = new Float32Array(MAX_CLEARS * 4);
    const nodes: TrailNode[] = [];
    const clears: ClearZone[] = [];

    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 1.0);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * scale));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();

    let ambientBank = ambientRef.current ? 0.90 : 0.0;
    let isDarkBlend = toneRef.current === 'dark-backdrop' ? 1.0 : 0.0;
    let currentIntensity = intensityRef.current;
    let scrollSurge = 0.0;
    let scrollDir = 1.0;
    let globalClear = 0.0;

    // Smoothed hover clearing pocket
    let hoverX = 0.5;
    let hoverY = 0.5;
    let targetHoverX = 0.5;
    let targetHoverY = 0.5;
    let hoverRadius = 0.22;
    let targetHoverRadius = 0.22;
    let hoverStrength = 0.0;
    let hoverActive = false;
    let lastHoverTrail = 0;

    let lastScrollY = window.scrollY;
    let lastTouchY: number | null = null;

    const addNode = (node: TrailNode) => {
      if (nodes.length >= MAX_NODES) {
        nodes.shift();
      }
      nodes.push(node);
    };

    const addClear = (zone: ClearZone) => {
      if (clears.length >= MAX_CLEARS) {
        clears.shift();
      }
      clears.push(zone);
    };

    // 1. Hover smoothly parts & clears smoke wherever the cursor goes
    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const x = e.clientX / Math.max(1, window.innerWidth);
      const y = 1.0 - e.clientY / Math.max(1, window.innerHeight);

      targetHoverX = x;
      targetHoverY = y;
      hoverActive = true;

      // Expand clearing pocket over interactive buttons/controls so they stay 100% crisp
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest('button, a, select, input, [role="button"]')
      );
      targetHoverRadius = isInteractive ? 0.30 : 0.21;

      // Leave a soft fading wake where the cursor parted the smoke
      if (now - lastHoverTrail > 65) {
        lastHoverTrail = now;
        addClear({
          x,
          y,
          radius: isInteractive ? 0.24 : 0.16,
          grow: 0.0022,
          strength: 0.95,
          life: 0,
          maxLife: 70,
        });
      }
    };

    const handlePointerLeave = () => {
      hoverActive = false;
    };

    // 2. Clicking clears smoke immediately around the click & dissipates active mist
    const handlePointerDown = (e: PointerEvent) => {
      const x = e.clientX / Math.max(1, window.innerWidth);
      const y = 1.0 - e.clientY / Math.max(1, window.innerHeight);

      targetHoverX = x;
      targetHoverY = y;
      hoverX = x;
      hoverY = y;
      hoverActive = true;
      hoverStrength = 1.0;
      targetHoverRadius = 0.34;

      // Emit a broad expanding clear wave at the click position
      addClear({
        x,
        y,
        radius: 0.24,
        grow: 0.0065,
        strength: 1.0,
        life: 0,
        maxLife: 110,
      });

      // Immediately calm/dissipate scroll smoke & briefly clear global haze
      scrollSurge *= 0.2;
      globalClear = Math.max(globalClear, ambientRef.current ? 0.65 : 0.92);

      // Accelerate fade-out of any existing scroll wisps
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].life = Math.max(nodes[i].life, nodes[i].maxLife * 0.72);
      }
    };

    // 3. Scroll / Wheel / Touch Rolling Smoke (reduced gently on inner pages)
    const triggerScrollSmoke = (delta: number) => {
      const pageScale = ambientRef.current ? 1.0 : 0.52;
      scrollDir = delta >= 0 ? 1.0 : -1.0;
      scrollSurge = Math.min(
        pageScale,
        scrollSurge + Math.min(0.32, Math.abs(delta) * 0.0045 + 0.09) * pageScale
      );

      // Inject 1–2 subtle curling smoke wisps along edges on scroll
      const fromBottom = delta >= 0;
      const wispCount = ambientRef.current ? 2 : 1;
      for (let i = 0; i < wispCount; i++) {
        addNode({
          x: i === 0 ? 0.08 + Math.random() * 0.36 : 0.56 + Math.random() * 0.36,
          y: fromBottom ? 0.03 + Math.random() * 0.07 : 0.93 - Math.random() * 0.07,
          vx: (Math.random() - 0.5) * 0.0022,
          vy: (fromBottom ? 1 : -0.7) * (0.0026 + Math.random() * 0.0018),
          radius: (0.095 + Math.random() * 0.04) * (ambientRef.current ? 1.0 : 0.85),
          grow: 0.0022,
          strength: 0.62 * pageScale,
          life: 0,
          maxLife: ambientRef.current ? 105 : 72,
          curlPhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const handleScroll = () => {
      const curY = window.scrollY;
      const delta = curY - lastScrollY;
      lastScrollY = curY;
      if (Math.abs(delta) > 2) {
        triggerScrollSmoke(delta);
      }
    };

    let lastWheel = 0;
    const handleWheel = (e: WheelEvent) => {
      const now = performance.now();
      if (now - lastWheel < 65) return;
      lastWheel = now;
      if (Math.abs(e.deltaY) > 3) {
        triggerScrollSmoke(e.deltaY);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!e.touches.length) return;
      const ty = e.touches[0].clientY;
      if (lastTouchY !== null) {
        const delta = lastTouchY - ty;
        if (Math.abs(delta) > 4) {
          triggerScrollSmoke(delta * 1.25);
        }
      }
      lastTouchY = ty;
    };

    const handleTouchEnd = () => {
      lastTouchY = null;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    let animId = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      const elapsedSec = (now - startTime) * 0.001;
      const targetDark = toneRef.current === 'dark-backdrop' ? 1.0 : 0.0;
      const targetAmbient = ambientRef.current ? 0.90 : 0.0;
      const targetIntensity = intensityRef.current;

      isDarkBlend += (targetDark - isDarkBlend) * 0.08;
      ambientBank += (targetAmbient - ambientBank) * 0.06;
      currentIntensity += (targetIntensity - currentIntensity) * 0.08;

      scrollSurge *= ambientRef.current ? 0.962 : 0.942;
      if (scrollSurge < 0.004) scrollSurge = 0.0;

      // Global click-clear decays smoothly back so landing smoke softly returns after a click
      globalClear *= 0.962;
      if (globalClear < 0.004) globalClear = 0.0;

      // Smoothly interpolate hover clearing pocket
      hoverX += (targetHoverX - hoverX) * 0.22;
      hoverY += (targetHoverY - hoverY) * 0.22;
      hoverRadius += (targetHoverRadius - hoverRadius) * 0.14;
      const targetHoverStr = hoverActive ? 1.0 : 0.0;
      hoverStrength += (targetHoverStr - hoverStrength) * (hoverActive ? 0.18 : 0.05);

      // Update clearing wake zones
      for (let i = clears.length - 1; i >= 0; i--) {
        const c = clears[i];
        c.life += 1;
        if (c.life >= c.maxLife) {
          clears.splice(i, 1);
          continue;
        }
        const age = c.life / c.maxLife;
        c.radius += c.grow * (1.0 - age * 0.5);
      }

      // Update & advect smoke scroll nodes
      for (let i = nodes.length - 1; i >= 0; i--) {
        const n = nodes[i];
        n.life += 1;
        if (n.life >= n.maxLife) {
          nodes.splice(i, 1);
          continue;
        }
        const age = n.life / n.maxLife;
        n.x += n.vx + Math.sin(elapsedSec * 1.8 + n.curlPhase) * 0.0008;
        n.y += n.vy;
        n.vx *= 0.975;
        n.vy = n.vy * 0.980 + 0.00004;
        n.radius += n.grow * (1.0 - age * 0.4);
      }

      // Skip GPU draw cleanly when completely quiet
      if (
        (ambientBank < 0.004 && scrollSurge < 0.004 && nodes.length === 0) ||
        currentIntensity < 0.005
      ) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        animId = requestAnimationFrame(render);
        return;
      }

      // Pack active scroll wisps
      const count = nodes.length;
      for (let i = 0; i < count; i++) {
        const n = nodes[i];
        const age = n.life / n.maxLife;
        const fadeIn = Math.min(1.0, age / 0.15);
        const fadeOut = Math.pow(
          Math.max(0.0, 1.0 - Math.max(0.0, age - 0.15) / 0.85),
          1.5
        );
        const alphaStrength = n.strength * fadeIn * fadeOut;

        const base = i * 4;
        posArr[base] = n.x;
        posArr[base + 1] = n.y;
        posArr[base + 2] = n.radius;
        posArr[base + 3] = alphaStrength;

        velArr[base] = n.vx * 20.0;
        velArr[base + 1] = n.vy * 20.0;
        velArr[base + 2] = age;
        velArr[base + 3] = n.curlPhase;
      }

      // Pack active hover/click clearing zones
      const clearCount = clears.length;
      for (let i = 0; i < clearCount; i++) {
        const c = clears[i];
        const age = c.life / c.maxLife;
        const fade = Math.pow(Math.max(0.0, 1.0 - age), 1.4);
        const base = i * 4;
        clearArr[base] = c.x;
        clearArr[base + 1] = c.y;
        clearArr[base + 2] = c.radius;
        clearArr[base + 3] = c.strength * fade;
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, elapsedSec);
      gl.uniform1f(uIsDark, isDarkBlend);
      gl.uniform1f(uIntensity, currentIntensity);
      gl.uniform1f(uAmbientBank, ambientBank);
      gl.uniform1f(uScrollSurge, scrollSurge);
      gl.uniform1f(uScrollDir, scrollDir);
      gl.uniform1f(uGlobalClear, globalClear);
      gl.uniform4f(uHover, hoverX, hoverY, hoverRadius, hoverStrength);
      gl.uniform1i(uNodeCount, count);
      if (count > 0) {
        gl.uniform4fv(uNodePos, posArr);
        gl.uniform4fv(uNodeVel, velArr);
      }
      gl.uniform1i(uClearCount, clearCount);
      if (clearCount > 0) {
        gl.uniform4fv(uClearZones, clearArr);
      }

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[60] pointer-events-none w-full h-full"
    />
  );
};
