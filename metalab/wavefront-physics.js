/**
 * MetaLab v2.1 — Modules 1–2 Pure Electromagnetics Engine
 *   - Coupled Electric & Magnetic Dipole Huygens' Metasurface (1st Kerker Condition)
 *   - Chu–Harrington Minimum Q Limit (L03) & Dielectric/Ohmic Loss Ceiling (L13)
 *   - Generalized Snell's Law Supercell Gradients & Local-Power Efficiency Ceiling (L05)
 */

import { C0, ETA0, c, cAdd, cSub, cMul, cDiv, cAbs, cAbs2 } from "./em-physics.js";

export const WAVEFRONT_PRESETS = [
  {
    id: "kerker-matched",
    shortLabel: "1st Kerker Huygens (Balanced)",
    name: "Balanced Huygens' Meta-Atom (f_e = f_m = 10.0 GHz, |T| ≈ 1)",
    badge: "Module 1 · 1st Kerker",
    badgeTone: "safe",
    feGHz: 10.0,
    fmGHz: 10.0,
    gammaEGHz: 0.75,
    gammaMGHz: 0.75,
    lossRatio: 0.02,
    kaVal: 0.45,
    tanD: 0.0009,
    fSnellGHz: 10.0,
    thetaIDeg: 0,
    thetaRDeg: 45,
    summary:
      "When electric and magnetic dipole resonances overlap (f_e = f_m, γ_e = γ_m), backward waves destructively interfere (R → 0) while forward waves add constructively, giving near-unity transmission and a full 0–360° phase sweep.",
  },
  {
    id: "kerker-detuned",
    shortLabel: "Detuned Dipoles (Reflection Dip)",
    name: "Detuned Electric & Magnetic Dipoles (f_e = 9.2 GHz, f_m = 10.8 GHz)",
    badge: "Module 1 · Kerker Broken",
    badgeTone: "danger",
    feGHz: 9.2,
    fmGHz: 10.8,
    gammaEGHz: 0.75,
    gammaMGHz: 0.75,
    lossRatio: 0.03,
    kaVal: 0.35,
    tanD: 0.02,
    fSnellGHz: 10.0,
    thetaIDeg: 0,
    thetaRDeg: 70,
    summary:
      "Splitting the electric and magnetic resonances destroys the First Kerker condition: two deep reflection bands open up, transmission collapses between f_e and f_m, and the smooth 360° Huygens phase ramp breaks down.",
  },
  {
    id: "snell-steep-75",
    shortLabel: "Steep Deflection (0° → 75° · L05)",
    name: "Steep Generalized Snell Deflection Hitting Local-Power Bound (L05)",
    badge: "Limit L05 · 65% Ceiling",
    badgeTone: "gold",
    feGHz: 10.0,
    fmGHz: 10.0,
    gammaEGHz: 0.85,
    gammaMGHz: 0.85,
    lossRatio: 0.02,
    kaVal: 0.3,
    tanD: 0.02,
    fSnellGHz: 10.0,
    thetaIDeg: 0,
    thetaRDeg: 75,
    summary:
      "Steering a normal-incidence wave to θ_r = 75° via a purely local passive phase-gradient surface hits Limit L05: η_max = 4 cos(0°)cos(75°)/(1 + cos 75°)² = 65.4% — over one-third of power leaks into spurious Floquet channels unless nonlocal bianisotropy or metagratings are used.",
  },
];

/**
 * Evaluate Lorentzian Huygens' sheet transmission T(f) and reflection R(f)
 * using coupled normalized electric & magnetic Lorentzian surface polarizabilities:
 *   r_e(f) = -j * gamma_e / [ (f_e - f) + j * (gamma_e + gamma_loss) ]
 *   r_m(f) = -j * gamma_m / [ (f_m - f) + j * (gamma_m + gamma_loss) ]
 *   T = 1 + r_e + r_m,   R = r_e - r_m
 * Check exact 1st Kerker (lossless, fe=fm, gamma_e=gamma_m):
 *   r_e = r_m = -1 / (1 + j u) where u = (f - f0)/gamma  =>  R = 0 identically!
 *   T = 1 - 2/(1 + j u) = (j u - 1)/(j u + 1)  =>  |T| = 1 identically & phase sweeps full 360°!
 */
export function evaluateHuygensSpectrum({
  feGHz = 10.0,
  fmGHz = 10.0,
  gammaEGHz = 0.75,
  gammaMGHz = 0.75,
  lossRatio = 0.02,
  fMinGHz = 6.0,
  fMaxGHz = 14.0,
  nPoints = 241,
}) {
  const freqs = new Float64Array(nPoints);
  const tMag = new Float64Array(nPoints);
  const rMag = new Float64Array(nPoints);
  const tPhaseDeg = new Float64Array(nPoints);

  const gLossE = Math.max(0, lossRatio) * gammaEGHz;
  const gLossM = Math.max(0, lossRatio) * gammaMGHz;

  let prevPhase = null;
  let unwrapOffset = 0;

  for (let i = 0; i < nPoints; i++) {
    const f = fMinGHz + (i / (nPoints - 1)) * (fMaxGHz - fMinGHz);
    freqs[i] = f;

    // r_e = -j * gamma_e / ((f - fe) + j * (gamma_e + gLossE)) -> wait: use standard causal convention:
    // At f = fe: r_e = -gamma_e / (gamma_e + gLossE) = -1 (lossless).
    // Denominator: (gamma_e + gLossE) + j * (f - fe)
    const reTerm = cDiv(c(-gammaEGHz, 0), c(gammaEGHz + gLossE, f - feGHz));
    const rmTerm = cDiv(c(-gammaMGHz, 0), c(gammaMGHz + gLossM, f - fmGHz));

    const T = cAdd(c(1, 0), cAdd(reTerm, rmTerm));
    const R = cSub(reTerm, rmTerm);

    tMag[i] = Math.min(1.0, cAbs(T));
    rMag[i] = Math.min(1.0, cAbs(R));

    let rawDeg = (Math.atan2(T.im, T.re) * 180) / Math.PI;
    if (prevPhase !== null) {
      let diff = rawDeg - prevPhase;
      while (diff > 180) {
        unwrapOffset -= 360;
        diff -= 360;
      }
      while (diff < -180) {
        unwrapOffset += 360;
        diff += 360;
      }
    }
    prevPhase = rawDeg;
    tPhaseDeg[i] = rawDeg + unwrapOffset;
  }

  // Normalize unwrapped phase so it starts near 0° and displays total span cleanly
  const phaseStart = tPhaseDeg[0];
  let minP = Infinity;
  let maxP = -Infinity;
  for (let i = 0; i < nPoints; i++) {
    tPhaseDeg[i] -= phaseStart;
    if (tPhaseDeg[i] < minP) minP = tPhaseDeg[i];
    if (tPhaseDeg[i] > maxP) maxP = tPhaseDeg[i];
  }
  const phaseSpanDeg = maxP - minP;

  // Metrics near center (fe + fm) / 2
  const fMid = 0.5 * (feGHz + fmGHz);
  const midIdx = Math.max(0, Math.min(nPoints - 1, Math.round(((fMid - fMinGHz) / (fMaxGHz - fMinGHz)) * (nPoints - 1))));
  let minTrans = 1.0;
  let maxRefl = 0.0;
  for (let i = 0; i < nPoints; i++) {
    if (Math.abs(freqs[i] - fMid) <= 2.0) {
      if (tMag[i] < minTrans) minTrans = tMag[i];
      if (rMag[i] > maxRefl) maxRefl = rMag[i];
    }
  }

  return {
    freqs,
    tMag,
    rMag,
    tPhaseDeg,
    metrics: {
      tAtMid: tMag[midIdx],
      rAtMid: rMag[midIdx],
      minTransInBand: minTrans,
      maxReflInBand: maxRefl,
      phaseSpanDeg,
      kerkerBalanced: Math.abs(feGHz - fmGHz) <= 0.15 && Math.abs(gammaEGHz - gammaMGHz) <= 0.12,
    },
  };
}

/**
 * Chu–Harrington minimum radiation Q (Limit L03) and dielectric loss ceiling (Limit L13).
 */
export function evaluateChuAndLossBounds(kaVal = 0.45, tanD = 0.02) {
  const ka = Math.max(0.08, kaVal);
  const qMinSingle = 1 / (ka * ka * ka) + 1 / ka;
  const qMinDual = 0.5 * qMinSingle;
  const qAbs = tanD > 1e-6 ? 1 / tanD : 1e5;
  const qTotSingle = 1 / (1 / qMinSingle + 1 / qAbs);
  const radEffSingle = qTotSingle / qMinSingle; // eta_rad = Q_tot / Q_rad = 1 / (1 + Q_rad / Q_abs)
  const radEffDual = (1 / (1 / qMinDual + 1 / qAbs)) / qMinDual;

  // Curve over ka in [0.15, 1.5]
  const nPts = 80;
  const kaArr = new Float64Array(nPts);
  const qSingleArr = new Float64Array(nPts);
  const qDualArr = new Float64Array(nPts);
  for (let i = 0; i < nPts; i++) {
    const x = 0.15 * (1.5 / 0.15) ** (i / (nPts - 1));
    kaArr[i] = x;
    qSingleArr[i] = 1 / (x * x * x) + 1 / x;
    qDualArr[i] = 0.5 * qSingleArr[i];
  }

  return {
    ka,
    tanD,
    qMinSingle,
    qMinDual,
    qAbs,
    radEffSinglePct: radEffSingle * 100,
    radEffDualPct: radEffDual * 100,
    kaArr,
    qSingleArr,
    qDualArr,
  };
}

/**
 * Generalized Snell's Law supercell period & Local-Power Conservation Efficiency Ceiling (Limit L05):
 *   sin(theta_r) - sin(theta_i) = lambda_0 / Lambda
 *   eta_max(theta_i -> theta_r) = 4 cos(theta_i) cos(theta_r) / (cos(theta_i) + cos(theta_r))^2
 */
export function evaluateGeneralizedSnell({ fGHz = 10.0, thetaIDeg = 0, thetaRDeg = 45 }) {
  const lambdaMm = (C0 / (fGHz * 1e9)) * 1e3;
  const cosI = Math.max(1e-4, Math.cos((thetaIDeg * Math.PI) / 180));
  const cosR = Math.max(1e-4, Math.cos((thetaRDeg * Math.PI) / 180));
  const sinDiff = Math.abs(
    Math.sin((thetaRDeg * Math.PI) / 180) - Math.sin((thetaIDeg * Math.PI) / 180)
  );

  const supercellMm = sinDiff > 1e-4 ? lambdaMm / sinDiff : Infinity;
  const phaseGradDegPerMm = (360 / lambdaMm) * sinDiff;
  const etaMax = (4 * cosI * cosR) / ((cosI + cosR) * (cosI + cosR));
  const requiredAmpRatio = Math.sqrt(cosI / cosR);

  // Curve of eta_max(theta_i -> theta_r) for theta_r in [0, 85 deg]
  const nPts = 86;
  const thetaRArr = new Float64Array(nPts);
  const etaArr = new Float64Array(nPts);
  for (let i = 0; i < nPts; i++) {
    const tr = i;
    thetaRArr[i] = tr;
    const cR = Math.max(1e-4, Math.cos((tr * Math.PI) / 180));
    etaArr[i] = ((4 * cosI * cR) / ((cosI + cR) * (cosI + cR))) * 100;
  }

  return {
    lambdaMm,
    thetaIDeg,
    thetaRDeg,
    supercellMm,
    phaseGradDegPerMm,
    etaMaxPct: etaMax * 100,
    requiredAmpRatio,
    thetaRArr,
    etaArr,
  };
}
