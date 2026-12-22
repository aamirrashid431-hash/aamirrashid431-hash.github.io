#!/usr/bin/env node
/**
 * MetaLab Physics Verification Suite
 * Verifies passivity, exact analytical limits, TE/TM degeneracy at normal incidence,
 * Floquet grating-lobe thresholds, and preset calibration across all 6 presets.
 *
 * Pass --json to emit numerical samples for independent Python cross-verification.
 */

import assert from "node:assert/strict";
import {
  C0,
  ETA0,
  freeSpaceImpedances,
  groundedSlabImpedance,
  evaluatePoint,
  sweepFrequency,
  floquetGratingFreqGHz,
  phaseRetentionRatio,
  rozanovMinimumThicknessMm,
  rozanovIntegralFromSweep,
} from "../metalab/em-physics.js";
import { PRESETS, clonePresetState } from "../metalab/presets.js";

const emitJson = process.argv.includes("--json");

// 1. Exact free-space oblique impedance split ratios
{
  const z0 = freeSpaceImpedances(0);
  assert.ok(Math.abs(z0.etaTE - ETA0) < 1e-12);
  assert.ok(Math.abs(z0.etaTM - ETA0) < 1e-12);

  const z45 = freeSpaceImpedances(45);
  assert.ok(Math.abs(z45.splitRatio - 2.0) < 1e-12, `Expected 2.0 split at 45°, got ${z45.splitRatio}`);

  const z60 = freeSpaceImpedances(60);
  assert.ok(Math.abs(z60.splitRatio - 4.0) < 1e-12, `Expected 4.0 split at 60°, got ${z60.splitRatio}`);
}

// 2. Exact quarter-wave lossless Salisbury screen at normal incidence: A(f0, 0°) === 1.0
{
  const f0 = 10.0; // GHz
  const lambda0Mm = (C0 / (f0 * 1e9)) * 1e3;
  const hQuarterMm = lambda0Mm / 4;
  const cfg = {
    mode: "salisbury",
    epsR: 1.0,
    tanD: 0.0,
    hMm: hQuarterMm,
    pMm: 5.0,
    rs: ETA0,
    branches: [],
  };
  const pt = evaluatePoint(f0, 0, cfg);
  assert.ok(Math.abs(pt.absTE - 1.0) < 1e-12, `Expected exact absorption 1.0, got ${pt.absTE}`);
  assert.ok(Math.abs(pt.absTM - 1.0) < 1e-12);
}

// 3. Floquet grating-lobe onset formula check
{
  const fg0 = floquetGratingFreqGHz(15.0, 0);
  const fg45 = floquetGratingFreqGHz(15.0, 45);
  assert.ok(Math.abs(fg0 - C0 / (0.015 * 1e9)) < 1e-10);
  assert.ok(Math.abs(fg45 - C0 / (0.015 * (1 + Math.SQRT1_2) * 1e9)) < 1e-10);
}

// 4. Phase retention ratio check (FR-4 vs Air at 45° and 60°)
{
  const rhoFr4_45 = phaseRetentionRatio(4.4, 45);
  assert.ok(Math.abs(rhoFr4_45 - Math.sqrt(3.9 / 4.4)) < 1e-12);
  const rhoAir_60 = phaseRetentionRatio(1.0, 60);
  assert.ok(Math.abs(rhoAir_60 - 0.5) < 1e-12);
}

// 5. Passivity, normal-incidence TE/TM degeneracy, and preset checks across all 6 presets
const samples = [];
const angles = [0, 30, 45, 60];

for (const preset of PRESETS) {
  const cfg = clonePresetState(preset);
  const sweep0 = sweepFrequency(cfg, 0, 201);

  // Normal incidence TE/TM exact equality & peak > 95%
  let maxNorm = 0;
  for (let i = 0; i < sweep0.freqs.length; i++) {
    assert.ok(
      Math.abs(sweep0.absTE[i] - sweep0.absTM[i]) < 1e-12,
      `TE/TM mismatch at normal incidence for ${preset.id}`
    );
    if (sweep0.absTE[i] > maxNorm) maxNorm = sweep0.absTE[i];
  }
  assert.ok(maxNorm >= 0.95, `Preset ${preset.id} normal peak absorption too low: ${maxNorm}`);

  // Passivity across angles and sample frequencies
  for (const theta of angles) {
    for (let k = 0; k < 5; k++) {
      const f = cfg.fMin + (k / 4) * (cfg.fMax - cfg.fMin);
      const slab = groundedSlabImpedance(f, theta, cfg.epsR, cfg.tanD, cfg.hMm);
      assert.ok(slab.Zd_TE.re >= -1e-9, `Non-passive Zd_TE.re=${slab.Zd_TE.re}`);
      assert.ok(slab.Zd_TM.re >= -1e-9, `Non-passive Zd_TM.re=${slab.Zd_TM.re}`);

      const pt = evaluatePoint(f, theta, cfg);
      assert.ok(pt.Zin_TE.re >= -1e-9 && pt.Zin_TM.re >= -1e-9, `Non-passive Zin for ${preset.id}`);
      assert.ok(pt.absTE >= -1e-12 && pt.absTE <= 1 + 1e-12, `Invalid absTE=${pt.absTE}`);
      assert.ok(pt.absTM >= -1e-12 && pt.absTM <= 1 + 1e-12, `Invalid absTM=${pt.absTM}`);

      samples.push({
        presetId: preset.id,
        cfg: {
          mode: cfg.mode,
          epsR: cfg.epsR,
          tanD: cfg.tanD,
          hMm: cfg.hMm,
          pMm: cfg.pMm,
          rs: cfg.rs,
          branches: cfg.branches,
        },
        fGHz: f,
        thetaDeg: theta,
        absTE: pt.absTE,
        absTM: pt.absTM,
        gammaTE: pt.gammaTE,
        gammaTM: pt.gammaTM,
        fGrating: floquetGratingFreqGHz(cfg.pMm, theta),
      });
    }
  }
}

// 6. Verify Foam Salisbury blue-shifts dramatically at 45° (> +25% peak frequency shift)
{
  const foam = clonePresetState(PRESETS.find((p) => p.id === "salisbury-foam"));
  const s0 = sweepFrequency(foam, 0, 401);
  const s45 = sweepFrequency(foam, 45, 401);
  const peakF = (s, arr) => {
    let bestI = 0;
    for (let i = 1; i < arr.length; i++) if (arr[i] > arr[bestI]) bestI = i;
    return s.freqs[bestI];
  };
  const f0 = peakF(s0, s0.absTE);
  const f45 = peakF(s45, s45.absTE);
  assert.ok(f45 > f0 * 1.25, `Expected Foam Salisbury >25% blue-shift at 45°, got f0=${f0}, f45=${f45}`);
}

// 7. Verify Six-Band preset achieves 6 distinct >95% absorption peaks at normal incidence
{
  const six = clonePresetState(PRESETS.find((p) => p.id === "sixband-2026"));
  const targets = [2.28, 5.8, 9.4, 12.6, 15.8, 18.7];
  for (const ft of targets) {
    const pt = evaluatePoint(ft, 0, six);
    assert.ok(pt.absTE > 0.99, `Six-band peak at ${ft} GHz too low: ${pt.absTE}`);
  }
}

// 8. Verify Rozanov causal thickness-bandwidth bound (algebraic + numerical integral <= hMm)
{
  const uwb = rozanovMinimumThicknessMm(2.0, 18.0, -10, 1.0);
  const expectedMm = ((Math.LN10 / 2) * ((C0 / 2e9 - C0 / 18e9) * 1e3)) / (2 * Math.PI * Math.PI);
  assert.ok(Math.abs(uwb.dMinMm - expectedMm) < 1e-12, `Rozanov formula mismatch: ${uwb.dMinMm}`);
  assert.ok(Math.abs(uwb.dMinMm - 7.7713) < 0.01, `Expected ~7.77 mm for 2-18 GHz -10 dB, got ${uwb.dMinMm}`);

  // Linearity with |S11_dB| and 1/mu_s
  const uwb20 = rozanovMinimumThicknessMm(2.0, 18.0, -20, 1.0);
  assert.ok(Math.abs(uwb20.dMinMm - 2 * uwb.dMinMm) < 1e-12);
  const uwbMag = rozanovMinimumThicknessMm(2.0, 18.0, -10, 2.5);
  assert.ok(Math.abs(uwbMag.dMinMm - uwb.dMinMm / 2.5) < 1e-12);

  // Every causal passive preset must satisfy 0 < d_eff <= hMm (utilization <= 100%)
  for (const preset of PRESETS) {
    const cfg = clonePresetState(preset);
    const sw = sweepFrequency(cfg, 0, 1001);
    const roz = rozanovIntegralFromSweep(sw, cfg.hMm, 1.0);
    assert.ok(
      roz.dEffMm > 0 && roz.dEffMm <= cfg.hMm + 1e-6,
      `Rozanov causality violated for ${preset.id}: dEff=${roz.dEffMm}, h=${cfg.hMm}`
    );
  }
}

if (emitJson) {
  console.log(JSON.stringify(samples));
} else {
  console.log(`PASS: All MetaLab physics invariants, Rozanov causal bounds & 6 preset calibrations verified (${samples.length} sample points).`);
}
