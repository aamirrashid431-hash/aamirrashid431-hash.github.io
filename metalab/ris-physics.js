/**
 * MetaLab v2.0 — Lab 4 Pure Electromagnetics Engine
 * Reconfigurable Intelligent Surfaces (RIS):
 *   - 1-Bit / 2-Bit / 3-Bit / Continuous Phase Quantization (Limit L10)
 *   - Plane-Wave vs. Spherical Focal Horn Feed (Mirror-Lobe Suppression)
 *   - 2D Aperture Coding Matrix & 1D Array Factor Pattern
 *   - 6G Far-Field Passive RIS Cascaded Radar-Range Link Budget & Rayleigh Near-Field Bound (Limit L14)
 */

import { C0 } from "./em-physics.js";

export const LAB4_PRESETS = [
  {
    id: "ris-28ghz-plane",
    shortLabel: "28 GHz 16×16 · Plane Wave",
    name: "28 GHz 16×16 Digital RIS under Plane-Wave Illumination",
    badge: "Module 4 · Mirror-Lobe Demo",
    badgeTone: "danger",
    fGHz: 28.0,
    N: 16,
    pitchLambda: 0.5,
    theta0Deg: 35,
    bits: 1,
    feedMode: "plane",
    fOverD: 0.8,
    linkLengthM: 100,
    d1M: 12,
    gtDbi: 18,
    grDbi: 15,
    gammaEff: 0.85,
    summary:
      "Classic 1-bit quantization symmetry trap at 28 GHz (θ₀ = +35°): uniform plane-wave illumination creates a periodic 0°/180° grating that suffers −3.92 dB quantization loss AND spawns an equal-amplitude mirror lobe at −35°.",
  },
  {
    id: "ris-28ghz-horn",
    shortLabel: "28 GHz 16×16 · Focal Horn",
    name: "28 GHz 16×16 RIS with Focal Horn Feed (F/D = 0.8)",
    badge: "Module 4 · Mirror Suppressed",
    badgeTone: "safe",
    fGHz: 28.0,
    N: 16,
    pitchLambda: 0.5,
    theta0Deg: 35,
    bits: 1,
    feedMode: "horn",
    fOverD: 0.8,
    linkLengthM: 100,
    d1M: 12,
    gtDbi: 18,
    grDbi: 15,
    gammaEff: 0.85,
    summary:
      "Placing a focal horn feed at F = 0.8 D adds a quadratic spherical phase across the aperture, transforming periodic 1-bit stripes into curved Fresnel rings that break symmetry and crush the −35° quantization mirror lobe by > 12 dB.",
  },
  {
    id: "ris-10ghz-2bit",
    shortLabel: "10 GHz 32×32 · 2-Bit Beam",
    name: "10 GHz 32×32 X-Band 2-Bit RIS Panel",
    badge: "Module 4 · 2-Bit Sweet Spot",
    badgeTone: "gold",
    fGHz: 10.0,
    N: 32,
    pitchLambda: 0.5,
    theta0Deg: 30,
    bits: 2,
    feedMode: "plane",
    fOverD: 0.9,
    linkLengthM: 100,
    d1M: 10,
    gtDbi: 15,
    grDbi: 15,
    gammaEff: 0.88,
    summary:
      "Upgrading from 1-bit to 2-bit phase states (0°/90°/180°/270°) recovers 3.01 dB of gain (loss drops from −3.92 dB to −0.91 dB) and inherently eliminates the symmetric −θ₀ mirror lobe even under plane-wave illumination.",
  },
  {
    id: "ris-64x64-nearfield",
    shortLabel: "28 GHz 64×64 · XL-RIS",
    name: "28 GHz 64×64 Extremely Large RIS (Near-Field Audit)",
    badge: "Limit L14 · Near-Field",
    badgeTone: "navy",
    fGHz: 28.0,
    N: 64,
    pitchLambda: 0.5,
    theta0Deg: 25,
    bits: 2,
    feedMode: "horn",
    fOverD: 0.8,
    linkLengthM: 100,
    d1M: 15,
    gtDbi: 20,
    grDbi: 15,
    gammaEff: 0.85,
    summary:
      "At 64×64 elements (D = 34.3 cm at 28 GHz), the Rayleigh far-field boundary extends to d_Rayleigh = 2D²/λ₀ = 21.9 m—meaning users placed near the RIS for optimal cascaded link gain operate strictly in the radiative near-field!",
  },
];

/**
 * Wrap angle into [0, 2*pi).
 */
export function wrap2Pi(rad) {
  const twoPi = 2 * Math.PI;
  return ((rad % twoPi) + twoPi) % twoPi;
}

/**
 * Quantize phase (rad) to uniform b-bit levels in [0, 2*pi).
 * bits === 0 returns continuous phase.
 */
export function quantizePhase(rad, bits) {
  const w = wrap2Pi(rad);
  if (!bits || bits <= 0) return w;
  const levels = 1 << bits;
  const step = (2 * Math.PI) / levels;
  const idx = Math.round(w / step) % levels;
  return idx * step;
}

/**
 * Exact theoretical phase quantization efficiency (Limit L10):
 *   eta_q(b) = [sin(pi / 2^b) / (pi / 2^b)]^2
 */
export function theoreticalQuantizationEfficiency(bits) {
  if (!bits || bits <= 0) {
    return { linear: 1.0, lossDb: 0.0 };
  }
  const arg = Math.PI / (1 << bits);
  const sinc = Math.sin(arg) / arg;
  const linear = sinc * sinc;
  return {
    linear,
    lossDb: 10 * Math.log10(linear),
  };
}

/**
 * Compute 2D N x N RIS phase coding matrix and residual aperture phases.
 * Coordinate system: array lies in xy-plane centered at (0, 0, 0).
 * Beam steered in xz-plane (phi = 0) toward theta0Deg.
 */
export function computeRisPhaseMatrix({
  N = 16,
  fGHz = 28.0,
  pitchLambda = 0.5,
  theta0Deg = 35,
  feedMode = "plane",
  fOverD = 0.8,
  bits = 1,
}) {
  const lambdaM = C0 / (fGHz * 1e9);
  const dM = pitchLambda * lambdaM;
  const D = N * dM;
  const k0 = (2 * Math.PI) / lambdaM;
  const sin0 = Math.sin((theta0Deg * Math.PI) / 180);
  const F = Math.max(0.25, fOverD) * D;

  const codedPhase = new Float64Array(N * N); // quantized RIS element phase [0, 2pi)
  const netPhase = new Float64Array(N * N); // phi_inc + phi_coded
  const xCoords = new Float64Array(N);

  const half = (N - 1) / 2;
  for (let m = 0; m < N; m++) {
    xCoords[m] = (m - half) * dM;
  }

  for (let n = 0; n < N; n++) {
    const y = (n - half) * dM;
    for (let m = 0; m < N; m++) {
      const x = xCoords[m];
      let phiInc = 0;
      if (feedMode === "horn") {
        const r = Math.hypot(x, y, F);
        phiInc = -k0 * (r - F);
      }
      // Desired progressive phase in xz-plane: phi_inc + phi_ris = -k0 * x * sin(theta0)
      const phiReq = -k0 * x * sin0 - phiInc;
      const phiQ = quantizePhase(phiReq, bits);
      const idx = n * N + m;
      codedPhase[idx] = phiQ;
      netPhase[idx] = phiInc + phiQ;
    }
  }

  return { N, lambdaM, dM, D, F, xCoords, codedPhase, netPhase };
}

/**
 * Evaluate 1D normalized array factor AF(theta) in the xz-plane (phi = 0)
 * simultaneously for Continuous, 2-bit, 1-bit, and optional 3-bit quantization.
 * All patterns are normalized to the Continuous ideal peak (0 dB).
 */
export function computeRisArrayFactor1D(params) {
  const {
    N = 16,
    fGHz = 28.0,
    pitchLambda = 0.5,
    theta0Deg = 35,
    feedMode = "plane",
    fOverD = 0.8,
    bits = 1,
    nAngles = 361,
  } = params;

  const lambdaM = C0 / (fGHz * 1e9);
  const k0 = (2 * Math.PI) / lambdaM;
  const bitSets = [0, 3, 2, 1];
  const matrices = {};
  for (const b of bitSets) {
    matrices[b] = computeRisPhaseMatrix({
      N,
      fGHz,
      pitchLambda,
      theta0Deg,
      feedMode,
      fOverD,
      bits: b,
    });
  }

  const angles = new Float64Array(nAngles);
  const k0SinT = new Float64Array(nAngles);
  for (let i = 0; i < nAngles; i++) {
    const deg = -90 + (i / (nAngles - 1)) * 180;
    angles[i] = deg;
    k0SinT[i] = k0 * Math.sin((deg * Math.PI) / 180);
  }

  // Collapse along y-axis first for ultra-fast O(N * nAngles) evaluation!
  // Since phi = 0, outgoing wave phase k0 * (x * sin(theta)) depends ONLY on x!
  const evalPattern = (mat) => {
    const colRe = new Float64Array(N);
    const colIm = new Float64Array(N);
    for (let m = 0; m < N; m++) {
      let sr = 0;
      let si = 0;
      for (let n = 0; n < N; n++) {
        const ph = mat.netPhase[n * N + m];
        sr += Math.cos(ph);
        si += Math.sin(ph);
      }
      colRe[m] = sr;
      colIm[m] = si;
    }

    const totalElem = N * N;
    const afDb = new Float64Array(nAngles);
    for (let i = 0; i < nAngles; i++) {
      const ks = k0SinT[i];
      let ar = 0;
      let ai = 0;
      for (let m = 0; m < N; m++) {
        const arg = ks * mat.xCoords[m];
        const ca = Math.cos(arg);
        const sa = Math.sin(arg);
        ar += colRe[m] * ca - colIm[m] * sa;
        ai += colRe[m] * sa + colIm[m] * ca;
      }
      const mag = Math.hypot(ar, ai) / totalElem;
      afDb[i] = 20 * Math.log10(Math.max(1e-6, mag));
    }
    return afDb;
  };

  const patternsDb = {
    0: evalPattern(matrices[0]),
    3: evalPattern(matrices[3]),
    2: evalPattern(matrices[2]),
    1: evalPattern(matrices[1]),
  };

  // Helper to sample peak around target angle (+/- 2 deg window)
  const samplePeakAround = (arr, targetDeg, halfWin = 2.0) => {
    let best = -120;
    let bestDeg = targetDeg;
    for (let i = 0; i < nAngles; i++) {
      if (Math.abs(angles[i] - targetDeg) <= halfWin && arr[i] > best) {
        best = arr[i];
        bestDeg = angles[i];
      }
    }
    return { db: best, deg: bestDeg };
  };

  const activePattern = patternsDb[bits] || patternsDb[1];
  const mainPeak = samplePeakAround(activePattern, theta0Deg, 2.5);
  const mirrorPeak =
    Math.abs(theta0Deg) >= 8
      ? samplePeakAround(activePattern, -theta0Deg, 3.0)
      : { db: -60, deg: -theta0Deg };
  const mirrorSuppressionDb = Math.max(0, mainPeak.db - mirrorPeak.db);

  const main1Bit = samplePeakAround(patternsDb[1], theta0Deg, 2.5);
  const main2Bit = samplePeakAround(patternsDb[2], theta0Deg, 2.5);
  const main3Bit = samplePeakAround(patternsDb[3], theta0Deg, 2.5);

  return {
    angles,
    patternsDb,
    activeMatrix: matrices[bits] || matrices[1],
    metrics: {
      mainPeakDb: mainPeak.db,
      mainPeakDeg: mainPeak.deg,
      mirrorPeakDb: mirrorPeak.db,
      mirrorDeg: -theta0Deg,
      mirrorSuppressionDb,
      simLoss1BitDb: main1Bit.db,
      simLoss2BitDb: main2Bit.db,
      simLoss3BitDb: main3Bit.db,
      theoLossDb: theoreticalQuantizationEfficiency(bits).lossDb,
    },
  };
}

/**
 * Far-field passive RIS cascaded radar-range link budget & Rayleigh distance (Limit L14).
 *   Pr / Pt = [Gt Gr (N^2 d^2)^2 lambda^2 |Gamma_eff|^2 eta_q(b) cos(theta_i) cos(theta_r)] / [(4pi)^3 d1^2 d2^2]
 */
export function computeRisLinkBudget({
  N = 16,
  fGHz = 28.0,
  pitchLambda = 0.5,
  gtDbi = 18,
  grDbi = 15,
  gammaEff = 0.85,
  bits = 1,
  linkLengthM = 100,
  d1M = 12,
  thetaIDeg = 0,
  thetaRDeg = 35,
  nPoints = 193,
}) {
  const lambdaM = C0 / (fGHz * 1e9);
  const dM = pitchLambda * lambdaM;
  const D = N * dM;
  const areaM2 = D * D;
  const rayleighM = (2 * D * D) / lambdaM;

  const gt = 10 ** (gtDbi / 10);
  const gr = 10 ** (grDbi / 10);
  const etaQ = theoreticalQuantizationEfficiency(bits).linear;
  const cosI = Math.max(0.05, Math.cos((thetaIDeg * Math.PI) / 180));
  const cosR = Math.max(0.05, Math.cos((thetaRDeg * Math.PI) / 180));

  const numer =
    gt * gr * areaM2 * areaM2 * lambdaM * lambdaM * gammaEff * gammaEff * etaQ * cosI * cosR;
  const denomConst = (4 * Math.PI) ** 3;

  const evalGainDb = (d1) => {
    const d2 = Math.max(0.5, linkLengthM - d1);
    const prPt = numer / (denomConst * d1 * d1 * d2 * d2);
    return 10 * Math.log10(Math.max(1e-30, prPt));
  };

  const dMin = Math.max(1.5, Math.min(3.0, linkLengthM * 0.03));
  const dMax = linkLengthM - dMin;
  const d1Arr = new Float64Array(nPoints);
  const gainDbArr = new Float64Array(nPoints);

  for (let i = 0; i < nPoints; i++) {
    const x = dMin + (i / (nPoints - 1)) * (dMax - dMin);
    d1Arr[i] = x;
    gainDbArr[i] = evalGainDb(x);
  }

  const clampedD1 = Math.max(dMin, Math.min(dMax, d1M));
  const d2M = linkLengthM - clampedD1;
  const currentGainDb = evalGainDb(clampedD1);
  const midGainDb = evalGainDb(linkLengthM / 2);
  const isNearField = Math.min(clampedD1, d2M) < rayleighM;

  // Aperture comparison table for Lab 4 Step 3 (16x16, 32x32, 64x64)
  const apertureRayleigh = [16, 32, 64].map((sz) => {
    const apD = sz * dM;
    return {
      N: sz,
      Dcm: apD * 100,
      rayleighM: (2 * apD * apD) / lambdaM,
    };
  });

  return {
    lambdaM,
    apertureCm: D * 100,
    rayleighM,
    d1M: clampedD1,
    d2M,
    currentGainDb,
    midGainDb,
    gainOverMidDb: currentGainDb - midGainDb,
    isNearField,
    d1Arr,
    gainDbArr,
    apertureRayleigh,
  };
}
