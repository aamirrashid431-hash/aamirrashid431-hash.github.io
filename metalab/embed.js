/**
 * MetaLab — Compact Interactive Blog Embed Widget
 * Hydrates any <div class="metalab-embed" data-preset="..."> inside blog articles.
 */

import {
  sweepFrequency,
  computeTelemetry,
  rozanovMinimumThicknessMm,
} from "./em-physics.js";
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

const ROZANOV_BENCHMARKS = [
  {
    id: "xband-10db",
    label: "X-Band (8–12 GHz, −10 dB)",
    fLow: 8.0,
    fHigh: 12.0,
    s11: 10,
    mu: 1.0,
    hClaim: 1.6,
  },
  {
    id: "uwb-2-18",
    label: "UWB (2–18 GHz, −10 dB)",
    fLow: 2.0,
    fHigh: 18.0,
    s11: 10,
    mu: 1.0,
    hClaim: 8.5,
  },
  {
    id: "stealth-impossible",
    label: "Impossible Claim (2–18 GHz, 3 mm FR-4)",
    fLow: 2.0,
    fHigh: 18.0,
    s11: 10,
    mu: 1.0,
    hClaim: 3.0,
  },
  {
    id: "cku-magnetic",
    label: "C–Ku Magnetic (4–18 GHz, μs = 2.5)",
    fLow: 4.0,
    fHigh: 18.0,
    s11: 15,
    mu: 2.5,
    hClaim: 2.8,
  },
];

function hydrateRozanovEmbed(container) {
  const basePath = container.dataset.metalabUrl || "../../metalab/";
  const presetId = container.dataset.preset || "salisbury-fr4";
  const cfg = {
    fLow: 2.0,
    fHigh: 18.0,
    s11: 10,
    mu: 1.0,
    hClaim: 8.5,
  };

  container.innerHTML = `
    <div class="metalab-embed-header">
      <div>
        <span class="metalab-embed-kicker">Interactive Causality Audit · MetaLab</span>
        <h3 class="metalab-embed-title">Rozanov Thickness–Bandwidth Limit Calculator</h3>
      </div>
      <span class="ml-badge gold">IEEE TAP 2000 Bound</span>
    </div>

    <div class="metalab-embed-body">
      <div class="embed-preset-row" role="group" aria-label="Rozanov Benchmark Cases"></div>

      <div class="rozanov-calc-grid">
        <div class="slider-group">
          <div class="slider-header">
            <label class="slider-label">Lower Band Edge f<sub>low</sub></label>
            <span class="slider-val" data-rval="fLow">2.0 GHz</span>
          </div>
          <input class="ml-range" type="range" min="1.0" max="14.0" step="0.5" value="2.0" data-rin="fLow" />
        </div>

        <div class="slider-group">
          <div class="slider-header">
            <label class="slider-label">Upper Band Edge f<sub>high</sub></label>
            <span class="slider-val" data-rval="fHigh">18.0 GHz</span>
          </div>
          <input class="ml-range" type="range" min="3.0" max="24.0" step="0.5" value="18.0" data-rin="fHigh" />
        </div>

        <div class="slider-group">
          <div class="slider-header">
            <label class="slider-label">Target Reflection |S<sub>11</sub>|</label>
            <span class="slider-val" data-rval="s11">−10 dB (90.0% A)</span>
          </div>
          <input class="ml-range" type="range" min="6" max="25" step="1" value="10" data-rin="s11" />
        </div>

        <div class="slider-group">
          <div class="slider-header">
            <label class="slider-label">Static Permeability μ<sub>s</sub></label>
            <span class="slider-val" data-rval="mu">1.00 (Non-magnetic)</span>
          </div>
          <input class="ml-range" type="range" min="1.0" max="5.0" step="0.1" value="1.0" data-rin="mu" />
        </div>

        <div class="slider-group" style="grid-column: 1 / -1;">
          <div class="slider-header">
            <label class="slider-label">Candidate / Claimed Absorber Thickness h</label>
            <span class="slider-val" data-rval="hClaim">8.50 mm</span>
          </div>
          <input class="ml-range" type="range" min="0.5" max="16.0" step="0.1" value="8.5" data-rin="hClaim" />
        </div>
      </div>

      <div class="rozanov-verdict-box" data-rverdict-box>
        <div>
          <h4 class="rozanov-verdict-headline" data-rverdict-title>Physically Achievable</h4>
          <p class="rozanov-verdict-sub" data-rverdict-sub></p>
        </div>
        <span class="ml-badge safe" data-rverdict-badge>CAUSALLY VALID</span>
      </div>

      <div class="rozanov-bars-compare">
        <div class="rozanov-compare-row">
          <span>Rozanov Floor d<sub>min</sub></span>
          <div class="rozanov-compare-track"><div class="rozanov-compare-fill bound" data-rbar="bound"></div></div>
          <strong data-rbar-val="bound">7.77 mm</strong>
        </div>
        <div class="rozanov-compare-row">
          <span>Candidate Thickness h</span>
          <div class="rozanov-compare-track"><div class="rozanov-compare-fill claim-ok" data-rbar="claim"></div></div>
          <strong data-rbar-val="claim">8.50 mm</strong>
        </div>
      </div>

      <div class="embed-metrics-bar">
        <div class="embed-metric">
          <div class="embed-metric-label">Wavelength Span Δλ</div>
          <div class="embed-metric-val" data-rmetric="dlam">133.2 mm</div>
        </div>
        <div class="embed-metric">
          <div class="embed-metric-label">Fractional BW</div>
          <div class="embed-metric-val" data-rmetric="fbw">160.0%</div>
        </div>
        <div class="embed-metric">
          <div class="embed-metric-label">Bound Utilization</div>
          <div class="embed-metric-val" data-rmetric="util">91.4%</div>
        </div>
      </div>
    </div>

    <div class="metalab-embed-footer">
      <span>Exact causal bound: d<sub>min</sub> = |ln Γ₀|·(λ<sub>max</sub> − λ<sub>min</sub>) / (2π² μ<sub>s</sub>)</span>
      <a class="metalab-embed-cta" href="${basePath}?preset=${encodeURIComponent(presetId)}">Inspect Live Spectrum &amp; Integral in MetaLab →</a>
    </div>
  `;

  const benchRow = container.querySelector(".embed-preset-row");
  const inputs = {
    fLow: container.querySelector('[data-rin="fLow"]'),
    fHigh: container.querySelector('[data-rin="fHigh"]'),
    s11: container.querySelector('[data-rin="s11"]'),
    mu: container.querySelector('[data-rin="mu"]'),
    hClaim: container.querySelector('[data-rin="hClaim"]'),
  };
  const vals = {
    fLow: container.querySelector('[data-rval="fLow"]'),
    fHigh: container.querySelector('[data-rval="fHigh"]'),
    s11: container.querySelector('[data-rval="s11"]'),
    mu: container.querySelector('[data-rval="mu"]'),
    hClaim: container.querySelector('[data-rval="hClaim"]'),
  };
  const vBox = container.querySelector("[data-rverdict-box]");
  const vTitle = container.querySelector("[data-rverdict-title]");
  const vSub = container.querySelector("[data-rverdict-sub]");
  const vBadge = container.querySelector("[data-rverdict-badge]");
  const barBound = container.querySelector('[data-rbar="bound"]');
  const barClaim = container.querySelector('[data-rbar="claim"]');
  const barBoundVal = container.querySelector('[data-rbar-val="bound"]');
  const barClaimVal = container.querySelector('[data-rbar-val="claim"]');
  const mDlam = container.querySelector('[data-rmetric="dlam"]');
  const mFbw = container.querySelector('[data-rmetric="fbw"]');
  const mUtil = container.querySelector('[data-rmetric="util"]');

  let activeBenchId = "uwb-2-18";

  ROZANOV_BENCHMARKS.forEach((b) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-pill";
    btn.dataset.benchId = b.id;
    btn.textContent = b.label;
    btn.addEventListener("click", () => {
      activeBenchId = b.id;
      cfg.fLow = b.fLow;
      cfg.fHigh = b.fHigh;
      cfg.s11 = b.s11;
      cfg.mu = b.mu;
      cfg.hClaim = b.hClaim;
      syncAndRender();
    });
    benchRow.appendChild(btn);
  });

  function syncAndRender() {
    if (cfg.fHigh <= cfg.fLow + 0.5) {
      cfg.fHigh = Math.min(24.0, cfg.fLow + 0.5);
    }
    inputs.fLow.value = String(cfg.fLow);
    inputs.fHigh.value = String(cfg.fHigh);
    inputs.s11.value = String(cfg.s11);
    inputs.mu.value = String(cfg.mu);
    inputs.hClaim.value = String(cfg.hClaim);

    benchRow.querySelectorAll(".preset-pill").forEach((el) => {
      el.classList.toggle("active", el.dataset.benchId === activeBenchId);
    });

    const res = rozanovMinimumThicknessMm(cfg.fLow, cfg.fHigh, -cfg.s11, cfg.mu);
    const utilPct = (res.dMinMm / cfg.hClaim) * 100;
    const violated = cfg.hClaim < res.dMinMm;

    vals.fLow.textContent = `${res.fLowGHz.toFixed(1)} GHz`;
    vals.fHigh.textContent = `${res.fHighGHz.toFixed(1)} GHz`;
    vals.s11.textContent = `−${res.rDb.toFixed(0)} dB (${res.targetAbsPct.toFixed(1)}% A)`;
    vals.mu.textContent =
      res.muStatic <= 1.01
        ? "1.00 (Non-magnetic)"
        : `${res.muStatic.toFixed(1)} (Magnetic)`;
    vals.hClaim.textContent = `${cfg.hClaim.toFixed(2)} mm`;

    vBox.classList.toggle("violation", violated);
    if (violated) {
      const factor = res.dMinMm / cfg.hClaim;
      vTitle.textContent = "Violates Rozanov Causal Bound";
      vSub.textContent = `Requires at least ${res.dMinMm.toFixed(2)} mm (${factor.toFixed(2)}× thicker than ${cfg.hClaim.toFixed(2)} mm) for continuous −${res.rDb.toFixed(0)} dB absorption across ${res.fLowGHz.toFixed(1)}–${res.fHighGHz.toFixed(1)} GHz.`;
      vBadge.textContent = "PHYSICALLY IMPOSSIBLE";
      vBadge.className = "ml-badge danger";
    } else {
      const margin = cfg.hClaim - res.dMinMm;
      vTitle.textContent = "Physically Achievable Within Causality";
      vSub.textContent = `Clears Rozanov floor (${res.dMinMm.toFixed(2)} mm) by +${margin.toFixed(2)} mm margin (${utilPct.toFixed(1)}% theoretical thickness efficiency).`;
      vBadge.textContent = "CAUSALLY VALID";
      vBadge.className = "ml-badge safe";
    }

    const scaleMax = Math.max(res.dMinMm, cfg.hClaim, 10) * 1.08;
    barBound.style.width = `${Math.min(100, (res.dMinMm / scaleMax) * 100).toFixed(1)}%`;
    barClaim.style.width = `${Math.min(100, (cfg.hClaim / scaleMax) * 100).toFixed(1)}%`;
    barClaim.className = `rozanov-compare-fill ${violated ? "claim-bad" : "claim-ok"}`;
    barBoundVal.textContent = `${res.dMinMm.toFixed(2)} mm`;
    barClaimVal.textContent = `${cfg.hClaim.toFixed(2)} mm`;

    mDlam.textContent = `${res.deltaLambdaMm.toFixed(1)} mm`;
    mFbw.textContent = `${res.fbwPct.toFixed(1)}%`;
    mUtil.textContent = `${utilPct.toFixed(1)}%`;
  }

  Object.entries(inputs).forEach(([key, el]) => {
    el.addEventListener("input", () => {
      activeBenchId = "";
      cfg[key] = Number(el.value);
      syncAndRender();
    });
  });

  syncAndRender();
}

function initAllEmbeds() {
  document.querySelectorAll(".metalab-embed").forEach((el) => {
    if (el.dataset.mode === "rozanov") {
      hydrateRozanovEmbed(el);
    } else {
      hydrateEmbed(el);
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAllEmbeds);
} else {
  initAllEmbeds();
}
