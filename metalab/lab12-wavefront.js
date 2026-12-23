/**
 * MetaLab v2.1 — Modules 1–2 Interactive Studio Controller
 * Kerker / Huygens' Transmission & 360° Phase, Chu–Harrington Q + Loss Ceiling (L03, L13),
 * and Generalized Snell's Law Local-Power Efficiency Ceiling (L05).
 */

import {
  WAVEFRONT_PRESETS,
  evaluateHuygensSpectrum,
  evaluateChuAndLossBounds,
  evaluateGeneralizedSnell,
} from "./wavefront-physics.js";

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
   Chart 1: Huygens' Meta-Atom |T(f)|, |R(f)| & Transmission Phase (0–360°)
   ========================================================================== */
function drawHuygensChart(canvas, data, state) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 54, r: 54, t: 18, b: 38 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const fMin = data.freqs[0];
  const fMax = data.freqs[data.freqs.length - 1];
  const xToPx = (f) => pad.l + ((f - fMin) / (fMax - fMin)) * pw;
  const yMagToPx = (v) => pad.t + (1 - Math.max(0, Math.min(1, v))) * ph;

  // Determine phase y-range dynamically (typically -360..0 or 0..360)
  let pMin = Infinity;
  let pMax = -Infinity;
  for (let i = 0; i < data.tPhaseDeg.length; i++) {
    if (data.tPhaseDeg[i] < pMin) pMin = data.tPhaseDeg[i];
    if (data.tPhaseDeg[i] > pMax) pMax = data.tPhaseDeg[i];
  }
  const phLow = Math.floor(Math.min(pMin, -360) / 90) * 90;
  const phHigh = Math.ceil(Math.max(pMax, 0) / 90) * 90;
  const phSpan = Math.max(360, phHigh - phLow);
  const yPhToPx = (deg) => pad.t + ((phHigh - deg) / phSpan) * ph;

  // Grid & Left Y-Axis (|T|, |R|)
  ctx.strokeStyle = "#ECEAE4";
  ctx.lineWidth = 1;
  for (let k = 0; k <= 5; k++) {
    const val = k * 0.2;
    const y = yMagToPx(val);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(val.toFixed(1), pad.l - 6, y);

    // Right Y-axis (Phase)
    const phVal = phLow + (k / 5) * phSpan;
    ctx.fillStyle = "#8C6D3F";
    ctx.textAlign = "left";
    ctx.fillText(`${Math.round(phVal)}°`, pad.l + pw + 6, y);
  }

  for (let f = Math.ceil(fMin); f <= Math.floor(fMax); f += 1) {
    const x = xToPx(f);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`${f}`, x, pad.t + ph + 5);
  }

  // Mark f_e and f_m resonance markers
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = "rgba(42, 84, 128, 0.5)";
  ctx.beginPath();
  ctx.moveTo(xToPx(state.feGHz), pad.t);
  ctx.lineTo(xToPx(state.feGHz), pad.t + ph);
  ctx.stroke();
  ctx.strokeStyle = "rgba(185, 48, 48, 0.45)";
  ctx.beginPath();
  ctx.moveTo(xToPx(state.fmGHz), pad.t);
  ctx.lineTo(xToPx(state.fmGHz), pad.t + ph);
  ctx.stroke();
  ctx.restore();

  // Plot |R(f)| (dashed crimson), |T(f)| (solid navy), Phase (solid gold)
  const plot = (arr, yFn, color, lw, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < data.freqs.length; i++) {
      const x = xToPx(data.freqs[i]);
      const y = yFn(arr[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };

  plot(data.rMag, yMagToPx, "#B93030", 2.0, [5, 4]);
  plot(data.tMag, yMagToPx, "#162647", 2.6);
  plot(data.tPhaseDeg, yPhToPx, "#B07A2A", 2.2);

  // Axis Titles
  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 11px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Frequency (GHz)", pad.l + pw / 2, h - 5);

  ctx.save();
  ctx.translate(14, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("|T(f)| and |R(f)| Magnitude", 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(w - 10, pad.t + ph / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = "#8C6D3F";
  ctx.fillText("∠T(f) Phase (deg)", 0, 0);
  ctx.restore();

  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);
}

/* ==========================================================================
   Chart 2: Generalized Snell Local-Power Efficiency Ceiling (Limit L05)
   ========================================================================== */
function drawSnellBoundChart(canvas, snell) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 52, r: 16, t: 18, b: 38 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const xToPx = (deg) => pad.l + (deg / 85) * pw;
  const yToPx = (pct) => pad.t + ((100 - Math.max(0, Math.min(100, pct))) / 100) * ph;

  // Shade forbidden region ABOVE eta_max curve
  ctx.fillStyle = "rgba(185, 48, 48, 0.08)";
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t);
  for (let i = 0; i < snell.thetaRArr.length; i++) {
    ctx.lineTo(xToPx(snell.thetaRArr[i]), yToPx(snell.etaArr[i]));
  }
  ctx.lineTo(pad.l + pw, pad.t);
  ctx.closePath();
  ctx.fill();

  // Grid
  ctx.strokeStyle = "#ECEAE4";
  ctx.lineWidth = 1;
  for (let pct = 0; pct <= 100; pct += 20) {
    const y = yToPx(pct);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();

    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`${pct}%`, pad.l - 6, y);
  }
  for (let deg = 0; deg <= 80; deg += 20) {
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

  // Curve
  ctx.strokeStyle = "#162647";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (let i = 0; i < snell.thetaRArr.length; i++) {
    const x = xToPx(snell.thetaRArr[i]);
    const y = yToPx(snell.etaArr[i]);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Active point
  const ax = xToPx(Math.min(85, Math.abs(snell.thetaRDeg)));
  const ay = yToPx(snell.etaMaxPct);
  ctx.fillStyle = snell.etaMaxPct >= 80 ? "#1E6F3D" : "#B93030";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ax, ay, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const lbl = `η_max(${snell.thetaIDeg}°→${snell.thetaRDeg}°) = ${snell.etaMaxPct.toFixed(1)}%`;
  ctx.font = "700 9.5px 'JetBrains Mono', monospace";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  const lw = ctx.measureText(lbl).width + 8;
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillRect(pad.l + 6, pad.t + ph - 26, lw, 16);
  ctx.fillStyle = "#162647";
  ctx.fillText(lbl, pad.l + 10, pad.t + ph - 18);

  ctx.fillStyle = "#9E2424";
  ctx.font = "600 9px 'JetBrains Mono', monospace";
  ctx.textAlign = "right";
  ctx.fillText("Forbidden (Passive Local Phase-Only)", pad.l + pw - 6, pad.t + 12);

  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 10.5px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Target Deflection Angle θᵣ (deg)", pad.l + pw / 2, h - 5);
  ctx.save();
  ctx.translate(14, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Max Local Power Efficiency (%)", 0, 0);
  ctx.restore();

  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);
}

/* ==========================================================================
   Chart 3: Chu–Harrington Q Limit (L03) & Substrate Loss Ceiling (L13)
   ========================================================================== */
function drawChuBoundChart(canvas, chu) {
  const { ctx, w, h } = setupCanvas(canvas);
  const pad = { l: 54, r: 16, t: 18, b: 38 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);

  const logMinX = Math.log10(0.15);
  const logMaxX = Math.log10(1.5);
  const logMinY = 0; // Q = 1
  const logMaxY = 3.2; // Q ~ 1585

  const xToPx = (ka) => pad.l + ((Math.log10(Math.max(0.15, Math.min(1.5, ka))) - logMinX) / (logMaxX - logMinX)) * pw;
  const yToPx = (q) => pad.t + ((logMaxY - Math.max(logMinY, Math.min(logMaxY, Math.log10(Math.max(1, q))))) / (logMaxY - logMinY)) * ph;

  // Shade forbidden region below dual-mode Chu limit
  ctx.fillStyle = "rgba(185, 48, 48, 0.08)";
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + ph);
  for (let i = 0; i < chu.kaArr.length; i++) {
    ctx.lineTo(xToPx(chu.kaArr[i]), yToPx(chu.qDualArr[i]));
  }
  ctx.lineTo(pad.l + pw, pad.t + ph);
  ctx.closePath();
  ctx.fill();

  // Grid lines
  ctx.strokeStyle = "#ECEAE4";
  ctx.lineWidth = 1;
  for (const qTick of [1, 10, 100, 1000]) {
    const y = yToPx(qTick);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`10^${Math.round(Math.log10(qTick))}`, pad.l - 5, y);
  }
  for (const kaTick of [0.2, 0.4, 0.7, 1.0, 1.4]) {
    const x = xToPx(kaTick);
    ctx.beginPath();
    ctx.moveTo(x, pad.t);
    ctx.lineTo(x, pad.t + ph);
    ctx.stroke();
    ctx.fillStyle = "#647182";
    ctx.font = "10px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(kaTick.toFixed(1), x, pad.t + ph + 5);
  }

  // Curves: Single-mode Q_min (solid navy) and Dual TE+TM Huygens Q_min (dashed slate)
  const plotQ = (arr, color, lw, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.setLineDash(dash);
    ctx.beginPath();
    for (let i = 0; i < chu.kaArr.length; i++) {
      const x = xToPx(chu.kaArr[i]);
      const y = yToPx(arr[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };
  plotQ(chu.qSingleArr, "#162647", 2.4);
  plotQ(chu.qDualArr, "#2A5480", 2.0, [5, 4]);

  // Substrate loss ceiling Q_abs = 1 / tan(delta)
  const yAbs = yToPx(chu.qAbs);
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = "#B07A2A";
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(pad.l, yAbs);
  ctx.lineTo(pad.l + pw, yAbs);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = "#8C6D3F";
  ctx.font = "600 9.5px 'JetBrains Mono', monospace";
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  ctx.fillText(`Q_abs = 1/tanδ = ${chu.qAbs >= 9999 ? ">10⁴" : chu.qAbs.toFixed(0)}`, pad.l + pw - 6, Math.max(pad.t + 12, yAbs - 10));

  // Active operating point
  const ax = xToPx(chu.ka);
  const ay = yToPx(chu.qMinSingle);
  ctx.fillStyle = chu.radEffSinglePct >= 70 ? "#1E6F3D" : "#B93030";
  ctx.strokeStyle = "#FFFFFF";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ax, ay, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#3D4A5C";
  ctx.font = "600 10.5px 'Inter', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Meta-Atom Electrical Size ka = 2πa / λ₀", pad.l + pw / 2, h - 5);
  ctx.save();
  ctx.translate(12, pad.t + ph / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Quality Factor Q (Log)", 0, 0);
  ctx.restore();

  ctx.strokeStyle = "#D0CBC1";
  ctx.lineWidth = 1;
  ctx.strokeRect(pad.l, pad.t, pw, ph);
}

/* ==========================================================================
   Wavefront & Kerker Studio Controller
   ========================================================================== */
export function initWavefrontStudio({ showToast }) {
  const root = document.getElementById("panel-wavefront");
  if (!root) return null;

  const state = { ...WAVEFRONT_PRESETS[0] };

  const presetsEl = document.getElementById("wf-preset-pills");
  const badgeEl = document.getElementById("wf-preset-badge");
  const titleEl = document.getElementById("wf-preset-title");
  const descEl = document.getElementById("wf-preset-desc");
  const shareBtn = document.getElementById("wf-share-btn");

  const feSlider = document.getElementById("wf-fe-slider");
  const feVal = document.getElementById("wf-fe-val");
  const fmSlider = document.getElementById("wf-fm-slider");
  const fmVal = document.getElementById("wf-fm-val");
  const geSlider = document.getElementById("wf-ge-slider");
  const geVal = document.getElementById("wf-ge-val");
  const lossSlider = document.getElementById("wf-loss-slider");
  const lossVal = document.getElementById("wf-loss-val");

  const kaSlider = document.getElementById("wf-ka-slider");
  const kaVal = document.getElementById("wf-ka-val");
  const tandSlider = document.getElementById("wf-tand-slider");
  const tandVal = document.getElementById("wf-tand-val");

  const tiSlider = document.getElementById("wf-ti-slider");
  const tiVal = document.getElementById("wf-ti-val");
  const trSlider = document.getElementById("wf-tr-slider");
  const trVal = document.getElementById("wf-tr-val");

  const kpiKerkerVal = document.getElementById("wf-kpi-kerker-val");
  const kpiKerkerSub = document.getElementById("wf-kpi-kerker-sub");
  const kpiPhaseVal = document.getElementById("wf-kpi-phase-val");
  const kpiPhaseSub = document.getElementById("wf-kpi-phase-sub");
  const kpiSnellVal = document.getElementById("wf-kpi-snell-val");
  const kpiSnellSub = document.getElementById("wf-kpi-snell-sub");
  const kpiChuVal = document.getElementById("wf-kpi-chu-val");
  const kpiChuSub = document.getElementById("wf-kpi-chu-sub");

  const huygensCanvas = document.getElementById("wf-huygens-canvas");
  const snellCanvas = document.getElementById("wf-snell-canvas");
  const chuCanvas = document.getElementById("wf-chu-canvas");

  WAVEFRONT_PRESETS.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-pill";
    btn.dataset.wfPreset = p.id;
    btn.textContent = p.shortLabel;
    btn.addEventListener("click", () => {
      Object.assign(state, p);
      syncUI();
      render();
    });
    presetsEl.appendChild(btn);
  });

  function syncUI() {
    feSlider.value = state.feGHz;
    feVal.textContent = `${state.feGHz.toFixed(2)} GHz`;
    fmSlider.value = state.fmGHz;
    fmVal.textContent = `${state.fmGHz.toFixed(2)} GHz`;
    geSlider.value = state.gammaEGHz;
    geVal.textContent = `${state.gammaEGHz.toFixed(2)} GHz`;
    lossSlider.value = state.lossRatio;
    lossVal.textContent = `${(state.lossRatio * 100).toFixed(0)}%`;

    kaSlider.value = state.kaVal;
    kaVal.textContent = `ka = ${state.kaVal.toFixed(2)}`;
    tandSlider.value = state.tanD;
    tandVal.textContent = state.tanD.toFixed(4);

    tiSlider.value = state.thetaIDeg;
    tiVal.textContent = `${state.thetaIDeg}°`;
    trSlider.value = state.thetaRDeg;
    trVal.textContent = `${state.thetaRDeg}°`;

    presetsEl.querySelectorAll(".preset-pill").forEach((el) => {
      el.classList.toggle("active", el.dataset.wfPreset === state.id);
    });
    const pObj = WAVEFRONT_PRESETS.find((x) => x.id === state.id) || WAVEFRONT_PRESETS[0];
    badgeEl.textContent = pObj.badge;
    badgeEl.className = "ml-badge" + (pObj.badgeTone && pObj.badgeTone !== "navy" ? ` ${pObj.badgeTone}` : "");
    titleEl.textContent = pObj.name;
    descEl.textContent = pObj.summary;
  }

  function render() {
    if (root.hidden) return;
    const huyg = evaluateHuygensSpectrum({
      feGHz: state.feGHz,
      fmGHz: state.fmGHz,
      gammaEGHz: state.gammaEGHz,
      gammaMGHz: state.gammaMGHz,
      lossRatio: state.lossRatio,
    });
    const chu = evaluateChuAndLossBounds(state.kaVal, state.tanD);
    const snell = evaluateGeneralizedSnell({
      fGHz: state.fSnellGHz,
      thetaIDeg: state.thetaIDeg,
      thetaRDeg: state.thetaRDeg,
    });

    kpiKerkerVal.textContent = `|T| = ${(huyg.metrics.tAtMid * 100).toFixed(1)}%`;
    kpiKerkerSub.innerHTML = huyg.metrics.kerkerBalanced
      ? `<span class="ml-badge safe">1st Kerker Met (|R| = ${(huyg.metrics.rAtMid * 100).toFixed(1)}%)</span>`
      : `<span class="ml-badge danger">Detuned (max |R| = ${(huyg.metrics.maxReflInBand * 100).toFixed(0)}%)</span>`;

    kpiPhaseVal.textContent = `${huyg.metrics.phaseSpanDeg.toFixed(0)}°`;
    kpiPhaseSub.textContent = huyg.metrics.phaseSpanDeg >= 300 ? "Full 0–2π Huygens sweep" : "Incomplete phase coverage";

    kpiSnellVal.textContent = `${snell.etaMaxPct.toFixed(1)}%`;
    kpiSnellSub.textContent = Number.isFinite(snell.supercellMm)
      ? `Λ = ${snell.supercellMm.toFixed(1)} mm · |Eᵣ/Eᵢ| = ${snell.requiredAmpRatio.toFixed(2)}`
      : "Specular (Λ → ∞)";

    kpiChuVal.textContent = `Q = ${chu.qMinSingle.toFixed(1)}`;
    kpiChuSub.innerHTML =
      chu.radEffSinglePct >= 70
        ? `<span class="ml-badge safe">η_rad = ${chu.radEffSinglePct.toFixed(0)}% (Dual: ${chu.radEffDualPct.toFixed(0)}%)</span>`
        : `<span class="ml-badge danger">Loss-Limited η_rad = ${chu.radEffSinglePct.toFixed(0)}%</span>`;

    drawHuygensChart(huygensCanvas, huyg, state);
    drawSnellBoundChart(snellCanvas, snell);
    drawChuBoundChart(chuCanvas, chu);
  }

  const bind = (el, key, syncBothGamma = false) => {
    el.addEventListener("input", () => {
      state[key] = Number(el.value);
      if (syncBothGamma) state.gammaMGHz = state.gammaEGHz;
      syncUI();
      render();
    });
  };
  bind(feSlider, "feGHz");
  bind(fmSlider, "fmGHz");
  bind(geSlider, "gammaEGHz", true);
  bind(lossSlider, "lossRatio");
  bind(kaSlider, "kaVal");
  bind(tandSlider, "tanD");
  bind(tiSlider, "thetaIDeg");
  bind(trSlider, "thetaRDeg");

  root.querySelectorAll("[data-wf-tand]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tanD = Number(btn.dataset.wfTand);
      syncUI();
      render();
    });
  });

  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      const url = new URL(window.location.href);
      url.search = "";
      url.searchParams.set("tab", "wavefront");
      url.searchParams.set("preset", state.id);
      navigator.clipboard?.writeText(url.toString()).catch(() => {});
      showToast?.("Copied Kerker & Snell share link!");
    });
  }

  window.addEventListener("resize", () => {
    if (!root.hidden) render();
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get("tab") === "wavefront" && params.get("preset")) {
    const match = WAVEFRONT_PRESETS.find((p) => p.id === params.get("preset"));
    if (match) Object.assign(state, match);
  }

  syncUI();
  return { render };
}
