---
title: "Why Oblique-Incidence Angular Stability Is the Hardest Part of Planar Metasurface Design"
slug: "oblique-incidence-angular-stability-metasurfaces"
date: "2026-12-23"
pillar: "Electromagnetics & RF"
tags: ["Metasurfaces", "Angular Stability", "Electromagnetics", "Polarization Conversion", "RF Absorbers"]
summary: "Why metasurfaces that look textbook-perfect at normal incidence collapse at 45 degrees—and the Floquet, impedance, and geometry rules that keep hardware stable."
---

Open almost any recent paper or graduate thesis on planar metasurfaces—whether a wideband polarization converter, a radar-absorbing structure, or a Reconfigurable Intelligent Surface (RIS)—and the first plot you will see is a pristine normal-incidence ($\theta = 0^\circ$) curve. Absorption sits cleanly above $95\%$. Cross-polarization conversion efficiency holds above $90\%$ across an entire octave. On screen, the design looks finished.

Then you tilt the incident wave to $\theta = 30^\circ$ or $45^\circ$, and the illusion breaks. Absorption peaks split and drift upward in frequency, a sharp parasitic notch slices straight through the middle of the operating band, and the TE and TM polarization responses diverge until the metasurface stops behaving like the device you designed.

In real microwave and millimeter-wave systems—radar cross-section (RCS) reduction, satellite and 5G beam-steering panels, chipless sensing, and indoor RIS deployments—electromagnetic waves almost never arrive strictly at normal incidence. Across our own work on wideband single-layer polarization converters, Ku-band anti-reflecting surfaces, and multi-band absorbers (as well as earlier full-wave oblique-incidence modeling of large non-uniform frequency selective surfaces using the Scale Changing Technique), one engineering lesson keeps repeating: **getting a strong response at $\theta = 0^\circ$ is the easy part; preserving it past $\theta = 45^\circ$ is where real metasurface design begins.**

## Three Physical Mechanisms That Break Oblique Incidence

Angular instability is not an arbitrary simulation quirk—it is the direct consequence of three coupled electromagnetic effects that turn on as soon as $\theta > 0^\circ$.

### 1. TE and TM Wave Impedances Split Apart

In free space, a normally incident plane wave presents an intrinsic wave impedance of $\eta_0 \approx 377\text{ }\Omega$ regardless of polarization. At an oblique incidence angle $\theta$, the tangential field ratio splits sharply between transverse electric (TE) and transverse magnetic (TM) waves:

$$
\eta_{\text{TE}}(\theta) = \frac{\eta_0}{\cos\theta}, \qquad \eta_{\text{TM}}(\theta) = \eta_0 \cos\theta
$$

At $\theta = 45^\circ$, $\eta_{\text{TE}}$ rises to roughly $533\text{ }\Omega$ while $\eta_{\text{TM}}$ drops to $266\text{ }\Omega$—a **2:1 impedance split**. By $\theta = 60^\circ$, that ratio widens to **4:1** ($754\text{ }\Omega$ versus $188.5\text{ }\Omega$). For a metasurface absorber matched tightly to $377\text{ }\Omega$ at normal incidence, impedance mismatch grows unavoidable at steep angles unless the resonator topology maintains a balanced effective surface impedance across both polarizations.

### 2. Substrate Round-Trip Phase Shifts (Blue-Shifting)

Most reflective polarization converters and grounded absorbers rely on a sub-wavelength dielectric spacer of thickness $h$ and relative permittivity $\varepsilon_r$ backed by a copper ground plane. By Snell's law, the normal propagation constant inside the dielectric varies with incidence angle as $k_{z,d} = k_0 \sqrt{\varepsilon_r - \sin^2\theta}$, which sets the round-trip electrical phase delay across the substrate:

$$
\phi_{\text{rt}}(\theta) = 2 k_0 h \sqrt{\varepsilon_r - \sin^2\theta}
$$

Look closely at what that square root tells you about substrate selection:

- On an **air-spaced or foam-like substrate** ($\varepsilon_r \approx 1$), $\sqrt{1 - \sin^2\theta} = \cos\theta$. At $\theta = 45^\circ$, the round-trip phase drops by **$29.3\%$**; at $\theta = 60^\circ$, it drops by **$50\%$**. Resonances linked to the grounded cavity immediately blue-shift upward, ruining wideband phase cancellation.
- On a **higher-permittivity, electrically thin substrate** such as FR-4 ($\varepsilon_r \approx 4.4$), $\sin^2(45^\circ) = 0.5$ is small relative to $\varepsilon_r$. The factor $\sqrt{4.4 - 0.5} / \sqrt{4.4} \approx 0.941$ produces less than a **$6\%$ phase shift** at $45^\circ$—and under $9\%$ even at $60^\circ$.

> A higher-permittivity, electrically thin dielectric bends the refracted wave closer to the surface normal, shielding the grounded cavity from steep external incidence angles.

### 3. Early Onset of Floquet Harmonics (Grating Lobes) and Destructive Dips

A periodic metasurface of lattice period $p$ behaves like a diffraction grating once the unit cell becomes electrically too large. To prevent higher-order propagating Floquet harmonics (grating lobes) from stealing specular energy at incidence angle $\theta$, the lattice period must satisfy:

$$
p < \frac{\lambda_0}{1 + \sin\theta}
$$

At normal incidence, $p < \lambda_0$ is sufficient to suppress propagating grating lobes. At $\theta = 45^\circ$, the ceiling tightens to $p < 0.586\,\lambda_0$, and at $\theta = 60^\circ$ to $p < 0.536\,\lambda_0$. Worse still, even *before* a grating lobe becomes propagating, strong evanescent higher-order Floquet modes and substrate-guided surface waves begin coupling to the metallic patches—producing the classic mid-band "glitch" or absorption notch that destroys wideband cross-polarization conversion right around $14\text{–}18\text{ GHz}$ when unit cells are oversized.

:::metalab preset="salisbury-foam"

## Failure Modes vs. Single-Layer Remedies

| Oblique-Incidence Failure Mode | Underlying EM Mechanism | Typical Symptom in S-Parameters | Single-Layer Design Countermeasure |
| :--- | :--- | :--- | :--- |
| **Mid-band sharp notch** | Onset of first-order Floquet harmonics or surface-wave coupling | Sudden drop in PCR or absorption at the upper edge of the band | Miniaturize unit-cell periodicity to $p \le \lambda_{\min} / 3$ (ideally $\sim \lambda_{\min} / 4$) |
| **Upward resonance drift** | Drop in round-trip substrate phase $\phi_{\text{rt}}(\theta) = 2k_0 h\sqrt{\varepsilon_r - \sin^2\theta}$ | Entire operating band blue-shifts as $\theta$ increases | Use an electrically thin ($h < \lambda_0 / 10$) higher-$\varepsilon_r$ substrate instead of thick air/foam spacers |
| **TE / TM divergence** | Wave impedance split ($\eta_{\text{TE}} = \eta_0/\cos\theta$ vs. $\eta_{\text{TM}} = \eta_0\cos\theta$) | TE holds above $90\%$ while TM degrades (or vice versa) | Enforce $C_4$ rotational symmetry or symmetric supercell current cancellation |
| **Magnetic-loop drop-off** | Reduced tangential magnetic field coupling ($H_\parallel \propto \cos\theta$ for TE) | Lower-frequency magnetic resonance weakens sharply past $30^\circ$ | Fold current paths with concentric rings, stubs, or nested arrows to localize magnetic loops |

## Lessons from Our Published Single-Layer Metasurfaces

It is always tempting to fix angular instability by stacking two or three dielectric layers, adding lumped resistors, or drilling metallic vias. Those work, but they raise fabrication cost, alignment sensitivity, and thickness. In our group's research at UET Taxila and NUST, we have focused heavily on how far **single-layer, via-free PCB geometries** on standard FR-4 can be pushed:

1. **Nested Multi-Resonant Geometry for Wideband Polarization Conversion ([PLOS ONE, 2023](https://doi.org/10.1371/journal.pone.0280469)):** In our linear-to-linear cross-polarization converter, we used a compact single-layer **triple-arrow resonator** on a grounded FR-4 substrate. Rather than relying on a single large patch that excites early grating lobes, three tightly coupled resonances merged to deliver $>90\%$ polarization conversion ratio (PCR) across **$8.0\text{–}18.50\text{ GHz}$** ($80\%$ fractional bandwidth) while remaining **angularly stable up to $\theta = 45^\circ$**—validated experimentally on a fabricated prototype.
2. **Chiral Supercell Current Cancellation for Ku-Band Absorption ([Nature Scientific Reports, 2022](https://doi.org/10.1038/s41598-022-24691-8)):** Instead of relying solely on thick dissipative layers, arranging four adjacent multi-split-ring resonators in a symmetric chiral supercell on FR-4 induced **anti-parallel surface currents** whose scattered fields interfere destructively. The symmetry yielded polarization-independent absorption across dual Ku-band windows ($12.687\text{–}13.669\text{ GHz}$ with $983\text{ MHz}$ bandwidth, and $15.307\text{–}15.415\text{ GHz}$).
3. **$C_4$-Symmetric Concentric Rings with $90^\circ$ Stubs for Six-Band Absorption ([PLOS ONE, 2026](https://doi.org/10.1371/journal.pone.0353606)):** Most recently, we showed that a single-layer unit cell of concentric inner and outer rings loaded with four symmetrically placed stubs at $90^\circ$ intervals on a $2.4\text{ mm}$ FR-4 substrate achieves **six distinct absorption bands** above $90\%$ spanning **$2.28\text{ GHz}$ to $18.70\text{ GHz}$** (including a $930\text{ MHz}$ top band)—with zero multilayer stacking and zero lumped elements. Enforcing $C_4$ symmetry and confining lower-band magnetic resonances alongside higher-band electric and hybrid modes keeps the current distributions tightly localized inside a compact footprint.

## Four Practical Rules for Designing Angularly Stable Metasurfaces

Whether you are hand-tuning a unit cell in CST/HFSS or setting constraints for an AI inverse-design loop, four rules prevent 90% of oblique-incidence disappointments:

1. **Budget your unit-cell period from the highest frequency, not the center frequency.** Check $p / \lambda_{\min}$ at the upper edge of your band (for example, $18.5\text{ GHz}$, where $\lambda_{\min} \approx 16.2\text{ mm}$). If $p$ creeps past $0.45\,\lambda_{\min}$, oblique-angle Floquet glitches are almost guaranteed.
2. **Keep the resonator currents localized and symmetric.** For absorbers and polarization-insensitive surfaces, $C_4$ rotational symmetry or mirrored supercells equalize the $x$- and $y$-polarized responses and suppress cross-polarized leakage under oblique illumination. For anisotropic polarization converters, folding the resonant trace (split rings, nested arrows, meandered dipoles) shrinks $p$ without pushing the lowest resonance upward.
3. **Always sweep both TE and TM from $0^\circ$ to $45^\circ$ (or $60^\circ$) during initial topology screening.** Do not wait until the end of a parametric optimization to turn on oblique Floquet ports. A geometry that scores $99\%$ at $0^\circ$ and $55\%$ at $45^\circ$ is far worse than one that holds $92\%$ uniformly from $0^\circ$ to $45^\circ$.
4. **Mind the finite-array edge when you move to the VNA.** Full-wave Floquet boundary conditions assume an infinite periodic sheet. In an anechoic chamber at $\theta = 45^\circ$, the projected aperture of your fabricated PCB shrinks by $\cos 45^\circ \approx 0.707$. Make sure your prototype panel is wide enough (typically at least $8\text{–}10\,\lambda_0$ across the lowest frequency of interest, or properly gated in time domain) so specular spillover and edge diffraction do not masquerade as metasurface instability.

## Closing Thought

Normal-incidence optimization rewards fragile, oversized resonators that look impressive in a single curve. Oblique-incidence stability forces electromagnetic discipline: sub-wavelength periodicity, thoughtful dielectric refraction, localized multi-mode currents, and symmetry grounded in Maxwell's boundary conditions. And as physics-informed AI tools enter RF design workflows, encoding oblique-angle TE/TM Floquet sweeps directly into the training objective is one of the highest-leverage improvements any research group can make.

---

*Have you run into a stubborn oblique-incidence notch or TE/TM split in a metasurface, FSS, or RIS design? I'd love to hear which geometric or substrate fixes worked best for you—join the conversation on [LinkedIn](https://www.linkedin.com/in/dr-aamir-rashid).*
