/* ==========================================================================
   Dr. Aamir Rashid — Academic Website Data & Interactive Behavior
   ========================================================================== */

const PUBLICATIONS = [
  // 19 Peer-Reviewed Journal Articles (ISI / HEC Recognized)
  {
    type: "journal", year: 2026, topic: "metasurfaces", first: false,
    title: "Single-layer six-band metasurface absorber for microwave applications",
    authors: "H. Abutarboush, S. W. Zarin, A. Rashid, Q. Awais, F. A. Tahir",
    venue: "PLOS ONE, 21(8), e0353606 (Published Aug 10, 2026)",
    badge: "HEC W-Category · IF 2.8",
    doi: "https://doi.org/10.1371/journal.pone.0353606"
  },
  {
    type: "journal", year: 2024, topic: "embedded", first: false,
    title: "Lyapunov-based fractional-order PID controller design for coupled nonlinear system",
    authors: "Co-authored with Dr. Aamir Rashid",
    venue: "Transactions of the Institute of Measurement and Control",
    badge: "HEC X-Category",
    doi: "https://doi.org/10.1177/01423312241262067"
  },
  {
    type: "journal", year: 2024, topic: "metasurfaces", first: true,
    title: "Comment on Lu et al. Ultrathin Terahertz Dual-Band Perfect Metamaterial Absorber Using Asymmetric Double-Split Rings Resonator",
    authors: "A. Rashid et al.",
    venue: "Symmetry, 16(4), 445",
    badge: "HEC W-Category · ISI IF",
    doi: "https://doi.org/10.3390/sym16040445"
  },
  {
    type: "journal", year: 2023, topic: "embedded", first: false,
    title: "Real time vision-based implementation of plant disease identification system on FPGA",
    authors: "Co-authored with A. Rashid",
    venue: "Mehran University Research Journal of Engineering & Technology",
    badge: "HEC X-Category",
    doi: "https://doi.org/10.22581/muet1982.2302.03"
  },
  {
    type: "journal", year: 2023, topic: "metasurfaces", first: true,
    title: "A single-layer, wideband and angularly stable metasurface based polarization converter for linear-to-linear cross-polarization conversion",
    authors: "A. Rashid et al.",
    venue: "PLOS ONE",
    badge: "HEC W-Category · ISI IF",
    doi: "https://doi.org/10.1371/journal.pone.0280469"
  },
  {
    type: "journal", year: 2023, topic: "antennas", first: false,
    title: "A Semi-Octagonal 40-Bit High Capacity Chipless RFID Tag for Future Product Identification",
    authors: "Co-authored with A. Rashid",
    venue: "Electronics, 12(2), 349",
    badge: "HEC W-Category · ISI IF",
    doi: "https://doi.org/10.3390/electronics12020349"
  },
  {
    type: "journal", year: 2022, topic: "metasurfaces", first: false,
    title: "Anti-reflecting metasurface for broadband polarization independent absorption at Ku band frequencies",
    authors: "M. Amin, A. Rashid, O. Siddiqui et al.",
    venue: "Nature Scientific Reports, 12, 20073",
    badge: "HEC W-Category · IF 4.99",
    doi: "https://doi.org/10.1038/s41598-022-24691-8"
  },
  {
    type: "journal", year: 2022, topic: "antennas", first: false,
    title: "A Compact Low-Profile Antenna for Millimeter-Wave 5G Mobile Phones",
    authors: "H. Ullah, H. F. Abutarboush, A. Rashid, F. A. Tahir",
    venue: "Electronics, 11(19), 3256",
    badge: "HEC W-Category · IF 2.69",
    doi: "https://doi.org/10.3390/electronics11193256"
  },
  {
    type: "journal", year: 2021, topic: "embedded", first: false,
    title: "A novel embedded system design for the detection and classification of cardiac disorders",
    authors: "U. Riaz, S. Aziz, M. Umar Khan, S. Zaidi, M. Ukasha, A. Rashid",
    venue: "Computational Intelligence, 37(4), 1844–1864",
    badge: "HEC X-Category · IF 2.33",
    doi: "https://doi.org/10.1111/coin.12469"
  },
  {
    type: "journal", year: 2021, topic: "embedded", first: false,
    title: "An area efficient and high throughput implementation of layered min-sum iterative construction a posteriori probability LDPC decoder",
    authors: "H. Raza, S. A. A. Zaidi, A. Rashid, S. Haider",
    venue: "PLOS ONE, 16(3), e0249269",
    badge: "HEC W-Category · IF 2.74",
    doi: "https://doi.org/10.1371/journal.pone.0249269"
  },
  {
    type: "journal", year: 2021, topic: "embedded", first: false,
    title: "Uniform patterns based area-efficient and accurate stochastic computing finite impulse response filter",
    authors: "M. Ijaz, S. A. A. Zaidi, A. Rashid",
    venue: "PLOS ONE, 16(1), e0245943",
    badge: "HEC W-Category · IF 2.74",
    doi: "https://doi.org/10.1371/journal.pone.0245943"
  },
  {
    type: "journal", year: 2021, topic: "metasurfaces", first: false,
    title: "Comment on 'An ultrathin and broadband radar absorber using metamaterials'",
    authors: "M. F. Zafar, U. Masud, A. Rashid, M. Murtaza, T. Ullah",
    venue: "Waves in Random and Complex Media",
    badge: "HEC W-Category · IF 3.33",
    doi: "https://doi.org/10.1080/17455030.2020.1869350"
  },
  {
    type: "journal", year: 2021, topic: "metasurfaces", first: false,
    title: "Angularly stable and broadband chiral metamaterial based design for asymmetric transmission of linearly polarized waves",
    authors: "T. Ullah, A. Rashid",
    venue: "Microwave and Optical Technology Letters, 63, 226–234",
    badge: "HEC X-Category · IF 0.96",
    doi: "https://doi.org/10.1002/mop.32564"
  },
  {
    type: "journal", year: 2020, topic: "metasurfaces", first: false,
    title: "A highly efficient low-cost reflective anisotropic metasurface for linear to linearly cross- and circular-polarization conversion",
    authors: "M. Murtaza, A. Rashid, F. A. Tahir",
    venue: "Microwave and Optical Technology Letters",
    badge: "HEC X-Category · IF 0.96",
    doi: "https://doi.org/10.1002/mop.32748"
  },
  {
    type: "journal", year: 2020, topic: "antennas", first: false,
    title: "Co-planar-waveguide fed Circularly Polarized Antenna for Wireless WLAN/LTE Applications",
    authors: "S. Arshad, F. A. Tahir, A. Rashid, M. M. S. Missen, J. A. Flint",
    venue: "Electromagnetics, 40(5), 354–363 (Taylor & Francis)",
    badge: "HEC W-Category · IF 0.55",
    doi: "https://doi.org/10.1080/02726343.2020.1780379"
  },
  {
    type: "journal", year: 2020, topic: "antennas", first: false,
    title: "A novel compact folded zeroth-order resonant antenna for Internet of Things USB dongle applications",
    authors: "H. T. Chattha, F. A. Tahir, Z. B. Khalid, A. Rashid",
    venue: "Electromagnetics, 40(4), 244–253 (Taylor & Francis)",
    badge: "HEC W-Category · IF 0.55",
    doi: "https://doi.org/10.1080/02726343.2020.1750676"
  },
  {
    type: "journal", year: 2019, topic: "embedded", first: false,
    title: "An adaptive sliding mode actuator fault tolerant control scheme for octorotor system",
    authors: "F. Ejaz, M. T. Hamayun, S. Hussain, S. Ijaz, S. Yang, N. Shehzad, A. Rashid",
    venue: "International Journal of Advanced Robotic Systems, 16(2)",
    badge: "HEC W-Category · IF 1.65",
    doi: "https://doi.org/10.1177/1729881419832435"
  },
  {
    type: "journal", year: 2018, topic: "embedded", first: false,
    title: "An online temperature-aware scheduling technique to avoid thermal emergencies in multiprocessor systems",
    authors: "Q. Bashir, M. N. Shehzad, M. N. Awais, S. Baig, M. G. Dogar, A. Rashid",
    venue: "Computers & Electrical Engineering, 70, 83–98 (Elsevier)",
    badge: "HEC W-Category · IF 2.66",
    doi: "https://doi.org/10.1016/j.compeleceng.2018.06.002"
  },
  {
    type: "journal", year: 2011, topic: "cem", first: false,
    title: "Parallelization of the Scale Changing Technique in Grid Computing environment for the Electromagnetic Simulation of Multi-scale Structures",
    authors: "F. Khalil, C. Barrios-Hernandez, A. Rashid, H. Aubert et al.",
    venue: "Wiley International Journal of Numerical Modeling: Electronic Networks, Devices and Fields, 24(1), 58–77",
    badge: "HEC W-Category · IF 0.50",
    doi: "https://doi.org/10.1002/jnm.760"
  },

  // 12 International Conference Papers (with Proceedings)
  {
    type: "conference", year: 2021, topic: "metasurfaces", first: false,
    title: "A Multi-band Polarization Insensitive Metasurface Based Microwave Absorber Using Square and Circular Loop with Lumped Elements",
    authors: "B. Sitara, A. Rashid, F. A. Tahir",
    venue: "IEEE 1st International Conference on Microwave, Antennas & Circuits (ICMAC), pp. 1–4",
    badge: "IEEE Conference",
    doi: "https://doi.org/10.1109/ICMAC54080.2021.9678249"
  },
  {
    type: "conference", year: 2021, topic: "antennas", first: false,
    title: "A Millimeter-wave Broadband Magneto-electric Dipole Antenna Using Complementary Back Reflectors and Air-gaps",
    authors: "S. Tanveer, A. Rashid, M. Ur-Rehman",
    venue: "IEEE 1st International Conference on Microwave, Antennas & Circuits (ICMAC), pp. 1–4",
    badge: "IEEE Conference",
    doi: "https://doi.org/10.1109/ICMAC54080.2021.9678296"
  },
  {
    type: "conference", year: 2019, topic: "metasurfaces", first: false,
    title: "An Angularly Stable Broadband Cross-Polarization Conversion Metasurface",
    authors: "M. Murtaza, A. Rashid et al.",
    venue: "IEEE European Conference on Antennas and Propagation (EuCAP 2019), Krakow, Poland",
    badge: "IEEE EuCAP"
  },
  {
    type: "conference", year: 2017, topic: "antennas", first: false,
    title: "A compact dual-band circularly polarized asymmetric patch antenna for WLAN applications",
    authors: "S. Arshad, A. Ahmad, Z. Sheikh, A. Rashid, F. A. Tahir",
    venue: "IEEE Asia-Pacific Microwave Conference (APMC), Kuala Lumpur, Malaysia, pp. 952–955",
    badge: "IEEE APMC"
  },
  {
    type: "conference", year: 2014, topic: "cem", first: true,
    title: "Modelling Electromagnetic Scattering from Large Non-Uniform Planar Arrays",
    authors: "A. Rashid, F. A. Tahir",
    venue: "IEEE International Symposium on Antennas and Propagation & USNC-URSI Radio Science Meeting, Memphis, USA",
    badge: "IEEE AP-S"
  },
  {
    type: "conference", year: 2014, topic: "antennas", first: false,
    title: "Design of a Single Layer Reflectarray Unit Cells Based on Hexagonal Ring for Wideband Operation",
    authors: "M. K. Arshad, F. A. Tahir, A. Rashid",
    venue: "IEEE International Symposium on Antennas and Propagation & USNC-URSI Radio Science Meeting, Memphis, USA",
    badge: "IEEE AP-S"
  },
  {
    type: "conference", year: 2010, topic: "cem", first: false,
    title: "Full Wave Analysis of Planar Structures using Scale Changing Technique under Feed Horn Excitation",
    authors: "F. A. Tahir, A. Rashid, E. B. Tchikaya, H. Aubert",
    venue: "IEEE Loughborough Antennas and Propagation Conference (LAPC), UK, pp. 445–448",
    badge: "IEEE LAPC"
  },
  {
    type: "conference", year: 2010, topic: "cem", first: false,
    title: "Full Wave Analysis of Large Non-Uniform Metallic Grid FSS Under Oblique Incidence Using Scale Changing Technique",
    authors: "E. B. Tchikaya, A. Rashid, F. Khalil, H. Aubert, M. Romier, N. Fonseca",
    venue: "IEEE Asia-Pacific Microwave Conference (APMC), Yokohama, Japan",
    badge: "IEEE APMC"
  },
  {
    type: "conference", year: 2009, topic: "cem", first: false,
    title: "Multi-scale Approach for the Electromagnetic modeling of metallic FSS Grids of Finite Thickness with Non-uniform Cells",
    authors: "E. B. Tchikaya, A. Rashid, F. Khalil, H. Aubert, H. Legay, N. Fonseca",
    venue: "IEEE Asia-Pacific Microwave Conference (APMC), Singapore",
    badge: "IEEE APMC"
  },
  {
    type: "conference", year: 2009, topic: "cem", first: true,
    title: "Modeling of finite and non-uniform patch arrays using scale-changing technique",
    authors: "A. Rashid, H. Aubert, H. Legay",
    venue: "IEEE Antennas and Propagation Society International Symposium (AP-S), Charleston, USA",
    badge: "IEEE AP-S"
  },
  {
    type: "conference", year: 2009, topic: "cem", first: false,
    title: "Application of Scale Changing Technique - Grid Computing to the Electromagnetic Simulation of Reflectarrays",
    authors: "F. Khalil, A. Rashid, H. Aubert, F. Coccetti, R. Plana, C. Barrios-Hernandez",
    venue: "IEEE Antennas and Propagation Society International Symposium (AP-S), Charleston, USA",
    badge: "IEEE AP-S"
  },
  {
    type: "conference", year: 2008, topic: "cem", first: true,
    title: "Modeling of Infinite Passive Planar Structures using Scale-Changing Technique",
    authors: "A. Rashid, H. Aubert, N. Raveu, H. Legay",
    venue: "IEEE Antennas and Propagation Society International Symposium (AP-S), San Diego, USA",
    badge: "IEEE AP-S"
  },

  // 6 International Symposia (without proceedings)
  {
    type: "symposium", year: 2013, topic: "cem", first: true,
    title: "Computation of the Scattering Patterns of Microstrip Arrays Using Scale-changing Technique",
    authors: "A. Rashid",
    venue: "Progress in Electromagnetics Research Symposium (PIERS 2013), Stockholm, Sweden",
    badge: "PIERS Symposium"
  },
  {
    type: "symposium", year: 2010, topic: "cem", first: true,
    title: "Modeling of Electromagnetic Coupling in Finite Arrays Using Scale-changing Technique",
    authors: "A. Rashid, H. Aubert",
    venue: "Progress in Electromagnetics Research Symposium (PIERS 2010), Cambridge, MA, USA",
    badge: "PIERS Symposium"
  },
  {
    type: "symposium", year: 2010, topic: "cem", first: false,
    title: "Electromagnetic Modeling of Finite Metallic Grid FSS Structures using Scale Changing Technique",
    authors: "E. B. Tchikaya, A. Rashid, H. Aubert, H. Legay, N. Fonseca",
    venue: "Progress in Electromagnetics Research Symposium (PIERS 2010), Xi'an, China",
    badge: "PIERS Symposium"
  },
  {
    type: "symposium", year: 2009, topic: "cem", first: true,
    title: "Scale-Changing Technique for the numerical modeling of large finite non-uniform array structures",
    authors: "A. Rashid, H. Aubert, H. Legay",
    venue: "Progress in Electromagnetics Research Symposium (PIERS 2009), Moscow, Russia",
    badge: "PIERS Symposium"
  },
  {
    type: "symposium", year: 2009, topic: "cem", first: true,
    title: "Modélisation Electromagnétique d'un Réseau Fini et Non-Uniforme par la Technique par Changements d'Echelle",
    authors: "A. Rashid, H. Aubert, H. Legay",
    venue: "Journées Nationales Microondes (JNM 2009), Grenoble, France",
    badge: "French National Symposium"
  },
  {
    type: "symposium", year: 2009, topic: "cem", first: true,
    title: "Electromagnetic Modeling of Large Finite and Non-Uniform Arrays using Scale-Changing Technique",
    authors: "A. Rashid",
    venue: "École Doctorale GEET Day, Toulouse, France",
    badge: "Doctoral Symposium"
  }
];

const COURSES = {
  ug: [
    { name: "Electromagnetic Field Theory", inst: "UET Taxila & LUMS" },
    { name: "Probability & Random Variables", inst: "UET Taxila" },
    { name: "Digital Signal Processing (DSP)", inst: "UET Taxila" },
    { name: "Linear Circuit Analysis", inst: "UET Taxila" },
    { name: "Electrical Network Analysis", inst: "UET Taxila" },
    { name: "Solid-State Electronics", inst: "UET Taxila" },
    { name: "Electromechanical Systems", inst: "LUMS, Lahore" },
    { name: "Telecommunication Systems", inst: "University of Sargodha" },
    { name: "Applications of ICT", inst: "UET Taxila" }
  ],
  electives: [
    { name: "RF Electronics (EN-415) — Newly Introduced", inst: "UET Taxila (ENCD)" },
    { name: "Introduction to Neural Networks — Newly Introduced", inst: "UET Taxila (ENCD)" },
    { name: "Antenna Theory & Design", inst: "LUMS & UET Taxila" }
  ],
  pg: [
    { name: "Advanced Electromagnetic Field Theory", inst: "MSc / PhD · UET Taxila" },
    { name: "Special Topics in Electronics (Metamaterials & RF)", inst: "MSc · UET Taxila" },
    { name: "Random Processes", inst: "Postgraduate · UET Taxila" },
    { name: "Advanced Engineering Mathematics", inst: "Postgraduate · UET Taxila" }
  ]
};

document.addEventListener("DOMContentLoaded", () => {
  // State
  let activeType = "all";
  let activeTopic = "all";
  let searchQuery = "";
  let activeCourseTab = "ug";

  const pubListEl = document.getElementById("pub-list");
  const pubCountEl = document.getElementById("pub-count");
  const pubSearchEl = document.getElementById("pub-search");
  const courseListEl = document.getElementById("course-list");
  const toastEl = document.getElementById("toast");

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("visible");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toastEl.classList.remove("visible"), 2400);
  }

  function renderPublications() {
    const q = searchQuery.trim().toLowerCase();
    const filtered = PUBLICATIONS.filter(p => {
      if (activeType !== "all" && p.type !== activeType) return false;
      if (activeTopic === "first") {
        if (!p.first) return false;
      } else if (activeTopic !== "all" && p.topic !== activeTopic) {
        return false;
      }
      if (q) {
        const hay = `${p.title} ${p.authors} ${p.venue} ${p.year} ${p.badge}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    pubCountEl.textContent = `Showing ${filtered.length} of ${PUBLICATIONS.length} works`;

    if (!filtered.length) {
      pubListEl.innerHTML = `<p style="color:var(--ink-muted);padding:1.5rem 0;font-size:0.92rem;">No publications match the current filter. Try clearing your search or selecting "All Topics".</p>`;
      return;
    }

    pubListEl.innerHTML = filtered.map((p, idx) => `
      <article class="pub-item">
        <div class="pub-year">${p.year}</div>
        <div>
          <h3 class="pub-title">${p.title}</h3>
          <p class="pub-authors">${p.authors}</p>
          <p class="pub-venue">${p.venue}</p>
          <div class="pub-meta">
            <span class="badge ${p.type === "journal" ? "badge-journal" : ""}">${p.badge}</span>
            ${p.first ? `<span class="badge badge-first">First / Corresponding Author</span>` : ""}
            ${p.doi ? `<a class="pub-link" href="${p.doi}" target="_blank" rel="noopener noreferrer">DOI ↗</a>` : ""}
            <button type="button" class="cite-btn" data-cite-idx="${PUBLICATIONS.indexOf(p)}">Copy Citation</button>
          </div>
        </div>
      </article>
    `).join("");

    pubListEl.querySelectorAll(".cite-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const item = PUBLICATIONS[Number(btn.dataset.citeIdx)];
        const citation = `${item.authors} (${item.year}). "${item.title}." ${item.venue}.${item.doi ? " " + item.doi : ""}`;
        navigator.clipboard?.writeText(citation).then(
          () => showToast("Citation copied to clipboard"),
          () => showToast("Citation ready")
        );
      });
    });
  }

  function renderCourses() {
    const items = COURSES[activeCourseTab] || [];
    courseListEl.innerHTML = items.map(c => `
      <li class="course-item">
        <strong>${c.name}</strong>
        <span class="course-inst">${c.inst}</span>
      </li>
    `).join("");
  }

  // Publication Type Tabs
  document.querySelectorAll("[data-pub-type]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeType = btn.dataset.pubType;
      document.querySelectorAll("[data-pub-type]").forEach(b => b.classList.toggle("active", b === btn));
      renderPublications();
    });
  });

  // Topic Pills
  document.querySelectorAll("[data-pub-topic]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeTopic = btn.dataset.pubTopic;
      document.querySelectorAll("[data-pub-topic]").forEach(b => b.classList.toggle("active", b === btn));
      renderPublications();
    });
  });

  // Search Input
  pubSearchEl?.addEventListener("input", e => {
    searchQuery = e.target.value;
    renderPublications();
  });

  // Course Tabs
  document.querySelectorAll("[data-course-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      activeCourseTab = btn.dataset.courseTab;
      document.querySelectorAll("[data-course-tab]").forEach(b => b.classList.toggle("active", b === btn));
      renderCourses();
    });
  });

  // Copy Email Buttons
  document.querySelectorAll("[data-copy-email]").forEach(btn => {
    btn.addEventListener("click", () => {
      const email = btn.dataset.copyEmail;
      navigator.clipboard?.writeText(email).then(
        () => showToast(`Copied ${email}`),
        () => showToast(email)
      );
    });
  });

  // Print CV button
  document.getElementById("print-profile-btn")?.addEventListener("click", () => window.print());

  // Mobile Menu Toggle
  const menuBtn = document.getElementById("mobile-menu-btn");
  const mobileNav = document.getElementById("mobile-nav");
  menuBtn?.addEventListener("click", () => {
    const isOpen = mobileNav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", String(isOpen));
  });
  mobileNav?.querySelectorAll("a").forEach(a => {
    a.addEventListener("click", () => {
      mobileNav.classList.remove("open");
      menuBtn?.setAttribute("aria-expanded", "false");
    });
  });

  // Subtle ScrollSpy for desktop navigation
  const sections = Array.from(document.querySelectorAll("main section[id]"));
  const navLinks = Array.from(document.querySelectorAll(".nav-links a"));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute("id");
        navLinks.forEach(l => l.classList.toggle("active", l.getAttribute("href") === `#${id}`));
      }
    });
  }, { rootMargin: "-25% 0px -65% 0px" });
  sections.forEach(s => observer.observe(s));

  renderPublications();
  renderCourses();
});
