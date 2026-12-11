/* Procedural canvas textures (no image files needed). */
import * as THREE from 'three';
import { path2d } from './icons.js';
import { mulberry } from './stages.js';

const mk = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
export const toTex = (c, repeat) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f >= 1) { const k = f - 1; r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= f; g *= f; b *= f; }
  return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
}

/* 2x2 cells (128px) of floor for a world */
export function floorCanvas(w, seed = 1) {
  const R = mulberry(seed * 77 + w.id.length * 13);
  return mk(128, 128, (x) => {
    for (let cy = 0; cy < 2; cy++) for (let cx = 0; cx < 2; cx++) {
      const ox = cx * 64, oy = cy * 64, base = (cx + cy) % 2 ? w.floorB : w.floorA;
      x.fillStyle = base; x.fillRect(ox, oy, 64, 64);
      x.save(); x.beginPath(); x.rect(ox, oy, 64, 64); x.clip();
      const L = shade(base, 1.18), D = shade(base, 0.82);
      switch (w.id) {
        case 'grass':
          for (let i = 0; i < 46; i++) { const px = ox + R() * 64, py = oy + R() * 64; x.strokeStyle = R() < 0.5 ? L : D; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (R() - 0.5) * 3, py - 3 - R() * 5); x.stroke(); }
          for (let i = 0; i < 2; i++) { x.fillStyle = ['#ffffff', '#ffe066', '#ff9ad6'][Math.floor(R() * 3)]; x.beginPath(); x.arc(ox + 6 + R() * 52, oy + 6 + R() * 52, 1.8, 0, 7); x.fill(); }
          break;
        case 'desert':
          x.lineWidth = 2; for (let i = 0; i < 4; i++) { x.strokeStyle = i % 2 ? L : D; x.globalAlpha = 0.35; x.beginPath(); const yy = oy + 8 + i * 15; x.moveTo(ox, yy); x.bezierCurveTo(ox + 20, yy - 6, ox + 40, yy + 6, ox + 64, yy); x.stroke(); }
          x.globalAlpha = 0.5; for (let i = 0; i < 24; i++) { x.fillStyle = R() < 0.5 ? L : D; x.fillRect(ox + R() * 64, oy + R() * 64, 1.5, 1.5); }
          break;
        case 'ice':
          x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.2;
          for (let i = 0; i < 2; i++) { x.beginPath(); let px = ox + R() * 64, py = oy + R() * 64; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - 0.5) * 22; py += (R() - 0.5) * 22; x.lineTo(px, py); } x.stroke(); }
          x.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 6; i++) x.fillRect(ox + R() * 64, oy + R() * 64, 2, 2);
          { const g = x.createLinearGradient(ox, oy, ox + 64, oy + 64); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(ox, oy, 64, 64); }
          break;
        case 'lava':
          x.shadowColor = '#ff6a1e'; x.shadowBlur = 6; x.strokeStyle = '#ff8a2e'; x.lineWidth = 1.6;
          for (let i = 0; i < 3; i++) { x.beginPath(); let px = ox + R() * 64, py = oy + R() * 64; x.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (R() - 0.5) * 26; py += (R() - 0.5) * 26; x.lineTo(px, py); } x.stroke(); }
          x.shadowBlur = 0; x.fillStyle = '#ffb347'; for (let i = 0; i < 5; i++) x.fillRect(ox + R() * 64, oy + R() * 64, 1.5, 1.5);
          break;
        case 'ocean':
          x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 1.4;
          for (let i = 0; i < 4; i++) { const yy = oy + i * 16; x.beginPath(); x.moveTo(ox, yy); x.lineTo(ox + 64, yy); x.stroke(); const jx = ox + 10 + R() * 44; x.beginPath(); x.moveTo(jx, yy); x.lineTo(jx, yy + 16); x.stroke(); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(jx - 7, yy + 4, 1.5, 1.5); x.fillRect(jx + 6, yy + 10, 1.5, 1.5); }
          x.strokeStyle = 'rgba(255,255,255,.1)'; for (let i = 0; i < 10; i++) { const yy = oy + R() * 64, xx = ox + R() * 40; x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx + 12 + R() * 14, yy); x.stroke(); }
          break;
        case 'space':
          x.strokeStyle = 'rgba(80,220,255,.32)'; x.lineWidth = 1.2; x.strokeRect(ox + 1, oy + 1, 62, 62);
          x.strokeStyle = 'rgba(255,80,220,.18)'; x.beginPath(); x.moveTo(ox + 32, oy); x.lineTo(ox + 32, oy + 64); x.moveTo(ox, oy + 32); x.lineTo(ox + 64, oy + 32); x.stroke();
          x.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 5; i++) x.fillRect(ox + R() * 64, oy + R() * 64, 1.5, 1.5);
          break;
        default: // haunt cobbles
          x.strokeStyle = 'rgba(0,0,0,.32)'; x.lineWidth = 1.5;
          for (let i = 0; i < 7; i++) { const px = ox + R() * 52, py = oy + R() * 52, sw = 10 + R() * 8, sh = 8 + R() * 6; x.fillStyle = R() < 0.5 ? L : D; x.globalAlpha = 0.35; x.fillRect(px, py, sw, sh); x.globalAlpha = 1; x.strokeRect(px, py, sw, sh); }
          x.fillStyle = 'rgba(120,200,70,.22)'; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(ox + R() * 64, oy + R() * 64, 3 + R() * 4, 0, 7); x.fill(); }
      }
      x.restore();
      x.strokeStyle = 'rgba(0,0,0,.07)'; x.strokeRect(ox + 0.5, oy + 0.5, 63, 63);
    }
  });
}
export function stoneCanvas(base) {
  const R = mulberry(5);
  return mk(64, 64, (x) => {
    x.fillStyle = base; x.fillRect(0, 0, 64, 64);
    x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = 2;
    for (let r = 0; r < 2; r++) { const y = r * 32; x.strokeRect(1, y + 1, 62, 30); x.beginPath(); x.moveTo(r ? 20 : 40, y); x.lineTo(r ? 20 : 40, y + 32); x.stroke(); }
    for (let i = 0; i < 40; i++) { x.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)'; x.fillRect(R() * 64, R() * 64, 2, 2); }
  });
}
export function brickCanvas(base) {
  const R = mulberry(9);
  return mk(64, 64, (x) => {
    x.fillStyle = shade(base, 0.7); x.fillRect(0, 0, 64, 64);
    for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) {
      const bx = c * 32 + (r % 2 ? 16 : 0), by = r * 16; x.fillStyle = shade(base, 0.92 + R() * 0.2); x.fillRect(bx + 1.5, by + 1.5, 29, 13);
      x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(bx + 1.5, by + 1.5, 29, 2.5);
    }
  });
}
export const gateCanvas = () => mk(64, 64, (x) => {
  x.fillStyle = '#2a2a30'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#ffcb2e';
  for (let i = -2; i < 6; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16 + 8, 0); x.lineTo(i * 16 + 72, 64); x.lineTo(i * 16 + 64, 64); x.fill(); }
});
export const arrowCanvas = () => mk(64, 64, (x) => {
  x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(18, 14); x.lineTo(42, 32); x.lineTo(18, 50); x.stroke();
});
export const rippleCanvas = (c) => mk(64, 64, (x) => {
  x.strokeStyle = c; x.lineWidth = 3; x.globalAlpha = 0.5;
  for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(0, 14 + i * 20); x.bezierCurveTo(16, 6 + i * 20, 40, 22 + i * 20, 64, 14 + i * 20); x.stroke(); }
});
export const glowCanvas = () => mk(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
});
export const skyCanvas = (sky) => mk(4, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sky[0]); g.addColorStop(1, sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); });
export const iconCanvas = (name, color, label) => mk(128, 128, (x) => {
  const g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,.45)');
  x.fillStyle = g; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill();
  x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke();
  x.save(); x.translate(26, 26); x.scale(3.0, 3.0); x.fillStyle = '#fff'; x.fill(path2d(name), 'evenodd'); x.restore();
  if (label) { x.fillStyle = '#10141f'; x.beginPath(); x.arc(102, 102, 20, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 102, 103); }
});
export const labelCanvas = (text, color) => mk(256, 64, (x) => {
  x.font = 'bold 40px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 8; x.strokeStyle = 'rgba(0,0,0,.75)'; x.strokeText(text, 128, 34); x.fillStyle = color; x.fillText(text, 128, 34);
});
export const barCanvas = (ratio, color) => mk(128, 20, (x) => {
  x.fillStyle = 'rgba(0,0,0,.65)'; x.fillRect(0, 0, 128, 20); x.fillStyle = color; x.fillRect(3, 3, 122 * Math.max(0, ratio), 14);
  x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(1, 1, 126, 18);
});
