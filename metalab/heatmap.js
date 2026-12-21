/**
 * MetaLab — 2D Angle-Frequency Angular Stability Heatmap Renderer
 * Plots A(f, theta) over theta in [0°, 75°] with overlaid Floquet grating-lobe curve
 * and interactive click/drag angle selection.
 */

import { floquetGratingFreqGHz } from "./em-physics.js";

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(260, Math.round(rect.width));
  const h = Math.max(210, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/**
 * Editorial academic colormap:
 * 0.0 -> warm alabaster (#F5F3EE)
 * 0.45 -> muted slate (#8DA9C4)
 * 0.75 -> Oxford navy (#1D3B68)
 * 0.90 -> warm amber (#C98A2E)
 * 1.00 -> bright gold (#F2C14E)
 */
const STOPS = [
  [0.0, [245, 243, 238]],
  [0.3, [202, 215, 228]],
  [0.55, [92, 134, 174]],
  [0.78, [22, 46, 86]],
  [0.9, [196, 134, 42]],
  [1.0, [245, 198, 78]],
];

function sampleColor(v) {
  const t = Math.max(0, Math.min(1, v));
  for (let i = 0; i < STOPS.length - 1; i++) {
    const [t0, c0] = STOPS[i];
    const [t1, c1] = STOPS[i + 1];
    if (t >= t0 && t <= t1) {
      const u = (t - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + u * (c1[0] - c0[0])),
        Math.round(c0[1] + u * (c1[1] - c0[1])),
        Math.round(c0[2] + u * (c1[2] - c0[2])),
      ];
    }
  }
  return STOPS[STOPS.length - 1][1];
}

export class StabilityHeatmap {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.onSelectTheta = options.onSelectTheta || null;
    this.plotRect = null;
    this.thetaMaxDeg = 75;
    this.dragging = false;

    this._bindPointer();
  }

  _bindPointer() {
    const pickTheta = (clientY) => {
      if (!this.plotRect || !this.onSelectTheta) return;
      const rect = this.canvas.getBoundingClientRect();
      const y = clientY - rect.top;
      const { top, height } = this.plotRect;
      const frac = 1 - (y - top) / height;
      const theta = Math.round(Math.max(0, Math.min(this.thetaMaxDeg, frac * this.thetaMaxDeg)));
      this.onSelectTheta(theta);
    };

    this.canvas.addEventListener("mousedown", (e) => {
      this.dragging = true;
      pickTheta(e.clientY);
    });
    window.addEventListener("mouseup", () => {
      this.dragging = false;
    });
    this.canvas.addEventListener("mousemove", (e) => {
      if (this.dragging) pickTheta(e.clientY);
    });
    this.canvas.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches && e.touches.length > 0) pickTheta(e.touches[0].clientY);
      },
      { passive: true }
    );
  }

  render({ mapData, config, thetaDeg, polMode = "min" }) {
    const { ctx, w, h } = setupCanvas(this.canvas);
    const pad = { top: 18, right: 54, bottom: 42, left: 48 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;
    this.plotRect = { left: pad.left, top: pad.top, width: plotW, height: plotH };
    this.thetaMaxDeg = mapData.thetaMaxDeg;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, w, h);

    // 1. Render offscreen image buffer for crisp, fast heatmap drawing
    const { nFreq, nTheta } = mapData;
    const values =
      polMode === "te" ? mapData.mapTE : polMode === "tm" ? mapData.mapTM : mapData.mapMin;

    const off = document.createElement("canvas");
    off.width = nFreq;
    off.height = nTheta;
    const octx = off.getContext("2d");
    const img = octx.createImageData(nFreq, nTheta);
    const data = img.data;

    for (let ti = 0; ti < nTheta; ti++) {
      // Flip vertically so theta=0 is at bottom and thetaMax at top
      const imgRow = nTheta - 1 - ti;
      const srcOffset = ti * nFreq;
      for (let fi = 0; fi < nFreq; fi++) {
        const [r, g, b] = sampleColor(values[srcOffset + fi]);
        const dst = (imgRow * nFreq + fi) * 4;
        data[dst] = r;
        data[dst + 1] = g;
        data[dst + 2] = b;
        data[dst + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(off, pad.left, pad.top, plotW, plotH);

    const fMin = config.fMin;
    const fMax = config.fMax;
    const xOf = (f) => pad.left + ((f - fMin) / (fMax - fMin)) * plotW;
    const yOfTheta = (t) => pad.top + (1 - t / mapData.thetaMaxDeg) * plotH;

    // 2. Overlay Floquet Grating-Lobe boundary curve f_grating(theta)
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.left, pad.top, plotW, plotH);
    ctx.clip();

    ctx.strokeStyle = "#D93838";
    ctx.lineWidth = 2.0;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    let started = false;
    let labelPt = null;
    for (let t = 0; t <= mapData.thetaMaxDeg; t += 1) {
      const fg = floquetGratingFreqGHz(config.pMm, t);
      const x = xOf(fg);
      const y = yOfTheta(t);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
      if (t === 55 && fg > fMin + 1 && fg < fMax - 0.5) {
        labelPt = { x, y };
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);

    if (labelPt) {
      ctx.font = "600 9.5px 'JetBrains Mono', monospace";
      const txt = "Floquet Limit";
      const tw = ctx.measureText(txt).width;
      const bx = Math.min(pad.left + plotW - tw - 10, labelPt.x + 6);
      const by = labelPt.y - 10;
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.fillRect(bx - 3, by - 2, tw + 6, 14);
      ctx.fillStyle = "#B93030";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(txt, bx, by);
    }

    // 3. Current theta horizontal cursor line
    const yCur = yOfTheta(thetaDeg);
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pad.left, yCur);
    ctx.lineTo(pad.left + plotW, yCur);
    ctx.stroke();

    ctx.strokeStyle = "#141C2B";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.left, yCur);
    ctx.lineTo(pad.left + plotW, yCur);
    ctx.stroke();
    ctx.restore();

    // Angle pill on left edge of cursor
    ctx.save();
    const pillText = `θ=${thetaDeg}°`;
    ctx.font = "600 9.5px 'JetBrains Mono', monospace";
    const pw = ctx.measureText(pillText).width + 8;
    const py = Math.max(pad.top + 8, Math.min(pad.top + plotH - 8, yCur));
    ctx.fillStyle = "#162647";
    ctx.beginPath();
    ctx.roundRect(pad.left + 4, py - 8, pw, 16, 3);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(pillText, pad.left + 8, py + 0.5);
    ctx.restore();

    // 4. Axes & Ticks
    ctx.strokeStyle = "#C8C2B6";
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.left, pad.top, plotW, plotH);

    ctx.fillStyle = "#647182";
    ctx.font = "500 10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    [0, 15, 30, 45, 60, 75].forEach((t) => {
      const y = yOfTheta(t);
      ctx.fillText(`${t}°`, pad.left - 7, y);
    });

    const span = fMax - fMin;
    const fStep = span <= 10 ? 2 : 2;
    const firstTick = Math.ceil(fMin / fStep) * fStep;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let f = firstTick; f <= fMax + 1e-6; f += fStep) {
      const x = xOf(f);
      ctx.fillText(`${Number(f.toFixed(1))}`, x, pad.top + plotH + 7);
    }

    ctx.fillStyle = "#141C2B";
    ctx.font = "600 11px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("Frequency (GHz) · Click heatmap to jump θ", pad.left + plotW / 2, h - 3);

    ctx.save();
    ctx.translate(13, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("Incidence Angle θ", 0, 0);
    ctx.restore();

    // 5. Colorbar legend on right
    const cbX = pad.left + plotW + 12;
    const cbW = 11;
    for (let pyIdx = 0; pyIdx < plotH; pyIdx++) {
      const val = 1 - pyIdx / plotH;
      const [r, g, b] = sampleColor(val);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(cbX, pad.top + pyIdx, cbW, 1.5);
    }
    ctx.strokeStyle = "#C8C2B6";
    ctx.strokeRect(cbX, pad.top, cbW, plotH);

    ctx.fillStyle = "#647182";
    ctx.font = "500 9.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    [100, 90, 50, 0].forEach((pct) => {
      const cy = pad.top + (1 - pct / 100) * plotH;
      ctx.fillText(`${pct}%`, cbX + cbW + 4, cy);
    });
  }
}
