/**
 * MetaLab v2.0 — Lab 5 Interactive Studio Controller & Canvas Visualizers
 *   - Automated Pre-Inference Physics Gate (Rozanov L01 + Floquet L04)
 *   - Physics-Gated Tandem Inverse Design vs. Naive Direct Inverse Averaging Trap
 *   - 200-Trial Seeded Monte-Carlo PCB Fabrication Tolerance Envelope
 *   - 2D (L, C) One-to-Many Non-Uniqueness Landscape
 *   - Free-Space VNA Finite-Array Foreshortening (L15) & Copyable Validation Plan
 */

import {
  LAB5_PRESETS,
  synthesizeEcmInverse,
  runMonteCarloAudit,
  computeVnaValidationPlan,
} from "./inverse-mc-physics.js";

function setupCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, Math.round(rect.width));
  const h = Math.max(200, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/* ==========================================================================
   Chart 1: Inverse Synthesis Spectrum + 200-Trial Monte-Carlo Envelope
   ========================================================================== */
function drawInverseMonteCarloChart(canvas, synth, mc, state) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 54, r: 20, t: 20, b: 38 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const freqs = mc.freqs;
  const fMin = freqs[0];
  const fMax = freqs[freqs.length - 1];
  const xToPx = (f) => pad.l + ((f - fMin) / Math.max(0.5, fMax - fMin)) * pw;
  const yToPx = (pct) => pad.t + ((100 - Math.max(0, Math.min(100, pct))) / 100) * ph;

  // Shade requested target bandwidth window
  const xLow = xToPx(Math.max(fMin, synth.gate.fLowGHz));
  const xHigh = xToPx(Math.min(fMax, synth.gate.fHighGHz));
  ctx.fillStyle = synth.gate.feasible
    ? "rgba(37, 107, 69, 0.09)"
    : "rgba(185, 48, 48, 0.08)";
  ctx.fillRect(xLow, pad.t, Math.max(2, xHigh - xLow), ph);

  // Horizontal & vertical grid
  ctx.strokeStyle = "#ECEAE4";
  ctx.lineWidth = 1;
  for (let pct = 0; pct <= 100; pct += 20) {
    const y = yToPx(pct);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`${pct}%`, pad.l - 7, y);
  }

  const nTicks = 6;
  for (let i = 0; i <= nTicks; i++) {
    const f = fMin + (i / nTicks) * (fMax - fMin);
    const x = xToPx(f);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${f.toFixed(1)}`, x, pad.t + ph + 7);
  }

  // 90% acceptance line
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = "#B07A2A";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(pad.l, yToPx(90));
  ctx.lineTo(pad.l + pw, yToPx(90));
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#8C6D3F";
  ctx.font = "600 9.5px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillText("90% Yield Threshold (−10 dB)", pad.l + 6, yToPx(90) - 7);

  // If Gate Rejected, show clear gate-blocked overlay banner while keeping analytical curve ghosted
  if (!synth.gate.feasible) {
    ctx.save();
    ctx.fillStyle = "rgba(185, 48, 48, 0.06)";
    ctx.fillRect(pad.l, pad.t, pw, ph);
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    ctx.strokeStyle = "#B93030";
    ctx.lineWidth = 1.6;
    const bw = Math.min(pw - 32, 430);
    const bh = 74;
    const bx = pad.l + (pw - bw) / 2;
    const by = pad.t + (ph - bh) / 2;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = "#9E2424";
    ctx.font = "700 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText("INFERENCE BLOCKED BY PRE-INFERENCE PHYSICS GATE", bx + bw / 2, by + 24);
    ctx.fillStyle = "#3D4A5C";
    ctx.font = "11px 'Inter', sans-serif";
    const sub = !synth.gate.rozanovPass
      ? `Rozanov L01 requires h ≥ ${synth.gate.dMinMm.toFixed(2)} mm (given ${state.hMm.toFixed(2)} mm)`
      : `Floquet L04 requires p ≤ ${synth.gate.pMaxMm.toFixed(2)} mm (given ${state.pMm.toFixed(1)} mm)`;
    ctx.fillText(sub, bx + bw / 2, by + 48);
    ctx.restore();
  } else {
    // Subtle background sample Monte-Carlo curves
    ctx.strokeStyle = "rgba(42, 84, 128, 0.14)";
    ctx.lineWidth = 1;
    for (const curve of mc.sampleCurves) {
      ctx.beginPath();
      for (let i = 0; i < freqs.length; i++) {
        const x = xToPx(freqs[i]);
        const y = yToPx(curve[i] * 100);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // 5th-95th percentile shaded band
    ctx.fillStyle = "rgba(42, 84, 128, 0.22)";
    ctx.beginPath();
    for (let i = 0; i < freqs.length; i++) {
      const x = xToPx(freqs[i]);
      const y = yToPx(mc.p95[i] * 100);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = freqs.length - 1; i >= 0; i--) {
      ctx.lineTo(xToPx(freqs[i]), yToPx(mc.p05[i] * 100));
    }
    ctx.closePath();
    ctx.fill();

    // Naive Direct Inverse (Averaging Trap) dashed crimson curve
    if (state.showNaive) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "#B93030";
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 0; i < synth.naive.sweep.freqs.length; i++) {
        const x = xToPx(synth.naive.sweep.freqs[i]);
        const y = yToPx(synth.naive.sweep.absTE[i] * 100);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Physics-Gated Tandem Synthesized Nominal Curve
    ctx.strokeStyle = "#162647";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i < freqs.length; i++) {
      const x = xToPx(freqs[i]);
      const y = yToPx(mc.nominalAbs[i] * 100);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Axis labels & border
  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 11px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Frequency (GHz)", pad.l + pw / 2, h - 5);

  ctx.save();
  ctx.translate(14, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Absorption A(f) (%)", 0, 0);
  ctx.restore();

  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);
}

/* ==========================================================================
   Chart 2: 2D (L, C) One-to-Many Non-Uniqueness Landscape
   ========================================================================== */
function drawNonUniquenessCanvas(canvas, synth) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 54, r: 16, t: 18, b: 38 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const ls = synth.landscape;
  const gN = ls.gridN;
  const cw = pw / gN;
  const ch = ph / gN;

  // Render smooth heat cells: Alabaster (low A) -> Slate -> Navy -> Gold peak ridge
  for (let j = 0; j < gN; j++) {
    for (let i = 0; i < gN; i++) {
      const a = ls.gridAbs[j * gN + i];
      let r, g, b;
      if (a < 0.5) {
        const t = a / 0.5;
        r = Math.round(248 - 175 * t);
        g = Math.round(246 - 145 * t);
        b = Math.round(240 - 95 * t);
      } else if (a < 0.88) {
        const t = (a - 0.5) / 0.38;
        r = Math.round(73 - 51 * t);
        g = Math.round(101 - 63 * t);
        b = Math.round(145 - 74 * t);
      } else {
        const t = (a - 0.88) / 0.12;
        r = Math.round(22 + 205 * t);
        g = Math.round(38 + 145 * t);
        b = Math.round(71 - 10 * t);
      }
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      const x = pad.l + i * cw;
      const y = pad.t + ph - (j + 1) * ch;
      ctx.fillRect(x, y, Math.ceil(cw + 0.5), Math.ceil(ch + 0.5));
    }
  }

  const lToPx = (L) => pad.l + ((L - ls.LMin) / Math.max(1e-6, ls.LMax - ls.LMin)) * pw;
  const cToPx = (C) => pad.t + ph - ((C - ls.CMin) / Math.max(1e-6, ls.CMax - ls.CMin)) * ph;

  // Draw dashed chord connecting degenerate branches A and B
  const pA = { x: lToPx(synth.degenerate.branchA.L), y: cToPx(synth.degenerate.branchA.C) };
  const pB = { x: lToPx(synth.degenerate.branchB.L), y: cToPx(synth.degenerate.branchB.C) };
  const pN = { x: lToPx(synth.naive.branch.L), y: cToPx(synth.naive.branch.C) };
  const pT = { x: lToPx(synth.tandem.branch.L), y: cToPx(synth.tandem.branch.C) };

  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(pA.x, pA.y);
  ctx.lineTo(pB.x, pB.y);
  ctx.stroke();
  ctx.restore();

  const drawDot = (pt, fill, label, dx = 8, dy = -6) => {
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 9.5px 'JetBrains Mono', monospace";
    ctx.textBaseline = "middle";
    ctx.textAlign = pt.x + dx > pad.l + pw - 60 ? "right" : "left";
    const tx = pt.x + dx > pad.l + pw - 60 ? pt.x - 8 : pt.x + dx;
    const ty = Math.max(pad.t + 12, Math.min(pad.t + ph - 8, pt.y + dy));
    ctx.fillStyle = "rgba(255,255,255,0.90)";
    const tw = ctx.measureText(label).width + 6;
    const rx = ctx.textAlign === "right" ? tx - tw + 3 : tx - 3;
    ctx.fillRect(rx, ty - 7, tw, 14);
    ctx.fillStyle = fill === "#B93030" ? "#9E2424" : "#162647";
    ctx.fillText(label, tx, ty);
  };

  drawDot(pA, "#2A5480", "Branch A (100%)", 8, 12);
  drawDot(pB, "#2A5480", "Branch B (100%)", -8, -8);
  drawDot(pN, "#B93030", `Naive Avg (${(synth.naive.peakAtF0 * 100).toFixed(0)}%)`, 8, -8);
  drawDot(pT, "#1E6F3D", "Tandem Opt", 8, 12);

  // Ticks
  ctx.fillStyle = "#647182";
  ctx.font = "10px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = 0; i <= 3; i++) {
    const L = ls.LMin + (i / 3) * (ls.LMax - ls.LMin);
    ctx.fillText(`${L.toFixed(1)}`, pad.l + (i / 3) * pw, pad.t + ph + 5);
  }
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let j = 0; j <= 3; j++) {
    const C = ls.CMin + (j / 3) * (ls.CMax - ls.CMin);
    ctx.fillText(`${C.toFixed(3)}`, pad.l - 5, pad.t + ph - (j / 3) * ph);
  }

  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 10.5px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Sheet Inductance L (nH)", pad.l + pw / 2, h - 5);
  ctx.save();
  ctx.translate(12, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Sheet Capacitance C (pF)", 0, 0);
  ctx.restore();

  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);
}

/* ==========================================================================
   Chart 3: VNA Finite-Array Foreshortening L_min(theta) = 8*lambda/cos(theta)
   ========================================================================== */
function drawVnaForeshorteningCanvas(canvas, vna) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 54, r: 16, t: 18, b: 38 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const yMax = Math.max(
    Math.ceil((Math.max(vna.panelCm * 1.25, vna.minPanelCurveCm[60] * 1.1)) / 20) * 20,
    60
  );
  const xToPx = (deg) => pad.l + (deg / 65) * pw;
  const yToPx = (cm) => pad.t + ((yMax - Math.min(yMax, cm)) / yMax) * ph;

  // Grid
  ctx.strokeStyle = "#ECEAE4";
  ctx.lineWidth = 1;
  const yStep = yMax > 140 ? 40 : 20;
  for (let cm = 0; cm <= yMax; cm += yStep) {
    const y = yToPx(cm);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`${cm}`, pad.l - 6, y);
  }
  for (let deg = 0; deg <= 60; deg += 15) {
    const x = xToPx(deg);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${deg}°`, x, pad.t + ph + 5);
  }

  // Shade edge-diffraction danger zone BELOW the L_min(theta) curve
  ctx.fillStyle = "rgba(185, 48, 48, 0.09)";
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (let i = 0; i < vna.angles.length; i++) {
    ctx.lineTo(xToPx(vna.angles[i]), yToPx(vna.minPanelCurveCm[i]));
  }
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  // Plot L_min(theta) curve
  ctx.strokeStyle = "#162647";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < vna.angles.length; i++) {
    const x = xToPx(vna.angles[i]);
    const y = yToPx(vna.minPanelCurveCm[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // User PCB Panel Width horizontal line
  const py = yToPx(vna.panelCm);
  ctx.save();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = vna.panelPass ? "#1E6F3D" : "#B93030";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pad.l, py);
  ctx.lineTo(pad.l + pw, py);
  ctx.stroke();
  ctx.restore();

  // Clean pill label above PCB line
  const pcbLbl = `Your PCB: ${vna.panelCm} cm (valid ≤ ${vna.maxValidThetaDeg.toFixed(0)}°)`;
  ctx.font = "600 9.5px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const plw = ctx.measureText(pcbLbl).width + 8;
  const ply = Math.max(pad.t + 12, py - 14);
  ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
  ctx.fillRect(pad.l + 4, ply - 7, plw, 14);
  ctx.fillStyle = vna.panelPass ? "#1E6F3D" : "#9E2424";
  ctx.fillText(pcbLbl, pad.l + 8, ply);

  // Operating point (thetaMaxDeg, panelCm)
  const ox = xToPx(Math.min(65, vna.thetaMaxDeg));
  ctx.fillStyle = vna.panelPass ? "#1E6F3D" : "#B93030";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox, py, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 10.5px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("VNA Measurement Angle θ (deg)", pad.l + pw / 2, h - 5);
  ctx.save();
  ctx.translate(14, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Min. Panel Width Lₘᵢₙ (cm)", 0, 0);
  ctx.restore();

  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);
}

/* ==========================================================================
   Lab 5 Studio Controller
   ========================================================================== */
export function initLab5Studio({ showToast }) {
  const root = document.getElementById("panel-lab5");
  if (!root) return null;

  const state = {
    ...LAB5_PRESETS[0],
    showNaive: true,
    mcSeed: 202605,
  };

  const presetsEl = document.getElementById("l5-preset-pills");
  const badgeEl = document.getElementById("l5-preset-badge");
  const titleEl = document.getElementById("l5-preset-title");
  const descEl = document.getElementById("l5-preset-desc");
  const shareBtn = document.getElementById("l5-share-btn");

  const f0Slider = document.getElementById("l5-f0-slider");
  const f0Val = document.getElementById("l5-f0-val");
  const bwSlider = document.getElementById("l5-bw-slider");
  const bwVal = document.getElementById("l5-bw-val");
  const hSlider = document.getElementById("l5-h-slider");
  const hVal = document.getElementById("l5-h-val");
  const epsSlider = document.getElementById("l5-eps-slider");
  const epsVal = document.getElementById("l5-eps-val");
  const pSlider = document.getElementById("l5-p-slider");
  const pVal = document.getElementById("l5-p-val");
  const thetaSlider = document.getElementById("l5-theta-slider");
  const thetaVal = document.getElementById("l5-theta-val");

  const tolEpsSlider = document.getElementById("l5-toleps-slider");
  const tolEpsVal = document.getElementById("l5-toleps-val");
  const tolHSlider = document.getElementById("l5-tolh-slider");
  const tolHVal = document.getElementById("l5-tolh-val");
  const tolRlcSlider = document.getElementById("l5-tolrlc-slider");
  const tolRlcVal = document.getElementById("l5-tolrlc-val");
  const panelSlider = document.getElementById("l5-panel-slider");
  const panelVal = document.getElementById("l5-panel-val");

  const rerunMcBtn = document.getElementById("l5-rerun-mc-btn");
  const naiveToggleBtns = root.querySelectorAll("[data-l5-naive]");
  const copyVnaBtn = document.getElementById("l5-copy-vna-btn");

  const gateBanner = document.getElementById("l5-gate-banner");
  const gateTitle = document.getElementById("l5-gate-title");
  const gateDetail = document.getElementById("l5-gate-detail");
  const synthReadout = document.getElementById("l5-synth-readout");
  const vnaSummary = document.getElementById("l5-vna-summary");

  const kpiMaeVal = document.getElementById("l5-kpi-mae-val");
  const kpiMaeSub = document.getElementById("l5-kpi-mae-sub");
  const kpiYieldVal = document.getElementById("l5-kpi-yield-val");
  const kpiYieldSub = document.getElementById("l5-kpi-yield-sub");
  const kpiPanelVal = document.getElementById("l5-kpi-panel-val");
  const kpiPanelSub = document.getElementById("l5-kpi-panel-sub");
  const kpiRayVal = document.getElementById("l5-kpi-ray-val");
  const kpiRaySub = document.getElementById("l5-kpi-ray-sub");

  const mcCanvas = document.getElementById("l5-mc-canvas");
  const landCanvas = document.getElementById("l5-landscape-canvas");
  const vnaCanvas = document.getElementById("l5-vna-canvas");

  let lastPlanText = "";

  // Populate presets
  LAB5_PRESETS.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-pill";
    btn.dataset.l5Preset = p.id;
    btn.textContent = p.shortLabel;
    btn.addEventListener("click", () => {
      Object.assign(state, p);
      syncUI();
      render();
    });
    presetsEl.appendChild(btn);
  });

  function syncUI() {
    f0Slider.value = state.f0GHz;
    f0Val.textContent = `${state.f0GHz.toFixed(1)} GHz`;
    bwSlider.value = state.bwGHz;
    bwVal.textContent = `${state.bwGHz.toFixed(1)} GHz`;
    hSlider.value = state.hMm;
    hVal.textContent = `${state.hMm.toFixed(2)} mm`;
    epsSlider.value = state.epsR;
    epsVal.textContent = `${state.epsR.toFixed(2)}`;
    pSlider.value = state.pMm;
    pVal.textContent = `${state.pMm.toFixed(1)} mm`;
    thetaSlider.value = state.thetaMaxDeg;
    thetaVal.textContent = `${state.thetaMaxDeg}°`;

    tolEpsSlider.value = state.tolEpsPct;
    tolEpsVal.textContent = `±${state.tolEpsPct.toFixed(1)}%`;
    tolHSlider.value = state.tolHPct;
    tolHVal.textContent = `±${state.tolHPct.toFixed(1)}%`;
    tolRlcSlider.value = state.tolRlcPct;
    tolRlcVal.textContent = `±${state.tolRlcPct.toFixed(1)}%`;
    panelSlider.value = state.panelCm;
    panelVal.textContent = `${state.panelCm} cm`;

    naiveToggleBtns.forEach((b) => {
      b.classList.toggle("active", (b.dataset.l5Naive === "show") === state.showNaive);
    });
    presetsEl.querySelectorAll(".preset-pill").forEach((el) => {
      el.classList.toggle("active", el.dataset.l5Preset === state.id);
    });

    const pObj = LAB5_PRESETS.find((x) => x.id === state.id) || LAB5_PRESETS[0];
    badgeEl.textContent = pObj.badge;
    badgeEl.className = "ml-badge" + (pObj.badgeTone && pObj.badgeTone !== "navy" ? ` ${pObj.badgeTone}` : "");
    titleEl.textContent = pObj.name;
    descEl.textContent = pObj.summary;
  }

  function render() {
    if (root.hidden) return;
    const synth = synthesizeEcmInverse(state);
    const mc = runMonteCarloAudit({
      config: synth.tandem.config,
      f0GHz: state.f0GHz,
      nTrials: 200,
      tolEpsPct: state.tolEpsPct,
      tolHPct: state.tolHPct,
      tolRlcPct: state.tolRlcPct,
      seed: state.mcSeed,
    });
    const vna = computeVnaValidationPlan({
      f0GHz: state.f0GHz,
      bwGHz: state.bwGHz,
      panelCm: state.panelCm,
      thetaMaxDeg: state.thetaMaxDeg,
    });

    // Physics Gate Banner
    const g = synth.gate;
    gateBanner.className = "physics-gate-banner " + (g.feasible ? "pass" : "reject");
    if (g.feasible) {
      gateTitle.textContent = "PRE-INFERENCE PHYSICS GATE: PASSED (ROZANOV L01 + FLOQUET L04)";
      gateDetail.textContent = `Band ${g.fLowGHz.toFixed(2)}–${g.fHighGHz.toFixed(2)} GHz · Rozanov floor d_min = ${g.dMinMm.toFixed(2)} mm ≤ h = ${state.hMm.toFixed(2)} mm · Floquet onset f_g(${state.thetaMaxDeg}°) = ${g.fGratingGHz.toFixed(2)} GHz ≥ f_high.`;
    } else {
      gateTitle.textContent = "PRE-INFERENCE PHYSICS GATE: REJECTED — UNPHYSICAL SPECIFICATION";
      gateDetail.textContent = g.reasons.join("  |  ");
    }

    // KPI Cards
    if (g.feasible) {
      kpiMaeVal.textContent = `${synth.tandem.maePct.toFixed(2)}%`;
      kpiMaeSub.innerHTML = `<span class="ml-badge danger">Naive Trap: ${synth.naive.maePct.toFixed(1)}% MAE</span>`;

      kpiYieldVal.textContent = `${mc.yieldPct.toFixed(1)}%`;
      kpiYieldSub.innerHTML =
        mc.yieldPct >= 90
          ? `<span class="ml-badge safe">${mc.passCount}/200 pass ≥90% A</span>`
          : `<span class="ml-badge gold">${mc.passCount}/200 pass · ±${mc.maxPeakDriftGHz.toFixed(2)} GHz drift</span>`;
    } else {
      kpiMaeVal.textContent = "BLOCKED";
      kpiMaeSub.innerHTML = `<span class="ml-badge danger">Fix h or p first</span>`;
      kpiYieldVal.textContent = "N/A";
      kpiYieldSub.textContent = "Gated before Monte-Carlo";
    }

    kpiPanelVal.textContent = `${vna.minPanelCmAtThetaMax.toFixed(1)} cm`;
    kpiPanelSub.innerHTML = vna.panelPass
      ? `<span class="ml-badge safe">Your ${vna.panelCm} cm PCB valid ≤ ${vna.maxValidThetaDeg.toFixed(0)}°</span>`
      : `<span class="ml-badge danger">Need ≥ ${vna.minPanelCmAtThetaMax.toFixed(1)} cm at ${state.thetaMaxDeg}°</span>`;

    kpiRayVal.textContent = `${vna.rayleighM.toFixed(2)} m`;
    kpiRaySub.textContent = `Time-gate Δt ≈ ${vna.gateWindowNs.toFixed(2)} ns`;

    const br = synth.tandem.branch;
    const nbr = synth.naive.branch;
    synthReadout.innerHTML = g.feasible
      ? `<strong>Tandem Synthesized Unit Cell:</strong> R = ${br.R.toFixed(1)} Ω · L = ${br.L.toFixed(2)} nH · C = ${br.C.toFixed(4)} pF (Peak A = ${(synth.tandem.peakAtF0 * 100).toFixed(1)}%) &nbsp;|&nbsp; <span style="color:#9E2424;">Naive Midpoint Trap:</span> L = ${nbr.L.toFixed(2)} nH, C = ${nbr.C.toFixed(4)} pF → Peak drops to ${(synth.naive.peakAtF0 * 100).toFixed(1)}%`
      : `<span style="color:#9E2424;"><strong>Synthesis Halted:</strong> Adjust substrate thickness h ≥ ${g.dMinMm.toFixed(2)} mm and unit-cell pitch p ≤ ${g.pMaxMm.toFixed(2)} mm to satisfy causal bounds.</span>`;

    vnaSummary.innerHTML =
      `<strong>VNA Free-Space Protocol:</strong> Calibrate via <code>S₁₁,cal(f) = −S₁₁,MUT(f) / S₁₁,PEC(f)</code> using an identical ${vna.panelCm}×${vna.panelCm} cm copper plate · Place horns at R ≥ <strong>${vna.rayleighM.toFixed(2)} m</strong> · Apply time-gate window Δt ≈ <strong>${vna.gateWindowNs.toFixed(2)} ns</strong> across a ${vna.sweepSpanGHz.toFixed(1)} GHz sweep.`;

    lastPlanText = [
      `MetaLab Lab 5 — Physics-Gated Synthesis & Free-Space VNA Validation Plan`,
      `Target: f0 = ${state.f0GHz.toFixed(2)} GHz, BW = ${state.bwGHz.toFixed(2)} GHz, h = ${state.hMm.toFixed(2)} mm (eps_r = ${state.epsR.toFixed(2)}), p = ${state.pMm.toFixed(1)} mm`,
      `Pre-Inference Physics Gate: ${g.feasible ? "PASSED" : "REJECTED"} (Rozanov d_min = ${g.dMinMm.toFixed(2)} mm; Floquet f_g(${state.thetaMaxDeg} deg) = ${g.fGratingGHz.toFixed(2)} GHz)`,
      `Synthesized Tandem ECM: R = ${br.R.toFixed(2)} Ohm, L = ${br.L.toFixed(2)} nH, C = ${br.C.toFixed(4)} pF`,
      `200-Trial Monte-Carlo Yield (+/-${state.tolEpsPct}% eps_r, +/-${state.tolHPct}% h, +/-${state.tolRlcPct}% RLC): ${mc.yieldPct.toFixed(1)}% (${mc.passCount}/200 >= 90% A)`,
      `VNA Setup: Panel = ${vna.panelCm}x${vna.panelCm} cm (L_min at ${state.thetaMaxDeg} deg = ${vna.minPanelCmAtThetaMax.toFixed(1)} cm; valid <= ${vna.maxValidThetaDeg.toFixed(1)} deg)`,
      `Horn Distance: R >= d_Rayleigh = ${vna.rayleighM.toFixed(2)} m | Time-Gate Window: dt ~ ${vna.gateWindowNs.toFixed(2)} ns | Cal: S11_cal = -S11_MUT / S11_PEC`,
    ].join("\n");

    drawInverseMonteCarloChart(mcCanvas, synth, mc, state);
    drawNonUniquenessCanvas(landCanvas, synth);
    drawVnaForeshorteningCanvas(vnaCanvas, vna);
  }

  // Event listeners
  const bindNum = (el, key) => {
    el.addEventListener("input", () => {
      state[key] = Number(el.value);
      syncUI();
      render();
    });
  };
  bindNum(f0Slider, "f0GHz");
  bindNum(bwSlider, "bwGHz");
  bindNum(hSlider, "hMm");
  bindNum(epsSlider, "epsR");
  bindNum(pSlider, "pMm");
  bindNum(thetaSlider, "thetaMaxDeg");
  bindNum(tolEpsSlider, "tolEpsPct");
  bindNum(tolHSlider, "tolHPct");
  bindNum(tolRlcSlider, "tolRlcPct");
  bindNum(panelSlider, "panelCm");

  naiveToggleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.showNaive = btn.dataset.l5Naive === "show";
      syncUI();
      render();
    });
  });

  if (rerunMcBtn) {
    rerunMcBtn.addEventListener("click", () => {
      state.mcSeed = (state.mcSeed + 7919) >>> 0;
      render();
      showToast?.("Re-ran 200-trial Monte-Carlo PCB tolerance sweep!");
    });
  }

  if (copyVnaBtn) {
    copyVnaBtn.addEventListener("click", () => {
      navigator.clipboard?.writeText(lastPlanText).catch(() => {});
      showToast?.("Copied VNA Validation & Monte-Carlo Audit Plan!");
    });
  }

  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const url = new URL(window.location.href);
      url.search = "";
      url.searchParams.set("tab", "lab5");
      url.searchParams.set("preset", state.id);
      navigator.clipboard?.writeText(url.toString()).catch(() => {});
      showToast?.("Copied Lab 5 Inverse Design share link!");
    });
  }

  window.addEventListener("resize", () => {
    if (!root.hidden) render();
  });

  // Check URL preset for lab5
  const params = new URLSearchParams(window.location.search);
  if (params.get("tab") === "lab5" && params.get("preset")) {
    const match = LAB5_PRESETS.find((p) => p.id === params.get("preset"));
    if (match) Object.assign(state, match);
  }

  syncUI();
  return { render };
}
