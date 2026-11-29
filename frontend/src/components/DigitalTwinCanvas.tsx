import React, { useEffect, useRef, useState } from 'react';
import { CascadeSimulationResult, SimulationInput } from '../types';
import { Play, Pause, ShieldAlert, CheckCircle2 } from 'lucide-react';

interface DigitalTwinCanvasProps {
  input: SimulationInput;
  result: CascadeSimulationResult;
  factoryName: string;
  highlighted: boolean;
}

type UnitId = 'stack' | 'unit1' | 'valve' | 'unit2';

interface Particle {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  species: 'ash' | 'so2' | 'h2o' | 'co2' | 'air';
  stage:
    | 'duct1'
    | 'cyclone'
    | 'duct_mid'
    | 'scrubber'
    | 'valve_pipe'
    | 'bypass_down'
    | 'bypass_tank'
    | 'bypass_up'
    | 'wheel_in'
    | 'wheel_ride'
    | 'co2_out'
    | 'air_out';
  angle: number;
  radius: number;
  life: number;
}

interface PlumeWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  rot: number;
  vRot: number;
  kind: 'stack' | 'clean';
}

const LOGICAL_W = 1100;
const LOGICAL_H = 474;

export const DigitalTwinCanvas: React.FC<DigitalTwinCanvasProps> = ({
  input,
  result,
  factoryName,
  highlighted,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [selectedUnit, setSelectedUnit] = useState<UnitId>('unit1');

  const simRef = useRef({ input, result, isPlaying, selectedUnit });
  simRef.current = { input, result, isPlaying, selectedUnit };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let wheelAngle = 0;
    let valveAngle = simRef.current.result.bypassValveTriggered ? Math.PI / 2 : 0;
    let frameCount = 0;

    // Pre-render soft procedural smoke puff sprite for realistic chimney & vent vapor
    const makeSmokeSprite = (r: number, g: number, b: number) => {
      const sz = 128;
      const off = document.createElement('canvas');
      off.width = sz;
      off.height = sz;
      const octx = off.getContext('2d');
      if (!octx) return off;
      const lobes = [
        { cx: 64, cy: 64, rad: 48, a: 0.45 },
        { cx: 50, cy: 56, rad: 34, a: 0.3 },
        { cx: 78, cy: 58, rad: 32, a: 0.28 },
        { cx: 62, cy: 78, rad: 36, a: 0.24 },
      ];
      for (const l of lobes) {
        const gRad = octx.createRadialGradient(l.cx, l.cy, 1, l.cx, l.cy, l.rad);
        gRad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${l.a})`);
        gRad.addColorStop(0.6, `rgba(${r}, ${g}, ${b}, ${l.a * 0.35})`);
        gRad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        octx.fillStyle = gRad;
        octx.beginPath();
        octx.arc(l.cx, l.cy, l.rad, 0, Math.PI * 2);
        octx.fill();
      }
      return off;
    };

    const stackSmokeSprite = makeSmokeSprite(188, 184, 174);
    const cleanVaporSprite = makeSmokeSprite(168, 214, 232);

    const plumes: PlumeWisp[] = [];
    const spawnPlume = (kind: 'stack' | 'clean') => {
      if (kind === 'stack') {
        plumes.push({
          x: 96 + (Math.random() - 0.5) * 14,
          y: 82,
          vx: 0.38 + Math.random() * 0.45,
          vy: -(0.55 + Math.random() * 0.45),
          size: 26 + Math.random() * 14,
          alpha: 0,
          life: 0,
          maxLife: 88 + Math.random() * 45,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.015,
          kind,
        });
      } else {
        plumes.push({
          x: 992 + (Math.random() - 0.5) * 8,
          y: 124,
          vx: 0.25 + Math.random() * 0.3,
          vy: -(0.45 + Math.random() * 0.35),
          size: 16 + Math.random() * 10,
          alpha: 0,
          life: 0,
          maxLife: 65 + Math.random() * 35,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.012,
          kind,
        });
      }
    };

    for (let i = 0; i < 12; i++) {
      spawnPlume('stack');
      plumes[plumes.length - 1].life = Math.floor(Math.random() * 75);
      plumes[plumes.length - 1].x += plumes[plumes.length - 1].life * 0.5;
      plumes[plumes.length - 1].y -= plumes[plumes.length - 1].life * 0.65;
      plumes[plumes.length - 1].size += plumes[plumes.length - 1].life * 0.45;
    }

    // Initialize realistic flowing gas particles
    const particles: Particle[] = [];
    const spawnParticle = (): Particle => {
      const r = Math.random();
      let species: Particle['species'] = 'co2';
      if (r < 0.16) species = 'ash';
      else if (r < 0.36) species = 'so2';
      else if (r < 0.50) species = 'h2o';
      else if (r < 0.78) species = 'co2';
      else species = 'air';

      const x = 114 + (Math.random() - 0.5) * 12;
      const y = 164 + (Math.random() - 0.5) * 8;
      return {
        x,
        y,
        prevX: x,
        prevY: y,
        vx: 1.85 + Math.random() * 0.65,
        vy: 0,
        species,
        stage: 'duct1',
        angle: Math.random() * Math.PI * 2,
        radius: 10 + Math.random() * 14,
        life: 0,
      };
    };

    for (let i = 0; i < 78; i++) {
      const p = spawnParticle();
      p.x = 118 + Math.random() * 820;
      p.prevX = p.x;
      if (p.x > 250 && p.x < 355 && p.species === 'ash') {
        p.stage = 'cyclone';
        p.y = 205 + Math.random() * 55;
      } else if (p.x >= 355 && p.x < 530 && (p.species === 'so2' || p.species === 'h2o')) {
        p.stage = 'scrubber';
        p.x = 418 + Math.random() * 94;
        p.y = 175 + Math.random() * 105;
      } else if (p.x >= 530 && p.x < 685) {
        p.stage = 'valve_pipe';
        p.y = 226 + (Math.random() - 0.5) * 7;
        if (p.species === 'ash') p.species = 'co2';
      } else if (p.x >= 685) {
        p.stage = 'wheel_in';
        p.x = 698 + Math.random() * 80;
        p.y = 226 + (Math.random() - 0.5) * 7;
        if (p.species === 'ash' || p.species === 'so2' || p.species === 'h2o') p.species = 'co2';
      }
      p.prevY = p.y;
      particles.push(p);
    }

    const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
    };

    // Realistic 3D brushed stainless-steel pipe with metallic specular highlight
    const drawSteelPipe = (
      points: [number, number][],
      outerW: number,
      coreColor = '#141B17'
    ) => {
      if (points.length < 2) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
      };

      // Ambient shadow
      trace();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = outerW + 6;
      ctx.stroke();

      // Dark underside steel rim
      trace();
      ctx.strokeStyle = '#3A463F';
      ctx.lineWidth = outerW + 2;
      ctx.stroke();

      // Brushed stainless steel wall
      trace();
      ctx.strokeStyle = '#738278';
      ctx.lineWidth = outerW - 1;
      ctx.stroke();

      // Interior cutaway channel
      trace();
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = outerW - 8;
      ctx.stroke();

      // Top brushed-steel specular sheen
      ctx.translate(0, -outerW * 0.28);
      trace();
      ctx.strokeStyle = 'rgba(226, 236, 229, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    };

    // Bolted steel pipe flange coupling with hex bolt heads
    const drawBoltedFlange = (x: number, y: number, vertical = true) => {
      ctx.save();
      if (vertical) {
        const g = ctx.createLinearGradient(x, y - 16, x, y + 16);
        g.addColorStop(0, '#5A685F');
        g.addColorStop(0.35, '#A7B5AC');
        g.addColorStop(0.75, '#68766D');
        g.addColorStop(1, '#313B35');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#19211C';
        ctx.lineWidth = 1;
        drawRoundedRect(x - 4, y - 16, 8, 32, 2);
        ctx.fill();
        ctx.stroke();

        // Bolt heads
        ctx.fillStyle = '#CBD6CE';
        [-11, 0, 11].forEach((dy) => {
          ctx.beginPath();
          ctx.arc(x, y + dy, 1.4, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        const g = ctx.createLinearGradient(x - 14, y, x + 14, y);
        g.addColorStop(0, '#4E5B53');
        g.addColorStop(0.4, '#A7B5AC');
        g.addColorStop(1, '#313B35');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#19211C';
        ctx.lineWidth = 1;
        drawRoundedRect(x - 14, y - 3.5, 28, 7, 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    };

    // Domed industrial pressure vessel helper (hemispherical top & bottom)
    const drawDomedVessel = (
      x: number,
      y: number,
      w: number,
      h: number,
      baseColors: [string, string, string],
      borderColor: string
    ) => {
      const capH = 18;
      const g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, baseColors[0]);
      g.addColorStop(0.35, baseColors[1]);
      g.addColorStop(1, baseColors[2]);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y + capH);
      ctx.quadraticCurveTo(x, y, x + w / 2, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + capH);
      ctx.lineTo(x + w, y + h - capH);
      ctx.quadraticCurveTo(x + w, y + h, x + w / 2, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - capH);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    };

    // Small analog/industrial pressure dial gauge
    const drawDialGauge = (cx: number, cy: number, needleAngle: number) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#0F1512';
      ctx.fill();
      ctx.strokeStyle = '#9BA9A0';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(needleAngle) * 5.5, cy + Math.sin(needleAngle) * 5.5);
      ctx.strokeStyle = '#E5B454';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    };

    const drawSelectionBracket = (x: number, y: number, w: number, h: number) => {
      ctx.save();
      ctx.strokeStyle = '#52B788';
      ctx.lineWidth = 2;
      const len = 14;
      ctx.beginPath();
      ctx.moveTo(x, y + len);
      ctx.lineTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.moveTo(x + w - len, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + len);
      ctx.moveTo(x, y + h - len);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + len, y + h);
      ctx.moveTo(x + w - len, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h - len);
      ctx.stroke();
      ctx.restore();
    };

    const drawStepBadge = (x: number, y: number, num: string, label: string, active: boolean) => {
      ctx.save();
      ctx.fillStyle = active ? '#2D8A65' : '#1E2822';
      ctx.strokeStyle = active ? '#6EE7B7' : '#46574D';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? '#FFFFFF' : '#D2DDD5';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(num, x, y + 0.5);

      ctx.fillStyle = active ? '#F2F7F3' : '#96A89D';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 16, y + 0.5);
      ctx.restore();
    };

    const render = () => {
      const { input: curIn, result: curRes, isPlaying: playing, selectedUnit: sel } = simRef.current;
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H);

      const isTripped = curRes.bypassValveTriggered;
      const speedMult = Math.max(0.7, Math.min(1.8, curIn.flowRateNm3Hr / 15000));

      if (playing) {
        frameCount++;
        wheelAngle += 0.014 * speedMult;
        const targetValve = isTripped ? Math.PI / 2 : 0;
        valveAngle += (targetValve - valveAngle) * 0.12;
        if (frameCount % 14 === 0) spawnPlume('stack');
        if (frameCount % 22 === 0) spawnPlume('clean');
      }

      // 1. DUSTY CHARCOAL-PINE ATMOSPHERIC VIEWPORT
      const bgGrad = ctx.createRadialGradient(240, 80, 40, 560, 250, 780);
      bgGrad.addColorStop(0, '#1C241F');
      bgGrad.addColorStop(0.55, '#151B18');
      bgGrad.addColorStop(1, '#101512');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Subtle architectural blueprint hairlines
      ctx.strokeStyle = 'rgba(182, 200, 187, 0.05)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < LOGICAL_W; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, LOGICAL_H);
        ctx.stroke();
      }
      for (let gy = 0; gy < LOGICAL_H; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(LOGICAL_W, gy);
        ctx.stroke();
      }

      // Weathered reinforced concrete skid pad + mounting anchor blocks
      const padGrad = ctx.createLinearGradient(0, 416, 0, 448);
      padGrad.addColorStop(0, '#2F3631');
      padGrad.addColorStop(0.25, '#252B27');
      padGrad.addColorStop(1, '#181D1A');
      ctx.fillStyle = padGrad;
      ctx.fillRect(26, 416, 1048, 30);
      ctx.strokeStyle = '#47524A';
      ctx.lineWidth = 1;
      ctx.strokeRect(26, 416, 1048, 30);

      // Concrete slab expansion joints
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      [215, 565, 700, 1068].forEach((jx) => {
        ctx.beginPath();
        ctx.moveTo(jx, 416);
        ctx.lineTo(jx, 446);
        ctx.stroke();
      });

      ctx.fillStyle = '#8A9A8F';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        'REINFORCED CONCRETE SKID PAD · 80 m² FOOTPRINT · 2 × 20ft ISO MODULAR CONTAINERS',
        LOGICAL_W / 2,
        435
      );

      // Volumetric smoke plumes (rendered behind chimney crown & clean vent)
      for (let i = plumes.length - 1; i >= 0; i--) {
        const pl = plumes[i];
        if (playing) {
          pl.life++;
          if (pl.life >= pl.maxLife) {
            plumes.splice(i, 1);
            continue;
          }
          pl.x += pl.vx + Math.sin(pl.life * 0.05) * 0.25;
          pl.y += pl.vy;
          pl.size += pl.kind === 'stack' ? 0.58 : 0.36;
          pl.rot += pl.vRot;
        }
        const prog = pl.life / pl.maxLife;
        const a = prog < 0.2 ? (prog / 0.2) * 0.42 : (1 - (prog - 0.2) / 0.8) * 0.42;
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        ctx.translate(pl.x, pl.y);
        ctx.rotate(pl.rot);
        const sp = pl.kind === 'stack' ? stackSmokeSprite : cleanVaporSprite;
        ctx.drawImage(sp, -pl.size / 2, -pl.size / 2, pl.size, pl.size);
        ctx.restore();
      }

      // ============================================================
      // STEP 1: WEATHERED BRICK & STEEL INDUSTRIAL STACK (LEFT)
      // ============================================================
      // Ground contact shadow under chimney
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(97, 417, 46, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      const stackGrad = ctx.createLinearGradient(64, 0, 132, 0);
      stackGrad.addColorStop(0, '#3D352E');
      stackGrad.addColorStop(0.32, '#736558');
      stackGrad.addColorStop(0.65, '#594D43');
      stackGrad.addColorStop(1, '#26211D');

      ctx.beginPath();
      ctx.moveTo(76, 86);
      ctx.lineTo(118, 86);
      ctx.lineTo(132, 416);
      ctx.lineTo(62, 416);
      ctx.closePath();
      ctx.fillStyle = stackGrad;
      ctx.fill();

      // Subtle weathered brick courses clipped to chimney silhouette
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(20, 16, 13, 0.24)';
      ctx.lineWidth = 1;
      for (let by = 94; by < 414; by += 12) {
        ctx.beginPath();
        ctx.moveTo(58, by);
        ctx.lineTo(136, by);
        ctx.stroke();
        const offset = ((by / 12) % 2) * 8;
        for (let bx = 62 + offset; bx < 134; bx += 16) {
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx, by + 12);
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(76, 86);
      ctx.lineTo(118, 86);
      ctx.lineTo(132, 416);
      ctx.lineTo(62, 416);
      ctx.closePath();
      ctx.strokeStyle = '#524940';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Horizontal steel reinforcement bands on chimney
      ctx.strokeStyle = 'rgba(22, 26, 23, 0.55)';
      ctx.lineWidth = 2.5;
      [112, 146, 198, 250, 315, 370].forEach((by) => {
        const t = (by - 86) / (416 - 86);
        const lx = 76 - t * 14;
        const rx = 118 + t * 14;
        ctx.beginPath();
        ctx.moveTo(lx, by);
        ctx.lineTo(rx, by);
        ctx.stroke();
      });

      // Chimney steel crown collar
      ctx.fillStyle = '#333A35';
      ctx.fillRect(72, 82, 50, 6);

      // Exterior maintenance steel ladder along left stack wall (rails + rungs)
      ctx.strokeStyle = '#7D8B81';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(70, 96);
      ctx.lineTo(56, 414);
      ctx.moveTo(76, 96);
      ctx.lineTo(62, 414);
      for (let ry = 104; ry < 410; ry += 14) {
        const t = (ry - 96) / (414 - 96);
        const rx1 = 70 - t * 14;
        const rx2 = 76 - t * 14;
        ctx.moveTo(rx1, ry);
        ctx.lineTo(rx2, ry);
      }
      ctx.stroke();

      // Thermal glow at flue tap reflecting actual smokeTempC
      const heatRatio = Math.max(0, Math.min(1, (curIn.smokeTempC - 80) / 100));
      const heatGlow = ctx.createRadialGradient(108, 164, 3, 108, 164, 30);
      heatGlow.addColorStop(0, `rgba(234, 128, 52, ${0.28 + heatRatio * 0.45})`);
      heatGlow.addColorStop(1, 'rgba(234, 128, 52, 0)');
      ctx.fillStyle = heatGlow;
      ctx.beginPath();
      ctx.arc(108, 164, 30, 0, Math.PI * 2);
      ctx.fill();

      // Stack digital telemetry nameplate
      ctx.fillStyle = 'rgba(18, 24, 20, 0.94)';
      ctx.strokeStyle = '#3E4D43';
      drawRoundedRect(38, 254, 120, 74, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#97A89D';
      ctx.font = '500 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('CHIMNEY INLET', 48, 272);
      ctx.fillStyle = '#F2F6F3';
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      ctx.fillText(`${curIn.co2Percent}% CO₂`, 48, 291);
      ctx.fillStyle = isTripped ? '#F87171' : '#F2B84B';
      ctx.fillText(`${curIn.so2Ppm} ppm SO₂`, 48, 307);
      ctx.fillStyle = '#97A89D';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText(`${curIn.smokeTempC}°C · ${(curIn.flowRateNm3Hr / 1000).toFixed(1)}k Nm³/h`, 48, 321);

      drawStepBadge(42, 46, '1', 'Factory Stack', sel === 'stack');
      if (sel === 'stack') drawSelectionBracket(30, 66, 134, 352);

      // ============================================================
      // OVERHEAD STAINLESS DUCTING: STACK -> UNIT 1
      // ============================================================
      drawSteelPipe([[116, 164], [186, 164], [186, 226], [244, 226]], 22);
      drawBoltedFlange(132, 164, true);
      drawBoltedFlange(228, 226, true);
      drawDialGauge(186, 144, -0.8 + heatRatio * 1.4);

      // ============================================================
      // STEP 2: UNIT 1 — 20ft ISO PRE-TREATMENT CONTAINER
      // ============================================================
      const c1X = 236;
      const c1Y = 82;
      const c1W = 314;
      const c1H = 334;

      // ISO Container mounting foot blocks + contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(c1X + 4, 415, c1W - 8, 5);
      ctx.fillStyle = '#3B463F';
      ctx.fillRect(c1X + 12, 412, 24, 6);
      ctx.fillRect(c1X + c1W - 36, 412, 24, 6);

      // Matte weathered charcoal-sage steel container shell
      const c1Bg = ctx.createLinearGradient(c1X, c1Y, c1X, c1Y + c1H);
      c1Bg.addColorStop(0, '#1D2621');
      c1Bg.addColorStop(1, '#141B17');
      drawRoundedRect(c1X, c1Y, c1W, c1H, 6);
      ctx.fillStyle = c1Bg;
      ctx.fill();
      ctx.strokeStyle = '#3F4E44';
      ctx.lineWidth = 2;
      ctx.stroke();

      // ISO corner steel castings
      ctx.fillStyle = '#4B5A50';
      ctx.fillRect(c1X, c1Y, 10, 10);
      ctx.fillRect(c1X + c1W - 10, c1Y, 10, 10);
      ctx.fillRect(c1X, c1Y + c1H - 10, 10, 10);
      ctx.fillRect(c1X + c1W - 10, c1Y + c1H - 10, 10, 10);

      // 3D corrugated steel interior backing ribs (highlight + shadow edge)
      for (let rx = c1X + 18; rx < c1X + c1W - 10; rx += 20) {
        ctx.strokeStyle = 'rgba(200, 214, 203, 0.05)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(rx, c1Y + 36);
        ctx.lineTo(rx, c1Y + c1H - 10);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx + 3, c1Y + 36);
        ctx.lineTo(rx + 3, c1Y + c1H - 10);
        ctx.stroke();
      }

      // Container 1 header rail
      ctx.fillStyle = '#25312A';
      drawRoundedRect(c1X + 2, c1Y + 2, c1W - 4, 32, 4);
      ctx.fill();
      ctx.fillStyle = '#E5EEE7';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('UNIT 1 · Dust & Sulfur Cleaning Skid', c1X + 14, c1Y + 22);

      // --- Stage 1A: Brushed-Steel Cyclone Separator ---
      const cycX = 304;
      const cycGrad = ctx.createLinearGradient(cycX - 36, 0, cycX + 36, 0);
      cycGrad.addColorStop(0, '#27302B');
      cycGrad.addColorStop(0.35, '#647369');
      cycGrad.addColorStop(0.68, '#46534B');
      cycGrad.addColorStop(1, '#1E2621');

      // Upper cyclone drum + bolted top flange
      ctx.fillStyle = cycGrad;
      ctx.strokeStyle = '#738278';
      ctx.lineWidth = 1.4;
      ctx.fillRect(cycX - 34, 152, 68, 72);
      ctx.strokeRect(cycX - 34, 152, 68, 72);
      drawBoltedFlange(cycX, 152, false);

      // Sintered HEPA filter baffle lines
      ctx.strokeStyle = 'rgba(220, 232, 224, 0.3)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cycX - 30, 174);
      ctx.lineTo(cycX + 30, 174);
      ctx.moveTo(cycX - 30, 186);
      ctx.lineTo(cycX + 30, 186);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tapered stainless cyclone cone
      ctx.beginPath();
      ctx.moveTo(cycX - 34, 224);
      ctx.lineTo(cycX + 34, 224);
      ctx.lineTo(cycX + 11, 308);
      ctx.lineTo(cycX - 11, 308);
      ctx.closePath();
      ctx.fillStyle = cycGrad;
      ctx.fill();
      ctx.strokeStyle = '#738278';
      ctx.stroke();

      // Sealed bottom ash hopper
      ctx.fillStyle = '#141B17';
      ctx.strokeStyle = '#5B6A60';
      drawRoundedRect(cycX - 24, 310, 48, 30, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4B554E';
      ctx.beginPath();
      ctx.moveTo(cycX - 20, 338);
      ctx.quadraticCurveTo(cycX, 318, cycX + 20, 338);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#D5DFD8';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Cyclone + HEPA', cycX, 140);
      ctx.fillStyle = '#97A89D';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText('99.2% Ash Removed', cycX, 360);

      // Internal connecting pipe
      drawSteelPipe([[cycX + 34, 200], [414, 200]], 14);
      drawBoltedFlange(372, 200, true);

      // --- Stage 1B: Domed MFM-300 Sulfur Scrubber Pressure Column ---
      const bedX = 414;
      const bedY = 148;
      const bedW = 110;
      const bedH = 162;

      drawDomedVessel(
        bedX,
        bedY,
        bedW,
        bedH,
        ['#1E2722', '#2E3B33', '#161E19'],
        isTripped ? '#EF4444' : '#C98A2E'
      );

      // Cutaway sight-glass window showing live saturation level
      const sgX = bedX + 14;
      const sgY = bedY + 22;
      const sgW = bedW - 28;
      const sgH = bedH - 44;
      drawRoundedRect(sgX, sgY, sgW, sgH, 6);
      ctx.fillStyle = '#111714';
      ctx.fill();
      ctx.strokeStyle = '#48584E';
      ctx.lineWidth = 1;
      ctx.stroke();

      const satRatio = Math.max(0.18, Math.min(0.95, 1 - curRes.stage2BreakthroughHours / 36));
      const fillH = Math.round((sgH - 4) * satRatio);
      const fillGrad = ctx.createLinearGradient(0, sgY + sgH - fillH, 0, sgY + sgH);
      fillGrad.addColorStop(0, isTripped ? 'rgba(239, 68, 68, 0.42)' : 'rgba(217, 152, 46, 0.36)');
      fillGrad.addColorStop(1, isTripped ? 'rgba(185, 28, 28, 0.62)' : 'rgba(161, 98, 24, 0.56)');
      ctx.fillStyle = fillGrad;
      drawRoundedRect(sgX + 2, sgY + sgH - fillH - 2, sgW - 4, fillH, 4);
      ctx.fill();

      // Packed MOF bed structural trays + granular pellet texture
      ctx.strokeStyle = 'rgba(235, 200, 128, 0.25)';
      ctx.lineWidth = 1;
      for (let ty = sgY + 22; ty < sgY + sgH - 8; ty += 22) {
        ctx.beginPath();
        ctx.moveTo(sgX + 4, ty);
        ctx.lineTo(sgX + sgW - 4, ty);
        ctx.stroke();
      }
      ctx.fillStyle = isTripped ? 'rgba(252, 165, 165, 0.28)' : 'rgba(245, 198, 105, 0.25)';
      for (let py = sgY + sgH - fillH + 4; py < sgY + sgH - 5; py += 7) {
        const rowShift = ((py / 7) % 2) * 4;
        for (let px = sgX + 7 + rowShift; px < sgX + sgW - 6; px += 9) {
          ctx.beginPath();
          ctx.arc(px, py, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Sight-glass vertical specular reflection streak
      const glassShine = ctx.createLinearGradient(sgX + 4, sgY, sgX + 14, sgY);
      glassShine.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      glassShine.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glassShine;
      ctx.fillRect(sgX + 4, sgY + 3, 10, sgH - 6);

      ctx.fillStyle = '#EBC475';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MFM-300 Scrubber', bedX + bedW / 2, 138);

      // Bed live timer readout
      ctx.fillStyle = '#111714';
      ctx.strokeStyle = curRes.stage2BreakthroughHours < 6 ? '#EF4444' : '#4A5B50';
      drawRoundedRect(bedX + 5, 318, bedW - 10, 24, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = curRes.stage2BreakthroughHours < 6 ? '#FCA5A5' : '#F3D48E';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillText(`Life: ${curRes.stage2BreakthroughHours} hrs`, bedX + bedW / 2, 334);

      ctx.fillStyle = '#6EE7B7';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText(`Gypsum: ${curRes.gypsumProducedTonnesPerYear} t/yr`, bedX + bedW / 2, 360);

      // Container 1 bottom spec strip
      ctx.fillStyle = '#111714';
      ctx.fillRect(c1X + 12, 380, c1W - 24, 22);
      ctx.fillStyle = '#97A89D';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Traps Fly-Ash, SO₂ & Steam before CO₂ Capture', c1X + c1W / 2, 395);

      drawStepBadge(246, 46, '2', 'Pre-Treatment (Unit 1)', sel === 'unit1');
      if (sel === 'unit1') drawSelectionBracket(c1X - 4, c1Y - 4, c1W + 8, c1H + 8);

      // ============================================================
      // STEP 3: INTER-CONTAINER MANIFOLD, PNEUMATIC VALVE & BACKUP TANK
      // ============================================================
      const valveX = 626;
      const valveY = 226;

      drawSteelPipe([[524, valveY], [708, valveY]], 20);
      drawBoltedFlange(562, valveY, true);
      drawBoltedFlange(690, valveY, true);

      drawSteelPipe([[valveX - 8, valveY], [valveX - 8, 326]], 14);
      drawSteelPipe([[valveX + 10, 326], [valveX + 10, valveY]], 12);
      drawBoltedFlange(valveX - 8, 294, false);

      // Domed Auxiliary Guard Tank below Valve
      const bkX = 576;
      const bkY = 324;
      const bkW = 100;
      const bkH = 82;
      drawDomedVessel(
        bkX,
        bkY,
        bkW,
        bkH,
        isTripped ? ['#342113', '#52341D', '#26170D'] : ['#1A231E', '#2A362F', '#141B17'],
        isTripped ? '#E59A38' : '#47574D'
      );
      // Support legs on concrete pad
      ctx.fillStyle = '#4B5A50';
      ctx.fillRect(bkX + 18, 404, 5, 12);
      ctx.fillRect(bkX + bkW - 23, 404, 5, 12);

      ctx.fillStyle = isTripped ? '#FCD34D' : '#B7C5BC';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Backup Tank', bkX + bkW / 2, bkY + 30);
      ctx.fillStyle = isTripped ? '#FCA5A5' : '#7D8E83';
      ctx.font = '600 9px "IBM Plex Mono", monospace';
      ctx.fillText(isTripped ? 'ACTIVE SCRUB' : 'STANDBY', bkX + bkW / 2, bkY + 48);
      ctx.fillStyle = '#96A89D';
      ctx.font = '500 9px "IBM Plex Mono", monospace';
      ctx.fillText('Aux MFM-300', bkX + bkW / 2, bkY + 64);

      // Top pneumatic actuator cylinder stem above 3-way valve
      ctx.fillStyle = '#637369';
      ctx.fillRect(valveX - 3, valveY - 40, 6, 16);
      ctx.fillStyle = isTripped ? '#991B1B' : '#1F5C42';
      ctx.strokeStyle = '#9BA9A0';
      drawRoundedRect(valveX - 14, valveY - 52, 28, 14, 3);
      ctx.fill();
      ctx.stroke();

      // Cast-steel 3-way rotary valve housing
      ctx.save();
      ctx.translate(valveX, valveY);
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.fillStyle = '#1E2722';
      ctx.fill();
      ctx.strokeStyle = isTripped ? '#EF4444' : '#34D399';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Rotating machined diverter vane
      ctx.rotate(valveAngle);
      ctx.fillStyle = isTripped ? '#EF4444' : '#34D399';
      drawRoundedRect(-14, -4, 28, 8, 3);
      ctx.fill();
      ctx.fillStyle = '#F2F6F3';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Valve Status Plate
      drawRoundedRect(574, 120, 104, 42, 6);
      ctx.fillStyle = isTripped ? 'rgba(127, 29, 29, 0.92)' : 'rgba(17, 68, 49, 0.88)';
      ctx.fill();
      ctx.strokeStyle = isTripped ? '#EF4444' : '#34D399';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isTripped ? '▲ DIVERTING' : '● SAFE PASS', valveX, 137);
      ctx.fillStyle = isTripped ? '#FECACA' : '#B7EED6';
      ctx.font = '500 9px "IBM Plex Mono", monospace';
      ctx.fillText(isTripped ? 'SO₂ > 600 ppm' : 'Unit 2 Safe', valveX, 152);

      drawStepBadge(574, 46, '3', 'AI Valve', sel === 'valve');
      if (sel === 'valve') drawSelectionBracket(566, 112, 120, 300);

      // ============================================================
      // STEP 4: UNIT 2 — 20ft ISO CO2 CAPTURE SKID (CALF-20 WHEEL)
      // ============================================================
      const c2X = 706;
      const c2Y = 82;
      const c2W = 362;
      const c2H = 334;

      // ISO container mount pads + contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(c2X + 4, 415, c2W - 8, 5);
      ctx.fillStyle = '#3B463F';
      ctx.fillRect(c2X + 12, 412, 24, 6);
      ctx.fillRect(c2X + c2W - 36, 412, 24, 6);

      const c2Bg = ctx.createLinearGradient(c2X, c2Y, c2X, c2Y + c2H);
      c2Bg.addColorStop(0, '#182821');
      c2Bg.addColorStop(1, '#111B16');
      drawRoundedRect(c2X, c2Y, c2W, c2H, 6);
      ctx.fillStyle = c2Bg;
      ctx.fill();
      ctx.strokeStyle = '#2F4A3D';
      ctx.lineWidth = 2;
      ctx.stroke();

      // ISO corner steel castings
      ctx.fillStyle = '#3F5D4E';
      ctx.fillRect(c2X, c2Y, 10, 10);
      ctx.fillRect(c2X + c2W - 10, c2Y, 10, 10);
      ctx.fillRect(c2X, c2Y + c2H - 10, 10, 10);
      ctx.fillRect(c2X + c2W - 10, c2Y + c2H - 10, 10, 10);

      // 3D corrugated steel interior backing ribs
      for (let rx = c2X + 18; rx < c2X + c2W - 10; rx += 22) {
        ctx.strokeStyle = 'rgba(180, 214, 196, 0.04)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(rx, c2Y + 36);
        ctx.lineTo(rx, c2Y + c2H - 10);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rx + 3, c2Y + 36);
        ctx.lineTo(rx + 3, c2Y + c2H - 10);
        ctx.stroke();
      }

      // Container 2 header rail
      ctx.fillStyle = '#1E342A';
      drawRoundedRect(c2X + 2, c2Y + 2, c2W - 4, 32, 4);
      ctx.fill();
      ctx.fillStyle = '#E5EEE7';
      ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('UNIT 2 · CALF-20 CO₂ Capture Skid', c2X + 14, c2Y + 22);

      // Thermal Zone Chambers behind Rotary Drum
      const wCX = 828;
      const wCY = 248;
      const wR = 78;

      // Top Cool Adsorption Sector (35°C)
      drawRoundedRect(724, 144, 206, 100, 6);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#93D5F5';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('35°C ADSORB', 734, 162);

      // Bottom Warm Desorption Sector (70°C)
      drawRoundedRect(724, 250, 206, 100, 6);
      ctx.fillStyle = 'rgba(217, 152, 46, 0.11)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(235, 196, 117, 0.30)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#EBC475';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.fillText('70°C RELEASE', 734, 338);

      // Machined Outer Drum Housing Shadow Ring
      ctx.beginPath();
      ctx.arc(wCX, wCY, wR + 6, 0, Math.PI * 2);
      ctx.fillStyle = '#0D1310';
      ctx.fill();
      ctx.strokeStyle = '#4B6155';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rotating Monolithic CALF-20 Honeycomb Wheel
      ctx.save();
      ctx.translate(wCX, wCY);
      ctx.rotate(wheelAngle);

      ctx.beginPath();
      ctx.arc(0, 0, wR, 0, Math.PI * 2);
      ctx.fillStyle = '#15201B';
      ctx.fill();
      ctx.strokeStyle = '#3DA37A';
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Concentric ceramic-MOF honeycomb bands
      [64, 50, 36, 22].forEach((rad) => {
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(110, 231, 183, 0.28)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      });

      // Radial structural dividers (20 channels)
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.lineTo(Math.cos(a) * (wR - 2), Math.sin(a) * (wR - 2));
        ctx.strokeStyle = 'rgba(90, 189, 146, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Adsorbed CO2 pockets rotating with rotor channels
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.15;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 56, Math.sin(a) * 56, 3.8, 0, Math.PI * 2);
        ctx.fillStyle = '#4ADE80';
        ctx.fill();
      }

      // Machined central steel shaft hub with 6 radial hex bolts
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#38473F';
      ctx.fill();
      ctx.strokeStyle = '#9BAFA3';
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let b = 0; b < 6; b++) {
        const ba = (b / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ba) * 10, Math.sin(ba) * 10, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = '#C7D6CC';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#DCE6DF';
      ctx.fill();
      ctx.restore();

      // Stainless Clean Air Vent Silencer Stack (Top Right) + Louver Hood
      drawSteelPipe([[906, 192], [992, 192], [992, 134]], 14, '#132733');
      drawBoltedFlange(952, 192, true);
      ctx.fillStyle = '#5B6E64';
      ctx.fillRect(982, 130, 20, 7);
      ctx.strokeStyle = '#9BAFA3';
      ctx.lineWidth = 1;
      ctx.strokeRect(982, 130, 20, 7);
      ctx.fillStyle = '#93D5F5';
      ctx.font = '600 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('↑ CLEAN AIR', 992, 120);

      // Pressurized CO2 Output Pipe -> Domed Bullet Storage Tank
      drawSteelPipe([[906, 296], [954, 296]], 16, '#0E291D');
      drawBoltedFlange(934, 296, true);

      const tankX = 950;
      const tankY = 224;
      const tankW = 100;
      const tankH = 126;
      drawDomedVessel(
        tankX,
        tankY,
        tankW,
        tankH,
        ['#113C2C', '#1F6A4E', '#0D2E22'],
        '#52B788'
      );
      // Cylindrical vertical specular highlight + horizontal weld seam rings
      const tankShine = ctx.createLinearGradient(tankX + 16, tankY, tankX + 36, tankY);
      tankShine.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      tankShine.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = tankShine;
      ctx.fillRect(tankX + 16, tankY + 22, 20, tankH - 44);
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(tankX + 2, tankY + 26);
      ctx.lineTo(tankX + tankW - 2, tankY + 26);
      ctx.moveTo(tankX + 2, tankY + tankH - 26);
      ctx.lineTo(tankX + tankW - 2, tankY + tankH - 26);
      ctx.stroke();
      // Tank steel saddle legs
      ctx.fillStyle = '#4A5D52';
      ctx.fillRect(tankX + 18, 348, 6, 24);
      ctx.fillRect(tankX + tankW - 24, 348, 6, 24);
      drawDialGauge(tankX + tankW / 2, tankY + 14, -0.4);

      ctx.fillStyle = '#B7EED6';
      ctx.font = '600 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PURE CO₂ TANK', tankX + tankW / 2, tankY + 42);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 14px "IBM Plex Mono", monospace';
      ctx.fillText(
        `${curRes.co2CapturedTonnesPerYear.toLocaleString()}`,
        tankX + tankW / 2,
        tankY + 68
      );
      ctx.fillStyle = '#D1FAE5';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText('tonnes / yr', tankX + tankW / 2, tankY + 84);

      ctx.fillStyle = '#86EFAC';
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`₹${curRes.cctsRevenueLakhsYr}L CCTS`, tankX + tankW / 2, tankY + 108);

      // Container 2 bottom status bar
      ctx.fillStyle = '#111714';
      ctx.fillRect(c2X + 12, 380, c2W - 24, 22);
      ctx.fillStyle = '#97A89D';
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `70°C Low-Temp Release · ${curRes.calf20RegenEnergyKwhPerTonne} kWh/t (-${curRes.energyReductionPercent}% vs Amine) · ΔP ${curRes.pressureDropKpa} kPa`,
        c2X + c2W / 2,
        395
      );

      drawStepBadge(716, 46, '4', 'CO₂ Capture (Unit 2)', sel === 'unit2');
      if (sel === 'unit2') drawSelectionBracket(c2X - 4, c2Y - 4, c2W + 8, c2H + 8);

      // ============================================================
      // 2. FLUID GAS MICRO-PARTICLES WITH SOFT MOTION TRAILS
      // ============================================================
      const colorMap: Record<Particle['species'], string> = {
        ash: '#A3AEA7',
        so2: '#F2B84B',
        h2o: '#5AC8FA',
        co2: '#4ADE80',
        air: '#BAE6FD',
      };

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (playing) {
          p.prevX = p.x;
          p.prevY = p.y;
          p.life++;
          const sp = 1.9 * speedMult;

          if (p.stage === 'duct1') {
            if (p.x < 186) p.x += sp;
            else if (p.y < 226) p.y += sp;
            else p.x += sp;
            if (p.x >= 270) {
              if (p.species === 'ash') {
                p.stage = 'cyclone';
                p.angle = 0;
                p.radius = 22;
                p.x = cycX;
                p.y = 195;
                p.prevX = p.x;
                p.prevY = p.y;
              } else {
                p.stage = 'duct_mid';
              }
            }
          } else if (p.stage === 'cyclone') {
            p.angle += 0.22 * speedMult;
            p.y += 1.3 * speedMult;
            p.radius = Math.max(4, 24 - (p.y - 195) * 0.16);
            p.x = cycX + Math.cos(p.angle) * p.radius;
            if (p.y > 316) Object.assign(p, spawnParticle());
          } else if (p.stage === 'duct_mid') {
            p.x += sp;
            p.y += (200 - p.y) * 0.12;
            if (p.x >= 418) {
              if ((p.species === 'so2' || p.species === 'h2o') && (!isTripped || Math.random() < 0.45)) {
                p.stage = 'scrubber';
              } else {
                p.stage = 'valve_pipe';
              }
            }
          } else if (p.stage === 'scrubber') {
            p.x += sp * 0.24;
            p.y += (Math.random() - 0.45) * 1.1;
            if (p.x > 512 || p.life > 190) Object.assign(p, spawnParticle());
          } else if (p.stage === 'valve_pipe') {
            p.x += sp;
            p.y += (valveY - p.y) * 0.15;
            if (p.x >= valveX - 8 && p.x <= valveX + 4 && isTripped) {
              p.stage = 'bypass_down';
              p.x = valveX - 8;
            } else if (p.x >= 725) {
              p.stage = 'wheel_in';
            }
          } else if (p.stage === 'bypass_down') {
            p.y += sp * 1.1;
            if (p.y >= 348) {
              p.stage = 'bypass_tank';
              p.life = 0;
            }
          } else if (p.stage === 'bypass_tank') {
            p.x = valveX + Math.sin(p.life * 0.18) * 26;
            p.y = 364 + Math.cos(p.life * 0.15) * 12;
            if (p.life > 45) {
              if (p.species === 'so2' || p.species === 'h2o') {
                Object.assign(p, spawnParticle());
              } else {
                p.stage = 'bypass_up';
                p.x = valveX + 10;
              }
            }
          } else if (p.stage === 'bypass_up') {
            p.y -= sp * 1.1;
            if (p.y <= valveY) {
              p.y = valveY;
              p.x = valveX + 14;
              p.stage = 'valve_pipe';
            }
          } else if (p.stage === 'wheel_in') {
            p.x += sp;
            p.y += (196 - p.y) * 0.08;
            if (p.x >= wCX - 28) {
              if (p.species === 'air') {
                p.stage = 'air_out';
              } else {
                p.species = 'co2';
                p.stage = 'wheel_ride';
                p.angle = -Math.PI * 0.65;
                p.radius = 48 + Math.random() * 14;
              }
            }
          } else if (p.stage === 'wheel_ride') {
            p.angle += 0.032 * speedMult;
            p.x = wCX + Math.cos(p.angle) * p.radius;
            p.y = wCY + Math.sin(p.angle) * p.radius;
            if (p.angle >= Math.PI * 0.35) {
              p.stage = 'co2_out';
              p.y = 296;
            }
          } else if (p.stage === 'co2_out') {
            p.x += sp * 1.1;
            p.y += (296 - p.y) * 0.15;
            if (p.x >= 956) Object.assign(p, spawnParticle());
          } else if (p.stage === 'air_out') {
            if (p.x < 992) {
              p.x += sp * 1.1;
              p.y += (192 - p.y) * 0.12;
            } else {
              p.y -= sp * 1.2;
            }
            if (p.y <= 130) Object.assign(p, spawnParticle());
          }
        }

        const c = colorMap[p.species];
        // Motion trail streak (makes fluid gas movement look realistic and readable)
        const dx = p.x - p.prevX;
        const dy = p.y - p.prevY;
        if (dx * dx + dy * dy < 120) {
          ctx.beginPath();
          ctx.moveTo(p.prevX - dx * 1.8, p.prevY - dy * 1.8);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = c;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Core luminous micro-particle
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        const r = p.species === 'co2' || p.species === 'so2' ? 3.2 : 2.6;
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  const unitInfo: Record<
    UnitId,
    { title: string; inputText: string; actionText: string; outputText: string }
  > = {
    stack: {
      title: 'Step 1 · Factory Exhaust Stack',
      inputText: `${input.co2Percent}% CO₂ · ${input.so2Ppm} ppm SO₂`,
      actionText: `Draws ${input.flowRateNm3Hr.toLocaleString()} Nm³/h hot flue gas at ${input.smokeTempC}°C`,
      outputText: 'Insulated steel duct feeds Unit 1',
    },
    unit1: {
      title: 'Step 2 · Unit 1 (Dust & Sulfur Cleaning)',
      inputText: `Ash + ${input.so2Ppm} ppm SO₂ + ${input.moisturePercent}% Steam`,
      actionText: `Cyclone traps 99.2% ash · MFM-300 bed scrubs sulfur (${result.stage2BreakthroughHours}h life)`,
      outputText: `${result.gypsumProducedTonnesPerYear} t/yr sellable Gypsum + Clean CO₂ gas`,
    },
    valve: {
      title: 'Step 3 · AI Safety Bypass Valve',
      inputText: `Monitoring SO₂ (${input.so2Ppm} ppm) & Bed Life (${result.stage2BreakthroughHours}h)`,
      actionText: result.bypassValveTriggered
        ? 'TRIPPED: Diverting sulfur spike into Backup Guard Tank'
        : 'SAFE: Passing scrubbed gas straight to Unit 2',
      outputText: 'Guarantees zero sulfur damage to Unit 2',
    },
    unit2: {
      title: 'Step 4 · Unit 2 (CO₂ Capture Wheel)',
      inputText: 'Sulfur-free flue gas enters 35°C cool zone',
      actionText: `CALF-20 rotor traps CO₂ and releases it at 70°C (${result.calf20RegenEnergyKwhPerTonne} kWh/t)`,
      outputText: `${result.co2CapturedTonnesPerYear.toLocaleString()} t/yr Pure CO₂ (₹${result.cctsRevenueLakhsYr}L CCTS) + Clean Air`,
    },
  };

  const activeInfo = unitInfo[selectedUnit];

  return (
    <section
      className={`bg-[#141C18]/92 backdrop-blur-sm rounded-xl border transition-all overflow-hidden ${
        highlighted
          ? 'border-[#10B981] ring-2 ring-[#10B981]/30'
          : 'border-[#25322A]'
      }`}
    >
      {/* Clean Single-Row Viewport Header */}
      <div className="px-5 py-3 border-b border-[#243129] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <h2 className="font-semibold text-[#F1F6F2]">{factoryName}</h2>
          <span className="text-[#4B5E52]" aria-hidden="true">·</span>
          {result.bypassValveTriggered ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-400">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>High Sulfur Bypass Active</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#34D399]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Normal Operation</span>
            </span>
          )}
        </div>

        {/* Particle Color Legend + Pause/Play */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="hidden sm:flex items-center gap-3 text-xs text-[#9BB0A3]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#A3AEA7]" />
              Ash
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F2B84B]" />
              SO₂
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#5AC8FA]" />
              Steam
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
              CO₂
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2D3B32] bg-[#0E1411] hover:bg-[#1A241E] text-xs font-medium text-[#EEF4F0] transition-colors cursor-pointer"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Resume</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* High-DPI Real-Time Industrial Canvas Viewport */}
      <div className="relative bg-[#101512] aspect-[1100/474] w-full">
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          aria-label="Real-time realistic two-container carbon and sulfur capture plant"
        />

        {/* Accessible Clickable Hit-Targets for the 4 Units */}
        <button
          type="button"
          onClick={() => setSelectedUnit('stack')}
          aria-label="Inspect Step 1: Factory Exhaust Stack"
          className="absolute left-[2.5%] top-[10%] w-[13%] h-[78%] cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
        />
        <button
          type="button"
          onClick={() => setSelectedUnit('unit1')}
          aria-label="Inspect Step 2: Unit 1 Dust and Sulfur Cleaning Skid"
          className="absolute left-[21%] top-[10%] w-[29%] h-[78%] cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
        />
        <button
          type="button"
          onClick={() => setSelectedUnit('valve')}
          aria-label="Inspect Step 3: AI Safety Bypass Valve and Backup Tank"
          className="absolute left-[51.5%] top-[10%] w-[11.5%] h-[78%] cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
        />
        <button
          type="button"
          onClick={() => setSelectedUnit('unit2')}
          aria-label="Inspect Step 4: Unit 2 CALF-20 CO2 Capture Skid"
          className="absolute left-[64%] top-[10%] w-[33.5%] h-[78%] cursor-pointer focus-visible:outline-2 focus-visible:outline-emerald-400 rounded"
        />
      </div>

      {/* Concise 1-Row Unit Inspector Strip */}
      <div className="px-5 py-3.5 bg-[#101613] border-t border-[#243129] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'stack', label: '1. Stack' },
              { id: 'unit1', label: '2. Unit 1' },
              { id: 'valve', label: '3. AI Valve' },
              { id: 'unit2', label: '4. Unit 2' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedUnit(item.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedUnit === item.id
                  ? 'bg-[#10B981] text-[#052419] font-semibold'
                  : 'text-[#9BB0A3] hover:bg-[#1D2821] hover:text-[#F1F6F2]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 lg:gap-6 flex-1 lg:pl-4 lg:border-l border-[#243129] text-xs">
          <div>
            <div className="text-[#7E9486] font-medium mb-0.5">Goes In</div>
            <div className="text-[#E6EFE9] font-medium">{activeInfo.inputText}</div>
          </div>
          <div>
            <div className="text-[#7E9486] font-medium mb-0.5">What It Does</div>
            <div className="text-[#E6EFE9] font-medium">{activeInfo.actionText}</div>
          </div>
          <div>
            <div className="text-[#7E9486] font-medium mb-0.5">Comes Out</div>
            <div className="text-[#34D399] font-semibold">{activeInfo.outputText}</div>
          </div>
        </div>
      </div>
    </section>
  );
};
