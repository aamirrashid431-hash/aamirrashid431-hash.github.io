/**
 * MetaLab — Pure Analytical Electromagnetics Engine
 * Oblique-Incidence TE/TM Equivalent-Circuit Model (ECM) & Lossy Grounded Dielectric Slab
 *
 * Time-harmonic convention: exp(+j * omega * t)
 * Forward-propagating wave along +z: exp(-j * k_z * z), so Im(k_z) <= 0 for lossy media.
 *
 * Units:
 * - Frequency f: GHz (converted internally to Hz)
 * - Incidence angle thetaDeg: degrees
 * - Thickness hMm, Period pMm: mm (converted internally to m)
 * - Sheet branch R: Ohms, L: nH, C: pF
 * - Salisbury sheet Rs: Ohms/sq
 */

export const C0 = 299792458.0; // m/s
export const ETA0 = 376.730313668; // Ohms (free-space intrinsic impedance)

/* ==========================================================================
   Complex Number Utilities: { re, im }
   ========================================================================== */

export function c(re, im = 0) {
  return { re, im };
}

export function cAdd(a, b) {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a, b) {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a, b) {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  };
}

export function cDiv(a, b) {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) {
    return { re: Infinity, im: 0 };
  }
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function cAbs(a) {
  return Math.hypot(a.re, a.im);
}

export function cAbs2(a) {
  return a.re * a.re + a.im * a.im;
}

export function cInv(a) {
  const denom = a.re * a.re + a.im * a.im;
  if (denom === 0) {
    return { re: Infinity, im: 0 };
  }
  return { re: a.re / denom, im: -a.im / denom };
}

/**
 * Principal complex square root with Re(sqrt(z)) >= 0.
 * For passive lossy media eps_r * (1 - j * tanD) - sin^2(theta) has Im <= 0,
 * so the principal branch automatically satisfies Re >= 0 and Im <= 0.
 */
export function cSqrt(z) {
  const r = Math.hypot(z.re, z.im);
  if (r === 0) return { re: 0, im: 0 };
  const re = Math.sqrt(Math.max(0, (r + z.re) * 0.5));
  const imMag = Math.sqrt(Math.max(0, (r - z.re) * 0.5));
  const im = z.im < 0 ? -imMag : imMag;
  return { re, im };
}

/**
 * Complex tangent: tan(a + j b) = (sin(2a) + j sinh(2b)) / (cos(2a) + cosh(2b))
 * Uses overflow-safe evaluation for large |b|.
 */
export function cTan(z) {
  const twoA = 2 * z.re;
  const twoB = 2 * z.im;
  if (Math.abs(twoB) > 40) {
    return { re: 0, im: twoB > 0 ? 1 : -1 };
  }
  const cosh2b = Math.cosh(twoB);
  const sinh2b = Math.sinh(twoB);
  const denom = Math.cos(twoA) + cosh2b;
  if (denom === 0) {
    return { re: 1e12, im: 0 };
  }
  return {
    re: Math.sin(twoA) / denom,
    im: sinh2b / denom,
  };
}

/* ==========================================================================
   Core Electromagnetic Physics
   ========================================================================== */

/**
 * Free-space oblique wave impedances (real-valued in air).
 */
export function freeSpaceImpedances(thetaDeg) {
  const theta = (thetaDeg * Math.PI) / 180;
  const cosT = Math.max(1e-6, Math.cos(theta));
  return {
    etaTE: ETA0 / cosT,
    etaTM: ETA0 * cosT,
    splitRatio: 1 / (cosT * cosT),
  };
}

/**
 * Grounded (PEC-backed) lossy dielectric slab input impedance Z_d for TE and TM.
 */
export function groundedSlabImpedance(fGHz, thetaDeg, epsR, tanD, hMm) {
  const fHz = fGHz * 1e9;
  const hM = hMm * 1e-3;
  const k0 = (2 * Math.PI * fHz) / C0;
  const theta = (thetaDeg * Math.PI) / 180;
  const sin2 = Math.sin(theta) ** 2;

  // Complex relative permittivity: eps_tilde = epsR * (1 - j * tanD)
  const epsTilde = c(epsR, -epsR * tanD);
  const radArg = c(epsTilde.re - sin2, epsTilde.im);
  const rootTerm = cSqrt(radArg); // Re >= 0, Im <= 0

  // Normal propagation constant inside dielectric
  const kz = c(k0 * rootTerm.re, k0 * rootTerm.im);
  const kzh = c(kz.re * hM, kz.im * hM);
  const tanKzh = cTan(kzh);

  // Dielectric wave impedances
  const etaD_TE = cDiv(c(ETA0, 0), rootTerm);
  const etaD_TM = cDiv(c(ETA0 * rootTerm.re, ETA0 * rootTerm.im), epsTilde);

  // Z_d = j * eta_d * tan(k_z * h)
  const jUnit = c(0, 1);
  const Zd_TE = cMul(jUnit, cMul(etaD_TE, tanKzh));
  const Zd_TM = cMul(jUnit, cMul(etaD_TM, tanKzh));

  return { Zd_TE, Zd_TM, kz, etaD_TE, etaD_TM };
}

/**
 * Metasurface sheet admittance Y_s(omega) in Siemens.
 * Supports:
 *   mode === 'salisbury': Y_s = 1 / R_s
 *   mode === 'ecm': sum of parallel series-RLC branches
 */
export function sheetAdmittance(fGHz, config) {
  if (config.mode === "salisbury") {
    const rs = Math.max(1e-3, config.rs ?? ETA0);
    return c(1 / rs, 0);
  }

  const omega = 2 * Math.PI * fGHz * 1e9;
  let yRe = 0;
  let yIm = 0;

  const branches = config.branches || [];
  for (let i = 0; i < branches.length; i++) {
    const b = branches[i];
    const R = Math.max(1e-3, b.R);
    const L = Math.max(1e-6, b.L) * 1e-9; // nH -> H
    const C = Math.max(1e-6, b.C) * 1e-12; // pF -> F
    const X = omega * L - 1 / (omega * C);
    const denom = R * R + X * X;
    yRe += R / denom;
    yIm += -X / denom;
  }

  return c(yRe, yIm);
}

/**
 * Evaluate full EM point response at (fGHz, thetaDeg).
 */
export function evaluatePoint(fGHz, thetaDeg, config) {
  const { etaTE, etaTM } = freeSpaceImpedances(thetaDeg);
  const { Zd_TE, Zd_TM } = groundedSlabImpedance(
    fGHz,
    thetaDeg,
    config.epsR,
    config.tanD,
    config.hMm
  );
  const Ys = sheetAdmittance(fGHz, config);

  const Yd_TE = cInv(Zd_TE);
  const Yd_TM = cInv(Zd_TM);

  const Yin_TE = cAdd(Ys, Yd_TE);
  const Yin_TM = cAdd(Ys, Yd_TM);

  const Zin_TE = cInv(Yin_TE);
  const Zin_TM = cInv(Yin_TM);

  const etaTEc = c(etaTE, 0);
  const etaTMc = c(etaTM, 0);

  const gammaTE = cDiv(cSub(Zin_TE, etaTEc), cAdd(Zin_TE, etaTEc));
  const gammaTM = cDiv(cSub(Zin_TM, etaTMc), cAdd(Zin_TM, etaTMc));

  const mag2TE = Math.min(1, Math.max(0, cAbs2(gammaTE)));
  const mag2TM = Math.min(1, Math.max(0, cAbs2(gammaTM)));
  const magTE = Math.sqrt(mag2TE);
  const magTM = Math.sqrt(mag2TM);

  const absTE = 1 - mag2TE;
  const absTM = 1 - mag2TM;

  const s11TE_dB = 20 * Math.log10(Math.max(1e-6, magTE));
  const s11TM_dB = 20 * Math.log10(Math.max(1e-6, magTM));

  // Normalized input impedance for Smith Chart
  const zNormTE = c(Zin_TE.re / etaTE, Zin_TE.im / etaTE);
  const zNormTM = c(Zin_TM.re / etaTM, Zin_TM.im / etaTM);

  return {
    fGHz,
    thetaDeg,
    Zin_TE,
    Zin_TM,
    zNormTE,
    zNormTM,
    gammaTE,
    gammaTM,
    absTE,
    absTM,
    s11TE_dB,
    s11TM_dB,
  };
}

/**
 * Sweep frequency at given incidence angle + normal reference (theta = 0).
 */
export function sweepFrequency(config, thetaDeg, nPoints = 361) {
  const fMin = config.fMin ?? 1.0;
  const fMax = config.fMax ?? 20.0;
  const freqs = new Float64Array(nPoints);
  const absNormal = new Float64Array(nPoints);
  const s11Normal = new Float64Array(nPoints);
  const absTE = new Float64Array(nPoints);
  const absTM = new Float64Array(nPoints);
  const s11TE = new Float64Array(nPoints);
  const s11TM = new Float64Array(nPoints);
  const gammaTE = new Array(nPoints);
  const gammaTM = new Array(nPoints);
  const zNormTE = new Array(nPoints);
  const zNormTM = new Array(nPoints);

  const step = (fMax - fMin) / (nPoints - 1);
  for (let i = 0; i < nPoints; i++) {
    const f = fMin + i * step;
    freqs[i] = f;

    const p0 = evaluatePoint(f, 0, config);
    absNormal[i] = p0.absTE;
    s11Normal[i] = p0.s11TE_dB;

    const pt = thetaDeg === 0 ? p0 : evaluatePoint(f, thetaDeg, config);
    absTE[i] = pt.absTE;
    absTM[i] = pt.absTM;
    s11TE[i] = pt.s11TE_dB;
    s11TM[i] = pt.s11TM_dB;
    gammaTE[i] = pt.gammaTE;
    gammaTM[i] = pt.gammaTM;
    zNormTE[i] = pt.zNormTE;
    zNormTM[i] = pt.zNormTM;
  }

  return {
    freqs,
    absNormal,
    s11Normal,
    absTE,
    absTM,
    s11TE,
    s11TM,
    gammaTE,
    gammaTM,
    zNormTE,
    zNormTM,
  };
}

/**
 * 2D Angle-Frequency sweep for stability heatmap.
 * Returns flat Float32Arrays indexed as [tIdx * nFreq + fIdx].
 */
export function sweepAngleFrequency(
  config,
  nFreq = 160,
  nTheta = 76,
  thetaMaxDeg = 75
) {
  const fMin = config.fMin ?? 1.0;
  const fMax = config.fMax ?? 20.0;
  const freqs = new Float64Array(nFreq);
  const thetas = new Float64Array(nTheta);
  const mapTE = new Float32Array(nFreq * nTheta);
  const mapTM = new Float32Array(nFreq * nTheta);
  const mapMin = new Float32Array(nFreq * nTheta);

  for (let fi = 0; fi < nFreq; fi++) {
    freqs[fi] = fMin + (fi / (nFreq - 1)) * (fMax - fMin);
  }
  for (let ti = 0; ti < nTheta; ti++) {
    thetas[ti] = (ti / (nTheta - 1)) * thetaMaxDeg;
  }

  for (let ti = 0; ti < nTheta; ti++) {
    const thetaDeg = thetas[ti];
    const rowOffset = ti * nFreq;
    for (let fi = 0; fi < nFreq; fi++) {
      const pt = evaluatePoint(freqs[fi], thetaDeg, config);
      mapTE[rowOffset + fi] = pt.absTE;
      mapTM[rowOffset + fi] = pt.absTM;
      mapMin[rowOffset + fi] = Math.min(pt.absTE, pt.absTM);
    }
  }

  return { freqs, thetas, nFreq, nTheta, thetaMaxDeg, mapTE, mapTM, mapMin };
}

/* ==========================================================================
   Floquet Grating-Lobe Limits & Derived Telemetry
   ========================================================================== */

/**
 * First-order propagating Floquet grating-lobe onset frequency (GHz):
 * f_grating(theta) = c0 / (p * (1 + sin(theta)))
 */
export function floquetGratingFreqGHz(pMm, thetaDeg) {
  const pM = Math.max(1e-4, pMm * 1e-3);
  const theta = (thetaDeg * Math.PI) / 180;
  return C0 / (pM * (1 + Math.sin(theta))) / 1e9;
}

/**
 * Recommended sub-wavelength safe ceiling (p <= lambda / 4) in GHz.
 */
export function subwavelengthSafeFreqGHz(pMm) {
  const pM = Math.max(1e-4, pMm * 1e-3);
  return C0 / (4 * pM) / 1e9;
}

/**
 * Dielectric round-trip phase retention ratio:
 * rho_phi(theta) = sqrt(epsR - sin^2(theta)) / sqrt(epsR)
 */
export function phaseRetentionRatio(epsR, thetaDeg) {
  const theta = (thetaDeg * Math.PI) / 180;
  const sin2 = Math.sin(theta) ** 2;
  const inner = Math.max(0, epsR - sin2);
  return Math.sqrt(inner) / Math.sqrt(Math.max(1e-6, epsR));
}

/**
 * Branch self-resonant frequency f_0 = 1 / (2*pi*sqrt(L*C)) in GHz.
 */
export function branchResonantFreqGHz(L_nH, C_pF) {
  const L = Math.max(1e-9, L_nH) * 1e-9;
  const C = Math.max(1e-9, C_pF) * 1e-12;
  return 1 / (2 * Math.PI * Math.sqrt(L * C)) / 1e9;
}

/**
 * Compute aggregate stability metrics for current configuration and angle.
 */
export function computeTelemetry(config, thetaDeg, sweep) {
  const { etaTE, etaTM, splitRatio } = freeSpaceImpedances(thetaDeg);
  const rhoPhi = phaseRetentionRatio(config.epsR, thetaDeg);
  const phaseShiftPct = (1 - rhoPhi) * 100;
  const fGrating = floquetGratingFreqGHz(config.pMm, thetaDeg);
  const fSafe = subwavelengthSafeFreqGHz(config.pMm);

  // Peak absorption at normal incidence and at current theta
  let peakNormVal = 0;
  let peakNormFreq = sweep.freqs[0];
  let peakTEVal = 0;
  let peakTEFreq = sweep.freqs[0];
  let peakTMVal = 0;
  let peakTMFreq = sweep.freqs[0];

  for (let i = 0; i < sweep.freqs.length; i++) {
    if (sweep.absNormal[i] > peakNormVal) {
      peakNormVal = sweep.absNormal[i];
      peakNormFreq = sweep.freqs[i];
    }
    if (sweep.absTE[i] > peakTEVal) {
      peakTEVal = sweep.absTE[i];
      peakTEFreq = sweep.freqs[i];
    }
    if (sweep.absTM[i] > peakTMVal) {
      peakTMVal = sweep.absTM[i];
      peakTMFreq = sweep.freqs[i];
    }
  }

  // Periodicity relative to upper operating frequency fMax
  const lambdaMinMm = (C0 / (config.fMax * 1e9)) * 1e3;
  const pOverLambdaMin = config.pMm / lambdaMinMm;

  // Estimate max stable angle where BOTH TE and TM maintain >= 90% absorption at peakNormFreq
  // (or within +-10% of peakNormFreq)
  let maxStableTheta = 0;
  for (let t = 0; t <= 75; t += 1) {
    const pt = evaluatePoint(peakNormFreq, t, config);
    if (pt.absTE >= 0.9 && pt.absTM >= 0.9) {
      maxStableTheta = t;
    } else if (t > 0) {
      break;
    }
  }

  // Frequency drift of dominant peak (TE) relative to normal
  const peakDriftPct =
    peakNormFreq > 0 ? ((peakTEFreq - peakNormFreq) / peakNormFreq) * 100 : 0;

  let floquetStatus = "safe";
  if (fGrating <= config.fMax) {
    floquetStatus = "danger";
  } else if (pOverLambdaMin > 0.35) {
    floquetStatus = "caution";
  }

  const rozanov = rozanovIntegralFromSweep(sweep, config.hMm, 1.0);

  return {
    etaTE,
    etaTM,
    splitRatio,
    rhoPhi,
    phaseShiftPct,
    fGrating,
    fSafe,
    pOverLambdaMin,
    floquetStatus,
    peakNormVal,
    peakNormFreq,
    peakTEVal,
    peakTEFreq,
    peakTMVal,
    peakTMFreq,
    peakDriftPct,
    maxStableTheta,
    rozanov,
  };
}

/* ==========================================================================
   Rozanov Causal Thickness-Bandwidth Bound (IEEE TAP, 2000)
   ========================================================================== */

/**
 * Minimum physical thickness d_min (mm) required by Rozanov's causal bound
 * for a PEC-backed planar absorber achieving |S11| <= -|targetS11dB|
 * continuously across [fLowGHz, fHighGHz], with static relative permeability muStatic.
 *
 * Formula: d_min = |ln(Gamma_0)| * (lambda_max - lambda_min) / (2 * pi^2 * mu_s)
 */
export function rozanovMinimumThicknessMm(
  fLowGHz,
  fHighGHz,
  targetS11dB = -10,
  muStatic = 1.0
) {
  const f1 = Math.max(0.1, Math.min(fLowGHz, fHighGHz));
  const f2 = Math.max(f1 + 0.05, Math.max(fLowGHz, fHighGHz));
  const lambdaMaxMm = (C0 / (f1 * 1e9)) * 1e3;
  const lambdaMinMm = (C0 / (f2 * 1e9)) * 1e3;
  const deltaLambdaMm = lambdaMaxMm - lambdaMinMm;

  const rDb = Math.abs(targetS11dB);
  const absLnGamma = (Math.LN10 / 20) * rDb;
  const muS = Math.max(1.0, muStatic);
  const dMinMm = (absLnGamma * deltaLambdaMm) / (2 * Math.PI * Math.PI * muS);

  const gammaMag = Math.pow(10, -rDb / 20);
  const targetAbsPct = (1 - gammaMag * gammaMag) * 100;
  const fCenter = 0.5 * (f1 + f2);
  const fbwPct = ((f2 - f1) / fCenter) * 100;

  return {
    fLowGHz: f1,
    fHighGHz: f2,
    lambdaMaxMm,
    lambdaMinMm,
    deltaLambdaMm,
    rDb,
    targetAbsPct,
    fbwPct,
    muStatic: muS,
    dMinMm,
  };
}

/**
 * Numerically evaluates the Rozanov integral over the simulated normal-incidence band:
 *   I_band = integral_{fMin}^{fMax} ln(1 / |Gamma_0(f)|) * (c0 / f^2) df   [mm]
 *   d_eff  = I_band / (2 * pi^2 * mu_s)                                     [mm]
 * For any passive, causal, PEC-backed absorber: d_eff <= hMm (utilization <= 100%).
 */
export function rozanovIntegralFromSweep(sweep, hMm, muStatic = 1.0) {
  const freqs = sweep.freqs;
  const absNorm = sweep.absNormal;
  const n = freqs.length;
  const muS = Math.max(1.0, muStatic);

  // Convert f (GHz) -> lambda (mm) = (C0 / 1e6) / fGHz
  const c0MmGHz = C0 / 1e6; // ~299.792458 mm*GHz
  let integralMm = 0;

  const integrandAt = (i) => {
    const a = Math.min(1 - 1e-12, Math.max(0, absNorm[i]));
    const gammaMag = Math.sqrt(Math.max(1e-12, 1 - a));
    return -Math.log(gammaMag); // ln(1 / |Gamma|) >= 0
  };

  let prevLam = c0MmGHz / freqs[0];
  let prevVal = integrandAt(0);

  for (let i = 1; i < n; i++) {
    const lam = c0MmGHz / freqs[i];
    const val = integrandAt(i);
    const dLam = Math.abs(prevLam - lam);
    integralMm += 0.5 * (prevVal + val) * dLam;
    prevLam = lam;
    prevVal = val;
  }

  const dEffMm = integralMm / (2 * Math.PI * Math.PI * muS);
  const utilizationPct = hMm > 0 ? (dEffMm / hMm) * 100 : 0;

  return {
    integralMm,
    dEffMm,
    hMm,
    utilizationPct,
  };
}

