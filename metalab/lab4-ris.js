/**
 * MetaLab v2.0 — Lab 4 Interactive Studio Controller & Canvas Visualizers
 * RIS Array Factor (1-bit / 2-bit / Continuous), 2D Aperture Phase Coding Map,
 * Focal Horn Mirror-Lobe Suppression, and 6G Cascaded Link Budget + Rayleigh Near-Field.
 */

import {
  LAB4_PRESETS,
  computeRisArrayFactor1D,
  computeRisLinkBudget,
} from "./ris-physics.js";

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
   Chart 1: 1D Normalized RIS Array Factor AF(theta)
   ========================================================================== */
function drawArrayFactorChart(canvas, data, state, hoverDeg) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 54, r: 20, t: 18, b: 38 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const yMin = -35;
  const yMax = 2;
  const xToPx = (deg) => pad.l + ((deg + 90) / 180) * pw;
  const yToPx = (db) => pad.t + ((yMax - Math.max(yMin, Math.min(yMax, db))) / (yMax - yMin)) * ph;

  // Grid lines
  ctx.strokeStyle = "#ECEAE4";
  ctx.lineWidth = 1;
  for (let db = 0; db >= -35; db -= 5) {
    const y = yToPx(db);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`${db}`, pad.l - 7, y);
  }

  for (let deg = -90; deg <= 90; deg += 30) {
    const x = xToPx(deg);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${deg}°`, x, pad.t + ph + 7);
  }

  // Axis titles
  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 11px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Observation Angle θ (deg)", pad.l + pw / 2, h - 5);

  ctx.save();
  ctx.translate(14, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillText("Normalized Array Factor (dB)", 0, 0);
  ctx.restore();

  // Reference lines at -0.91 dB (2-bit L10) and -3.92 dB (1-bit L10)
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(176, 122, 42, 0.55)";
  ctx.beginPath();
  ctx.moveTo(pad.l, yToPx(-0.91));
  ctx.lineTo(pad.l + pw, yToPx(-0.91));
  ctx.stroke();

  ctx.strokeStyle = "rgba(185, 48, 48, 0.50)";
  ctx.beginPath();
  ctx.moveTo(pad.l, yToPx(-3.92));
  ctx.lineTo(pad.l + pw, yToPx(-3.92));
  ctx.stroke();
  ctx.restore();

  ctx.font = "600 9.5px 'JetBrains Mono', monospace";
  ctx.textAlign = "left";
  ctx.fillStyle = "#8C6D3F";
  ctx.fillText("2-bit L10 (−0.91 dB)", pad.l + 6, yToPx(-0.91) - 6);
  ctx.fillStyle = "#9E2424";
  ctx.fillText("1-bit L10 (−3.92 dB)", pad.l + 6, yToPx(-3.92) + 10);

  // Target Steering +theta0 and Mirror Lobe -theta0 vertical markers
  const xTarget = xToPx(state.theta0Deg);
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = "rgba(37, 107, 69, 0.55)";
  ctx.beginPath();
  ctx.moveTo(xTarget, pad.t);
  ctx.lineTo(xTarget, pad.t + ph);
  ctx.stroke();
  ctx.restore();

  if (Math.abs(state.theta0Deg) >= 8) {
    const xMirror = xToPx(-state.theta0Deg);
    ctx.save();
    ctx.fillStyle = "rgba(185, 48, 48, 0.08)";
    ctx.fillRect(xMirror - 10, pad.t, 20, ph);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(185, 48, 48, 0.55)";
    ctx.beginPath();
    ctx.moveTo(xMirror, pad.t);
    ctx.lineTo(xMirror, pad.t + ph);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#9E2424";
    ctx.font = "600 9.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(`Mirror (${-state.theta0Deg}°)`, xMirror, pad.t + 10);
  }

  // Plot curves: Continuous (dashed slate), 2-bit (gold), 1-bit (navy)
  const plotCurve = (arr, color, width, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < data.angles.length; i++) {
      const x = xToPx(data.angles[i]);
      const y = yToPx(arr[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  plotCurve(data.patternsDb[0], "#7A8799", 1.6, [5, 4]);
  plotCurve(data.patternsDb[2], "#B07A2A", state.bits === 2 ? 2.4 : 1.7);
  plotCurve(data.patternsDb[1], "#162647", state.bits === 1 ? 2.4 : 1.7);
  if (state.bits === 3) {
    plotCurve(data.patternsDb[3], "#1E6F3D", 2.2);
  }

  // Border frame
  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);

  // Interactive hover crosshair + readout
  if (hoverDeg !== null && hoverDeg >= -90 && hoverDeg <= 90) {
    const idx = Math.round(((hoverDeg + 90) / 180) * (data.angles.length - 1));
    const deg = data.angles[idx];
    const x = xToPx(deg);
    ctx.save();
    ctx.strokeStyle = "rgba(22, 38, 71, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    ctx.restore();

    const v0 = data.patternsDb[0][idx].toFixed(1);
    const v2 = data.patternsDb[2][idx].toFixed(1);
    const v1 = data.patternsDb[1][idx].toFixed(1);
    const boxW = 166;
    const boxH = 56;
    const bx = x + 10 + boxW > pad.l + pw ? x - boxW - 10 : x + 10;
    const by = pad.t + 16;

    ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
    ctx.strokeStyle = "#C9DAEA";
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "#162647";
    ctx.fillText(`θ = ${deg.toFixed(1)}°`, bx + 8, by + 13);
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.fillStyle = "#162647";
    ctx.fillText(`1-bit: ${v1} dB`, bx + 8, by + 27);
    ctx.fillStyle = "#8C6D3F";
    ctx.fillText(`2-bit: ${v2} dB`, bx + 8, by + 40);
    ctx.fillStyle = "#526071";
    ctx.fillText(`Cont.: ${v0} dB`, bx + 8, by + 51);
  }
}

/* ==========================================================================
   Chart 2: 2D N x N Quantized Phase Coding Map
   ========================================================================== */
function drawPhaseMatrixCanvas(canvas, mat, bits) {
  const { ctx, w, h } = setupCanvas(canvas);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const N = mat.N;
  const side = Math.min(w - 32, h - 42);
  const ox = (w - side) / 2;
  const oy = 12;
  const cell = side / N;

  const palette1Bit = ["#162647", "#E6B85C"];
  const palette2Bit = ["#162647", "#3A6FA3", "#C99645", "#F0DDB4"];
  const palette3Bit = [
    "#0F1D38", "#1D3B6B", "#2D6396", "#4F8DB8",
    "#8FAEC7", "#D9C398", "#C8933F", "#9E5E1A",
  ];

  for (let n = 0; n < N; n++) {
    for (let m = 0; m < N; m++) {
      const ph = mat.codedPhase[n * N + m]; // [0, 2pi)
      let color;
      if (bits === 1) {
        const idx = Math.round(ph / Math.PI) % 2;
        color = palette1Bit[idx];
      } else if (bits === 2) {
        const idx = Math.round(ph / (Math.PI / 2)) % 4;
        color = palette2Bit[idx];
      } else if (bits === 3) {
        const idx = Math.round(ph / (Math.PI / 4)) % 8;
        color = palette3Bit[idx];
      } else {
        // Continuous cyclic navy-slate-gold-alabaster interpolation
        const frac = ph / (2 * Math.PI);
        const r = Math.round(22 + 215 * Math.sin(Math.PI * frac));
        const g = Math.round(38 + 155 * Math.sin(Math.PI * frac));
        const b = Math.round(71 + 110 * Math.cos(Math.PI * frac) * 0.5 + 55);
        color = `rgb(${r},${g},${b})`;
      }
      ctx.fillStyle = color;
      ctx.fillRect(ox + m * cell, oy + n * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }

  // Subtle grid lines for N <= 32
  if (N <= 32) {
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 0.6;
    for (let i = 0; i <= N; i++) {
      ctx.beginPath();
      ctx.moveTo(ox + i * cell, oy);
      ctx.lineTo(ox + i * cell, oy + side);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ox, oy + i * cell);
      ctx.lineTo(ox + side, oy + i * cell);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = "#162647";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(ox, oy, side, side);

  // Legend below matrix
  const ly = oy + side + 16;
  ctx.font = "600 10px 'JetBrains Mono', monospace";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillStyle = "#526071";
  const label =
    bits === 1
      ? "1-Bit States: Navy = 0° · Gold = 180°"
      : bits === 2
        ? "2-Bit States: 0° / 90° / 180° / 270°"
        : bits === 3
          ? "3-Bit States: 8 uniform 45° phase levels"
          : "Continuous Ideal Phase: 0° → 360°";
  ctx.fillText(label, w / 2, ly);
}

/* ==========================================================================
   Chart 3: 6G Cascaded Link Gain Pr/Pt vs RIS Position d1
   ========================================================================== */
function drawLinkBudgetChart(canvas, link, linkLengthM) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 56, r: 16, t: 18, b: 36 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  let gMin = Infinity;
  let gMax = -Infinity;
  for (let i = 0; i < link.gainDbArr.length; i++) {
    if (link.gainDbArr[i] < gMin) gMin = link.gainDbArr[i];
    if (link.gainDbArr[i] > gMax) gMax = link.gainDbArr[i];
  }
  const yMin = Math.floor((gMin - 4) / 10) * 10;
  const yMax = Math.ceil((gMax + 4) / 10) * 10;

  const xToPx = (d1) => pad.l + (d1 / linkLengthM) * pw;
  const yToPx = (db) => pad.t + ((yMax - db) / Math.max(10, yMax - yMin)) * ph;

  // Shade Rayleigh Near-Field zones near TX (d1 < d_R) and near RX (d2 < d_R)
  const dR = Math.min(linkLengthM * 0.45, link.rayleighM);
  if (dR > 0.2) {
    ctx.fillStyle = "rgba(185, 48, 48, 0.09)";
    ctx.fillRect(pad.l, pad.t, xToPx(dR) - pad.l, ph);
    ctx.fillRect(xToPx(linkLengthM - dR), pad.t, pad.l + pw - xToPx(linkLengthM - dR), ph);

    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = "rgba(185, 48, 48, 0.55)";
    ctx.beginPath();
    ctx.moveTo(xToPx(dR), pad.t);
    ctx.lineTo(xToPx(dR), pad.t + ph);
    ctx.moveTo(xToPx(linkLengthM - dR), pad.t);
    ctx.lineTo(xToPx(linkLengthM - dR), pad.t + ph);
    ctx.stroke();
    ctx.restore();
  }

  // Grid
  ctx.strokeStyle = "#ECEAE4";
  ctx.lineWidth = 1;
  const yStep = yMax - yMin > 45 ? 15 : 10;
  for (let db = yMin; db <= yMax; db += yStep) {
    const y = yToPx(db);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`${db}`, pad.l - 6, y);
  }

  for (let frac = 0; frac <= 1.001; frac += 0.25) {
    const d1 = frac * linkLengthM;
    const x = xToPx(d1);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${Math.round(d1)} m`, x, pad.t + ph + 6);
  }

  // U-shaped cascaded path gain curve
  ctx.strokeStyle = "#162647";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < link.d1Arr.length; i++) {
    const x = xToPx(link.d1Arr[i]);
    const y = yToPx(link.gainDbArr[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Midpoint minimum dot + clean pill label
  const mx = xToPx(linkLengthM / 2);
  const my = yToPx(link.midGainDb);
  ctx.fillStyle = "#8C6D3F";
  ctx.beginPath();
  ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "600 9.5px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const midLabel = `Midpoint Min (${link.midGainDb.toFixed(1)} dB)`;
  const mlw = ctx.measureText(midLabel).width + 8;
  ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
  ctx.fillRect(mx - mlw / 2, my - 22, mlw, 14);
  ctx.fillStyle = "#8C6D3F";
  ctx.fillText(midLabel, mx, my - 15);

  // Active d1 marker
  const ax = xToPx(link.d1M);
  const ay = yToPx(link.currentGainDb);
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = "#2A5480";
  ctx.beginPath();
  ctx.moveTo(ax, pad.t);
  ctx.lineTo(ax, pad.t + ph);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = link.isNearField ? "#B93030" : "#1E6F3D";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Labels
  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 10.5px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`RIS Distance d₁ along ${linkLengthM} m Link (Click to move)`, pad.l + pw / 2, h - 5);

  ctx.save();
  ctx.translate(14, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Cascaded Gain Pᵣ/Pₜ (dB)", 0, 0);
  ctx.restore();

  if (dR > 0.2) {
    ctx.fillStyle = "#9E2424";
    ctx.font = "600 9px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(`Near-Field < ${link.rayleighM.toFixed(1)} m`, pad.l + 4, pad.t + 11);
  }

  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);
}

/* ==========================================================================
   Lab 4 Studio Controller
   ========================================================================== */
export function initLab4Studio({ showToast }) {
  const root = document.getElementById("panel-lab4");
  if (!root) return null;

  const state = { ...LAB4_PRESETS[0] };
  let hoverDeg = null;
  let lastAfData = null;
  let lastLinkData = null;

  // DOM refs
  const presetsEl = document.getElementById("l4-preset-pills");
  const badgeEl = document.getElementById("l4-preset-badge");
  const titleEl = document.getElementById("l4-preset-title");
  const descEl = document.getElementById("l4-preset-desc");
  const shareBtn = document.getElementById("l4-share-btn");

  const fSlider = document.getElementById("l4-freq-slider");
  const fVal = document.getElementById("l4-freq-val");
  const nChips = root.querySelectorAll("[data-l4-n]");
  const pitchSlider = document.getElementById("l4-pitch-slider");
  const pitchVal = document.getElementById("l4-pitch-val");

  const theta0Slider = document.getElementById("l4-theta0-slider");
  const theta0Val = document.getElementById("l4-theta0-val");
  const bitBtns = root.querySelectorAll("[data-l4-bits]");
  const feedBtns = root.querySelectorAll("[data-l4-feed]");
  const fodWrap = document.getElementById("l4-fod-wrap");
  const fodSlider = document.getElementById("l4-fod-slider");
  const fodVal = document.getElementById("l4-fod-val");

  const linkSlider = document.getElementById("l4-link-slider");
  const linkVal = document.getElementById("l4-link-val");
  const d1Slider = document.getElementById("l4-d1-slider");
  const d1Val = document.getElementById("l4-d1-val");

  const kpiQuantVal = document.getElementById("l4-kpi-quant-val");
  const kpiQuantSub = document.getElementById("l4-kpi-quant-sub");
  const kpiMirrorVal = document.getElementById("l4-kpi-mirror-val");
  const kpiMirrorSub = document.getElementById("l4-kpi-mirror-sub");
  const kpiRayVal = document.getElementById("l4-kpi-ray-val");
  const kpiRaySub = document.getElementById("l4-kpi-ray-sub");
  const kpiLinkVal = document.getElementById("l4-kpi-link-val");
  const kpiLinkSub = document.getElementById("l4-kpi-link-sub");
  const rayTableEl = document.getElementById("l4-rayleigh-table");

  const afCanvas = document.getElementById("l4-af-canvas");
  const phaseCanvas = document.getElementById("l4-phase-canvas");
  const linkCanvas = document.getElementById("l4-link-canvas");

  // Populate preset buttons
  LAB4_PRESETS.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-pill";
    btn.dataset.l4Preset = p.id;
    btn.textContent = p.shortLabel;
    btn.addEventListener("click", () => {
      Object.assign(state, p);
      syncUI();
      render();
    });
    presetsEl.appendChild(btn);
  });

  function syncUI() {
    fSlider.value = state.fGHz;
    fVal.textContent = `${state.fGHz.toFixed(1)} GHz`;
    pitchSlider.value = state.pitchLambda;
    pitchVal.textContent = `${state.pitchLambda.toFixed(2)} λ₀`;
    theta0Slider.value = state.theta0Deg;
    theta0Val.textContent = `${state.theta0Deg > 0 ? "+" : ""}${state.theta0Deg}°`;
    fodSlider.value = state.fOverD;
    fodVal.textContent = `${state.fOverD.toFixed(2)}`;
    fodWrap.hidden = state.feedMode !== "horn";

    linkSlider.value = state.linkLengthM;
    linkVal.textContent = `${state.linkLengthM} m`;
    d1Slider.max = Math.max(10, state.linkLengthM - 2);
    state.d1M = Math.min(state.d1M, Number(d1Slider.max));
    d1Slider.value = state.d1M;
    d1Val.textContent = `${state.d1M.toFixed(0)} m (d₂ = ${(state.linkLengthM - state.d1M).toFixed(0)} m)`;

    nChips.forEach((c) => c.classList.toggle("active", Number(c.dataset.l4N) === state.N));
    bitBtns.forEach((b) => b.classList.toggle("active", Number(b.dataset.l4Bits) === state.bits));
    feedBtns.forEach((b) => b.classList.toggle("active", b.dataset.l4Feed === state.feedMode));
    presetsEl.querySelectorAll(".preset-pill").forEach((el) => {
      el.classList.toggle("active", el.dataset.l4Preset === state.id);
    });

    const pObj = LAB4_PRESETS.find((x) => x.id === state.id) || LAB4_PRESETS[0];
    badgeEl.textContent = pObj.badge;
    badgeEl.className = "ml-badge" + (pObj.badgeTone && pObj.badgeTone !== "navy" ? ` ${pObj.badgeTone}` : "");
    titleEl.textContent = pObj.name;
    descEl.textContent = pObj.summary;
  }

  function render() {
    if (root.hidden) return;
    lastAfData = computeRisArrayFactor1D(state);
    lastLinkData = computeRisLinkBudget({
      N: state.N,
      fGHz: state.fGHz,
      pitchLambda: state.pitchLambda,
      gtDbi: state.gtDbi,
      grDbi: state.grDbi,
      gammaEff: state.gammaEff,
      bits: state.bits,
      linkLengthM: state.linkLengthM,
      d1M: state.d1M,
      thetaIDeg: 0,
      thetaRDeg: Math.abs(state.theta0Deg),
    });

    const m = lastAfData.metrics;
    const bitLabel = state.bits === 0 ? "∞-bit" : `${state.bits}-bit`;
    kpiQuantVal.textContent = `${m.mainPeakDb.toFixed(2)} dB`;
    kpiQuantSub.textContent = `${bitLabel} L10 theory: ${m.theoLossDb.toFixed(2)} dB`;

    kpiMirrorVal.textContent =
      Math.abs(state.theta0Deg) < 8 ? "N/A (0°)" : `${m.mirrorSuppressionDb.toFixed(1)} dB`;
    const mirrorDanger = Math.abs(state.theta0Deg) >= 8 && m.mirrorSuppressionDb < 3.0;
    kpiMirrorSub.innerHTML = mirrorDanger
      ? `<span class="ml-badge danger">Symmetric Mirror Lobe!</span>`
      : `<span class="ml-badge safe">Suppressed at ${-state.theta0Deg}°</span>`;

    kpiRayVal.textContent = `${lastLinkData.rayleighM.toFixed(2)} m`;
    kpiRaySub.innerHTML = lastLinkData.isNearField
      ? `<span class="ml-badge danger">Near-Field (D = ${lastLinkData.apertureCm.toFixed(1)} cm)</span>`
      : `<span class="ml-badge safe">Far-Field (D = ${lastLinkData.apertureCm.toFixed(1)} cm)</span>`;

    kpiLinkVal.textContent = `${lastLinkData.currentGainDb.toFixed(1)} dB`;
    kpiLinkSub.textContent = `+${lastLinkData.gainOverMidDb.toFixed(1)} dB vs. midpoint`;

    if (rayTableEl) {
      rayTableEl.innerHTML = lastLinkData.apertureRayleigh
        .map(
          (r) =>
            `<span class="ray-chip${r.N === state.N ? " active" : ""}">${r.N}×${r.N}: D = ${r.Dcm.toFixed(1)} cm → d<sub>Rayleigh</sub> = <strong>${r.rayleighM.toFixed(2)} m</strong></span>`
        )
        .join("");
    }

    drawArrayFactorChart(afCanvas, lastAfData, state, hoverDeg);
    drawPhaseMatrixCanvas(phaseCanvas, lastAfData.activeMatrix, state.bits);
    drawLinkBudgetChart(linkCanvas, lastLinkData, state.linkLengthM);
  }

  // Event bindings
  fSlider.addEventListener("input", () => {
    state.fGHz = Number(fSlider.value);
    syncUI();
    render();
  });
  root.querySelectorAll("[data-l4-freq]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.fGHz = Number(btn.dataset.l4Freq);
      syncUI();
      render();
    });
  });
  nChips.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.N = Number(btn.dataset.l4N);
      syncUI();
      render();
    });
  });
  pitchSlider.addEventListener("input", () => {
    state.pitchLambda = Number(pitchSlider.value);
    syncUI();
    render();
  });
  theta0Slider.addEventListener("input", () => {
    state.theta0Deg = Number(theta0Slider.value);
    syncUI();
    render();
  });
  bitBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.bits = Number(btn.dataset.l4Bits);
      syncUI();
      render();
    });
  });
  feedBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.feedMode = btn.dataset.l4Feed;
      syncUI();
      render();
    });
  });
  fodSlider.addEventListener("input", () => {
    state.fOverD = Number(fodSlider.value);
    syncUI();
    render();
  });
  linkSlider.addEventListener("input", () => {
    state.linkLengthM = Number(linkSlider.value);
    syncUI();
    render();
  });
  d1Slider.addEventListener("input", () => {
    state.d1M = Number(d1Slider.value);
    syncUI();
    render();
  });

  // Hover on AF chart
  afCanvas.addEventListener("mousemove", (e) => {
    if (!lastAfData) return;
    const rect = afCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const frac = (x - 54) / Math.max(1, rect.width - 74);
    hoverDeg = frac >= 0 && frac <= 1 ? -90 + frac * 180 : null;
    drawArrayFactorChart(afCanvas, lastAfData, state, hoverDeg);
  });
  afCanvas.addEventListener("mouseleave", () => {
    hoverDeg = null;
    if (lastAfData) drawArrayFactorChart(afCanvas, lastAfData, state, null);
  });

  // Click/drag on Link chart to move d1
  const updateD1FromEvent = (e) => {
    const rect = linkCanvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const frac = Math.max(0.02, Math.min(0.98, (x - 56) / Math.max(1, rect.width - 72)));
    state.d1M = Math.round(frac * state.linkLengthM);
    syncUI();
    render();
  };
  let draggingLink = false;
  linkCanvas.addEventListener("mousedown", (e) => {
    draggingLink = true;
    updateD1FromEvent(e);
  });
  window.addEventListener("mousemove", (e) => {
    if (draggingLink) updateD1FromEvent(e);
  });
  window.addEventListener("mouseup", () => {
    draggingLink = false;
  });

  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const url = new URL(window.location.href);
      url.search = "";
      url.searchParams.set("tab", "lab4");
      url.searchParams.set("preset", state.id);
      navigator.clipboard?.writeText(url.toString()).catch(() => {});
      showToast?.("Copied Lab 4 RIS share link!");
    });
  }

  window.addEventListener("resize", () => {
    if (!root.hidden) render();
  });

  // Check URL preset for lab4
  const params = new URLSearchParams(window.location.search);
  if (params.get("tab") === "lab4" && params.get("preset")) {
    const match = LAB4_PRESETS.find((p) => p.id === params.get("preset"));
    if (match) Object.assign(state, match);
  }

  syncUI();
  return { render };
}
