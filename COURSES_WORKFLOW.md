# Courses Hub Workflow & Numbering Standard

The **Courses & Open Courseware** hub (`/courses/`) uses a zero-dependency static generator (`scripts/build-courses.mjs`) driven by JSON files under `content/courses/` — matching the repository's `content/posts/` + `scripts/build-blog.mjs` pattern. Adding a new course requires zero manual HTML editing.

## 1. Consistent Numbering Taxonomy

| Series Prefix | Series Name | Intended Scope | Example Code |
| :--- | :--- | :--- | :--- |
| `SC-XX` | Short Courses | Intensive professional / research tracks (12–18 h core + optional M0 primer) | `SC-01` |
| `GS-XX` | Graduate Seminars | MSc / PhD thematic seminar modules | `GS-01` |
| `UG-XX` | Undergraduate Modules | BSc Electrical & Electronics Engineering OBE course kits | `UG-01` |

Inside every course:
- **Modules:** `M0` (optional prerequisite primer) followed by `M1`, `M2`, …, `Mn`.
- **Sections:** `<module>.<section>` (e.g., `0.1`–`0.7`, `1.1`–`1.5`, `3.1`–`3.4`).
- **Labs:** `Lab 0` (ungraded diagnostic warm-up, when present) and `Lab 1`–`Lab n` aligned 1-to-1 with modules and interactive tools / Colab notebooks.
- **Learning Outcomes:** `CLO-0a`, `CLO-0b` (primer) and `CLO-1`, `CLO-2`, … aligned with Outcome-Based Education (OBE) and Bloom's Taxonomy.
- **Laws & Physical Bounds:** `F01`–`Fxx` for foundational conservation/causality laws; `L01`–`Lxx` for canonical course-level physical limits.

## 2. Adding a New Course (4 Steps)

1. **Stage public student files only** under `courses/<slug>/materials/`:
   - `book/` (compiled reader PDF)
   - `manuals/` (student lab manual, quick-reference sheet PDFs)
   - `notes/` (per-module lecture note PDFs)
   - `slides/` (per-module slide deck PPTX/PDF files)
   - `notebooks/` (executed `.ipynb` notebooks — automatically linked to Google Colab)
2. **Create** `content/courses/<code-lowercase>-<slug>.json` following the schema of `content/courses/sc-01-metasurfaces-theory.json`.
3. **Register** the new JSON filename inside `content/courses/catalog.json` (`"courses": [...]`).
4. **Build and verify:**
   ```bash
   node scripts/build-courses.mjs
   ```
   The generator automatically:
   - Runs the public-only privacy & integrity gate (blocks restricted files, editable Office word-processor source bundles, or private cloud identifiers).
   - Verifies every referenced local asset exists and computes exact file sizes.
   - Builds `courses/index.html`, `courses/<slug>/index.html`, and `courses/courses.json`.
   - Generates Open Graph cards (`courses/assets/og-*.png`) via `scripts/generate-og.py`.
   - Syncs the featured course showcase inside `index.html` (`#teaching`).

## 3. Public-Only Release Checklist

Before committing any course update, confirm:
- Only **student-facing, ready-to-share** files (PDFs, presentation decks, and executed Jupyter/Colab notebooks) are placed inside `courses/<slug>/materials/`.
- Worked instructor answer keys, restricted examination packs, editable authoring source files, and links to private cloud archive folders **stay strictly offline / private**.
- Every `colabUrl` points to a real `.ipynb` path on the `main` branch of this repository.
- Every relative MetaLab or Blog link resolves correctly from `courses/<slug>/index.html`.
