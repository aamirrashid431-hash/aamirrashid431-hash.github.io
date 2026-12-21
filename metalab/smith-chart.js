/**
 * MetaLab — Interactive High-DPI Smith Chart Renderer
 * Displays normalized input impedance trajectory z_in = Z_in / eta_pol
 * for TE (Oxford Navy) and TM (Muted Gold) with the 90% absorption (-10 dB) target circle.
 */

const COLORS = {
  bg: "#FFFFFF",
  outerCircle: "#162647",
  grid: "#E3DFD6",
  axis: "#CFC9BC",
  matchZoneFill: "rgba(42, 84, 128, 0.08)",
  matchZoneStroke: "rgba(42, 84, 128, 0.5)",
  label: "#647182",
  te: "#162647",
  tm: "#B07A2A",
};

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(220, Math.round(rect.width));
  const h = Math.max(220, Math.round(rect.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

export class SmithChart {
  constructor(canvas) {
    this.canvas = canvas;
  }

  render({ sweep, activeIndex = null, readoutEl = null }) {
    const { ctx, w, h } = setupCanvas(this.canvas);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.43;

    const toXY = (g) => ({
      x: cx + g.re * R,
      y: cy - g.im * R,
    });

    // 1. Clip to unit circle for Smith grid
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    // 90% Absorption circle: |Gamma| = sqrt(0.1) ≈ 0.3162 (-10 dB)
    const r90 = Math.sqrt(0.1) * R;
    ctx.beginPath();
    ctx.arc(cx, cy, r90, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.matchZoneFill;
    ctx.fill();
    ctx.strokeStyle = COLORS.matchZoneStroke;
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.setLineDash([]);

    // Real axis
    ctx.strokeStyle = COLORS.axis;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - R, cy);
    ctx.lineTo(cx + R, cy);
    ctx.stroke();

    // Constant-resistance circles: center (r/(1+r), 0), radius 1/(1+r)
    const rVals = [0.2, 0.5, 1.0, 2.0, 5.0];
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (const r of rVals) {
      const centerX = cx + (r / (1 + r)) * R;
      const rad = (1 / (1 + r)) * R;
      ctx.beginPath();
      ctx.arc(centerX, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Constant-reactance arcs: center (1, 1/x), radius |1/x|
    const xVals = [0.5, 1.0, 2.0, -0.5, -1.0, -2.0];
    for (const x of xVals) {
      const centerX = cx + R;
      const centerY = cy - (1 / x) * R;
      const rad = Math.abs(1 / x) * R;
      ctx.beginPath();
      ctx.arc(centerX, cy, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Plot TM and TE loci
    const drawLocus = (gammas, color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < gammas.length; i++) {
        const pt = toXY(gammas[i]);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();

      // Start marker (fMin)
      const pStart = toXY(gammas[0]);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(pStart.x, pStart.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    };

    drawLocus(sweep.gammaTM, COLORS.tm, 2.0);
    drawLocus(sweep.gammaTE, COLORS.te, 2.2);

    ctx.restore();

    // 3. Outer unit circle border
    ctx.strokeStyle = COLORS.outerCircle;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Crisp grid labels
    ctx.fillStyle = COLORS.label;
    ctx.font = "500 9.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    [0.5, 1, 2].forEach((r) => {
      const lx = cx + ((r - 1) / (r + 1)) * R;
      ctx.fillText(`${r}`, lx, cy + 3);
    });

    ctx.fillStyle = "#2A5480";
    ctx.font = "600 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText("A ≥ 90%", cx, cy - r90 - 3);

    // Outer reactance markers
    const outerLabels = [
      { x: 1, text: "+j1" },
      { x: -1, text: "−j1" },
      { x: 0.5, text: "+j0.5" },
      { x: -0.5, text: "−j0.5" },
    ];
    ctx.fillStyle = COLORS.label;
    ctx.font = "500 9.5px 'JetBrains Mono', monospace";
    for (const item of outerLabels) {
      // Point on unit circle where r = 0, x = item.x
      const denom = 1 + item.x * item.x;
      const gre = (item.x * item.x - 1) / denom;
      const gim = (2 * item.x) / denom;
      const lx = cx + gre * (R + 13);
      const ly = cy - gim * (R + 11);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(item.text, lx, ly);
    }

    // 5. Determine active marker index (hovered index or dominant TE peak)
    let idx = activeIndex;
    if (idx === null || idx < 0 || idx >= sweep.freqs.length) {
      let best = -1;
      idx = 0;
      for (let i = 0; i < sweep.absTE.length; i++) {
        if (sweep.absTE[i] > best) {
          best = sweep.absTE[i];
          idx = i;
        }
      }
    }

    const ptTE = toXY(sweep.gammaTE[idx]);
    const ptTM = toXY(sweep.gammaTM[idx]);

    const drawActiveDot = (pt, color) => {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = color;
      ctx.stroke();
    };

    drawActiveDot(ptTM, COLORS.tm);
    drawActiveDot(ptTE, COLORS.te);

    // Update live normalized impedance readout
    if (readoutEl) {
      const f = sweep.freqs[idx];
      const zTE = sweep.zNormTE[idx];
      const zTM = sweep.zNormTM[idx];
      const fmtZ = (z) => {
        const sign = z.im >= 0 ? "+" : "−";
        return `${z.re.toFixed(2)} ${sign} j${Math.abs(z.im).toFixed(2)}`;
      };
      const tag = activeIndex !== null ? "Cursor" : "Peak";
      readoutEl.innerHTML = `
        <span class="smith-readout-freq">${tag} @ <strong>${f.toFixed(2)} GHz</strong></span>
        <span class="smith-readout-te">z<sub>TE</sub> = ${fmtZ(zTE)}</span>
        <span class="smith-readout-tm">z<sub>TM</sub> = ${fmtZ(zTM)}</span>
      `;
    }
  }
}
