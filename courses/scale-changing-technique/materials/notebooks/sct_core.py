"""
SC-02 Core Computational Electromagnetics & Scale-Changing Technique (SCT) Library
----------------------------------------------------------------------------------
Verified against Dr. Aamir Rashid's INP Toulouse / LAAS-CNRS PhD Thesis & MATLAB Archive.
Time-harmonic convention: exp(+j * omega * t) throughout.
"""
import numpy as np
from scipy.linalg import block_diag
from dataclasses import dataclass

# Legacy thesis/MATLAB constants (exact match to Y1Y2mpmp_cla_obq.m & calcZgmemm.m)
C0 = 3.0e8
MU0 = 4.0e-7 * np.pi
EPS0 = 1.0e-9 / (36.0 * np.pi)
ETA0 = np.sqrt(MU0 / EPS0)  # 120*pi = 376.99111843...


# ==============================================================================
# 1. SINGULARITY-FREE 1D ANALYTICAL INNER-PRODUCT PRIMITIVES
# ==============================================================================
def _E_int(alpha, L1):
    """Exact integral int_0^{L1} exp(j*alpha*t) dt = L1*exp(j*alpha*L1/2)*sinc(alpha*L1/(2*pi)).
    Completely free of 0/0 singularities for all alpha (including alpha = 0).
    """
    return L1 * np.exp(0.5j * alpha * L1) * np.sinc(alpha * L1 / (2.0 * np.pi))


def int_exp_cos(k0, k1, u0, L1):
    return 0.5 * np.exp(1j * k0 * u0) * (_E_int(k0 + k1, L1) + _E_int(k0 - k1, L1))


def int_exp_sin(k0, k1, u0, L1):
    return (-0.5j) * np.exp(1j * k0 * u0) * (_E_int(k0 + k1, L1) - _E_int(k0 - k1, L1))


def int_cc(k0, k1, u0, L1):
    return np.real(int_exp_cos(k0, k1, u0, L1))


def int_sc(k0, k1, u0, L1):
    return np.imag(int_exp_cos(k0, k1, u0, L1))


def int_cs(k0, k1, u0, L1):
    return np.real(int_exp_sin(k0, k1, u0, L1))


def int_ss(k0, k1, u0, L1):
    return np.imag(int_exp_sin(k0, k1, u0, L1))


# ==============================================================================
# 2. VIRTUAL WAVEGUIDE MODAL BASES & CUTOFF SORTING
# ==============================================================================
@dataclass
class ModeSet:
    bc: str
    a: float
    b: float
    types: np.ndarray
    m: np.ndarray
    n: np.ndarray
    kx: np.ndarray
    ky: np.ndarray
    kc: np.ndarray
    ax: np.ndarray
    ay: np.ndarray
    alpha: float = 0.0
    beta: float = 0.0


def build_modes(bc: str, n_modes: int, a: float, b: float,
                alpha: float = 0.0, beta: float = 0.0,
                phi_pol: float = 0.0) -> ModeSet:
    bc = bc.lower()
    m_list, n_list, t_list, kc_list = [], [], [], []

    if bc == 'meme':
        Mmax = int(np.ceil(np.sqrt(n_modes * a / b) + 8))
        Nmax = int(np.ceil(np.sqrt(n_modes * b / a) + 8))
        for mi in range(0, Mmax + 1):
            for ni in range(0, Nmax + 1):
                if mi == 0 and ni == 0:
                    continue
                kc = np.hypot(mi * np.pi / a, ni * np.pi / b)
                m_list.append(mi); n_list.append(ni); t_list.append('TE'); kc_list.append(kc)
                if mi >= 1 and ni >= 1:
                    m_list.append(mi); n_list.append(ni); t_list.append('TM'); kc_list.append(kc)
        order = np.argsort(kc_list, kind='mergesort')[:n_modes]
        m = np.array([m_list[i] for i in order], dtype=int)
        n = np.array([n_list[i] for i in order], dtype=int)
        types = np.array([t_list[i] for i in order])
        kx, ky = m * np.pi / a, n * np.pi / b
        kc = np.hypot(kx, ky)
        eps_mn = np.where((m == 0) | (n == 0), 2.0, 4.0)
        norm = np.sqrt(eps_mn / (a * b)) / kc
        ax = np.where(types == 'TE', -ky * norm, kx * norm)
        ay = np.where(types == 'TE',  kx * norm, ky * norm)
        return ModeSet(bc, a, b, types, m, n, kx, ky, kc, ax, ay)

    elif bc == 'mmmm':
        Mmax = int(np.ceil(np.sqrt(n_modes * a / b) + 8))
        Nmax = int(np.ceil(np.sqrt(n_modes * b / a) + 8))
        for mi in range(0, Mmax + 1):
            for ni in range(0, Nmax + 1):
                if mi == 0 and ni == 0:
                    continue
                kc = np.hypot(mi * np.pi / a, ni * np.pi / b)
                m_list.append(mi); n_list.append(ni); t_list.append('TM'); kc_list.append(kc)
                if mi >= 1 and ni >= 1:
                    m_list.append(mi); n_list.append(ni); t_list.append('TE'); kc_list.append(kc)
        order = np.argsort(kc_list, kind='mergesort')[:n_modes]
        m = np.array([m_list[i] for i in order], dtype=int)
        n = np.array([n_list[i] for i in order], dtype=int)
        types = np.array([t_list[i] for i in order])
        kx, ky = m * np.pi / a, n * np.pi / b
        kc = np.hypot(kx, ky)
        eps_mn = np.where((m == 0) | (n == 0), 2.0, 4.0)
        norm = np.sqrt(eps_mn / (a * b)) / kc
        ax = np.where(types == 'TE',  ky * norm,  kx * norm)
        ay = np.where(types == 'TE',  kx * norm, -ky * norm)
        return ModeSet(bc, a, b, types, m, n, kx, ky, kc, ax, ay)

    elif bc == 'memm':
        Mmax = int(np.ceil(np.sqrt(max(n_modes, 4) * a / b) + 8))
        Nmax = int(np.ceil(np.sqrt(max(n_modes, 4) * b / a) + 8))
        for mi in range(1, Mmax + 1):
            for ni in range(0, Nmax + 1):
                kc = np.hypot(mi * np.pi / a, ni * np.pi / b)
                m_list.append(mi); n_list.append(ni); t_list.append('TE'); kc_list.append(kc)
        for mi in range(0, Mmax + 1):
            for ni in range(1, Nmax + 1):
                kc = np.hypot(mi * np.pi / a, ni * np.pi / b)
                m_list.append(mi); n_list.append(ni); t_list.append('TM'); kc_list.append(kc)
        order = np.argsort(kc_list, kind='mergesort')[:max(n_modes - 1, 0)]
        m = np.array([0] + [m_list[i] for i in order], dtype=int)
        n = np.array([0] + [n_list[i] for i in order], dtype=int)
        types = np.array(['TEMy'] + [t_list[i] for i in order])
        kx, ky = m * np.pi / a, n * np.pi / b
        kc = np.hypot(kx, ky)
        ax = np.zeros(len(m), dtype=float)
        ay = np.zeros(len(m), dtype=float)
        ay[0] = 1.0 / np.sqrt(a * b)
        te_mask = types == 'TE'
        tm_mask = types == 'TM'
        if np.any(te_mask):
            eps_n = np.where(n[te_mask] == 0, 2.0, 4.0)
            norm = np.sqrt(eps_n / (a * b)) / kc[te_mask]
            ax[te_mask] = -ky[te_mask] * norm
            ay[te_mask] = -kx[te_mask] * norm
        if np.any(tm_mask):
            eps_m = np.where(m[tm_mask] == 0, 2.0, 4.0)
            norm = np.sqrt(eps_m / (a * b)) / kc[tm_mask]
            ax[tm_mask] = -kx[tm_mask] * norm
            ay[tm_mask] = +ky[tm_mask] * norm
        return ModeSet(bc, a, b, types, m, n, kx, ky, kc, ax, ay)

    elif bc == 'mpmp':
        n_ho = max(n_modes - 2, 0)
        Mmax = int(np.ceil(np.sqrt(max(n_ho, 4) * a / b) / 2.0 + 6))
        Nmax = int(np.ceil(np.sqrt(max(n_ho, 4) * b / a) / 2.0 + 6))
        for mi in range(-Mmax, Mmax + 1):
            for ni in range(-Nmax, Nmax + 1):
                if mi == 0 and ni == 0:
                    continue
                kxm = 2.0 * mi * np.pi / a - alpha
                kyn = 2.0 * ni * np.pi / b - beta
                kc = np.hypot(kxm, kyn)
                m_list.append(mi); n_list.append(ni); t_list.append('TE'); kc_list.append(kc)
                m_list.append(mi); n_list.append(ni); t_list.append('TM'); kc_list.append(kc)
        order = np.argsort(kc_list, kind='mergesort')[:n_ho]
        m = np.array([0, 0] + [m_list[i] for i in order], dtype=int)
        n = np.array([0, 0] + [n_list[i] for i in order], dtype=int)
        types = np.array(['TE00', 'TM00'] + [t_list[i] for i in order])
        kx = 2.0 * m * np.pi / a - alpha
        ky = 2.0 * n * np.pi / b - beta
        kc = np.hypot(kx, ky)
        ax = np.zeros(len(m), dtype=complex)
        ay = np.zeros(len(m), dtype=complex)
        inv_s = 1.0 / np.sqrt(a * b)
        ax[0] = -np.sin(phi_pol) * inv_s; ay[0] = np.cos(phi_pol) * inv_s
        ax[1] =  np.cos(phi_pol) * inv_s; ay[1] = np.sin(phi_pol) * inv_s
        te_mask = types == 'TE'
        tm_mask = types == 'TM'
        if np.any(te_mask):
            norm = 1j / (np.sqrt(a * b) * kc[te_mask])
            ax[te_mask] =  ky[te_mask] * norm
            ay[te_mask] = -kx[te_mask] * norm
        if np.any(tm_mask):
            norm = 1j / (np.sqrt(a * b) * kc[tm_mask])
            ax[tm_mask] =  kx[tm_mask] * norm
            ay[tm_mask] =  ky[tm_mask] * norm
        return ModeSet(bc, a, b, types, m, n, kx, ky, kc, ax, ay, alpha, beta)
    else:
        raise ValueError(f"Unknown BC: {bc}")


def eval_mode_fields(ms: ModeSet, X: np.ndarray, Y: np.ndarray):
    N = len(ms.m)
    Ex = np.zeros((N,) + X.shape, dtype=complex if ms.bc == 'mpmp' else float)
    Ey = np.zeros_like(Ex)
    for k in range(N):
        kx, ky, t = ms.kx[k], ms.ky[k], ms.types[k]
        if ms.bc == 'meme':
            Ex[k] = ms.ax[k] * np.cos(kx * X) * np.sin(ky * Y)
            Ey[k] = ms.ay[k] * np.sin(kx * X) * np.cos(ky * Y)
        elif ms.bc == 'mmmm':
            Ex[k] = ms.ax[k] * np.sin(kx * X) * np.cos(ky * Y)
            Ey[k] = ms.ay[k] * np.cos(kx * X) * np.sin(ky * Y)
        elif ms.bc == 'memm':
            if t == 'TEMy':
                Ey[k] = ms.ay[k]
            else:
                Ex[k] = ms.ax[k] * np.sin(kx * X) * np.sin(ky * Y)
                Ey[k] = ms.ay[k] * np.cos(kx * X) * np.cos(ky * Y)
        elif ms.bc == 'mpmp':
            phase = np.exp(-1j * (kx * X + ky * Y))
            Ex[k] = ms.ax[k] * phase
            Ey[k] = ms.ay[k] * phase
    return Ex, Ey


def modal_admittances(ms: ModeSet, f: float, epsr: complex = 1.0):
    w = 2.0 * np.pi * f
    k0 = w / C0
    gamma = np.sqrt((ms.kc**2 - k0**2 * epsr).astype(complex))
    flip = (np.real(gamma) < 0) | ((np.abs(np.real(gamma)) < 1e-14) & (np.imag(gamma) < 0))
    gamma = np.where(flip, -gamma, gamma)
    gamma_safe = np.where(np.abs(gamma) < 1e-12, 1e-12 + 0j, gamma)

    Y = np.zeros(len(ms.m), dtype=complex)
    te_like = (ms.types == 'TE') | (ms.types == 'TE00')
    tm_like = (ms.types == 'TM') | (ms.types == 'TM00')
    tem_like = ms.types == 'TEMy'
    Y[te_like] = gamma_safe[te_like] / (1j * w * MU0)
    Y[tm_like] = (1j * w * EPS0 * epsr) / gamma_safe[tm_like]
    Y[tem_like] = np.sqrt(EPS0 * epsr / MU0)
    return Y, gamma_safe


def grounded_multilayer_admittance(ms: ModeSet, f: float, layers):
    Y_in = None
    for idx, (epsr, h) in enumerate(layers):
        Y0, gam = modal_admittances(ms, f, epsr)
        gh = gam * h
        if idx == 0:
            th = np.tanh(np.where(np.real(gh) > 35.0, 35.0 + 0j, gh))
            th_safe = np.where(np.abs(th) < 1e-14, 1e-14 + 0j, th)
            coth_gh = np.where(np.real(gh) > 35.0, 1.0 + 0j, 1.0 / th_safe)
            Y_in = Y0 * coth_gh
        else:
            th = np.tanh(np.where(np.real(gh) > 35.0, 35.0 + 0j, gh))
            Y_in = Y0 * (Y_in + Y0 * th) / (Y0 + Y_in * th)
    return Y_in


def inner_product_matrix(parent: ModeSet, child: ModeSet, x0: float, y0: float) -> np.ndarray:
    a1, b1 = child.a, child.b
    kx0, ky0 = parent.kx[:, None], parent.ky[:, None]
    kx1, ky1 = child.kx[None, :], child.ky[None, :]

    def pair_1d(p_type, c_type, k0, k1, u0, L1):
        if p_type == 'exp+':
            return int_exp_cos(k0, k1, u0, L1) if c_type == 'cos' else int_exp_sin(k0, k1, u0, L1)
        elif p_type == 'cos':
            return int_cc(k0, k1, u0, L1) if c_type == 'cos' else int_cs(k0, k1, u0, L1)
        else:
            return int_sc(k0, k1, u0, L1) if c_type == 'cos' else int_ss(k0, k1, u0, L1)

    shape_map = {
        'meme': (('cos', 'sin'), ('sin', 'cos')),
        'mmmm': (('sin', 'cos'), ('cos', 'sin')),
        'memm': (('sin', 'sin'), ('cos', 'cos')),
        'mpmp': (('exp+', 'exp+'), ('exp+', 'exp+')),
    }
    (px_ex, py_ex), (px_ey, py_ey) = shape_map[parent.bc]
    (cx_ex, cy_ex), (cx_ey, cy_ey) = shape_map[child.bc]

    return (np.conj(parent.ax)[:, None] * child.ax[None, :] * pair_1d(px_ex, cx_ex, kx0, kx1, x0, a1) * pair_1d(py_ex, cy_ex, ky0, ky1, y0, b1)
          + np.conj(parent.ay)[:, None] * child.ay[None, :] * pair_1d(px_ey, cx_ey, kx0, kx1, x0, a1) * pair_1d(py_ey, cy_ey, ky0, ky1, y0, b1))


def audit_passivity_reciprocity(Z_or_Y: np.ndarray, name: str = "Matrix", tol: float = 1e-7):
    rec_err = np.linalg.norm(Z_or_Y - Z_or_Y.T) / max(np.linalg.norm(Z_or_Y), 1e-15)
    H_part = 0.5 * (Z_or_Y + Z_or_Y.conj().T)
    min_eig = float(np.min(np.linalg.eigvalsh(H_part)))
    return {"name": name, "reciprocity_rel_err": float(rec_err),
            "min_hermitian_eig": min_eig, "passive": min_eig >= -tol}


def solve_slotted_patch_cell(f, a0, b0, a1, b1, a2, b2,
                             layers, nMbY=1200, nMa=200, nMaY=500, nMf=30,
                             theta_deg=0.0, phi_deg=0.0):
    k0 = 2.0 * np.pi * f / C0
    th, ph = np.deg2rad(theta_deg), np.deg2rad(phi_deg)
    alpha, beta = k0 * np.sin(th) * np.cos(ph), k0 * np.sin(th) * np.sin(ph)

    ms_cell = build_modes('mpmp', nMbY, a0, b0, alpha=alpha, beta=beta, phi_pol=ph)
    ms_patch = build_modes('mmmm', nMa + nMaY, a1, b1)
    ms_slot = build_modes('memm', nMf, a2, b2)

    xS, yS = 0.5 * (a1 - a2), 0.5 * (b1 - b2)
    F_ps = inner_product_matrix(ms_patch, ms_slot, xS, yS)
    F1a, F1p = F_ps[:nMa, :], F_ps[nMa:, :]

    Y_patch_air, _ = modal_admittances(ms_patch, f, 1.0)
    Y_patch_sub = grounded_multilayer_admittance(ms_patch, f, layers)
    Y_patch_tot = Y_patch_air + Y_patch_sub

    M_slot = F1p.conj().T @ (Y_patch_tot[nMa:, None] * F1p)
    Z_ant = F1a @ np.linalg.solve(M_slot, F1a.conj().T)

    x0, y0 = 0.5 * (a0 - a1), 0.5 * (b0 - b1)
    ms_patch_act = ModeSet(
        ms_patch.bc, ms_patch.a, ms_patch.b,
        ms_patch.types[:nMa], ms_patch.m[:nMa], ms_patch.n[:nMa],
        ms_patch.kx[:nMa], ms_patch.ky[:nMa], ms_patch.kc[:nMa],
        ms_patch.ax[:nMa], ms_patch.ay[:nMa]
    )
    F_cp = inner_product_matrix(ms_cell, ms_patch_act, x0, y0)
    F0, F_ho = F_cp[:2, :].conj().T, F_cp[2:, :].conj().T

    Y_cell_air, _ = modal_admittances(ms_cell, f, 1.0)
    Y_cell_sub = grounded_multilayer_admittance(ms_cell, f, layers)
    YM0_sub = np.diag(Y_cell_sub[:2])
    Z_ho = 1.0 / (Y_cell_air[2:] + Y_cell_sub[2:])

    Z_core = Z_ant + F_ho @ (Z_ho[:, None] * F_ho.conj().T)
    Y_in = YM0_sub + F0.conj().T @ np.linalg.solve(Z_core, F0)

    Z0_inc = np.diag(1.0 / Y_cell_air[:2])
    I2 = np.eye(2, dtype=complex)
    S = (I2 - Y_in @ Z0_inc) @ np.linalg.inv(I2 + Y_in @ Z0_inc)
    return S, Y_in, Z_ant


def network_multipole_2d(f, n_act_parent, n_pass_parent, n_act_children, B, child_dims, child_pos,
                         epsr=1.0, child_bc='memm', two_sided=False):
    Bx, By = B
    ms_parent = build_modes('memm', n_act_parent + n_pass_parent, Bx, By)
    Y_all, _ = modal_admittances(ms_parent, f, epsr)
    Z_pass = 1.0 / ((2.0 if two_sided else 1.0) * Y_all[n_act_parent:])

    F_act_list, F_pass_list = [], []
    for n_c, (ax, ay), (px, py) in zip(n_act_children, child_dims, child_pos):
        ms_c = build_modes(child_bc, n_c, ax, ay)
        P = inner_product_matrix(ms_parent, ms_c, px, py)
        F_act_list.append(P[:n_act_parent, :])
        F_pass_list.append(P[n_act_parent:, :])

    F_act_cat = np.hstack(F_act_list)
    F_pass_cat = np.hstack(F_pass_list)
    M12 = -F_act_cat
    M22 = F_pass_cat.conj().T @ (Z_pass[:, None] * F_pass_cat)
    return M12, M22


def cascade_mzn(M12, M22, Z_children_blocks):
    """Cascade SCN (M12, M22 in Ohms) with child IMPEDANCE blocks Z_children -> returns parent ADMITTANCE Y_s."""
    Zsn = block_diag(*Z_children_blocks) if len(Z_children_blocks) > 1 else Z_children_blocks[0]
    return M12 @ np.linalg.solve(Zsn + M22, M12.conj().T)


def cascade_myn(M12, M22, Y_children_blocks):
    """Cascade SCN (M12, M22 in Ohms) with child ADMITTANCE blocks Y_children -> returns parent ADMITTANCE Y_s."""
    Z_blocks = [np.linalg.inv(Y) for Y in Y_children_blocks]
    return cascade_mzn(M12, M22, Z_blocks)


def memm_mode_fourier_transform(ms: ModeSet, kx_grid: np.ndarray, ky_grid: np.ndarray):
    a, b = ms.a, ms.b
    N = len(ms.m)
    Jx = np.zeros((N,) + kx_grid.shape, dtype=complex)
    Jy = np.zeros_like(Jx)
    for idx in range(N):
        if ms.types[idx] == 'TEMy':
            Jy[idx] = ms.ay[idx] * _E_int(-kx_grid, a) * _E_int(-ky_grid, b)
        else:
            km, kn = ms.kx[idx], ms.ky[idx]
            sin_kx = (-0.5j) * (_E_int(km - kx_grid, a) - _E_int(-km - kx_grid, a))
            cos_kx = 0.5 * (_E_int(km - kx_grid, a) + _E_int(-km - kx_grid, a))
            sin_ky = (-0.5j) * (_E_int(kn - ky_grid, b) - _E_int(-kn - ky_grid, b))
            cos_ky = 0.5 * (_E_int(kn - ky_grid, b) + _E_int(-kn - ky_grid, b))
            if ms.ax[idx] != 0.0:
                Jx[idx] = ms.ax[idx] * sin_kx * sin_ky
            if ms.ay[idx] != 0.0:
                Jy[idx] = ms.ay[idx] * cos_kx * cos_ky
    return Jx, Jy


def calc_zg_memm_polar(n_act: int, B, f: float, n_r: int = 240, n_phi: int = 120, r_max_factor: float = 8.0):
    a, b = B
    w = 2.0 * np.pi * f
    k0 = w / C0
    ms = build_modes('memm', n_act, a, b)

    dr = r_max_factor * k0 / n_r
    dphi = 2.0 * np.pi / n_phi
    r_1d = (np.arange(n_r) + 0.5) * dr
    phi_1d = np.linspace(0.0, 2.0 * np.pi, n_phi, endpoint=False)
    R, PHI = np.meshgrid(r_1d, phi_1d, indexing='ij')
    KX, KY = R * np.cos(PHI), R * np.sin(PHI)

    sing = np.abs(R - k0) <= 1e-5 * k0
    kz = np.where(R <= k0, np.sqrt(np.maximum(k0**2 - R**2, 0.0)), -1j * np.sqrt(np.maximum(R**2 - k0**2, 0.0)))
    green = np.where(sing, 0.0 + 0j, (1.0 / (2.0 * w * EPS0)) / np.where(sing, 1.0, kz))
    wt = (1.0 / (4.0 * np.pi**2)) * green * R * dr * dphi

    Jx, Jy = memm_mode_fourier_transform(ms, KX, KY)
    M = n_r * n_phi
    Jxf, Jyf, wf, kxf, kyf = Jx.reshape(n_act, M), Jy.reshape(n_act, M), wt.reshape(M), KX.reshape(M), KY.reshape(M)

    Zg = (Jxf.conj() * (wf * (k0**2 - kxf**2))) @ Jxf.T \
       + (Jxf.conj() * (wf * (-kxf * kyf))) @ Jyf.T \
       + (Jyf.conj() * (wf * (-kxf * kyf))) @ Jxf.T \
       + (Jyf.conj() * (wf * (k0**2 - kyf**2))) @ Jyf.T
    return Zg, ms


def pyramidal_horn_vinc(ms: ModeSet, f: float, d_z: float = 0.660, y_offset: float = 0.0,
                        alpha_tilt_deg: float = 0.0, a_h: float = 0.075, b_h: float = 0.055,
                        n_quad: int = 32):
    """Compute modal excitation vector [V_inc] for a pyramidal horn aperture (Thesis Appendix B).
    TE10 aperture field in horn frame; array lies in z=0 over [0, a] x [0, b], centered at (a/2, b/2).
    Horn phase center sits at (a/2, b/2 + y_offset, d_z), tilted by alpha_tilt_deg toward array center.
    """
    k0 = 2.0 * np.pi * f / C0
    a, b = ms.a, ms.b
    xi, wi = np.polynomial.legendre.leggauss(n_quad)
    xg = 0.5 * a * (xi + 1.0); wx = 0.5 * a * wi
    yg = 0.5 * b * (xi + 1.0); wy = 0.5 * b * wi
    X, Y = np.meshgrid(xg, yg, indexing='ij')
    W = np.outer(wx, wy)

    # Coordinates relative to horn phase center, rotated by alpha_tilt in y-z plane
    al = np.deg2rad(alpha_tilt_deg)
    dx = X - 0.5 * a
    dy = Y - (0.5 * b + y_offset)
    dz = -d_z  # vector from horn to array plane
    # Rotate into horn frame where +z_h points along horn boresight toward array center
    x_h = dx
    y_h = dy * np.cos(al) + (-dz) * np.sin(al)
    z_h = -dy * np.sin(al) + (-dz) * np.cos(al)

    r_h = np.sqrt(x_h**2 + y_h**2 + z_h**2)
    th_h = np.arccos(np.clip(z_h / r_h, -1.0, 1.0))
    ph_h = np.arctan2(y_h, x_h)

    # Balanis Ch. 12 TE10 rectangular aperture far-field (E_y polarized along b_h)
    u = 0.5 * k0 * a_h * np.sin(th_h) * np.cos(ph_h)
    v = 0.5 * k0 * b_h * np.sin(th_h) * np.sin(ph_h)
    # cos(u) / (1 - (2u/pi)^2) with analytical limit pi/4 at 2u/pi = +-1
    denom = 1.0 - (2.0 * u / np.pi)**2
    f_hplane = np.where(np.abs(denom) < 1e-8, np.pi / 4.0, np.cos(u) / np.where(np.abs(denom) < 1e-8, 1.0, denom))
    f_eplane = np.sinc(v / np.pi)
    pattern = (1.0 + np.cos(th_h)) * 0.5 * f_hplane * f_eplane
    # Tangential E_y on array plane (normalized to unit peak magnitude at boresight)
    Ey_inc = (d_z / r_h) * pattern * np.exp(-1j * k0 * (r_h - d_z)) * np.cos(al)
    Ex_inc = np.zeros_like(Ey_inc)

    Ex_m, Ey_m = eval_mode_fields(ms, X, Y)
    V_inc = np.einsum('ij,mij,ij->m', W, Ex_m.conj(), Ex_inc) + np.einsum('ij,mij,ij->m', W, Ey_m.conj(), Ey_inc)
    return V_inc, X, Y, Ey_inc
