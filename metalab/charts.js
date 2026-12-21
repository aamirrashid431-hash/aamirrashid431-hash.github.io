/**
 * MetaLab — High-DPI Frequency Spectrum Canvas Renderer
 * Plots Absorption (%) or |S11| (dB) for Normal (0°), TE(θ), and TM(θ)
 * with live Floquet Grating-Lobe Danger Zone and synchronized hover cursor.
 */

const COLORS = {
  bg: "#FFFFFF",
  grid: "#ECE9E2",
  axis: "#C8C2B6",
  inkMuted: "#647182",
  inkPrimary: "#141C2B",
  normal: "#8B96A6",
  te: "#162647",
  tm: "#B07A2A",
  threshold: "#2A5480",
  dangerFill: "rgba(185, 48, 48, 0.08)",
  dangerStripe: "rgba(185, 48, 48, 0.14)",
  dangerLine: "#B93030",
  safeLine: "#3C7A57",
};

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(260, Math.round(rect.width));
  const h = Math.max(180, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

export class SpectrumChart {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.compact = Boolean(options.compact);
    this.onHoverIndex = options.onHoverIndex || null;
    this.hoverIdx = null;
    this.lastRenderArgs = null;
    this.plotRect = null;

    this._bindPointerEvents();
  }

  _bindPointerEvents() {
    const updateHover = (clientX) => {
      if (!this.lastRenderArgs || !this.plotRect) return;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const { left, width } = this.plotRect;
      if (x < left || x > left + width) {
        if (this.hoverIdx !== null) {
          this.hoverIdx = null;
          this.render(this.lastRenderArgs);
          if (this.onHoverIndex) this.onHoverIndex(null);
        }
        return;
      }
      const n = this.lastRenderArgs.sweep.freqs.length;
      const t = Math.max(0, Math.min(1, (x - left) / width));
      const idx = Math.round(t * (n - 1));
      if (idx !== this.hoverIdx) {
        this.hoverIdx = idx;
        this.render(this.lastRenderArgs);
        if (this.onHoverIndex) this.onHoverIndex(idx);
      }
    };

    this.canvas.addEventListener("mousemove", (e) => updateHover(e.clientX));
    this.canvas.addEventListener("mouseleave", () => {
      if (this.hoverIdx !== null) {
        this.hoverIdx = null;
        if (this.lastRenderArgs) this.render(this.lastRenderArgs);
        if (this.onHoverIndex) this.onHoverIndex(null);
      }
    });
    this.canvas.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches && e.touches.length > 0) {
          updateHover(e.touches[0].clientX);
        }
      },
      { passive: true }
    );
  }

  render(args) {
    this.lastRenderArgs = args;
    const { sweep, config, thetaDeg, metric = "absorption", telemetry } = args;
    const { ctx, w, h } = setupCanvas(this.canvas);

    const pad = this.compact
      ? { top: 22, right: 16, bottom: 38, left: 56 }
      : { top: 26, right: 20, bottom: 44, left: 60 };

    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;
    this.plotRect = { left: pad.left, top: pad.top, width: plotW, height: plotH };

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    const fMin = config.fMin;
    const fMax = config.fMax;
    const isAbs = metric === "absorption";
    const yMin = isAbs ? 0 : -35;
    const yMax = isAbs ? 100 : 0;

    const xOf = (f) => pad.left + ((f - fMin) / (fMax - fMin)) * plotW;
    const yOf = (val) => {
      const clamped = Math.max(yMin, Math.min(yMax, val));
      return pad.top + ((yMax - clamped) / (yMax - yMin)) * plotH;
    };

    // 1. Grid lines
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    const yTicks = isAbs ? [0, 20, 40, 60, 80, 90, 100] : [0, -5, -10, -15, -20, -25, -30, -35];
    ctx.font = "500 11px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    for (const yt of yTicks) {
      const y = yOf(yt);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();

      if (yt !== 90 || !this.compact) {
        ctx.fillStyle = COLORS.inkMuted;
        ctx.fillText(isAbs ? `${yt}%` : `${yt}`, pad.left - 8, y);
      }
    }

    const span = fMax - fMin;
    const fStep = span <= 10 ? 1 : span <= 16 ? 2 : 2;
    const firstTick = Math.ceil(fMin / fStep) * fStep;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let f = firstTick; f <= fMax + 1e-6; f += fStep) {
      const x = xOf(f);
      ctx.strokeStyle = COLORS.grid;
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();

      ctx.fillStyle = COLORS.inkMuted;
      ctx.fillText(`${Number(f.toFixed(1))}`, x, pad.top + plotH + 8);
    }

    // 2. Threshold guideline (90% absorption or -10 dB S11)
    const threshVal = isAbs ? 90 : -10;
    const yThresh = yOf(threshVal);
    ctx.save();
    ctx.strokeStyle = "rgba(42, 84, 128, 0.45)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(pad.left, yThresh);
    ctx.lineTo(pad.left + plotW, yThresh);
    ctx.stroke();
    ctx.fillStyle = COLORS.threshold;
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(isAbs ? "90% threshold" : "−10 dB (90% A)", pad.left + 6, yThresh - 3);
    ctx.restore();

    // 3. Floquet Grating-Lobe Danger Zone (f >= f_grating)
    const fGrating = telemetry.fGrating;
    if (fGrating < fMax) {
      const xStart = Math.max(pad.left, xOf(fGrating));
      const zoneW = pad.left + plotW - xStart;

      ctx.save();
      ctx.beginPath();
      ctx.rect(xStart, pad.top, zoneW, plotH);
      ctx.clip();

      ctx.fillStyle = COLORS.dangerFill;
      ctx.fillRect(xStart, pad.top, zoneW, plotH);

      // Subtle diagonal hatch
      ctx.strokeStyle = COLORS.dangerStripe;
      ctx.lineWidth = 1;
      for (let d = -plotH; d < zoneW + plotH; d += 12) {
        ctx.beginPath();
        ctx.moveTo(xStart + d, pad.top);
        ctx.lineTo(xStart + d - plotH, pad.top + plotH);
        ctx.stroke();
      }
      ctx.restore();

      if (fGrating >= fMin) {
        ctx.save();
        ctx.strokeStyle = COLORS.dangerLine;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(xStart, pad.top);
        ctx.lineTo(xStart, pad.top + plotH);
        ctx.stroke();
        ctx.restore();
      }

      // Label badge
      ctx.save();
      const label = `Floquet Grating Lobe ≥ ${fGrating.toFixed(1)} GHz`;
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      const tw = ctx.measureText(label).width;
      const bx = Math.min(pad.left + plotW - tw - 14, Math.max(pad.left + 6, xStart + 6));
      const by = pad.top + 8;
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.strokeStyle = "rgba(185, 48, 48, 0.45)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw + 10, 18, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.dangerLine;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + 5, by + 9.5);
      ctx.restore();
    }

    // 4. Optional p = lambda/4 safe ceiling guide
    const fSafe = telemetry.fSafe;
    if (!this.compact && fSafe > fMin + 0.5 && fSafe < fMax - 0.5 && fSafe < fGrating - 0.4) {
      const xs = xOf(fSafe);
      ctx.save();
      ctx.strokeStyle = "rgba(60, 122, 87, 0.4)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(xs, pad.top);
      ctx.lineTo(xs, pad.top + plotH);
      ctx.stroke();
      ctx.fillStyle = COLORS.safeLine;
      ctx.font = "500 9.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText(`p = λ/4 (${fSafe.toFixed(1)} GHz)`, xs + 4, pad.top + plotH - 5);
      ctx.restore();
    }

    // Helper to draw a series
    const drawCurve = (vals, color, lineWidth, dash = []) => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.left, pad.top, plotW, plotH);
      ctx.clip();

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = "round";
      ctx.setLineDash(dash);
      ctx.beginPath();
      for (let i = 0; i < sweep.freqs.length; i++) {
        const x = xOf(sweep.freqs[i]);
        const v = isAbs ? vals[i] * 100 : vals[i];
        const y = yOf(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    };

    // 5. Draw curves: Normal reference ghost, then TM, then TE
    if (thetaDeg > 0) {
      drawCurve(isAbs ? sweep.absNormal : sweep.s11Normal, COLORS.normal, 1.5, [5, 4]);
    }
    drawCurve(isAbs ? sweep.absTM : sweep.s11TM, COLORS.tm, 2.3);
    drawCurve(isAbs ? sweep.absTE : sweep.s11TE, COLORS.te, 2.5);

    // 6. Axes frame & labels
    ctx.strokeStyle = COLORS.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.left, pad.top, plotW, plotH);

    ctx.fillStyle = COLORS.inkPrimary;
    ctx.font = "600 11.5px 'Inter', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("Frequency (GHz)", pad.left + plotW / 2, h - 4);

    ctx.save();
    ctx.translate(14, pad.top + plotH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(isAbs ? "Absorption A(f) (%)" : "Reflection |S₁₁| (dB)", 0, 0);
    ctx.restore();

    // 7. Interactive hover crosshair & tooltip
    if (this.hoverIdx !== null && this.hoverIdx < sweep.freqs.length) {
      const idx = this.hoverIdx;
      const f = sweep.freqs[idx];
      const x = xOf(f);
      const vTE = isAbs ? sweep.absTE[idx] * 100 : sweep.s11TE[idx];
      const vTM = isAbs ? sweep.absTM[idx] * 100 : sweep.s11TM[idx];
      const vN = isAbs ? sweep.absNormal[idx] * 100 : sweep.s11Normal[idx];

      ctx.save();
      ctx.strokeStyle = "rgba(20, 28, 43, 0.35)";
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.stroke();
      ctx.restore();

      const drawDot = (val, color) => {
        const y = yOf(val);
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = color;
        ctx.stroke();
      };

      if (thetaDeg > 0) drawDot(vN, COLORS.normal);
      drawDot(vTM, COLORS.tm);
      drawDot(vTE, COLORS.te);

      // Tooltip box
      const lines = [
        `f = ${f.toFixed(2)} GHz  (θ = ${thetaDeg}°)`,
        `TE: ${isAbs ? `${vTE.toFixed(1)}%` : `${vTE.toFixed(2)} dB`}`,
        `TM: ${isAbs ? `${vTM.toFixed(1)}%` : `${vTM.toFixed(2)} dB`}`,
      ];
      if (thetaDeg > 0) {
        lines.push(`0°: ${isAbs ? `${vN.toFixed(1)}%` : `${vN.toFixed(2)} dB`}`);
      }

      ctx.save();
      ctx.font = "500 10.5px 'JetBrains Mono', monospace";
      const boxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 18;
      const boxH = lines.length * 16 + 12;
      let bx = x + 12;
      if (bx + boxW > pad.left + plotW - 4) bx = x - boxW - 12;
      const by = pad.top + 32;

      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      ctx.strokeStyle = "#D0CBC1";
      ctx.lineWidth = 1;
      ctx.shadowColor = "rgba(20, 28, 43, 0.1)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 5);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      const rowColors = [COLORS.inkPrimary, COLORS.te, COLORS.tm, COLORS.inkMuted];
      lines.forEach((line, li) => {
        ctx.fillStyle = rowColors[li] || COLORS.inkPrimary;
        ctx.font =
          li === 0
            ? "600 10.5px 'JetBrains Mono', monospace"
            : "500 10.5px 'JetBrains Mono', monospace";
        ctx.fillText(line, bx + 9, by + 7 + li * 16);
      });
      ctx.restore();
    }
  }
}
