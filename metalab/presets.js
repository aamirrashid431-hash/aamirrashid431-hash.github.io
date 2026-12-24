/**
 * MetaLab — Curated Research & EN-415 Lecture Presets
 *
 * Each preset represents an analytical Equivalent-Circuit Model (ECM) or
 * resistive Salisbury sheet over a grounded lossy dielectric slab.
 * Presets inspired by Dr. Aamir Rashid's published designs are calibrated
 * to the corresponding substrate thicknesses and target resonance bands.
 */

export const PRESETS = [
  {
    id: "salisbury-foam",
    shortLabel: "Salisbury · Foam",
    name: "Salisbury Screen on Air/Foam Spacer",
    badge: "EN-415 Lecture Demo",
    badgeTone: "navy",
    mode: "salisbury",
    epsR: 1.05,
    tanD: 0.001,
    hMm: 7.31,
    pMm: 6.0,
    rs: 376.7,
    branches: [],
    fMin: 2.0,
    fMax: 18.0,
    defaultTheta: 45,
    summary:
      "Classic quarter-wave resistive absorber (Rs = 377 Ω/sq) on a low-permittivity foam spacer (εr = 1.05, h = 7.31 mm) matched at 10 GHz at normal incidence. Drag θ from 0° to 60° to watch the cavity resonance blue-shift dramatically as round-trip phase drops by cos(θ).",
    citation: null,
  },
  {
    id: "salisbury-fr4",
    shortLabel: "Salisbury · FR-4",
    name: "Salisbury Screen on FR-4 Substrate",
    badge: "EN-415 Lecture Demo",
    badgeTone: "navy",
    mode: "salisbury",
    epsR: 4.4,
    tanD: 0.02,
    hMm: 3.57,
    pMm: 6.0,
    rs: 376.7,
    branches: [],
    fMin: 2.0,
    fMax: 18.0,
    defaultTheta: 45,
    summary:
      "Same 10 GHz resistive sheet placed on FR-4 (εr = 4.4, h = 3.57 mm). Snell's law bends the refracted ray closer to the normal, restricting round-trip phase drift to < 6% at θ = 45° and < 9% even at θ = 60°.",
    citation: null,
  },
  {
    id: "xband-fr4",
    shortLabel: "X-Band ECM",
    name: "Single-Band X-Band FR-4 Metasurface Absorber",
    badge: "Analytical ECM",
    badgeTone: "gold",
    mode: "ecm",
    epsR: 4.4,
    tanD: 0.02,
    hMm: 1.6,
    pMm: 8.0,
    rs: 376.7,
    branches: [{ label: "Band 1 (10.0 GHz)", R: 52.53, L: 4.5, C: 0.0384 }],
    fMin: 4.0,
    fMax: 16.0,
    defaultTheta: 30,
    summary:
      "Sub-wavelength single-branch RLC unit cell on standard 1.6 mm FR-4 (h ≈ λ₀/19 at 10 GHz). Ideal for tuning R, L, and C live while watching the normalized input impedance pass through the 90% absorption circle on the Smith Chart.",
    citation: null,
  },
  {
    id: "kuband-2022",
    shortLabel: "Dual Ku-Band (2022)",
    name: "Dual Ku-Band FR-4 Absorber (ECM Fit)",
    badge: "Inspired by Sci. Rep. 2022",
    badgeTone: "gold",
    mode: "ecm",
    epsR: 4.4,
    tanD: 0.02,
    hMm: 1.6,
    pMm: 7.0,
    rs: 376.7,
    branches: [
      { label: "Ku Band 1 (13.20 GHz)", R: 164.35, L: 26.0, C: 0.00513 },
      { label: "Ku Band 2 (15.35 GHz)", R: 72.73, L: 22.0, C: 0.00451 },
    ],
    fMin: 10.0,
    fMax: 18.0,
    defaultTheta: 45,
    summary:
      "Analytical two-branch ECM calibrated to the dual Ku-band absorption windows (13.20 GHz & 15.35 GHz) on thin FR-4 with compact p = 7 mm periodicity, keeping grating lobes safely above the operating band past 45°.",
    citation: {
      label: "Nature Scientific Reports (2022) ↗",
      url: "https://doi.org/10.1038/s41598-022-24691-8",
    },
  },
  {
    id: "sixband-2026",
    shortLabel: "Six-Band C₄ (2026)",
    name: "Six-Band C₄-Symmetric FR-4 Absorber (ECM Fit)",
    badge: "Inspired by PLOS ONE 2026",
    badgeTone: "gold",
    mode: "ecm",
    epsR: 4.4,
    tanD: 0.02,
    hMm: 2.4,
    pMm: 8.0,
    rs: 376.7,
    branches: [
      { label: "Band 1 (2.28 GHz)", R: 5.34, L: 65.0, C: 0.07153 },
      { label: "Band 2 (5.80 GHz)", R: 42.16, L: 38.0, C: 0.01822 },
      { label: "Band 3 (9.40 GHz)", R: 139.31, L: 28.0, C: 0.00914 },
      { label: "Band 4 (12.60 GHz)", R: 245.78, L: 24.0, C: 0.00587 },
      { label: "Band 5 (15.80 GHz)", R: 396.91, L: 20.0, C: 0.00437 },
      { label: "Band 6 (18.70 GHz)", R: 801.74, L: 16.0, C: 0.00391 },
    ],
    fMin: 1.0,
    fMax: 20.0,
    defaultTheta: 45,
    summary:
      "Six parallel RLC branches on 2.4 mm FR-4 spanning S, C, X, and Ku bands (2.28–18.70 GHz), illustrating how localized multi-mode resonances on a compact unit cell preserve multi-band matching across oblique angles.",
    citation: {
      label: "PLOS ONE (2026) ↗",
      url: "https://doi.org/10.1371/journal.pone.0353606",
    },
  },
  {
    id: "oversized-cell",
    shortLabel: "Oversized Cell · Failure",
    name: "Oversized Unit-Cell Floquet Grating-Lobe Demo",
    badge: "Failure Mode Demo",
    badgeTone: "danger",
    mode: "ecm",
    epsR: 4.4,
    tanD: 0.02,
    hMm: 1.6,
    pMm: 15.0,
    rs: 376.7,
    branches: [
      { label: "Lower Band (10.0 GHz)", R: 67.43, L: 12.0, C: 0.01765 },
      { label: "Upper Band (15.0 GHz)", R: 77.1, L: 10.0, C: 0.0096 },
    ],
    fMin: 6.0,
    fMax: 20.0,
    defaultTheta: 45,
    summary:
      "Demonstrates why normal-incidence optimization fails when lattice period p = 15 mm is oversized. At θ = 0° the grating-lobe threshold sits at 20.0 GHz (just clear), but at θ = 45° it drops to 11.7 GHz—slicing directly across the 15 GHz operating band.",
    citation: null,
  },
];

export function getPresetById(id) {
  return PRESETS.find((p) => p.id === id) || PRESETS[0];
}

export function clonePresetState(preset) {
  return {
    presetId: preset.id,
    mode: preset.mode,
    epsR: preset.epsR,
    tanD: preset.tanD,
    hMm: preset.hMm,
    pMm: preset.pMm,
    rs: preset.rs,
    fMin: preset.fMin,
    fMax: preset.fMax,
    thetaDeg: preset.defaultTheta,
    branches: (preset.branches || []).map((b) => ({ ...b })),
  };
}
