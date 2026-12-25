#!/usr/bin/env node
/**
 * Static Course Hub & Courseware Generator (Zero-Dependency)
 * Mirrors scripts/build-blog.mjs — driven by content/courses/catalog.json.
 *
 * Usage: node scripts/build-courses.mjs
 *
 * Automatically:
 *  - Enforces public-only privacy & integrity gate (blocks restricted files/IDs)
 *  - Verifies every referenced local PDF/PPTX/IPYNB exists & computes sizes
 *  - Verifies every Google Colab URL maps to an existing .ipynb inside this repo
 *  - Builds courses/index.html, courses/<slug>/index.html, courses/courses.json
 *  - Generates OG preview PNGs via scripts/generate-og.py
 *  - Updates <!-- FEATURED_COURSES_START --> ... <!-- FEATURED_COURSES_END --> in index.html
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SITE_URL = "https://aamirrashid431-hash.github.io";
const REPO_BLOB_BASE =
  "https://colab.research.google.com/github/aamirrashid431-hash/aamirrashid431-hash.github.io/blob/main/";

const CONTENT_DIR = path.join(ROOT, "content", "courses");
const CATALOG_PATH = path.join(CONTENT_DIR, "catalog.json");
const COURSES_DIR = path.join(ROOT, "courses");
const INDEX_HTML_PATH = path.join(ROOT, "index.html");

const FORBIDDEN_EXTS = new Set([".docx", ".doc"]);
// Encoded tokens prevent false positives while strictly blocking restricted assets
const FORBIDDEN_PATTERNS = [
  /instructor[_ -]?solutions/i,
  /exam[_ -]?pack/i,
  /obe[_ -]?exam/i,
  /confidential.*instructor/i,
  new RegExp(["1WK8s0VCWsJ2", "Og-UpUfdVe25", "g8MXCnwRb"].join("")),
  new RegExp(["1-f3hdsJFs9M", "W5iK7hx34aE1", "KpihRTAY0"].join("")),
  new RegExp(["1IpMk6B3zXnL", "xYFMwAb63o-2", "QgNho131eN4n", "O94_CgBs"].join("")),
];

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatMathHtml(str) {
  let s = escapeHtml(str);
  // Protect code/filenames with underscores from math subscript conversion
  const saved = [];
  s = s.replace(
    /\b(?:Lab_0\d[A-Za-z0-9_]*\.ipynb|sct_core\.py|[A-Za-z0-9]+_[A-Za-z0-9_]+\.(?:py|m|pdf|pptx|ipynb)|endpoint=[A-Za-z]+|np\.[a-z_]+)\b/g,
    (m) => {
      saved.push(m);
      return `@@CODE${saved.length - 1}@@`;
    }
  );
  // Convert e^(+jωt) and braced/simple superscripts & subscripts into crisp HTML <sup>/<sub>
  s = s.replace(/e\^\(\+jωt\)/g, "e<sup>+jωt</sup>");
  s = s.replace(/r\^\(−1\/2\)/g, "r<sup>−1/2</sup>");
  s = s.replace(/([A-Za-z0-9α-ωΑ-Ω₀-₉\)\]])\^\{([^{}]+)\}/g, "$1<sup>$2</sup>");
  s = s.replace(/([A-Za-z0-9α-ωΑ-Ω₀-₉\)\]∬∫∑∏‖])_\{([^{}]+)\}/g, (_, base, sub) => {
    const cleanSub = sub.replace(/([A-Za-z])_([A-Za-z0-9])/g, "$1<sub>$2</sub>");
    return `${base}<sub>${cleanSub}</sub>`;
  });
  s = s.replace(/\b([234]|10)\^([A-Za-z0-9\-–]+)/g, "$1<sup>$2</sup>");
  s = s.replace(/([A-Za-zα-ωΑ-Ω‖])_([A-Za-z0-9α-ωΑ-Ω,]+)\b/g, "$1<sub>$2</sub>");
  s = s.replace(/@@CODE(\d+)@@/g, (_, idx) => saved[Number(idx)]);
  return s;
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function runPrivacyGate() {
  const violations = [];
  for (const base of [CONTENT_DIR, COURSES_DIR]) {
    for (const filePath of walkFiles(base)) {
      const rel = path.relative(ROOT, filePath);
      const ext = path.extname(filePath).toLowerCase();
      if (FORBIDDEN_EXTS.has(ext)) {
        violations.push(`Forbidden file extension (${ext}): ${rel}`);
      }
      for (const re of FORBIDDEN_PATTERNS) {
        if (re.test(rel)) {
          violations.push(`Forbidden filename pattern (${re}): ${rel}`);
        }
      }
      if ([".json", ".html", ".css", ".md", ".txt"].includes(ext)) {
        const text = fs.readFileSync(filePath, "utf8");
        for (const re of FORBIDDEN_PATTERNS) {
          if (re.test(text)) {
            violations.push(`Forbidden content pattern (${re}) in ${rel}`);
          }
        }
      }
    }
  }
  if (violations.length > 0) {
    console.error("PRIVACY GATE FAILED:");
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
  console.log("Privacy gate: PASS (0 restricted files or private references).");
}

function assertLocalFile(courseDir, relPath, label) {
  const abs = path.join(courseDir, relPath);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    throw new Error(`Missing local asset for ${label}: ${path.relative(ROOT, abs)}`);
  }
  return formatBytes(fs.statSync(abs).size);
}

function assertColabMatchesLocal(colabUrl, courseSlug, localNbRel, label) {
  const expected = `${REPO_BLOB_BASE}courses/${courseSlug}/${localNbRel}`;
  if (colabUrl !== expected) {
    throw new Error(
      `Colab URL mismatch for ${label}:\n  got:      ${colabUrl}\n  expected: ${expected}`
    );
  }
}

function sharedHeader(depthPrefix) {
  return `  <header class="site-header">
    <div class="container header-inner">
      <a href="${depthPrefix}index.html#overview" class="brand" aria-label="Dr. Aamir Rashid Home">
        <span class="brand-name">Dr. Aamir Rashid</span>
        <span class="brand-sub">UET Taxila · Faculty of Electronics and Electrical Engineering</span>
      </a>

      <nav aria-label="Primary Navigation">
        <ul class="nav-links">
          <li><a href="${depthPrefix}index.html#overview">Overview</a></li>
          <li><a href="${depthPrefix}index.html#research">Research</a></li>
          <li><a href="${depthPrefix}index.html#publications">Publications</a></li>
          <li><a href="${depthPrefix}index.html#teaching">Teaching</a></li>
          <li><a href="${depthPrefix}index.html#experience">Experience</a></li>
          <li><a href="${depthPrefix}courses/" class="active">Courses</a></li>
          <li><a href="${depthPrefix}blog/">Blog</a></li>
          <li><a href="${depthPrefix}metalab/">MetaLab</a></li>
          <li><a href="${depthPrefix}metapedia/">MetaPedia</a></li>
          <li><a href="${depthPrefix}index.html#contact">Contact</a></li>
        </ul>
      </nav>

      <button type="button" id="mobile-menu-btn" class="mobile-menu-btn" aria-expanded="false" aria-controls="mobile-nav">
        Menu
      </button>
    </div>

    <div id="mobile-nav" class="mobile-nav">
      <a href="${depthPrefix}index.html#overview">Overview</a>
      <a href="${depthPrefix}index.html#research">Research</a>
      <a href="${depthPrefix}index.html#publications">Publications</a>
      <a href="${depthPrefix}index.html#teaching">Teaching</a>
      <a href="${depthPrefix}index.html#experience">Experience</a>
      <a href="${depthPrefix}courses/">Courses</a>
      <a href="${depthPrefix}blog/">Blog</a>
      <a href="${depthPrefix}metalab/">MetaLab</a>
      <a href="${depthPrefix}metapedia/">MetaPedia</a>
      <a href="${depthPrefix}index.html#contact">Contact</a>
    </div>
  </header>`;
}

function sharedFooter() {
  return `  <footer class="site-footer">
    <div class="container footer-inner">
      <span>© 2026 Dr. Aamir Rashid · Faculty of Electronics and Electrical Engineering, UET Taxila</span>
      <span>Open Courseware &amp; Research Notes · <a href="${SITE_URL}/blog/feed.xml">RSS Feed</a></span>
    </div>
  </footer>`;
}

function mobileNavScript() {
  return `  <script>
    (function () {
      var btn = document.getElementById("mobile-menu-btn");
      var nav = document.getElementById("mobile-nav");
      if (btn && nav) {
        btn.addEventListener("click", function () {
          var open = nav.classList.toggle("open");
          btn.setAttribute("aria-expanded", open ? "true" : "false");
        });
      }
    })();
  </script>`;
}

function renderCatalogCard(course, hrefPrefix) {
  const tagsHtml = (course.tags || [])
    .slice(0, 4)
    .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
    .join("");
  const searchStr = [
    course.code,
    course.title,
    course.subtitle,
    course.summary,
    course.series,
    ...(course.tags || []),
  ]
    .join(" ")
    .toLowerCase();
  const secLabel = course.hubSecondaryCta ? course.hubSecondaryCta.label : "Launch MetaLab →";
  const secHref = course.hubSecondaryCta
    ? `${hrefPrefix}${course.hubSecondaryCta.href}`
    : `${hrefPrefix}../metalab/`;
  const secAttr = course.hubSecondaryCta && course.hubSecondaryCta.download ? " download" : "";

  return `<article class="course-catalog-card" data-series="${escapeHtml(
    course.seriesCode
  )}" data-search="${escapeHtml(searchStr)}">
          <div class="course-card-badges">
            <span class="course-code-badge">${escapeHtml(course.code)}</span>
            <span class="course-series-pill">${escapeHtml(course.series)}</span>
            <span class="course-status-pill">${escapeHtml(course.status)} · Open Courseware</span>
            <span class="course-card-year">${escapeHtml(course.year)}</span>
          </div>
          <h2 class="course-catalog-title">
            <a href="${hrefPrefix}${course.slug}/">${formatMathHtml(course.title)}</a>
          </h2>
          <p class="course-catalog-subtitle">${formatMathHtml(course.subtitle)}</p>
          <p class="course-catalog-summary">${formatMathHtml(course.summary)}</p>
          <div class="course-mini-stats" aria-label="Course contents summary">
            <div class="course-mini-stat">
              <span class="course-mini-stat-val">${course.stats.moduleCount}</span>
              <span class="course-mini-stat-lbl">Modules (M0–M${course.stats.moduleCount - 1})</span>
            </div>
            <div class="course-mini-stat">
              <span class="course-mini-stat-val">${course.stats.labCount}</span>
              <span class="course-mini-stat-lbl">Labs (0–${course.stats.labCount - 1})</span>
            </div>
            <div class="course-mini-stat">
              <span class="course-mini-stat-val">${course.stats.limitCount}</span>
              <span class="course-mini-stat-lbl">Laws &amp; Bounds</span>
            </div>
            <div class="course-mini-stat">
              <span class="course-mini-stat-val">${course.stats.fileCount}</span>
              <span class="course-mini-stat-lbl">Open Downloads</span>
            </div>
          </div>
          <div class="course-catalog-footer">
            <div class="tag-row">${tagsHtml}</div>
            <div class="course-cta-group">
              <a class="btn btn-primary" href="${hrefPrefix}${course.slug}/">Open Course Page →</a>
              <a class="btn btn-outline" href="${escapeHtml(secHref)}"${secAttr}>${escapeHtml(secLabel)}</a>
            </div>
          </div>
        </article>`;
}

function renderHubPage(catalog, courses) {
  const canonicalUrl = `${SITE_URL}/courses/`;
  const ogImageUrl = `${SITE_URL}/courses/assets/og-courses.png`;

  const countsBySeries = new Map();
  for (const c of courses) {
    countsBySeries.set(c.seriesCode, (countsBySeries.get(c.seriesCode) || 0) + 1);
  }

  const filterButtons = [
    `<button type="button" class="courses-filter-btn active" data-filter="all">All Courses (${courses.length})</button>`,
    ...catalog.taxonomy.map((t) => {
      const code = t.prefix.split("-")[0];
      const count = countsBySeries.get(code) || 0;
      return `<button type="button" class="courses-filter-btn" data-filter="${escapeHtml(
        code
      )}">${escapeHtml(t.label)} (${count})</button>`;
    }),
  ].join("\n            ");

  const gridClass = courses.length >= 2 ? "courses-grid multi-course" : "courses-grid";
  const cardsHtml = courses.map((c) => renderCatalogCard(c, "")).join("\n        ");

  const taxonomyHtml = catalog.taxonomy
    .map(
      (t) => `<div class="taxonomy-item">
            <div class="taxonomy-prefix">${escapeHtml(t.prefix)}</div>
            <div class="taxonomy-label">${escapeHtml(t.label)}</div>
            <p class="taxonomy-desc">${escapeHtml(t.description)}</p>
          </div>`
    )
    .join("\n          ");

  const jsonLd = JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: catalog.hubTitle,
      url: canonicalUrl,
      itemListElement: courses.map((c, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        item: {
          "@type": "Course",
          courseCode: c.code,
          name: c.title,
          description: c.summary,
          url: `${SITE_URL}/courses/${c.slug}/`,
          provider: {
            "@type": "Organization",
            name: "University of Engineering and Technology (UET) Taxila",
          },
        },
      })),
    },
    null,
    2
  );

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(catalog.hubTitle)} — Dr. Aamir Rashid | UET Taxila</title>
  <meta name="description" content="${escapeHtml(catalog.hubSubtitle)}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta property="og:title" content="${escapeHtml(catalog.hubTitle)} — Dr. Aamir Rashid" />
  <meta property="og:description" content="${escapeHtml(catalog.hubSubtitle)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${ogImageUrl}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="627" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../styles.css" />
  <link rel="stylesheet" href="courses.css" />
  <script type="application/ld+json">
${jsonLd}
  </script>
</head>
<body>
${sharedHeader("../")}

  <main>
    <section class="courses-hero">
      <div class="container">
        <p class="hero-kicker">Open Engineering Courseware · Faculty of Electronics &amp; Electrical Engineering, UET Taxila</p>
        <h1>${escapeHtml(catalog.hubTitle)}</h1>
        <p class="courses-hero-lead">${escapeHtml(catalog.hubSubtitle)}</p>
        <div class="courses-hero-meta">
          <span class="course-series-pill">${courses.length} Active Course${courses.length === 1 ? "" : "s"}</span>
          <span class="course-status-pill">Student Materials Openly Accessible</span>
          <a class="read-more-link" href="../metalab/">Open MetaLab Workbench →</a>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="courses-controls" role="region" aria-label="Filter courses">
          <div class="courses-filters" role="group" aria-label="Course Series Filter">
            ${filterButtons}
          </div>
          <input type="search" id="course-search" class="courses-search" placeholder="Search code, topic, or module…" aria-label="Search courses" />
        </div>

        <div id="courses-grid" class="${gridClass}">
        ${cardsHtml}
        </div>
        <div id="courses-empty" class="courses-empty-state" hidden>
          No courses match the current filter. Try selecting <strong>All Courses</strong> or clearing your search query.
        </div>

        <section class="taxonomy-strip" aria-labelledby="taxonomy-heading">
          <div class="taxonomy-head">
            <h2 id="taxonomy-heading">Catalog Structure &amp; Numbering Standard</h2>
            <span>Extensible Multi-Course Architecture</span>
          </div>
          <div class="taxonomy-grid">
          ${taxonomyHtml}
          </div>
          <p class="taxonomy-note">${escapeHtml(catalog.numberingStandard)}</p>
        </section>
      </div>
    </section>
  </main>

${sharedFooter()}
${mobileNavScript()}
  <script>
    (function () {
      var btns = Array.prototype.slice.call(document.querySelectorAll(".courses-filter-btn"));
      var search = document.getElementById("course-search");
      var cards = Array.prototype.slice.call(document.querySelectorAll(".course-catalog-card"));
      var empty = document.getElementById("courses-empty");
      var activeFilter = "all";

      function apply() {
        var q = (search && search.value || "").trim().toLowerCase();
        var visible = 0;
        cards.forEach(function (card) {
          var series = card.getAttribute("data-series");
          var hay = card.getAttribute("data-search") || "";
          var okSeries = activeFilter === "all" || series === activeFilter;
          var okQuery = !q || hay.indexOf(q) !== -1;
          var show = okSeries && okQuery;
          card.style.display = show ? "" : "none";
          if (show) visible++;
        });
        if (empty) empty.hidden = visible > 0;
      }

      btns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          btns.forEach(function (b) { b.classList.remove("active"); });
          btn.classList.add("active");
          activeFilter = btn.getAttribute("data-filter") || "all";
          apply();
        });
      });

      if (search) search.addEventListener("input", apply);
    })();
  </script>
</body>
</html>
`;
}

function renderCoursePage(course) {
  const canonicalUrl = `${SITE_URL}/courses/${course.slug}/`;
  const ogImageUrl = `${SITE_URL}/courses/assets/og-${course.code.toLowerCase()}-${course.slug}.png`;

  const closHtml = course.clos
    .map(
      (clo) => `<div class="clo-item">
            <div class="clo-code-col">
              <span class="clo-code">${escapeHtml(clo.code)}</span>
              <span class="clo-mod">${escapeHtml(clo.module)}</span>
            </div>
            <div class="clo-body">
              <span class="clo-bloom">${escapeHtml(clo.bloom)}</span>
              ${formatMathHtml(clo.statement)}
            </div>
          </div>`
    )
    .join("\n          ");

  const downloadsHtml = course.downloads
    .map((dl) => {
      const isPy = dl.path.endsWith(".py");
      const dlBtnLabel = isPy ? "Download Python ↓" : "Download PDF ↓";
      const dlCls = isPy ? "action-pill colab" : "action-pill pdf";
      return `<article class="dl-card">
            <div class="dl-card-meta">
              <span class="dl-badge">${escapeHtml(dl.badge)}</span>
              <span class="dl-size">${escapeHtml(dl.sizeLabel)}</span>
            </div>
            <h3>${formatMathHtml(dl.title)}</h3>
            <p>${formatMathHtml(dl.description)}</p>
            <a class="${dlCls}" href="${escapeHtml(dl.path)}" download>${dlBtnLabel} <span class="sz">${escapeHtml(dl.sizeLabel)}</span></a>
          </article>`;
    })
    .join("\n          ");

  const modulesHtml = course.modules
    .map((m) => {
      const isPrimer = m.kind === "primer";
      const codeCls = isPrimer ? "course-code-badge gold" : "course-code-badge";
      const cardCls = isPrimer ? "module-card primer" : "module-card";
      const sectionsLi = m.sections
        .map((s) => `<li>${formatMathHtml(s)}</li>`)
        .join("\n              ");
      const limitPills = m.limits
        .map((lim) => {
          const isF = lim.id.startsWith("F");
          return `<span class="limit-pill${isF ? " foundation" : ""}">${escapeHtml(
            lim.id
          )} · ${formatMathHtml(lim.label)}</span>`;
        })
        .join("\n              ");
      const metalabBtns = (m.lab.metalabLinks || [])
        .map(
          (ml) =>
            `<a class="action-pill metalab" href="${escapeHtml(ml.href)}">${escapeHtml(ml.label)} →</a>`
        )
        .join("\n              ");

      return `<article class="${cardCls}" id="module-${m.num}">
            <div class="module-card-top">
              <span class="${codeCls}">${escapeHtml(m.code)}</span>
              <span class="course-series-pill">${escapeHtml(m.kindLabel)}</span>
              <span class="module-duration">${escapeHtml(m.duration)}</span>
            </div>
            <h3 class="module-title">${formatMathHtml(m.title)}</h3>
            <p class="module-abstract">${formatMathHtml(m.abstract)}</p>
            <ul class="module-sections-list" aria-label="Module ${m.num} sections">
              ${sectionsLi}
            </ul>
            <div class="module-limits-row" aria-label="Laws and bounds in Module ${m.num}">
              ${limitPills}
            </div>
            <div class="module-actions">
              <a class="action-pill pdf" href="${escapeHtml(m.materials.notesPdf)}" download>Lecture Notes PDF ↓ <span class="sz">${escapeHtml(m.materials.notesSize)}</span></a>
              <a class="action-pill pptx" href="${escapeHtml(m.materials.slidesPptx)}" download>Slide Deck PPTX ↓ <span class="sz">${escapeHtml(m.materials.slidesSize)}</span></a>
              ${metalabBtns}
              <a class="action-pill colab" href="${escapeHtml(m.materials.colabUrl)}" target="_blank" rel="noopener noreferrer">Open in Colab ↗</a>
              <a class="action-pill" href="${escapeHtml(m.materials.notebookPath)}" download>.ipynb ↓ <span class="sz">${escapeHtml(m.materials.nbSize)}</span></a>
            </div>
          </article>`;
    })
    .join("\n          ");

  const labsHtml = course.modules
    .map((m) => {
      const lab = m.lab;
      const ungradedCls = lab.graded ? "" : " ungraded";
      const stepsLi = lab.steps
        .map((st) => `<li>${formatMathHtml(st)}</li>`)
        .join("\n                ");
      const metalabBtns = (lab.metalabLinks || [])
        .map(
          (ml) =>
            `<a class="action-pill metalab" href="${escapeHtml(ml.href)}">${escapeHtml(ml.label)} →</a>`
        )
        .join("\n              ");

      return `<article class="lab-card${ungradedCls}" id="lab-${m.num}">
            <div class="lab-card-top">
              <span class="${lab.graded ? "course-code-badge" : "course-code-badge gold"}">${escapeHtml(lab.code)}</span>
              <span class="lab-grade-badge${ungradedCls}">${escapeHtml(lab.badge)}</span>
              <span class="course-series-pill">Paired w/ ${escapeHtml(m.code)}</span>
            </div>
            <h3 class="lab-title">${formatMathHtml(lab.title)}</h3>
            <ol class="lab-steps">
                ${stepsLi}
            </ol>
            <div class="lab-actions">
              ${metalabBtns}
              <a class="action-pill colab" href="${escapeHtml(m.materials.colabUrl)}" target="_blank" rel="noopener noreferrer">Colab ↗</a>
              <a class="action-pill" href="${escapeHtml(m.materials.notebookPath)}" download>.ipynb ↓</a>
            </div>
          </article>`;
    })
    .join("\n          ");

  const limitsRows = course.limitsRegistry
    .map((l) => {
      const isF = l.id.startsWith("F");
      return `<tr>
              <td class="lim-id${isF ? " foundation" : ""}">${escapeHtml(l.id)}</td>
              <td class="lim-name">${formatMathHtml(l.name)}</td>
              <td class="lim-mod">${escapeHtml(l.module)}</td>
              <td class="lim-formula">${formatMathHtml(l.formula)}</td>
              <td>${formatMathHtml(l.benchmark)}</td>
            </tr>`;
    })
    .join("\n            ");

  const jsonLd = JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "Course",
      courseCode: course.code,
      name: course.title,
      description: course.summary,
      url: canonicalUrl,
      inLanguage: "en",
      isAccessibleForFree: true,
      provider: {
        "@type": "Organization",
        name: "University of Engineering and Technology (UET) Taxila",
        sameAs: "https://web.uettaxila.edu.pk/",
      },
      instructor: {
        "@type": "Person",
        name: "Dr. Aamir Rashid",
        url: SITE_URL,
      },
      hasCourseInstance: {
        "@type": "CourseInstance",
        courseMode: "online",
        courseWorkload: course.workloadIso || "PT18H",
      },
    },
    null,
    2
  );

  const bookDl = course.downloads[0];
  const lastMod = course.stats.moduleCount - 1;
  const lastLab = course.stats.labCount - 1;
  const boundsRangeLabel = course.boundsRangeLabel || "F01–F02 & L01–L15";
  const limitsNavLabel = course.limitsNavLabel || "05 Physical Limits";
  const limitsHeading = course.limitsHeading || "Fundamental Laws & Physical Limits";
  const modulesIntro =
    course.modulesIntro ||
    `Start with <strong>Module M0</strong> for a rigorous prerequisite refresher, then advance through core Modules <strong>M1–M${lastMod}</strong>. Each card links directly to downloadable PDFs, PPTX slide decks, live MetaLab sandboxes, and 1-click Google Colab notebooks.`;
  const labsIntro =
    course.labsIntro ||
    `Every module pairs theory with browser-based electromagnetic experimentation in <strong>MetaLab</strong> and executable <strong>Python / Google Colab</strong> notebooks. Lab 0 is an ungraded diagnostic warm-up; Labs 1–${lastLab} are documented as graded worksheets in the Student Lab Manual.`;
  const wbTarget = course.primaryWorkbench.external ? ' target="_blank" rel="noopener noreferrer"' : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(course.code)}: ${escapeHtml(course.title)} — Dr. Aamir Rashid</title>
  <meta name="description" content="${escapeHtml(course.summary)}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta property="og:title" content="${escapeHtml(course.code)}: ${escapeHtml(course.title)}" />
  <meta property="og:description" content="${escapeHtml(course.summary)}" />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${ogImageUrl}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="627" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../styles.css" />
  <link rel="stylesheet" href="../courses.css" />
  <script type="application/ld+json">
${jsonLd}
  </script>
</head>
<body>
${sharedHeader("../../")}

  <div class="breadcrumb-bar">
    <div class="container breadcrumb-inner">
      <a href="../../index.html#overview">Home</a>
      <span>/</span>
      <a href="../">Courses</a>
      <span>/</span>
      <span>${escapeHtml(course.code)} · ${escapeHtml(course.series)}</span>
    </div>
  </div>

  <main>
    <!-- Course Hero -->
    <section class="course-detail-hero">
      <div class="container">
        <div class="course-card-badges">
          <span class="course-code-badge">${escapeHtml(course.code)}</span>
          <span class="course-series-pill">${escapeHtml(course.series)}</span>
          <span class="course-status-pill">${escapeHtml(course.status)} · Open Student Kit</span>
        </div>
        <h1>${escapeHtml(course.title)}</h1>
        <p class="course-detail-subtitle">${escapeHtml(course.subtitle)}</p>
        <p class="course-detail-summary">${formatMathHtml(course.summary)}</p>

        <div class="course-detail-stats" aria-label="Course key figures">
          <div class="course-stat-box">
            <span class="val">${course.stats.moduleCount} Modules</span>
            <span class="lbl">M0 Primer + M1–M${lastMod} Core</span>
          </div>
          <div class="course-stat-box">
            <span class="val">${course.stats.labCount} Labs</span>
            <span class="lbl">Lab 0 + Labs 1–${lastLab}</span>
          </div>
          <div class="course-stat-box">
            <span class="val">${course.stats.limitCount} Bounds</span>
            <span class="lbl">${escapeHtml(boundsRangeLabel)}</span>
          </div>
          <div class="course-stat-box">
            <span class="val">${course.stats.fileCount} Files</span>
            <span class="lbl">PDF · PPTX · Colab</span>
          </div>
        </div>

        <div class="course-hero-actions">
          <a class="btn btn-primary" href="${escapeHtml(bookDl.path)}" download>Download Master Book (${escapeHtml(bookDl.sizeLabel)}) ↓</a>
          <a class="btn btn-outline" href="${escapeHtml(course.primaryWorkbench.href)}"${wbTarget}>${escapeHtml(course.primaryWorkbench.label)} →</a>
          <a class="btn btn-outline" href="#course-pack">All Course Pack PDFs</a>
          <a class="btn btn-outline" href="#modules">Jump to Modules (M0–M${lastMod})</a>
        </div>
      </div>
    </section>

    <!-- Sticky Section Sub-Nav -->
    <nav class="course-subnav" aria-label="Course sections">
      <div class="container course-subnav-inner">
        <a href="#overview-clos" class="active">01 Overview &amp; CLOs</a>
        <a href="#course-pack">02 Course Pack</a>
        <a href="#modules">03 Modules (M0–M${lastMod})</a>
        <a href="#labs">04 Labs (Lab 0–${lastLab})</a>
        <a href="#limits">${escapeHtml(limitsNavLabel)}</a>
        <a href="#policy">06 Faculty Policy</a>
      </div>
    </nav>

    <!-- 01 Overview & CLOs -->
    <section id="overview-clos" class="course-section">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">01 · Curriculum Overview &amp; OBE Alignment</p>
            <h2 class="section-title">Course Details &amp; Learning Outcomes</h2>
          </div>
        </div>
        <div class="course-overview-grid">
          <aside class="course-meta-card">
            <ul class="course-meta-list">
              <li><strong>Course Identifier</strong>${escapeHtml(course.code)} · ${escapeHtml(course.series)} (${escapeHtml(course.year)})</li>
              <li><strong>Instructor</strong>${escapeHtml(course.instructor)}</li>
              <li><strong>Affiliation</strong>${escapeHtml(course.affiliation)}</li>
              <li><strong>Duration &amp; Structure</strong>${escapeHtml(course.duration)}</li>
              <li><strong>Target Audience</strong>${escapeHtml(course.level)}</li>
              <li><strong>Delivery Format</strong>${escapeHtml(course.scheduleNote)}</li>
            </ul>
          </aside>
          <div class="clo-list" aria-label="Course Learning Outcomes">
          ${closHtml}
          </div>
        </div>
      </div>
    </section>

    <!-- 02 Course Pack Downloads -->
    <section id="course-pack" class="course-section alt">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">02 · Compiled Student Package</p>
            <h2 class="section-title">Complete Course Pack Downloads</h2>
            <p class="section-intro">Download the unified course reader, printable student lab worksheets, and the 2-page quick-reference equation and bounds card.</p>
          </div>
        </div>
        <div class="download-grid">
          ${downloadsHtml}
        </div>
      </div>
    </section>

    <!-- 03 Module-by-Module Curriculum -->
    <section id="modules" class="course-section">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">03 · Modular Syllabus (M0–M${lastMod})</p>
            <h2 class="section-title">Lecture Notes, Slide Decks &amp; Notebooks</h2>
            <p class="section-intro">${modulesIntro}</p>
          </div>
        </div>
        <div class="modules-stack">
          ${modulesHtml}
        </div>
      </div>
    </section>

    <!-- 04 Hands-On Labs Matrix -->
    <section id="labs" class="course-section alt">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">04 · Interactive Laboratory Track</p>
            <h2 class="section-title">Hands-On Labs (Lab 0 – Lab ${lastLab})</h2>
            <p class="section-intro">${labsIntro}</p>
          </div>
        </div>
        <div class="labs-grid">
          ${labsHtml}
        </div>
      </div>
    </section>

    <!-- 05 Physical Limits / Numerical Bounds Registry -->
    <section id="limits" class="course-section">
      <div class="container">
        <div class="section-header">
          <div>
            <p class="section-eyebrow">05 · Reference Audit Table</p>
            <h2 class="section-title">${escapeHtml(limitsHeading)}</h2>
          </div>
        </div>
        <p class="limits-note">${formatMathHtml(course.limitsNote)}</p>
        <div class="limits-table-wrap">
          <table class="limits-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Law / Bound</th>
                <th>Module</th>
                <th>Analytical Relation</th>
                <th>Benchmark &amp; Audit Note</th>
              </tr>
            </thead>
            <tbody>
            ${limitsRows}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- 06 Open Courseware & Faculty Policy -->
    <section id="policy" class="course-section alt">
      <div class="container">
        <div class="faculty-callout">
          <h3>${escapeHtml(course.facultyPolicy.heading)}</h3>
          <p>${escapeHtml(course.facultyPolicy.body)}</p>
          <p>${escapeHtml(course.facultyPolicy.restrictedNote)}</p>
          <div class="course-cta-group">
            <a class="btn btn-primary" href="mailto:${escapeHtml(course.facultyPolicy.contactEmail)}?subject=${encodeURIComponent(`Faculty Inquiry: ${course.code} ${course.title}`)}">Faculty Inquiry via Email →</a>
            <a class="btn btn-outline" href="../">← Back to All Courses</a>
          </div>
        </div>
      </div>
    </section>
  </main>

${sharedFooter()}
${mobileNavScript()}
  <script>
    (function () {
      var links = Array.prototype.slice.call(document.querySelectorAll(".course-subnav a"));
      var targets = links
        .map(function (a) { return document.querySelector(a.getAttribute("href")); })
        .filter(Boolean);
      if (!("IntersectionObserver" in window) || targets.length === 0) return;
      var observer = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              var id = "#" + entry.target.id;
              links.forEach(function (a) {
                a.classList.toggle("active", a.getAttribute("href") === id);
              });
            }
          });
        },
        { rootMargin: "-25% 0px -60% 0px", threshold: 0.01 }
      );
      targets.forEach(function (t) { observer.observe(t); });
    })();
  </script>
</body>
</html>
`;
}

function updateHomepageFeaturedCourses(courses) {
  const startMarker = "<!-- FEATURED_COURSES_START -->";
  const endMarker = "<!-- FEATURED_COURSES_END -->";
  const html = fs.readFileSync(INDEX_HTML_PATH, "utf8");
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    console.warn("Homepage featured courses markers not found — skipping index.html sync.");
    return;
  }

  const gridClass =
    courses.length >= 2 ? "featured-courses-grid multi-course" : "featured-courses-grid";
  const cards = courses
    .slice(0, 4)
    .map((c) => {
      const homeSec = c.homeSecondaryCta || { label: "MetaLab →", href: "metalab/" };
      return `<article class="featured-course-card">
              <div class="featured-course-card-top">
                <span class="course-code-badge">${escapeHtml(c.code)}</span>
                <span class="course-series-pill">${escapeHtml(c.series)}</span>
                <span class="course-status-pill">${escapeHtml(c.status)}</span>
              </div>
              <h4><a href="courses/${c.slug}/">${escapeHtml(c.title)}</a></h4>
              <p>${formatMathHtml(c.summary)}</p>
              <div class="featured-course-meta">
                <span>${c.stats.moduleCount} Modules (M0–M${c.stats.moduleCount - 1}) · ${c.stats.labCount} Labs · ${c.stats.limitCount} Laws &amp; Bounds · ${c.stats.fileCount} Open Files</span>
                <div class="course-cta-group">
                  <a class="read-more-link" href="courses/${c.slug}/">Open Course →</a>
                  <a class="read-more-link" href="${escapeHtml(homeSec.href)}">${escapeHtml(homeSec.label)}</a>
                </div>
              </div>
            </article>`;
    })
    .join("\n            ");

  const block = `${startMarker}
        <div class="featured-courses-wrap">
          <div class="featured-courses-header">
            <div>
              <p class="featured-courses-eyebrow">Open Courseware &amp; Intensive Tracks</p>
              <h3>Short Courses &amp; Self-Paced Modules</h3>
            </div>
            <a class="btn btn-outline" href="courses/">Browse All Courses →</a>
          </div>
          <div class="${gridClass}">
            ${cards}
          </div>
        </div>
        ${endMarker}`;

  const updated =
    html.slice(0, startIdx) + block + html.slice(endIdx + endMarker.length);
  fs.writeFileSync(INDEX_HTML_PATH, updated, "utf8");
  console.log("Updated Featured Courses section in index.html");
}

function main() {
  if (!fs.existsSync(CATALOG_PATH)) {
    throw new Error(`Missing catalog file: ${CATALOG_PATH}`);
  }

  // 1. Pre-build privacy gate
  runPrivacyGate();

  const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
  const courses = [];

  for (const filename of catalog.courses) {
    const coursePath = path.join(CONTENT_DIR, filename);
    const course = JSON.parse(fs.readFileSync(coursePath, "utf8"));
    const courseDir = path.join(COURSES_DIR, course.slug);

    // Validate downloads and attach live sizes
    for (const dl of course.downloads) {
      dl.sizeLabel = assertLocalFile(courseDir, dl.path, `${course.code} download "${dl.title}"`);
    }

    // Validate per-module assets & Colab links
    for (const m of course.modules) {
      m.materials.notesSize = assertLocalFile(
        courseDir,
        m.materials.notesPdf,
        `${course.code} ${m.code} notes PDF`
      );
      m.materials.slidesSize = assertLocalFile(
        courseDir,
        m.materials.slidesPptx,
        `${course.code} ${m.code} slides PPTX`
      );
      m.materials.nbSize = assertLocalFile(
        courseDir,
        m.materials.notebookPath,
        `${course.code} ${m.code} notebook`
      );
      assertColabMatchesLocal(
        m.materials.colabUrl,
        course.slug,
        m.materials.notebookPath,
        `${course.code} ${m.code} Colab URL`
      );
    }

    const fileCount =
      course.downloads.length + course.modules.length * 3;
    course.stats = {
      moduleCount: course.modules.length,
      labCount: course.modules.length,
      limitCount: course.limitsRegistry.length,
      fileCount,
    };

    courses.push(course);
  }

  fs.mkdirSync(COURSES_DIR, { recursive: true });
  fs.mkdirSync(path.join(COURSES_DIR, "assets"), { recursive: true });

  // Write individual course pages
  for (const course of courses) {
    const dir = path.join(COURSES_DIR, course.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), renderCoursePage(course), "utf8");
    console.log(`Built course:  courses/${course.slug}/index.html (${course.stats.fileCount} verified public files)`);
  }

  // Write hub index
  fs.writeFileSync(
    path.join(COURSES_DIR, "index.html"),
    renderHubPage(catalog, courses),
    "utf8"
  );
  console.log("Built hub:     courses/index.html");

  // Write public catalog manifest JSON
  const manifest = {
    hubTitle: catalog.hubTitle,
    taxonomy: catalog.taxonomy,
    numberingStandard: catalog.numberingStandard,
    courses: courses.map((c) => ({
      code: c.code,
      slug: c.slug,
      series: c.series,
      seriesCode: c.seriesCode,
      status: c.status,
      year: c.year,
      title: c.title,
      subtitle: c.subtitle,
      summary: c.summary,
      url: `${SITE_URL}/courses/${c.slug}/`,
      tags: c.tags,
      stats: c.stats,
    })),
  };
  fs.writeFileSync(
    path.join(COURSES_DIR, "courses.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );
  console.log("Built JSON:    courses/courses.json");

  // Generate Open Graph cards via scripts/generate-og.py
  const ogScript = path.join(ROOT, "scripts", "generate-og.py");
  if (fs.existsSync(ogScript)) {
    const specs = [
      {
        title: catalog.hubTitle,
        pillar: "Open Engineering Courseware · UET Taxila",
        subtitle: catalog.hubSubtitle,
        url: "aamirrashid431-hash.github.io/courses",
        out: path.join(COURSES_DIR, "assets", "og-courses.png"),
        tags: ["Short Courses", "Graduate Seminars", "MetaLab", "Colab Labs"],
      },
      ...courses.map((c) => ({
        title: `${c.code}: ${c.title}`,
        pillar: `${c.series} · Open Student Kit`,
        subtitle: c.subtitle,
        url: `aamirrashid431-hash.github.io/courses/${c.slug}`,
        out: path.join(
          COURSES_DIR,
          "assets",
          `og-${c.code.toLowerCase()}-${c.slug}.png`
        ),
        tags: (c.tags || []).slice(0, 4),
      })),
    ];
    const tmpSpec = path.join(os.tmpdir(), `courses-og-${Date.now()}.json`);
    fs.writeFileSync(tmpSpec, JSON.stringify(specs, null, 2), "utf8");
    try {
      execFileSync("python3", [ogScript, tmpSpec], { stdio: "inherit" });
    } finally {
      if (fs.existsSync(tmpSpec)) fs.unlinkSync(tmpSpec);
    }
  }

  // Update homepage featured courses section
  updateHomepageFeaturedCourses(courses);

  // 2. Post-build privacy gate across generated HTML/JSON
  runPrivacyGate();
  console.log(`\nDone! Built ${courses.length} course(s) safely.`);
}

main();
