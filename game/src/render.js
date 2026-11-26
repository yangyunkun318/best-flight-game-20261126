// All drawing: sky, projected terrain, runways, rings, the jet and the HUD.
// The world is real 3D (a camera behind the plane, perspective projection);
// the terrain is drawn as view-aligned strips, far to near.
import { CFG } from './config.js';
import { terrainHeight, isOverRunway } from './world.js';
import { clamp, lerp } from './random.js';

function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function makeCamera(plane, w, h) {
  const cp = Math.cos(plane.pitch);
  const fwd = [
    Math.sin(plane.heading) * cp,
    Math.sin(plane.pitch),
    Math.cos(plane.heading) * cp,
  ];
  let right = [Math.cos(plane.heading), 0, -Math.sin(plane.heading)];
  let up = cross(fwd, right);
  const bank = plane.roll * 0.7;
  const cb = Math.cos(bank);
  const sb = Math.sin(bank);
  const r2 = [
    right[0] * cb + up[0] * sb,
    right[1] * cb + up[1] * sb,
    right[2] * cb + up[2] * sb,
  ];
  const u2 = [
    up[0] * cb - right[0] * sb,
    up[1] * cb - right[1] * sb,
    up[2] * cb - right[2] * sb,
  ];
  right = r2;
  up = u2;
  const pos = [
    plane.x - fwd[0] * CFG.camBehind,
    plane.y - fwd[1] * CFG.camBehind + CFG.camAbove,
    plane.z - fwd[2] * CFG.camBehind,
  ];
  const focal = (h / 2) / Math.tan(CFG.fov / 2);
  return { pos, fwd, right, up, focal, w, h, cy: h * 0.46 };
}

function project(p, cam) {
  const dx = p[0] - cam.pos[0];
  const dy = p[1] - cam.pos[1];
  const dz = p[2] - cam.pos[2];
  const cx = dx * cam.right[0] + dy * cam.right[1] + dz * cam.right[2];
  const cy = dx * cam.up[0] + dy * cam.up[1] + dz * cam.up[2];
  const cz = dx * cam.fwd[0] + dy * cam.fwd[1] + dz * cam.fwd[2];
  if (cz < 2) return null;
  const s = cam.focal / cz;
  return { x: cam.w / 2 + cx * s, y: cam.cy - cy * s, s, cz };
}

function mix(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgb(c, a) {
  return a === undefined
    ? `rgb(${c[0]},${c[1]},${c[2]})`
    : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

const C = {
  grassLow: [77, 122, 58],
  grassHigh: [125, 155, 82],
  rock: [110, 98, 88],
  snow: [238, 243, 247],
  water: [47, 111, 158],
  haze: [247, 201, 139],
  runway: [44, 47, 54],
  mark: [242, 242, 232],
  pine: [34, 74, 40],
};

function groundColor(h, slope, depth) {
  let c;
  if (h <= CFG.waterLevel + 0.4) c = C.water;
  else if (h > 215) c = C.snow;
  else if (h > 130) c = mix(C.rock, C.snow, (h - 130) / 85);
  else if (h > 55) c = mix(C.grassHigh, C.rock, (h - 55) / 75);
  else c = mix(C.grassLow, C.grassHigh, clamp(h / 55, 0, 1));
  const shade = clamp(1 - slope * 0.35, 0.55, 1.08);
  c = [c[0] * shade, c[1] * shade, c[2] * shade];
  const haze = clamp((depth - 260) / 750, 0, 0.72);
  return rgb(mix(c, C.haze, haze));
}

function drawSky(ctx, cam, plane) {
  const w = cam.w;
  const h = cam.h;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, CFG.skyTop);
  g.addColorStop(0.45, CFG.skyMid);
  g.addColorStop(0.62, CFG.skyLow);
  g.addColorStop(1, '#e8b07e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun: fixed world direction, ahead and to the left, low in the sky.
  const sunDir = [-0.45, 0.42, 0.78];
  const sp = project(
    [cam.pos[0] + sunDir[0] * 800, cam.pos[1] + sunDir[1] * 800, cam.pos[2] + sunDir[2] * 800],
    cam,
  );
  if (sp) {
    const glow = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 190);
    glow.addColorStop(0, 'rgba(255,243,196,0.95)');
    glow.addColorStop(0.25, 'rgba(255,220,140,0.55)');
    glow.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sp.x - 200, sp.y - 200, 400, 400);
    ctx.fillStyle = CFG.sunColor;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  void plane;
}

function drawClouds(ctx, cam, clouds) {
  ctx.save();
  for (const cl of clouds) {
    const p = project([cl.x, cl.y, cl.z], cam);
    if (!p) continue;
    const r = cl.s * p.s;
    if (r < 2) continue;
    ctx.fillStyle = `rgba(255,255,255,${cl.a * 0.85})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.34, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x - r * 0.55, p.y + r * 0.06, r * 0.6, r * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(p.x + r * 0.55, p.y + r * 0.05, r * 0.65, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTerrain(ctx, cam) {
  const depths = [];
  for (let d = 950; d > 150; d -= 55) depths.push(d);
  for (let d = 150; d > 40; d -= 24) depths.push(d);
  for (let d = 40; d >= 2; d -= 6) depths.push(d);
  let prev = null;
  let prevD = 0;
  for (const d of depths) {
    const pts = [];
    const cx = cam.pos[0] + cam.fwd[0] * d;
    const cy = cam.pos[1] + cam.fwd[1] * d;
    const cz = cam.pos[2] + cam.fwd[2] * d;
    for (let t = -850; t <= 850; t += 45) {
      const wx = cx + cam.right[0] * t;
      const wz = cz + cam.right[2] * t;
      const wy = terrainHeight(wx, wz);
      pts.push({ p: project([wx, wy, wz], cam), h: wy, x: wx });
    }
    if (prev) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = prev[i];
        const b = prev[i + 1];
        const c = pts[i + 1];
        const e = pts[i];
        if (!a.p || !b.p || !c.p || !e.p) continue;
        const slope = Math.abs(b.h - a.h) / 45;
        ctx.fillStyle = groundColor((a.h + b.h) / 2, slope, d);
        ctx.beginPath();
        ctx.moveTo(a.p.x, a.p.y);
        ctx.lineTo(b.p.x, b.p.y);
        ctx.lineTo(c.p.x, c.p.y);
        ctx.lineTo(e.p.x, e.p.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    prev = pts;
    prevD = d;
  }
  void prevD;
}

function drawTrees(ctx, cam, trees) {
  ctx.save();
  for (const tr of trees) {
    const gy = terrainHeight(tr.x, tr.z);
    if (gy <= CFG.waterLevel + 0.5) continue;
    const base = project([tr.x, gy, tr.z], cam);
    if (!base || base.cz > 700) continue;
    const top = project([tr.x, gy + tr.h, tr.z], cam);
    if (!top) continue;
    const wpx = Math.max(1.5, tr.w * base.s * 0.5);
    ctx.fillStyle = rgb(mix(C.pine, C.haze, clamp((base.cz - 260) / 750, 0, 0.6)));
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(base.x - wpx, base.y);
    ctx.lineTo(base.x + wpx, base.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawRunway(ctx, cam, rw) {
  const segs = Math.ceil(rw.length / 25);
  for (let i = 0; i < segs; i++) {
    const z0 = rw.z0 + i * 25;
    const z1 = z0 + 25;
    const y = 7.2;
    const a = project([rw.x - rw.width / 2, y, z0], cam);
    const b = project([rw.x + rw.width / 2, y, z0], cam);
    const c = project([rw.x + rw.width / 2, y, z1], cam);
    const d = project([rw.x - rw.width / 2, y, z1], cam);
    if (!a || !b || !c || !d) continue;
    const haze = clamp((a.cz - 260) / 750, 0, 0.6);
    ctx.fillStyle = rgb(mix(C.runway, C.haze, haze));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
    // Centreline dash on every other segment.
    if (i % 2 === 0) {
      const m1 = project([rw.x - 0.9, y + 0.15, z0 + 6], cam);
      const m2 = project([rw.x + 0.9, y + 0.15, z0 + 6], cam);
      const m3 = project([rw.x + 0.9, y + 0.15, z0 + 18], cam);
      const m4 = project([rw.x - 0.9, y + 0.15, z0 + 18], cam);
      if (m1 && m2 && m3 && m4) {
        ctx.fillStyle = rgb(mix(C.mark, C.haze, haze));
        ctx.beginPath();
        ctx.moveTo(m1.x, m1.y);
        ctx.lineTo(m2.x, m2.y);
        ctx.lineTo(m3.x, m3.y);
        ctx.lineTo(m4.x, m4.y);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // Threshold bars at both ends.
  for (const z of [rw.z0 + 8, rw.z0 + rw.length - 14]) {
    for (const off of [-9, -3, 3, 9]) {
      const a = project([rw.x + off - 2.2, 7.35, z], cam);
      const b = project([rw.x + off + 2.2, 7.35, z], cam);
      const c = project([rw.x + off + 2.2, 7.35, z + 7], cam);
      const d = project([rw.x + off - 2.2, 7.35, z + 7], cam);
      if (!a || !b || !c || !d) continue;
      ctx.fillStyle = rgb(C.mark);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawRings(ctx, cam, rings, nextIdx, time) {
  ctx.save();
  for (let i = 0; i < rings.length; i++) {
    const ring = rings[i];
    const p = project([ring.x, ring.y, ring.z], cam);
    if (!p || p.cz > 1400) continue;
    const face = clamp(Math.abs(Math.cos(cam.fwd[0] ? Math.atan2(cam.fwd[0], cam.fwd[2]) : 0)) * 0.85 + 0.15, 0.18, 1);
    const rs = ring.r * p.s;
    if (rs < 1.5) continue;
    const isNext = i === nextIdx;
    const passed = ring.passed;
    const pulse = isNext ? 1 + Math.sin(time * 5) * 0.12 : 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, face);
    ctx.lineWidth = Math.max(3, rs * 0.14 * pulse);
    if (passed) {
      ctx.strokeStyle = 'rgba(125,255,138,0.55)';
      ctx.shadowBlur = 0;
    } else if (ring.bonus) {
      ctx.strokeStyle = CFG.ringGreen;
      ctx.shadowColor = CFG.ringGreen;
      ctx.shadowBlur = 22;
    } else {
      ctx.strokeStyle = isNext ? CFG.ringGold : 'rgba(255,194,51,0.75)';
      ctx.shadowColor = CFG.ringGold;
      ctx.shadowBlur = isNext ? 26 : 12;
    }
    ctx.beginPath();
    ctx.arc(0, 0, rs * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.5, rs * 0.05);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, rs * pulse * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (isNext && rs > 6) {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.max(13, Math.min(22, rs * 0.5))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(p.cz)} m`, p.x, p.y + rs * face + 26);
    }
  }
  ctx.restore();
}

function drawPlaneShadow(ctx, cam, plane) {
  const gy = terrainHeight(plane.x, plane.z);
  const above = plane.y - gy;
  if (above > 140 || above < 0) return;
  const p = project([plane.x, gy + 0.6, plane.z], cam);
  if (!p) return;
  const r = clamp(90 * p.s, 3, 60);
  ctx.fillStyle = `rgba(10,14,20,${clamp(0.35 - above * 0.002, 0.06, 0.35)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlane(ctx, cam, plane) {
  const w = cam.w;
  const h = cam.h;
  const cx = w / 2;
  const cy = h * 0.60;
  const S = clamp(w / 1280, 0.7, 1.4);
  const bob = Math.sin(performance.now() / 240) * 1.5 * S;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(plane.roll);
  ctx.scale(S, S);
  // Engine glow
  const glow = 0.5 + plane.throttle * 0.9;
  ctx.save();
  ctx.globalAlpha = 0.75 * glow;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.ellipse(-16, 26, 7, 14 * glow, 0, 0, Math.PI * 2);
  ctx.ellipse(16, 26, 7, 14 * glow, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Wings (swept back, seen from behind)
  const wingGrad = ctx.createLinearGradient(0, -10, 0, 34);
  wingGrad.addColorStop(0, '#8fa8c4');
  wingGrad.addColorStop(1, '#4a5d78');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.lineTo(-86, 30);
  ctx.lineTo(-78, 38);
  ctx.lineTo(-6, 22);
  ctx.closePath();
  ctx.moveTo(8, 2);
  ctx.lineTo(86, 30);
  ctx.lineTo(78, 38);
  ctx.lineTo(6, 22);
  ctx.closePath();
  ctx.fill();
  // Tailplane
  ctx.fillStyle = '#5d7089';
  ctx.beginPath();
  ctx.moveTo(-6, -26);
  ctx.lineTo(-34, -12);
  ctx.lineTo(-30, -6);
  ctx.lineTo(-4, -16);
  ctx.closePath();
  ctx.moveTo(6, -26);
  ctx.lineTo(34, -12);
  ctx.lineTo(30, -6);
  ctx.lineTo(4, -16);
  ctx.closePath();
  ctx.fill();
  // Vertical fin
  ctx.fillStyle = '#3d4f68';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(7, -18);
  ctx.lineTo(-7, -18);
  ctx.closePath();
  ctx.fill();
  // Fuselage
  const bodyGrad = ctx.createLinearGradient(-12, 0, 12, 0);
  bodyGrad.addColorStop(0, '#aebfd4');
  bodyGrad.addColorStop(0.5, '#e8eef5');
  bodyGrad.addColorStop(1, '#7d92ac');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.quadraticCurveTo(11, -30, 12, -6);
  ctx.quadraticCurveTo(13, 16, 8, 30);
  ctx.lineTo(-8, 30);
  ctx.quadraticCurveTo(-13, 16, -12, -6);
  ctx.quadraticCurveTo(-11, -30, 0, -46);
  ctx.fill();
  // Canopy
  ctx.fillStyle = '#1e3a5f';
  ctx.beginPath();
  ctx.ellipse(0, -24, 5.5, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(-1.5, -28, 2, 6, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Wingtip nav lights
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(-84, 33, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4dff88';
  ctx.beginPath();
  ctx.arc(84, 33, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function render(ctx, game, time) {
  const { plane, rings, nextRing, clouds, trees, state } = game;
  const w = ctx.canvas.clientWidth || ctx.canvas.width;
  const h = ctx.canvas.clientHeight || ctx.canvas.height;
  const cam = makeCamera(plane, w, h);
  drawSky(ctx, cam, plane);
  drawClouds(ctx, cam, clouds);
  drawTerrain(ctx, cam);
  drawTrees(ctx, cam, trees);
  drawRunway(ctx, cam, CFG.runwayA);
  drawRunway(ctx, cam, CFG.runwayB);
  drawPlaneShadow(ctx, cam, plane);
  drawRings(ctx, cam, rings, nextRing, time);
  drawPlane(ctx, cam, plane);
  drawHUD(ctx, game, w, h);
  // Vignette
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
  void state;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,16,28,0.62)';
  ctx.strokeStyle = 'rgba(140,200,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function drawHUD(ctx, game, w, h) {
  const { plane, score, ringsPassed, fuel, state, message, messageAt, time } = game;
  const u = Math.min(w, h) / 800; // UI scale
  ctx.save();
  ctx.textBaseline = 'middle';
  // Top-left: ALT / SPD / HDG
  panel(ctx, 14, 12, 300 * u + 40, 74);
  ctx.fillStyle = '#9fd4ff';
  ctx.font = `600 ${13 * u + 4}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  const altFt = Math.round(plane.y * 3.28);
  const spdKt = Math.round(plane.speed * 1.94);
  const hdg = ((Math.round((plane.heading * 180) / Math.PI) % 360) + 360) % 360;
  ctx.fillText('ALT', 26, 30);
  ctx.fillText('SPD', 26, 56);
  ctx.fillText('HDG', 26, 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${22 * u + 4}px ui-monospace, monospace`;
  ctx.fillText(`${altFt} ft`, 92, 30);
  ctx.fillText(`${spdKt} kt`, 92, 56);
  ctx.fillText(`${String(hdg).padStart(3, '0')}°`, 92, 80);
  // Top-right: throttle, fuel, score
  panel(ctx, w - 264, 12, 250, 74);
  ctx.fillStyle = '#9fd4ff';
  ctx.font = `600 ${13 * u + 4}px system-ui, sans-serif`;
  ctx.fillText('THR', w - 252, 30);
  ctx.fillText('FUEL', w - 252, 56);
  ctx.fillText('SCORE', w - 252, 80);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${22 * u + 4}px ui-monospace, monospace`;
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, w - 178, 30);
  ctx.fillText(`${score}`, w - 178, 80);
  const fuelW = 86;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(w - 178, 48, fuelW, 14);
  ctx.fillStyle = fuel < 20 ? '#ff5d4d' : '#7dff8a';
  ctx.fillRect(w - 178, 48, fuelW * clamp(fuel / 100, 0, 1), 14);
  // Rings tally under the top bar, centred
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold ${17 * u + 4}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`RINGS  ${ringsPassed} / ${CFG.ringCount}`, w / 2, 24);
  // Compass strip
  const cx = w / 2;
  const cy = 58;
  ctx.fillStyle = 'rgba(8,16,28,0.5)';
  ctx.fillRect(cx - 150, cy - 12, 300, 24);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = `${12 * u + 3}px ui-monospace, monospace`;
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((hdg + d) % 360 + 360) % 360;
    const x = cx + (d / 60) * 140;
    const label = deg % 90 === 0 ? ['N', 'E', 'S', 'W'][(deg / 90) % 4] : String(deg);
    ctx.fillText(label, x, cy);
  }
  ctx.fillStyle = '#ffc233';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 16);
  ctx.lineTo(cx - 5, cy + 24);
  ctx.lineTo(cx + 5, cy + 24);
  ctx.closePath();
  ctx.fill();
  // Artificial horizon, bottom-left
  const gx = 92;
  const gy = h - 92;
  const gr = 62;
  ctx.save();
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(gx, gy);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch, -0.5, 0.5) * gr * 1.6;
  ctx.fillStyle = '#3f8fd2';
  ctx.fillRect(-gr, -gr - pitchPx, gr * 2, gr + pitchPx);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-gr, pitchPx, gr * 2, gr - pitchPx + 1);
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-gr, pitchPx);
  ctx.lineTo(gr, pitchPx);
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#cfe8ff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(gx, gy, gr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffc233';
  ctx.beginPath();
  ctx.moveTo(gx - 26, gy);
  ctx.lineTo(gx - 6, gy);
  ctx.lineTo(gx, gy - 6);
  ctx.lineTo(gx + 6, gy);
  ctx.lineTo(gx + 26, gy);
  ctx.lineTo(gx + 6, gy + 2);
  ctx.lineTo(gx - 6, gy + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9fd4ff';
  ctx.font = `600 ${12 * u + 3}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('ATTITUDE', gx - gr, gy + gr + 18);
  // Centre reticle
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.46, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 18, h * 0.46);
  ctx.lineTo(w / 2 - 8, h * 0.46);
  ctx.moveTo(w / 2 + 8, h * 0.46);
  ctx.lineTo(w / 2 + 18, h * 0.46);
  ctx.moveTo(w / 2, h * 0.46 - 18);
  ctx.lineTo(w / 2, h * 0.46 - 8);
  ctx.moveTo(w / 2, h * 0.46 + 8);
  ctx.lineTo(w / 2, h * 0.46 + 18);
  ctx.stroke();
  // Transient message
  if (message && time - messageAt < 2.4) {
    ctx.fillStyle = '#ffe9a8';
    ctx.font = `bold ${30 * u + 6}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(message, w / 2, h * 0.30);
  }
  // State overlays
  if (state === 'title') {
    ctx.fillStyle = 'rgba(6,12,24,0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${54 * u + 10}px system-ui, sans-serif`;
    ctx.fillText('FALCON RIDGE', w / 2, h * 0.30);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `600 ${22 * u + 4}px system-ui, sans-serif`;
    ctx.fillText('Fly the valley. Thread the rings. Land it clean.', w / 2, h * 0.30 + 44);
    ctx.fillStyle = '#dcefff';
    ctx.font = `${17 * u + 4}px system-ui, sans-serif`;
    ctx.fillText('↑ ↓ pitch      ← → bank & turn      SHIFT throttle up      CTRL throttle down', w / 2, h * 0.46);
    ctx.fillText('Mouse: hold to steer toward the pointer      SPACE airbrake      P pause      R restart', w / 2, h * 0.46 + 30);
    ctx.fillStyle = '#7dff8a';
    ctx.font = `bold ${24 * u + 4}px system-ui, sans-serif`;
    ctx.fillText('Press ENTER to take off', w / 2, h * 0.60);
  } else if (state === 'paused') {
    ctx.fillStyle = 'rgba(6,12,24,0.5)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${40 * u + 8}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', w / 2, h * 0.42);
    ctx.fillStyle = '#dcefff';
    ctx.font = `${18 * u + 4}px system-ui, sans-serif`;
    ctx.fillText('P to resume — R to restart', w / 2, h * 0.42 + 40);
  } else if (state === 'crashed') {
    ctx.fillStyle = 'rgba(40,6,6,0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff8d7a';
    ctx.font = `bold ${44 * u + 8}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('CRASHED', w / 2, h * 0.40);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${26 * u + 4}px system-ui, sans-serif`;
    ctx.fillText(`Score ${score} — Rings ${ringsPassed}/${CFG.ringCount}`, w / 2, h * 0.40 + 48);
    ctx.fillStyle = '#dcefff';
    ctx.font = `${18 * u + 4}px system-ui, sans-serif`;
    ctx.fillText('Press R to fly again', w / 2, h * 0.40 + 88);
  } else if (state === 'landed') {
    ctx.fillStyle = 'rgba(6,24,12,0.45)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7dff8a';
    ctx.font = `bold ${44 * u + 8}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('TOUCHDOWN!', w / 2, h * 0.40);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${26 * u + 4}px system-ui, sans-serif`;
    ctx.fillText(`Score ${score} — Rings ${ringsPassed}/${CFG.ringCount}`, w / 2, h * 0.40 + 48);
    ctx.fillStyle = '#dcefff';
    ctx.font = `${18 * u + 4}px system-ui, sans-serif`;
    ctx.fillText('Press R to fly the course again', w / 2, h * 0.40 + 88);
  }
  ctx.restore();
}

export { isOverRunway };
