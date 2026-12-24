/**
 * MetaLab — Full Workbench Application Controller (/metalab/)
 */

import {
  sweepFrequency,
  sweepAngleFrequency,
  computeTelemetry,
  branchResonantFreqGHz,
} from "./em-physics.js";
import { PRESETS, getPresetById, clonePresetState } from "./presets.js";
import { SpectrumChart } from "./charts.js";
import { SmithChart } from "./smith-chart.js";
import { StabilityHeatmap } from "./heatmap.js";
import { initLab4Studio } from "./lab4-ris.js";
import { initLab5Studio } from "./lab5-inverse-mc.js";
import { initWavefrontStudio } from "./lab12-wavefront.js";

const SUBSTRATE_SHORTCUTS = [
  { label: "Foam", epsR: 1.05, tanD: 0.001 },
  { label: "Rogers 5880", epsR: 2.2, tanD: 0.0009 },
  { label: "FR-4", epsR: 4.4, tanD: 0.02 },
  { label: "Rogers 6010", epsR: 10.2, tanD: 0.0023 },
];

function parseInitialState() {
  const params = new URLSearchParams(window.location.search);
  const preset = getPresetById(params.get("preset") || "salisbury-foam");
  const state = clonePresetState(preset);

  const num = (key, min, max) => {
    if (!params.has(key)) return null;
    const v = Number(params.get(key));
    if (!Number.isFinite(v)) return null;
    return Math.max(min, Math.min(max, v));
  };

  const theta = num("theta", 0, 75);
  if (theta !== null) state.thetaDeg = Math.round(theta);
  const epsR = num("epsR", 1.0, 12.0);
  if (epsR !== null) state.epsR = epsR;
  const tanD = num("tanD", 0, 0.05);
  if (tanD !== null) state.tanD = tanD;
  const hMm = num("h", 0.4, 12.0);
  if (hMm !== null) state.hMm = hMm;
  const pMm = num("p", 3.0, 25.0);
  if (pMm !== null) state.pMm = pMm;
  const rs = num("rs", 50, 1000);
  if (rs !== null) state.rs = rs;

  return state;
}

function initMetaLab() {
  const state = parseInitialState();
  let metric = "absorption"; // 'absorption' | 's11'
  let heatmapPol = "min"; // 'min' | 'te' | 'tm'
  let hoverIdx = null;
  let cachedMapData = null;
  let mapDirty = true;

  // DOM References
  const presetPillsEl = document.getElementById("preset-pills");
  const presetBadgeEl = document.getElementById("preset-badge");
  const presetTitleEl = document.getElementById("preset-title");
  const presetDescEl = document.getElementById("preset-desc");
  const presetCitationEl = document.getElementById("preset-citation");
  const resetBtn = document.getElementById("reset-preset-btn");
  const shareBtn = document.getElementById("share-link-btn");
  const toastEl = document.getElementById("toast");

  const thetaSlider = document.getElementById("theta-slider");
  const thetaValEl = document.getElementById("theta-val");
  const angleChips = document.querySelectorAll("[data-angle]");

  const epsSlider = document.getElementById("eps-slider");
  const epsValEl = document.getElementById("eps-val");
  const tandSlider = document.getElementById("tand-slider");
  const tandValEl = document.getElementById("tand-val");
  const hSlider = document.getElementById("h-slider");
  const hValEl = document.getElementById("h-val");
  const pSlider = document.getElementById("p-slider");
  const pValEl = document.getElementById("p-val");
  const substrateChipsEl = document.getElementById("substrate-chips");

  const modeBtns = document.querySelectorAll("[data-sheet-mode]");
  const salisburyControlsEl = document.getElementById("salisbury-controls");
  const ecmControlsEl = document.getElementById("ecm-controls");
  const rsSlider = document.getElementById("rs-slider");
  const rsValEl = document.getElementById("rs-val");
  const branchListEl = document.getElementById("branch-list");
  const addBranchBtn = document.getElementById("add-branch-btn");

  const metricBtns = document.querySelectorAll("[data-metric]");
  const heatmapPolBtns = document.querySelectorAll("[data-heatmap-pol]");

  const kpiSplitVal = document.getElementById("kpi-split-val");
  const kpiSplitSub = document.getElementById("kpi-split-sub");
  const kpiPhaseVal = document.getElementById("kpi-phase-val");
  const kpiPhaseSub = document.getElementById("kpi-phase-sub");
  const kpiFloquetVal = document.getElementById("kpi-floquet-val");
  const kpiFloquetSub = document.getElementById("kpi-floquet-sub");
  const kpiStableVal = document.getElementById("kpi-stable-val");
  const kpiStableSub = document.getElementById("kpi-stable-sub");
  const smithReadoutEl = document.getElementById("smith-readout");

  // Canvas Controllers
  let currentSweep = null;

  const smithChart = new SmithChart(document.getElementById("smith-canvas"));
  const spectrumChart = new SpectrumChart(document.getElementById("spectrum-canvas"), {
    onHoverIndex: (idx) => {
      hoverIdx = idx;
      if (currentSweep) {
        smithChart.render({
          sweep: currentSweep,
          activeIndex: hoverIdx,
          readoutEl: smithReadoutEl,
        });
      }
    },
  });
  const heatmapChart = new StabilityHeatmap(document.getElementById("heatmap-canvas"), {
    onSelectTheta: (newTheta) => {
      state.thetaDeg = newTheta;
      syncControlsFromState();
      renderAll(false);
    },
  });

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("visible");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toastEl.classList.remove("visible"), 2400);
  }

  /* ----------------------------------------------------------------------
     Build Static UI Lists (Presets & Substrate Shortcuts)
     ---------------------------------------------------------------------- */

  PRESETS.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "preset-pill";
    btn.dataset.presetId = p.id;
    btn.textContent = p.shortLabel;
    btn.addEventListener("click", () => {
      const next = clonePresetState(p);
      Object.assign(state, next);
      mapDirty = true;
      syncControlsFromState();
      renderPresetInfo();
      renderBranchEditor();
      renderAll(true);
    });
    presetPillsEl.appendChild(btn);
  });

  SUBSTRATE_SHORTCUTS.forEach((s) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "quick-chip";
    btn.textContent = s.label;
    btn.addEventListener("click", () => {
      state.epsR = s.epsR;
      state.tanD = s.tanD;
      mapDirty = true;
      syncControlsFromState();
      renderAll(true);
    });
    substrateChipsEl.appendChild(btn);
  });

  /* ----------------------------------------------------------------------
     Sync Controls & Info Banner
     ---------------------------------------------------------------------- */

  function renderPresetInfo() {
    const preset = getPresetById(state.presetId);
    presetPillsEl.querySelectorAll(".preset-pill").forEach((el) => {
      el.classList.toggle("active", el.dataset.presetId === preset.id);
    });

    presetBadgeEl.textContent = preset.badge;
    presetBadgeEl.className = `ml-badge ${preset.badgeTone || ""}`.trim();
    presetTitleEl.textContent = preset.name;
    presetDescEl.textContent = preset.summary;

    if (preset.citation) {
      presetCitationEl.hidden = false;
      presetCitationEl.href = preset.citation.url;
      presetCitationEl.textContent = preset.citation.label;
    } else {
      presetCitationEl.hidden = true;
    }
  }

  function syncControlsFromState() {
    thetaSlider.value = String(state.thetaDeg);
    thetaValEl.textContent = `${state.thetaDeg}°`;
    angleChips.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.angle) === state.thetaDeg);
    });

    epsSlider.value = String(state.epsR);
    epsValEl.textContent = state.epsR.toFixed(2);
    tandSlider.value = String(state.tanD);
    tandValEl.textContent = state.tanD.toFixed(4);
    hSlider.value = String(state.hMm);
    hValEl.textContent = `${state.hMm.toFixed(2)} mm`;
    pSlider.value = String(state.pMm);
    pValEl.textContent = `${state.pMm.toFixed(1)} mm`;
    rsSlider.value = String(state.rs);
    rsValEl.textContent = `${Math.round(state.rs)} Ω/sq`;

    modeBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.sheetMode === state.mode);
    });
    salisburyControlsEl.hidden = state.mode !== "salisbury";
    ecmControlsEl.hidden = state.mode !== "ecm";
  }

  function renderBranchEditor() {
    branchListEl.innerHTML = "";
    state.branches.forEach((b, idx) => {
      const f0 = branchResonantFreqGHz(b.L, b.C);
      const card = document.createElement("div");
      card.className = "branch-card";
      card.innerHTML = `
        <div class="branch-card-head">
          <span>Branch ${idx + 1}</span>
          <span class="branch-f0" data-branch-f0>f₀ = ${f0.toFixed(2)} GHz</span>
          ${
            state.branches.length > 1
              ? `<button type="button" class="branch-remove-btn" title="Remove branch" aria-label="Remove branch ${idx + 1}">×</button>`
              : ""
          }
        </div>
        <div class="branch-inputs">
          <div class="branch-field">
            <label>R (Ω)</label>
            <input type="number" step="1" min="0.5" max="2000" value="${b.R}" data-field="R" />
          </div>
          <div class="branch-field">
            <label>L (nH)</label>
            <input type="number" step="0.2" min="0.2" max="200" value="${b.L}" data-field="L" />
          </div>
          <div class="branch-field">
            <label>C (pF)</label>
            <input type="number" step="0.0005" min="0.0005" max="5" value="${b.C}" data-field="C" />
          </div>
        </div>
      `;

      const f0Span = card.querySelector("[data-branch-f0]");
      card.querySelectorAll("input").forEach((inp) => {
        inp.addEventListener("input", () => {
          const val = Number(inp.value);
          if (!Number.isFinite(val) || val <= 0) return;
          b[inp.dataset.field] = val;
          f0Span.textContent = `f₀ = ${branchResonantFreqGHz(b.L, b.C).toFixed(2)} GHz`;
          mapDirty = true;
          renderAll(true);
        });
      });

      const remBtn = card.querySelector(".branch-remove-btn");
      if (remBtn) {
        remBtn.addEventListener("click", () => {
          state.branches.splice(idx, 1);
          mapDirty = true;
          renderBranchEditor();
          renderAll(true);
        });
      }

      branchListEl.appendChild(card);
    });

    addBranchBtn.disabled = state.branches.length >= 6;
  }

  /* ----------------------------------------------------------------------
     Main Render Loop
     ---------------------------------------------------------------------- */

  function renderTelemetry(telemetry) {
    kpiSplitVal.textContent = `${telemetry.splitRatio.toFixed(2)} : 1`;
    kpiSplitSub.textContent = `TE ${Math.round(telemetry.etaTE)} Ω · TM ${Math.round(telemetry.etaTM)} Ω`;

    kpiPhaseVal.textContent = `${(telemetry.rhoPhi * 100).toFixed(1)}%`;
    kpiPhaseSub.textContent =
      telemetry.phaseShiftPct < 0.05
        ? "Normal incidence (0% shift)"
        : `−${telemetry.phaseShiftPct.toFixed(1)}% cavity phase shift`;

    kpiFloquetVal.textContent = `${telemetry.fGrating.toFixed(1)} GHz`;
    const statusLabel =
      telemetry.floquetStatus === "danger"
        ? "In-Band Glitch"
        : telemetry.floquetStatus === "caution"
        ? "Near Limit"
        : "Sub-λ Safe";
    const statusTone =
      telemetry.floquetStatus === "danger"
        ? "danger"
        : telemetry.floquetStatus === "caution"
        ? "gold"
        : "safe";
    kpiFloquetSub.innerHTML = `<span>p/λ<sub>min</sub> = ${telemetry.pOverLambdaMin.toFixed(2)}</span><span class="ml-badge ${statusTone}">${statusLabel}</span>`;

    kpiStableVal.textContent = `≤ ${telemetry.maxStableTheta}°`;
    const driftSign = telemetry.peakDriftPct >= 0 ? "+" : "−";
    kpiStableSub.textContent = `TE peak ${telemetry.peakTEFreq.toFixed(2)} GHz (${driftSign}${Math.abs(telemetry.peakDriftPct).toFixed(1)}%)`;

    const rozMetaEl = document.getElementById("rozanov-meta-text");
    const rozFillEl = document.getElementById("rozanov-bar-fill");
    const rozPctEl = document.getElementById("rozanov-bar-pct");
    if (rozMetaEl && rozFillEl && rozPctEl && telemetry.rozanov) {
      const r = telemetry.rozanov;
      rozMetaEl.innerHTML = `Band d<sub>eff</sub> = <strong>${r.dEffMm.toFixed(2)} mm</strong> / Actual h = ${r.hMm.toFixed(2)} mm`;
      const clampedPct = Math.max(0, Math.min(100, r.utilizationPct));
      rozFillEl.style.width = `${clampedPct.toFixed(1)}%`;
      rozFillEl.classList.toggle("violation", r.utilizationPct > 100);
      rozPctEl.textContent = `${r.utilizationPct.toFixed(1)}%`;
    }
  }

  function renderAll(recomputeHeatmap = false) {
    const sweep = sweepFrequency(state, state.thetaDeg, 1001);
    currentSweep = sweep;
    const telemetry = computeTelemetry(state, state.thetaDeg, sweep);

    renderTelemetry(telemetry);

    spectrumChart.render({
      sweep,
      config: state,
      thetaDeg: state.thetaDeg,
      metric,
      telemetry,
    });

    smithChart.render({
      sweep,
      activeIndex: hoverIdx,
      readoutEl: smithReadoutEl,
    });

    if (recomputeHeatmap || mapDirty || !cachedMapData) {
      cachedMapData = sweepAngleFrequency(state, 150, 76, 75);
      mapDirty = false;
    }

    heatmapChart.render({
      mapData: cachedMapData,
      config: state,
      thetaDeg: state.thetaDeg,
      polMode: heatmapPol,
    });
  }

  /* ----------------------------------------------------------------------
     Bind Control Event Listeners
     ---------------------------------------------------------------------- */

  thetaSlider.addEventListener("input", () => {
    state.thetaDeg = Number(thetaSlider.value);
    syncControlsFromState();
    renderAll(false);
  });

  angleChips.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.thetaDeg = Number(btn.dataset.angle);
      syncControlsFromState();
      renderAll(false);
    });
  });

  epsSlider.addEventListener("input", () => {
    state.epsR = Number(epsSlider.value);
    mapDirty = true;
    syncControlsFromState();
    renderAll(true);
  });

  tandSlider.addEventListener("input", () => {
    state.tanD = Number(tandSlider.value);
    mapDirty = true;
    syncControlsFromState();
    renderAll(true);
  });

  hSlider.addEventListener("input", () => {
    state.hMm = Number(hSlider.value);
    mapDirty = true;
    syncControlsFromState();
    renderAll(true);
  });

  pSlider.addEventListener("input", () => {
    state.pMm = Number(pSlider.value);
    syncControlsFromState();
    renderAll(false);
  });

  rsSlider.addEventListener("input", () => {
    state.rs = Number(rsSlider.value);
    mapDirty = true;
    syncControlsFromState();
    renderAll(true);
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.dataset.sheetMode;
      if (state.mode === nextMode) return;
      state.mode = nextMode;
      if (state.mode === "ecm" && state.branches.length === 0) {
        state.branches.push({ label: "Band 1", R: 52.53, L: 4.5, C: 0.0384 });
      }
      mapDirty = true;
      syncControlsFromState();
      renderBranchEditor();
      renderAll(true);
    });
  });

  addBranchBtn.addEventListener("click", () => {
    if (state.branches.length >= 6) return;
    state.branches.push({
      label: `Band ${state.branches.length + 1}`,
      R: 90,
      L: 12.0,
      C: 0.015,
    });
    mapDirty = true;
    renderBranchEditor();
    renderAll(true);
  });

  metricBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      metric = btn.dataset.metric;
      metricBtns.forEach((b) => b.classList.toggle("active", b.dataset.metric === metric));
      renderAll(false);
    });
  });

  heatmapPolBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      heatmapPol = btn.dataset.heatmapPol;
      heatmapPolBtns.forEach((b) => b.classList.toggle("active", b.dataset.heatmapPol === heatmapPol));
      renderAll(false);
    });
  });

  resetBtn.addEventListener("click", () => {
    const preset = getPresetById(state.presetId);
    Object.assign(state, clonePresetState(preset));
    mapDirty = true;
    syncControlsFromState();
    renderPresetInfo();
    renderBranchEditor();
    renderAll(true);
    showToast("Reset parameters to preset defaults");
  });

  shareBtn.addEventListener("click", () => {
    const params = new URLSearchParams({
      preset: state.presetId,
      theta: String(state.thetaDeg),
      epsR: state.epsR.toFixed(2),
      h: state.hMm.toFixed(2),
      p: state.pMm.toFixed(1),
    });
    const url = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, "", `?${params.toString()}`);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => showToast("Experiment link copied to clipboard"));
    } else {
      showToast("URL updated with current parameters");
    }
  });

  // Resize listener
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => renderAll(false), 120);
  });

  // Initial render of Labs 1-3 panel
  syncControlsFromState();
  renderPresetInfo();
  renderBranchEditor();
  renderAll(true);

  // Initialize Wavefront (Mod 1-2), Lab 4 (RIS & 6G Link), and Lab 5 (Inverse & MC/VNA) Studios
  const wavefrontStudio = initWavefrontStudio({ showToast });
  const lab4Studio = initLab4Studio({ showToast });
  const lab5Studio = initLab5Studio({ showToast });

  const tabBtns = document.querySelectorAll("[data-studio-tab]");
  const panels = {
    ecm: document.getElementById("panel-ecm"),
    wavefront: document.getElementById("panel-wavefront"),
    lab4: document.getElementById("panel-lab4"),
    lab5: document.getElementById("panel-lab5"),
  };

  function activateTab(tabKey, updateUrl = false) {
    const key = panels[tabKey] ? tabKey : "ecm";
    tabBtns.forEach((b) => {
      const isActive = b.dataset.studioTab === key;
      b.classList.toggle("active", isActive);
      b.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    Object.entries(panels).forEach(([k, el]) => {
      if (el) el.hidden = k !== key;
    });

    // Re-render newly visible canvases cleanly on next animation frame
    requestAnimationFrame(() => {
      if (key === "ecm") renderAll(false);
      else if (key === "wavefront") wavefrontStudio?.render();
      else if (key === "lab4") lab4Studio?.render();
      else if (key === "lab5") lab5Studio?.render();
    });

    if (updateUrl) {
      const url = new URL(window.location.href);
      if (key === "ecm") url.searchParams.delete("tab");
      else url.searchParams.set("tab", key);
      window.history.replaceState(null, "", url.toString());
    }
  }

  tabBtns.forEach((btn) => {
    btn.addEventListener("click", () => activateTab(btn.dataset.studioTab, true));
  });

  // Activate tab from ?tab=lab4 or ?tab=lab5 URL query parameter
  const initialTab = new URLSearchParams(window.location.search).get("tab");
  if (initialTab && panels[initialTab]) {
    activateTab(initialTab, false);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initMetaLab);
} else {
  initMetaLab();
}
