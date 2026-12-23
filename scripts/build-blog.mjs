#!/usr/bin/env node
/**
 * Zero-dependency Markdown-to-HTML static blog generator
 * for Dr. Aamir Rashid (https://aamirrashid431-hash.github.io/blog/)
 *
 * Usage: node scripts/build-blog.mjs
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const POSTS_DIR = path.join(ROOT, "content", "posts");
const BLOG_DIR = path.join(ROOT, "blog");
const INDEX_HTML_PATH = path.join(ROOT, "index.html");
const SITE_URL = "https://aamirrashid431-hash.github.io";

const PILLARS = [
  "AI Design in Engineering",
  "Electromagnetics & RF",
  "Advances in AI",
  "Academia & Teaching",
];

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeXml(str) {
  return escapeHtml(str).replace(/'/g, "&apos;");
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function formatDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

function formatRfc822(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 9, 0, 0)).toUTCString();
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    throw new Error("Markdown file is missing YAML frontmatter (--- ... ---).");
  }
  const meta = {};
  const lines = match[1].split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf(":");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    let val = trimmed.slice(idx + 1).trim();
    if (val.startsWith("[") && val.endsWith("]")) {
      const inner = val.slice(1, -1).trim();
      meta[key] = inner
        ? inner.split(",").map((s) => s.trim().replace(/^["']|["']$/g, ""))
        : [];
    } else if (val === "true") {
      meta[key] = true;
    } else if (val === "false") {
      meta[key] = false;
    } else {
      meta[key] = val.replace(/^["']|["']$/g, "");
    }
  }
  return { meta, body: match[2].trim() };
}

function estimateReadingTime(markdown) {
  const words = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " ")
    .replace(/[#>*_`[\]()]/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  const mins = Math.max(1, Math.round(words / 215));
  return `${mins} min read`;
}

/**
 * Render inline Markdown while protecting inline code and KaTeX $...$ math.
 */
function renderInline(text) {
  const tokens = [];
  const stash = (html) => {
    const idx = tokens.length;
    tokens.push(html);
    return `\u0000T${idx}\u0000`;
  };

  // 1. Protect inline code
  let s = text.replace(/`([^`]+)`/g, (_, code) =>
    stash(`<code>${escapeHtml(code)}</code>`)
  );

  // 2. Protect inline math $...$ (avoid matching currency like $100)
  s = s.replace(/\$([^\n$]+?)\$/g, (full, expr) => {
    if (/^\d/.test(expr.trim()) && !/[\\^_{}=+\-*/]/.test(expr)) {
      return full;
    }
    return stash(`$${escapeHtml(expr)}$`);
  });

  // 3. Escape remaining HTML
  s = escapeHtml(s);

  // 4. Links [label](url)
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => {
    const isExternal = /^https?:\/\//i.test(url);
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${url}"${attrs}>${label}</a>`;
  });

  // 5. Bold and italic
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  // 6. Restore stashed tokens
  return s.replace(/\u0000T(\d+)\u0000/g, (_, idx) => tokens[Number(idx)]);
}

/**
 * Convert Markdown body to semantic HTML, preserving $$...$$ display math.
 */
function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code blocks
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // closing fence
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : "";
      out.push(`<pre><code${cls}>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    // Display math block $$...$$
    if (trimmed.startsWith("$$")) {
      const mathLines = [];
      if (trimmed.length > 2 && trimmed.endsWith("$$")) {
        mathLines.push(trimmed);
        i++;
      } else {
        mathLines.push(line);
        i++;
        while (i < lines.length) {
          mathLines.push(lines[i]);
          if (lines[i].trim().endsWith("$$")) {
            i++;
            break;
          }
          i++;
        }
      }
      out.push(`<div class="math-block">${escapeHtml(mathLines.join("\n"))}</div>`);
      continue;
    }

    // MetaLab interactive embed directive: :::metalab preset="..." [mode="rozanov"]
    const metalabMatch = trimmed.match(/^:::metalab(?:\s+(.*))?$/i);
    if (metalabMatch) {
      const attrs = metalabMatch[1] || "";
      const presetMatch = attrs.match(/preset=["']?([a-z0-9-]+)["']?/i);
      const modeMatch = attrs.match(/mode=["']?([a-z0-9-]+)["']?/i);
      const preset = presetMatch ? presetMatch[1] : "salisbury-foam";
      const modeAttr = modeMatch ? ` data-mode="${escapeHtml(modeMatch[1])}"` : "";
      out.push(
        `<figure class="metalab-embed-frame"><div class="metalab-embed" data-preset="${escapeHtml(
          preset
        )}"${modeAttr} data-metalab-url="../../metalab/"></div></figure>`
      );
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push("<hr />");
      i++;
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const content = hMatch[2].trim();
      const id = slugify(content.replace(/[*`]/g, ""));
      out.push(`<h${level} id="${id}">${renderInline(content)}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const qLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ""));
        i++;
      }
      const inner = qLines
        .join("\n")
        .split(/\n{2,}/)
        .map((p) => `<p>${renderInline(p.replace(/\n/g, " "))}</p>`)
        .join("");
      out.push(`<blockquote>${inner}</blockquote>`);
      continue;
    }

    // Markdown table
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      /^\|?[\s:-]+\|[\s|:-]+$/.test(lines[i + 1].trim())
    ) {
      const parseRow = (r) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const headers = parseRow(lines[i]);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().includes("|")) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers
        .map((h) => `<th>${renderInline(h)}</th>`)
        .join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map(
          (row) =>
            `<tr>${row.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`
        )
        .join("")}</tbody>`;
      out.push(`<div class="article-table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      out.push(
        `<ul>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`
      );
      continue;
    }

    // Ordered list
    const olFirst = trimmed.match(/^(\d+)\.\s+/);
    if (olFirst) {
      const startNum = Number(olFirst[1]);
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      const startAttr = startNum > 1 ? ` start="${startNum}"` : "";
      out.push(
        `<ol${startAttr}>${items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ol>`
      );
      continue;
    }

    // Paragraph (collect consecutive non-special lines)
    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("#") &&
      !lines[i].trim().startsWith(">") &&
      !lines[i].trim().startsWith("```") &&
      !lines[i].trim().startsWith("$$") &&
      !/^:::metalab\b/i.test(lines[i].trim()) &&
      !/^[-*]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${renderInline(pLines.join(" "))}</p>`);
  }

  return out.join("\n\n");
}

function sharedHeader(depthPrefix, activeBlog = true) {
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
          <li><a href="${depthPrefix}courses/">Courses</a></li>
          <li><a href="${depthPrefix}blog/"${activeBlog ? ' class="active"' : ""}>Blog</a></li>
          <li><a href="${depthPrefix}metalab/">MetaLab</a></li>
          <li><a href="${SITE_URL}/metapedia/">MetaPedia</a></li>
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
      <a href="${SITE_URL}/metapedia/">MetaPedia</a>
      <a href="${depthPrefix}index.html#contact">Contact</a>
    </div>
  </header>`;
}

function sharedFooter() {
  return `  <footer class="site-footer">
    <div class="container footer-inner">
      <span>© 2026 Dr. Aamir Rashid · Faculty of Electronics and Electrical Engineering, UET Taxila</span>
      <span>Taxila &amp; Sargodha, Pakistan · <a href="${SITE_URL}/blog/feed.xml">RSS Feed</a></span>
    </div>
  </footer>`;
}

function mobileNavScript() {
  return `<script>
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

function renderPostCard(post, hrefPrefix) {
  const badgeClass =
    post.pillar === "AI Design in Engineering" || post.pillar === "Advances in AI"
      ? "pillar-badge"
      : "pillar-badge gold";
  const tagsHtml = (post.tags || [])
    .slice(0, 3)
    .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
    .join("");
  return `<article class="post-card" data-pillar="${escapeHtml(post.pillar)}" data-search="${escapeHtml(
    `${post.title} ${post.summary} ${post.pillar} ${(post.tags || []).join(" ")}`.toLowerCase()
  )}">
          <div class="post-card-meta">
            <span class="${badgeClass}">${escapeHtml(post.pillar)}</span>
            <span>${escapeHtml(formatDate(post.date))}</span>
            <span>·</span>
            <span>${escapeHtml(post.readingTime)}</span>
          </div>
          <h3 class="post-card-title">
            <a href="${hrefPrefix}${post.slug}/">${escapeHtml(post.title)}</a>
          </h3>
          <p class="post-card-summary">${escapeHtml(post.summary)}</p>
          <div class="post-card-footer">
            <div class="tag-row">${tagsHtml}</div>
            <a class="read-more-link" href="${hrefPrefix}${post.slug}/">Read article →</a>
          </div>
        </article>`;
}

function renderArticlePage(post, prevPost, nextPost) {
  const canonicalUrl = `${SITE_URL}/blog/${post.slug}/`;
  const ogImageUrl = `${SITE_URL}/blog/assets/og-${post.slug}.png`;
  const linkedinShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    canonicalUrl
  )}`;
  const badgeClass =
    post.pillar === "AI Design in Engineering" || post.pillar === "Advances in AI"
      ? "pillar-badge"
      : "pillar-badge gold";

  const tagsHtml = (post.tags || [])
    .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
    .join("");

  const jsonLd = JSON.stringify(
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.summary,
      datePublished: post.date,
      dateModified: post.date,
      image: ogImageUrl,
      url: canonicalUrl,
      author: {
        "@type": "Person",
        name: "Dr. Aamir Rashid",
        url: `${SITE_URL}/`,
      },
      publisher: {
        "@type": "Person",
        name: "Dr. Aamir Rashid",
      },
      keywords: (post.tags || []).join(", "),
    },
    null,
    2
  );

  const navCards =
    prevPost || nextPost
      ? `<nav class="article-nav" aria-label="Adjacent articles">
          ${
            prevPost
              ? `<a class="article-nav-card" href="../${prevPost.slug}/">
                   <span class="article-nav-dir">← Previous Article</span>
                   <span class="article-nav-title">${escapeHtml(prevPost.title)}</span>
                 </a>`
              : `<a class="article-nav-card" href="../">
                   <span class="article-nav-dir">← Archive</span>
                   <span class="article-nav-title">Browse all articles</span>
                 </a>`
          }
          ${
            nextPost
              ? `<a class="article-nav-card" href="../${nextPost.slug}/">
                   <span class="article-nav-dir">Next Article →</span>
                   <span class="article-nav-title">${escapeHtml(nextPost.title)}</span>
                 </a>`
              : `<a class="article-nav-card" href="../">
                   <span class="article-nav-dir">All Writing →</span>
                   <span class="article-nav-title">Back to Blog Index</span>
                 </a>`
          }
        </nav>`
      : "";

  const hasMetaLab = post.html.includes('class="metalab-embed"');
  const metaLabCss = hasMetaLab
    ? '\n  <link rel="stylesheet" href="../../metalab/metalab.css" />'
    : "";
  const metaLabScript = hasMetaLab
    ? '\n  <script type="module" src="../../metalab/embed.js"></script>'
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(post.title)} — Dr. Aamir Rashid</title>
  <meta name="description" content="${escapeHtml(post.summary)}" />
  <link rel="canonical" href="${canonicalUrl}" />
  <meta property="og:title" content="${escapeHtml(post.title)}" />
  <meta property="og:description" content="${escapeHtml(post.summary)}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${canonicalUrl}" />
  <meta property="og:image" content="${ogImageUrl}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="627" />
  <meta property="article:published_time" content="${post.date}" />
  <meta property="article:author" content="Dr. Aamir Rashid" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(post.title)}" />
  <meta name="twitter:description" content="${escapeHtml(post.summary)}" />
  <meta name="twitter:image" content="${ogImageUrl}" />
  <link rel="alternate" type="application/rss+xml" title="Dr. Aamir Rashid — Blog RSS" href="${SITE_URL}/blog/feed.xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous" />
  <link rel="stylesheet" href="../../styles.css" />
  <link rel="stylesheet" href="../blog.css" />${metaLabCss}
  <script type="application/ld+json">
${jsonLd}
  </script>
</head>
<body>
${sharedHeader("../../", true)}

  <main>
    <header class="article-header">
      <div class="article-container">
        <div class="article-breadcrumb">
          <a href="../">← Blog</a>
          <span>/</span>
          <span>${escapeHtml(post.pillar)}</span>
        </div>

        <div class="article-meta-bar">
          <span class="${badgeClass}">${escapeHtml(post.pillar)}</span>
          <time datetime="${post.date}">${escapeHtml(formatDate(post.date))}</time>
          <span>·</span>
          <span>${escapeHtml(post.readingTime)}</span>
        </div>

        <h1>${escapeHtml(post.title)}</h1>
        <p class="article-summary">${escapeHtml(post.summary)}</p>

        <div class="tag-row">${tagsHtml}</div>
      </div>
    </header>

    <article class="article-body-wrap">
      <div class="article-container">
        <div class="article-prose">
${post.html}
        </div>

        <div class="article-share-bar">
          <div class="article-share-label">
            <strong>Continue the discussion</strong>
            Share this essay or join the conversation on LinkedIn.
          </div>
          <div class="article-share-actions">
            <a class="btn btn-primary" href="${linkedinShareUrl}" target="_blank" rel="noopener noreferrer">Share on LinkedIn ↗</a>
            <button type="button" class="btn btn-outline" id="copy-link-btn" data-url="${canonicalUrl}">Copy Article Link</button>
          </div>
        </div>

        <aside class="author-card" aria-label="About the Author">
          <img class="author-avatar" src="../../assets/profile.jpg" alt="Dr. Aamir Rashid" width="76" height="76" />
          <div class="author-info">
            <h3>Dr. Aamir Rashid</h3>
            <p>
              Associate Professor (Tenured), Faculty of Electronics and Electrical Engineering, UET Taxila. PhD from INP Toulouse (LAAS-CNRS), France. Writing weekly on computational electromagnetics, metasurfaces, RF systems, and physics-informed AI in engineering.
            </p>
            <div class="author-links">
              <a href="https://www.linkedin.com/in/dr-aamir-rashid" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
              <a href="https://scholar.google.com/citations?user=MOoFZ90AAAAJ&amp;hl=en" target="_blank" rel="noopener noreferrer">Google Scholar ↗</a>
              <a href="../../index.html">Academic Homepage →</a>
            </div>
          </div>
        </aside>

        ${navCards}
      </div>
    </article>
  </main>

${sharedFooter()}
  <div id="toast" class="toast" role="status" aria-live="polite"></div>

  ${mobileNavScript()}
  <script>
    (function () {
      var copyBtn = document.getElementById("copy-link-btn");
      var toast = document.getElementById("toast");
      function showToast(msg) {
        if (!toast) return;
        toast.textContent = msg;
        toast.classList.add("visible");
        setTimeout(function () { toast.classList.remove("visible"); }, 2400);
      }
      if (copyBtn) {
        copyBtn.addEventListener("click", function () {
          var url = copyBtn.getAttribute("data-url") || window.location.href;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(function () {
              showToast("Article link copied to clipboard");
            });
          }
        });
      }
    })();
  </script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js" crossorigin="anonymous"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js" crossorigin="anonymous"
    onload="renderMathInElement(document.querySelector('.article-prose'), { delimiters: [{left: '$$', right: '$$', display: true}, {left: '$', right: '$', display: false}], throwOnError: false });"></script>${metaLabScript}
</body>
</html>
`;
}

function renderBlogIndexPage(posts) {
  const ogImageUrl = `${SITE_URL}/blog/assets/og-blog.png`;
  const gridClass = posts.length === 1 ? "blog-grid single-featured" : "blog-grid";
  const cardsHtml = posts.map((p) => renderPostCard(p, "")).join("\n        ");

  const pillarButtons = [
    `<button type="button" class="pillar-btn active" data-pillar="all">All Articles (${posts.length})</button>`,
    ...PILLARS.map((pillar) => {
      const count = posts.filter((p) => p.pillar === pillar).length;
      return `<button type="button" class="pillar-btn" data-pillar="${escapeHtml(
        pillar
      )}">${escapeHtml(pillar)} (${count})</button>`;
    }),
  ].join("\n            ");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Blog &amp; Engineering Notes — Dr. Aamir Rashid</title>
  <meta name="description" content="Weekly technical essays by Dr. Aamir Rashid on computational electromagnetics, planar metasurfaces, 5G/mmWave antennas, physics-informed AI in engineering, and advances in AI." />
  <link rel="canonical" href="${SITE_URL}/blog/" />
  <meta property="og:title" content="Blog &amp; Engineering Notes — Dr. Aamir Rashid" />
  <meta property="og:description" content="Weekly technical essays on computational electromagnetics, metasurfaces, RF engineering, and physics-informed AI." />
  <meta property="og:type" content="website" />
  <meta property="og:url" content="${SITE_URL}/blog/" />
  <meta property="og:image" content="${ogImageUrl}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="627" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="alternate" type="application/rss+xml" title="Dr. Aamir Rashid — Blog RSS" href="${SITE_URL}/blog/feed.xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,500;0,6..72,600;1,6..72,400&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../styles.css" />
  <link rel="stylesheet" href="blog.css" />
</head>
<body>
${sharedHeader("../", true)}

  <main>
    <section class="blog-hero">
      <div class="container">
        <p class="hero-kicker">Technical Essays &amp; Engineering Notes</p>
        <h1>Blog &amp; Field Notes</h1>
        <p class="blog-hero-lead">
          Weekly long-form notes bridging computational electromagnetics, metasurfaces, RF hardware, and practical advances in AI-driven engineering design—written from the perspective of twenty years in university research, teaching, and systems engineering.
        </p>
        <div class="blog-hero-meta">
          <a class="btn btn-primary" href="https://www.linkedin.com/in/dr-aamir-rashid" target="_blank" rel="noopener noreferrer">Follow on LinkedIn ↗</a>
          <a class="btn btn-outline" href="feed.xml">RSS Feed ↗</a>
          <a class="btn btn-outline" href="../index.html#publications">Peer-Reviewed Publications →</a>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <div class="blog-controls">
          <div class="pillar-filters" role="group" aria-label="Filter articles by topic pillar">
            ${pillarButtons}
          </div>
          <input type="search" id="blog-search" class="pub-search" placeholder="Search articles, topics, tags…" aria-label="Search articles" />
        </div>

        <div id="blog-grid" class="${gridClass}">
        ${cardsHtml}
        </div>

        <div id="blog-empty" class="empty-state" style="display: none;">
          No articles match that filter yet. New essays are published weekly—check back soon or follow along on LinkedIn.
        </div>
      </div>
    </section>
  </main>

${sharedFooter()}

  ${mobileNavScript()}
  <script>
    (function () {
      var activePillar = "all";
      var buttons = Array.from(document.querySelectorAll(".pillar-btn"));
      var cards = Array.from(document.querySelectorAll("#blog-grid .post-card"));
      var searchInput = document.getElementById("blog-search");
      var emptyEl = document.getElementById("blog-empty");

      function applyFilters() {
        var q = (searchInput ? searchInput.value : "").trim().toLowerCase();
        var visible = 0;
        cards.forEach(function (card) {
          var pillar = card.getAttribute("data-pillar") || "";
          var hay = card.getAttribute("data-search") || "";
          var matchPillar = activePillar === "all" || pillar === activePillar;
          var matchQuery = !q || hay.indexOf(q) !== -1;
          var show = matchPillar && matchQuery;
          card.style.display = show ? "" : "none";
          if (show) visible++;
        });
        if (emptyEl) emptyEl.style.display = visible === 0 ? "block" : "none";
      }

      buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          activePillar = btn.getAttribute("data-pillar") || "all";
          buttons.forEach(function (b) { b.classList.toggle("active", b === btn); });
          applyFilters();
        });
      });

      if (searchInput) {
        searchInput.addEventListener("input", applyFilters);
      }
    })();
  </script>
</body>
</html>
`;
}

function renderRssFeed(posts) {
  const items = posts
    .map(
      (p) => `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${SITE_URL}/blog/${p.slug}/</link>
      <guid isPermaLink="true">${SITE_URL}/blog/${p.slug}/</guid>
      <pubDate>${formatRfc822(p.date)}</pubDate>
      <category>${escapeXml(p.pillar)}</category>
      <description>${escapeXml(p.summary)}</description>
    </item>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Dr. Aamir Rashid — Blog &amp; Engineering Notes</title>
    <link>${SITE_URL}/blog/</link>
    <description>Weekly technical essays on computational electromagnetics, planar metasurfaces, 5G/mmWave antennas, and AI design in engineering.</description>
    <language>en-us</language>
    <atom:link href="${SITE_URL}/blog/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function updateHomepageLatestWriting(posts) {
  if (!fs.existsSync(INDEX_HTML_PATH)) return;
  const html = fs.readFileSync(INDEX_HTML_PATH, "utf8");
  const startMarker = "<!-- LATEST_WRITING_START -->";
  const endMarker = "<!-- LATEST_WRITING_END -->";
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);
  if (startIdx === -1 || endIdx === -1) return;

  const latest = posts.slice(0, 3);
  const gridClass = latest.length === 1 ? "blog-grid single-featured" : "blog-grid";
  const cards = latest.map((p) => renderPostCard(p, "blog/")).join("\n          ");
  const injected = `${startMarker}
        <div class="${gridClass}">
          ${cards}
        </div>
        ${endMarker}`;

  const updated =
    html.slice(0, startIdx) + injected + html.slice(endIdx + endMarker.length);
  fs.writeFileSync(INDEX_HTML_PATH, updated, "utf8");
  console.log("Updated Latest Writing section in index.html");
}

function main() {
  if (!fs.existsSync(POSTS_DIR)) {
    console.error(`Missing posts directory: ${POSTS_DIR}`);
    process.exit(1);
  }

  const mdFiles = fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith(".md"))
    .sort();

  const posts = [];
  for (const file of mdFiles) {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), "utf8");
    const { meta, body } = parseFrontmatter(raw);
    if (meta.draft) continue;

    const slug = meta.slug || slugify(meta.title || file.replace(/\.md$/, ""));
    const readingTime = meta.readingTime || estimateReadingTime(body);
    posts.push({
      title: meta.title,
      slug,
      date: meta.date,
      pillar: meta.pillar || "AI Design in Engineering",
      tags: Array.isArray(meta.tags) ? meta.tags : [],
      summary: meta.summary || "",
      readingTime,
      html: renderMarkdown(body),
      sourceFile: file,
    });
  }

  // Newest first
  posts.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  fs.mkdirSync(BLOG_DIR, { recursive: true });
  fs.mkdirSync(path.join(BLOG_DIR, "assets"), { recursive: true });

  // Write individual article pages
  posts.forEach((post, idx) => {
    const postDir = path.join(BLOG_DIR, post.slug);
    fs.mkdirSync(postDir, { recursive: true });
    const prevPost = posts[idx + 1] || null;
    const nextPost = posts[idx - 1] || null;
    const html = renderArticlePage(post, prevPost, nextPost);
    fs.writeFileSync(path.join(postDir, "index.html"), html, "utf8");
    console.log(`Built article: blog/${post.slug}/index.html`);
  });

  // Write blog index, RSS feed, and JSON manifest
  fs.writeFileSync(
    path.join(BLOG_DIR, "index.html"),
    renderBlogIndexPage(posts),
    "utf8"
  );
  console.log("Built index:   blog/index.html");

  fs.writeFileSync(path.join(BLOG_DIR, "feed.xml"), renderRssFeed(posts), "utf8");
  console.log("Built RSS:     blog/feed.xml");

  const manifest = posts.map(({ html, sourceFile, ...rest }) => rest);
  fs.writeFileSync(
    path.join(BLOG_DIR, "posts.json"),
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  // Generate Open Graph cards via scripts/generate-og.py
  const ogScript = path.join(ROOT, "scripts", "generate-og.py");
  if (fs.existsSync(ogScript)) {
    const specs = [
      {
        title: "Blog & Engineering Notes",
        pillar: "Weekly Technical Essays",
        subtitle:
          "Computational electromagnetics, planar metasurfaces, RF hardware, and physics-informed AI in engineering design.",
        url: "aamirrashid431-hash.github.io/blog",
        out: path.join(BLOG_DIR, "assets", "og-blog.png"),
        tags: PILLARS,
      },
      ...posts.map((p) => ({
        title: p.title,
        pillar: p.pillar,
        subtitle: p.summary,
        url: "aamirrashid431-hash.github.io/blog",
        out: path.join(BLOG_DIR, "assets", `og-${p.slug}.png`),
        tags: p.tags,
      })),
    ];
    const tmpSpec = path.join(os.tmpdir(), `og-spec-${Date.now()}.json`);
    fs.writeFileSync(tmpSpec, JSON.stringify(specs, null, 2), "utf8");
    try {
      execFileSync("python3", [ogScript, tmpSpec], { stdio: "inherit" });
    } finally {
      if (fs.existsSync(tmpSpec)) fs.unlinkSync(tmpSpec);
    }
  }

  // Update homepage Latest Writing block
  updateHomepageLatestWriting(posts);

  console.log(`\nDone! Built ${posts.length} published article(s).`);
}

main();
