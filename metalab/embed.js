/**
 * MetaLab — Compact Interactive Blog Embed Widget
 * Hydrates any <div class="metalab-embed" data-preset="..."> inside blog articles.
 */

import { sweepFrequency, computeTelemetry } from "./em-physics.js";
import { getPresetById, clonePresetState } from "./presets.js";
import { SpectrumChart } from "./charts.js";

const EMBED_PRESET_IDS = [
  "salisbury-foam",
  "salisbury-fr4",
  "oversized-cell",
  "sixband-2026",
];

function hydrateEmbed(container) {
  const initialId = container.dataset.preset || "salisbury-foam";
  const basePath = container.dataset.metalabUrl || "../../metalab/";
  const state = clonePresetState(getPresetById(initialId));
  let metric = "absorption";

  container.innerHTML = `
    <div class="metalab-embed-header">
      <div>
        <span class="metalab-embed-kicker">Interactive Physics Explorer · MetaLab</span>
        <h3 class="metalab-embed-title">Test Oblique-Incidence Stability Live</h3>
      </div>
      <div class="seg-toggle" role="group" aria-label="Plot Metric">
        <button type="button" class="seg-btn active" data-embed-metric="absorption">Absorption (%)</button>
        <button type="button" class="seg-btn" data-embed-metric="s11">|S₁₁| (dB)</button>
      </div>
    </div>

    <div class="metalab-embed-body">
      <div class="embed-preset-row" role="group" aria-label="Quick Presets"></div>

      <div class="embed-controls-grid">
        <div class="slider-group">
          <div class="slider-header">
            <label class="slider-label">Incidence Angle θ</label>
            <span class="slider-val" data-val="theta">${state.thetaDeg}°</span>
          </div>
          <input class="ml-range" type="range" min="0" max="70" step="1" value="${state.thetaDeg}" data-input="theta" />
        </div>

        <div class="slider-group">
          <div class="slider-header">
            <label class="slider-label">Permittivity ε<sub>r</sub></label>
            <span class="slider-val" data-val="epsR">${state.epsR.toFixed(2)}</span>
          </div>
          <input class="ml-range" type="range" min="1.0" max="10.0" step="0.05" value="${state.epsR}" data-input="epsR" />
        </div>

        <div class="slider-group">
          <div class="slider-header">
            <label class="slider-label">Lattice Period p</label>
            <span class="slider-val" data-val="pMm">${state.pMm.toFixed(1)} mm</span>
          </div>
          <input class="ml-range" type="range" min="4.0" max="22.0" step="0.5" value="${state.pMm}" data-input="pMm" />
        </div>
      </div>

      <div class="chart-legend" style="margin-bottom: 0.45rem;">
        <span class="legend-item"><span class="legend-swatch te"></span>TE (θ)</span>
        <span class="legend-item"><span class="legend-swatch tm"></span>TM (θ)</span>
        <span class="legend-item"><span class="legend-swatch norm"></span>Normal (0°)</span>
        <span class="legend-item"><span class="legend-swatch danger"></span>Floquet Grating Lobe</span>
      </div>

      <div class="embed-canvas-wrap">
        <canvas aria-label="Interactive oblique incidence metasurface spectrum"></canvas>
      </div>

      <div class="embed-metrics-bar">
        <div class="embed-metric">
          <div class="embed-metric-label">TE / TM Split</div>
          <div class="embed-metric-val" data-kpi="split">2.00 : 1</div>
        </div>
        <div class="embed-metric">
          <div class="embed-metric-label">Cavity Phase Shift</div>
          <div class="embed-metric-val" data-kpi="phase">−27.6%</div>
        </div>
        <div class="embed-metric">
          <div class="embed-metric-label">Floquet Onset f<sub>g</sub></div>
          <div class="embed-metric-val" data-kpi="floquet">29.3 GHz</div>
        </div>
      </div>
    </div>

    <div class="metalab-embed-footer">
      <span>Analytical TE/TM ECM + grounded dielectric slab</span>
      <a class="metalab-embed-cta" data-open-full href="${basePath}">Open Full MetaLab (Smith Chart &amp; 2D Heatmap) →</a>
    </div>
  `;

  const presetRow = container.querySelector(".embed-preset-row");
  const thetaInput = container.querySelector('[data-input="theta"]');
  const epsInput = container.querySelector('[data-input="epsR"]');
  const pInput = container.querySelector('[data-input="pMm"]');

  const thetaVal = container.querySelector('[data-val="theta"]');
  const epsVal = container.querySelector('[data-val="epsR"]');
  const pVal = container.querySelector('[data-val="pMm"]');

  const kpiSplit = container.querySelector('[data-kpi="split"]');
  const kpiPhase = container.querySelector('[data-kpi="phase"]');
  const kpiFloquet = container.querySelector('[data-kpi="floquet"]');
  const fullLink = container.querySelector("[data-open-full]");
  const metricBtns = container.querySelectorAll("[data-embed-metric]");

  const chart = new SpectrumChart(container.querySelector("canvas"), { compact: true });

  EMBED_PRESET_IDS.forEach((id) => {
    const p = getPresetById(id);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-pill";
    btn.dataset.embedPreset = p.id;
    btn.textContent = p.shortLabel;
    btn.addEventListener("click", () => {
      Object.assign(state, clonePresetState(p));
      sync();
      render();
    });
    presetRow.appendChild(btn);
  });

  function sync() {
    presetRow.querySelectorAll(".preset-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.embedPreset === state.presetId);
    });
    thetaInput.value = String(state.thetaDeg);
    epsInput.value = String(state.epsR);
    pInput.value = String(state.pMm);

    thetaVal.textContent = `${state.thetaDeg}°`;
    epsVal.textContent = state.epsR.toFixed(2);
    pVal.textContent = `${state.pMm.toFixed(1)} mm`;

    const params = new URLSearchParams({
      preset: state.presetId,
      theta: String(state.thetaDeg),
      epsR: state.epsR.toFixed(2),
      h: state.hMm.toFixed(2),
      p: state.pMm.toFixed(1),
    });
    fullLink.href = `${basePath}?${params.toString()}`;
  }

  function render() {
    const sweep = sweepFrequency(state, state.thetaDeg, 601);
    const telemetry = computeTelemetry(state, state.thetaDeg, sweep);
    chart.render({
      sweep,
      config: state,
      thetaDeg: state.thetaDeg,
      metric,
      telemetry,
    });

    kpiSplit.textContent = `${telemetry.splitRatio.toFixed(2)} : 1 (${Math.round(telemetry.etaTE)} / ${Math.round(telemetry.etaTM)} Ω)`;
    kpiPhase.textContent =
      telemetry.phaseShiftPct < 0.05
        ? "0.0% (Normal)"
        : `−${telemetry.phaseShiftPct.toFixed(1)}% (ρ = ${telemetry.rhoPhi.toFixed(3)})`;
    kpiFloquet.textContent = `${telemetry.fGrating.toFixed(1)} GHz (${telemetry.floquetStatus === "danger" ? "In-Band!" : "Clear"})`;
  }

  thetaInput.addEventListener("input", () => {
    state.thetaDeg = Number(thetaInput.value);
    sync();
    render();
  });

  epsInput.addEventListener("input", () => {
    state.epsR = Number(epsInput.value);
    sync();
    render();
  });

  pInput.addEventListener("input", () => {
    state.pMm = Number(pInput.value);
    sync();
    render();
  });

  metricBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      metric = btn.dataset.embedMetric;
      metricBtns.forEach((b) => b.classList.toggle("active", b.dataset.embedMetric === metric));
      render();
    });
  });

  let timer = null;
  window.addEventListener("resize", () => {
    clearTimeout(timer);
    timer = setTimeout(render, 120);
  });

  sync();
  render();
}

function initAllEmbeds() {
  document.querySelectorAll(".metalab-embed").forEach(hydrateEmbed);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAllEmbeds);
} else {
  initAllEmbeds();
}
