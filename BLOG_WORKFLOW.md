# Weekly Blog & LinkedIn Publishing Workflow

This repository hosts the static academic homepage and integrated technical blog for **Dr. Aamir Rashid** (`https://aamirrashid431-hash.github.io/blog/`).

## 1. Adding a New Blog Post (Every Week)

Create a new Markdown file in `content/posts/` named `YYYY-MM-DD-your-slug.md`:

```markdown
---
title: "Your Article Title"
slug: "your-article-slug"
date: "2026-12-18"
pillar: "AI Design in Engineering"
tags: ["Metasurfaces", "AI in Engineering", "Computational EM"]
summary: "A concise 1–2 sentence abstract shown on the blog index, RSS feed, and LinkedIn preview card."
---

Your article prose here. Inline equations like $S_{11}(\omega)$ and display equations work automatically via KaTeX:

$$
\mathcal{L} = \mathcal{L}_{\text{data}} + \lambda_{\text{phys}}\mathcal{L}_{\text{physics}}
$$
```

### Valid Pillars (for filtering on `/blog/`)
- `AI Design in Engineering`
- `Electromagnetics & RF`
- `Advances in AI`
- `Academia & Teaching`

*(Set `draft: true` in frontmatter if you want to keep an article out of the published build.)*

## 2. Build & Publish

Run the zero-dependency build script:

```bash
node scripts/build-blog.mjs
```

This automatically generates:
- `blog/<slug>/index.html` — Article page with KaTeX math, LinkedIn share button, and JSON-LD schema
- `blog/assets/og-<slug>.png` — 1200×627 LinkedIn Open Graph preview card
- `blog/index.html` — Updated archive with pillar filter counts
- `blog/feed.xml` & `blog/posts.json` — Updated RSS feed and metadata manifest
- `index.html` — Refreshes the *Latest Writing* preview section on your homepage

Then commit and push to GitHub Pages:

```bash
git add -A
git commit -m "Publish blog post: Your Article Title"
git push origin main
```

## 3. Weekly LinkedIn Repurposing Cadence (3 Posts/Week)
- **Monday:** Spark / engineering question or timely AI observation (120–180 words)
- **Wednesday:** Publish blog article + post a crisp 5-bullet LinkedIn summary linking to the article
- **Friday:** Pull one visual, equation intuition, or comparison table from Wednesday's post as a standalone takeaway

Use LinkedIn's native scheduler (clock icon next to **Post**) to queue all 3 posts in one 15-minute session. Keep private LinkedIn drafts in your Google Drive Content Calendar / LinkedIn Pack or inside the gitignored `drafts/` folder.
