<p align="center">
  <img src="assets/unparalleled-mark.svg" width="132" height="90" alt="Unparalleled: a hand-drawn eye with a red iris">
</p>

<h1 align="center">Unparalleled</h1>

<p align="center">Design skills with a point of view.<br>Build with your agent. Review the work together.</p>

<p align="center"><b>impeccable makes the page excellent. Unparalleled makes sure it is not the page your category already has.</b><br><a href="https://unparalleled.pages.dev/docs/with-impeccable/">How the two differ, with measurements</a></p>

<p align="center">
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-1.4.0-111111?style=flat-square" alt="Version 1.4.0"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-%E2%89%A520-111111?style=flat-square" alt="Node.js 20 or newer"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-e3000f?style=flat-square" alt="MIT license"></a>
  <a href="guides/unparalleled.md"><img src="https://img.shields.io/badge/design_skills-3-e3000f?style=flat-square" alt="Three design skills"></a>
  <a href="guides/studio.md"><img src="https://img.shields.io/badge/Studio-local_browser_tools-111111?style=flat-square" alt="Studio local browser tools"></a>
</p>

<p align="center">
  <a href="#start-here">Quick start</a> ·
  <a href="guides/unparalleled.md">Skill manual</a> ·
  <a href="guides/studio.md">Studio manual</a> ·
  <a href="docs/installation.md">Installation</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

Unparalleled helps coding agents design websites and working interfaces around the actual product. It turns a loose prompt into a high-performance brief, writes the product truth and a standards-based design system (`product.md`, `design.md`, `design.html`), chooses color with the Color Intelligence Layer, then builds and checks the result against that system. You approve the design before development and the working product before delivery.

**Unparalleled Studio** brings the conversation onto your running page: pick an element, describe a change, let your existing agent edit the source, then keep or undo the result.

## Start here

Requires **Node.js 20+**, npm and a supported coding agent. Run these commands inside your project. Downloads use this GitHub repository.

```bash
npx github:Phantom-Con-Artist/unparalleled-skillset setup
npx github:Phantom-Con-Artist/unparalleled-skillset doctor
```

<details>
<summary><strong>What you need, and what still works without it</strong></summary>

| Piece | Needed for | Without it |
| --- | --- | --- |
| **Node.js 20+ and npm** | The installer, the skill scripts (contrast checks, tokens, intent read, design audit) and Studio | Required. Your project does not need to be a JavaScript project: Node runs the tooling only. |
| **A browser tool:** Playwright (`capture.mjs --install` fetches it into a user cache) or a Playwright/browser MCP in your agent | The screenshot loop: rendered review at phone, tablet and desktop widths, `check-design-sync.mjs` | The agent does a source-only review, lists what it could not see, and does not describe screenshots it did not take. Static checks and the audit still run. |
| **Python 3.11+** (`npm run color:setup`) | The Color Intelligence MCP server and CLI: palettes from aesthetic terms, contrast certificates | Colour is derived by hand in OKLCH and every pair is measured with the bundled Node contrast check. The intent model also runs in Node, so `/unparalleled intent` works. |
| **Rust** | Only for rebuilding the audit WebAssembly from source | Not needed. The prebuilt `.wasm` ships with the skill; `npm run audit:verify` confirms it matches the source. |
| **Blender, image or video tools** | 3D, generated imagery and Remotion pipelines, only when a brief asks for them | The agent checks what is available and does not block unrelated work. |

`doctor` reports Node.js, the screenshot browser, Blender and Remotion. `npm run color:doctor` reports the Color Intelligence runtime.

</details>

Start a new agent session after installation. Ask for the applicable skill:

> Use unparalleled-website to build our botanical research website. Start with the prompt architect, write product.md and design.md, and show me design.html before you build. Develop progressively with Playwright checks and human review.

For an application, use `unparalleled-ui`. You can name the skill in plain language or use your agent's skill picker.

<details>
<summary><strong>Install one skill, choose an agent, or update</strong></summary>

```bash
# Choose the surface
npx github:Phantom-Con-Artist/unparalleled-skillset install website
npx github:Phantom-Con-Artist/unparalleled-skillset install ui

# Choose integrations or preview the installation
npx github:Phantom-Con-Artist/unparalleled-skillset install all --agent claude,codex
npx github:Phantom-Con-Artist/unparalleled-skillset install all --dry-run

# Install across projects, or refresh an existing installation
npx github:Phantom-Con-Artist/unparalleled-skillset install all --global
npx github:Phantom-Con-Artist/unparalleled-skillset update

# Projects with an established design system: load the skills only when you ask for them
npx github:Phantom-Con-Artist/unparalleled-skillset install all --manual-only
```

The installer copies skills and adds managed routing notes. It preserves unrelated project instructions and backs up overwritten content. It does not change agent credentials, trust or permissions. The optional Claude Code hook changes project settings only when explicitly requested with `hook --write`.

[Installation, options and recovery →](docs/installation.md)

</details>

## Commands

Type these in Claude Code (or name them in any agent that reads skills):

| Command | Does |
| --- | --- |
| `/unparalleled upgrade ./site` | Measure, diagnose, re-direct with your approval, rebuild and verify an existing site or UI |
| `/unparalleled polish ./site` | Raise craft without changing identity: type scale, rhythm, contrast, motion safety, copy |
| `/unparalleled audit ./site` | Report only: deterministic audit plus rendered review |
| `/unparalleled intent "calm cyberpunk, ultra professional"` | Read a brief into design axes, terms, the typical palette to beat, cliché warnings, fonts and parameters |
| `/unparalleled brandkit "<brief>"` | Run the design reasoning ledger to tokens, type, rhythm, motion and voice |
| `/unparalleled palette`, `copy`, `motion`, `brief`, `review` | Focused passes on one discipline, intake only, or presenting evidence |

The same engines run from the terminal with no setup:

```bash
npx github:Phantom-Con-Artist/unparalleled-skillset intent "warm ceramics studio, slightly playful"
npx github:Phantom-Con-Artist/unparalleled-skillset audit ./site --capture evidence/captures/round-1 --strict
npx github:Phantom-Con-Artist/unparalleled-skillset brandkit "<brief>" --name "Product" --out-dir brand
```

**Intent model.** A static sentence embedding distilled from a sentence transformer, with linear heads trained on 8,000 measured caption-to-palette pairs (PAT), project-authored anchors and teacher distillation. It reads modifiers ("ultra", "slightly", "not too", "avoid") and returns eleven axes (lightness, chroma, temperature, contrast, hue spread, energy, formality, density, expressiveness, technicality, era) with the words that moved each, plus Google Fonts candidates and starting parameters for type scale, spacing rhythm, negative space and motion. It needs no dependencies and runs offline. Its evaluation is in the model manifest and [training/README.md](packages/color-intelligence/training/README.md).

**Audit.** Rust compiled to WebAssembly: contrast (WCAG 2.2 + APCA), type scale fit, rhythm, color discipline, motion safety in CSS and JavaScript (Lenis, GSAP, Barba), static WCAG checks, copy clarity and negative space measured from screenshots. Same input, same report. [What it checks →](packages/audit/README.md)

**Palette library.** Sanzo Wada's 348 colour combinations (1933–34) and 949 common colour names, measured. It finds the partners Wada chose for a colour close to your product's own, names colours in plain words, and maps a combination onto screen roles with every contrast pair measured: `node .agents/skills/unparalleled/scripts/palette-library.mjs for "#b5651d"`. [How the skills use it →](.agents/skills/unparalleled/references/palette-library.md)

**Motion inspector.** Shows how a page moves: the libraries it runs, every animation's duration and easing, what is scrubbed, triggered or pinned as you scroll, and a frame strip of one interaction. Use it to learn from a reference's timing, or to check your own build: `node .agents/skills/unparalleled-website/scripts/inspect-motion.mjs --url <page> --out motion`.

**Think before you design.** Every skill sizes its decisions first. Small ones are just made, visible ones get a line, and the few identity decisions get options (including the default), a case for, a case against written as a pre-mortem, and a weighing. The agent stops to ask only when a trigger it can point to is true. [The rule →](.agents/skills/unparalleled/references/think-before-you-design.md)

## Two skills, one design discipline

| | Unparalleled Website | Unparalleled UI |
| --- | --- | --- |
| **Use for** | Public websites, portfolios, landing pages and product stories | Applications, dashboards, tables, editors, forms and settings |
| **Design around** | The offer, a product-specific demonstration and the visitor's journey | The actual task, data relationships, decisions and recovery |
| **Production** | 2D, 3D or hybrid; illustration, meaningful motion and kinetic text when useful | Product-derived components, readable density, keyboard/touch use and complete states |
| **Read the skill** | [unparalleled-website](.agents/skills/unparalleled-website/SKILL.md) | [unparalleled-ui](.agents/skills/unparalleled-ui/SKILL.md) |

Each skill is independently installable and includes its own references, templates and tools. The agent recommends a stack from the project context; your explicit choices take precedence.

## From your prompt to a working experience

```mermaid
flowchart LR
  A[Your prompt] --> B[Prompt architect subagent + intent model]
  B --> C[High-performance prompt]
  C --> D[product.md + vocabulary]
  D --> R[Design reasoning ledger → brand kit]
  R --> E[design.md]
  E --> F[design.html]
  F --> G{Playwright + your review}
  G -- No: refine --> E
  G -- Yes --> H[Build]
  H --> I{Audit + Playwright: matches design.md and brand kit?}
  I -- No: refine --> H
  I -- Yes --> J[Your review → delivery]
```

`design.md` is written in a fixed order, one professional discipline per section: brand personality, **color** (through the Color Intelligence Layer), **typography**, **spatial and layout**, **negative space**, **visual assets** (2D image and vector, or 3D through Blender), components, UX and information architecture, responsive, motion, accessibility (WCAG 2.2 AA) and conversion. Each discipline has its own reference with the standards to fetch, **allowed practice** and **banned practice**. Negative space governs them all: every element must earn its place.

Two reviews work together at each gate. The **inner loop** renders, measures and repairs with Playwright: `check-design-sync.mjs` proves a page implements design.md's tokens, fonts and noise budget, and `capture.mjs` flags template tells, visual noise and, on public pages, the craft gap to award-level sites (timid display type, boxed layouts, missing assets, a weak opening visual). The **outer loop** brings design.html, and later the working product, to you. A "no" always returns to refinement. Local fixes inherit the approved design.

Shapes are chosen per role. Pills, rounded components, square edges and other forms are available when they fit the product and task. Scores and scripts help compare decisions; accessibility, rendered behavior and your approval remain separate checks.

## Color Intelligence Layer

`packages/color-intelligence` is an offline palette engine with a local MCP server. It turns aesthetic terms into role-based palettes, keeps your brand colors locked, and certifies the declared text and UI pairs against WCAG 2.2 (with APCA as supplementary guidance).

**Status: local alpha (`0.3.0a1`, Apache-2.0).** Imported in full from the Color Engine project (research, training and data included). Free-form briefs now route through the intent model when no vocabulary term matches. It is offline at runtime and needs no API keys or network. The bundled model has 117 aesthetic terms with 185 aliases and a catalog of 238 palettes. Its 37 runtime tests pass, including a real MCP stdio round trip. What it does not do yet: its aesthetic similarity scores are uncalibrated, and no bundled palette has an independent human aesthetic approval. Certificates cover only the declared role pairs, not a whole page.

```bash
npm run color:setup    # Python 3.11+: builds packages/color-intelligence/.venv and registers the MCP server in .mcp.json
npm run color:doctor   # model, vocabulary and catalog facts
npm run test:color     # runtime tests
```

**How the skills use it.** Color is the first visual step of `design.md`, right after brand personality ([color.md](.agents/skills/unparalleled-website/references/intelligence/color.md)):

1. Personality traits become weighted vocabulary terms (`vocabulary`), and existing brand colors become `locked_roles`.
2. `generate_palette` runs with the real body size and weight from typography, at level AA or AAA. The agent reads `status`, `changes`, `unresolved` and the certificate.
3. `analyze_palette` with every real pairing (status, focus, selection, borders) extends the certificate to the full role set.
4. The raw JSON is saved as evidence. The contract records `design.color_intelligence.mode` as `mcp`, `cli` or `fallback`, and the design gate refuses a record without the evidence file, or a fallback without a stated reason.
5. Rendered pages are still measured: `check-contrast.mjs` checks composited pairs, and `check-design-sync.mjs` checks that the built page uses the approved color tokens.

Both examples carry real engine output in `examples/*/color/analyze.json`. The agent connects through the MCP server when it's registered, through the CLI on PATH otherwise, and as a last resort uses hand-derived OKLCH with measured pairs.

[How to brief, review and resume work →](guides/unparalleled.md)

## Unparalleled Studio

<img src="assets/readme/studio-review.webp" width="1440" alt="Unparalleled Studio on its fictional Fieldwork practice page, showing a selected change and Keep edit / Undo source edit controls">

*Studio's included practice page. The Activity panel shows a source change ready for review.*

```bash
# Try the included practice page
npx github:Phantom-Con-Artist/unparalleled-skillset studio --demo --port 4310

# Or attach Studio while serving a static project
npx github:Phantom-Con-Artist/unparalleled-skillset studio --root ./my-site --port 4310
```

Open the printed URL. Copy the printed instruction to your coding agent, keep it listening, then use **Pick** for an element or **Page** for a broader instruction. Review the result in **Activity** and choose **Keep edit** or **Undo source edit**.

Studio includes computed-style inspection, source-location hints, a durable request queue, guarded source edits, multi-file transactions, reference picking and an MCP server. It uses your existing agent; the browser overlay does not run a model or automatically wake an ended conversation.

Use the development-only Vite adapter for Vite projects. Static serving does not compile framework source. [The Studio manual](guides/studio.md) covers setup, the agent loop, Vite, MCP, references, patch files and troubleshooting.

## Works with your agent

The installer supports **Codex, Claude Code, Cursor, GitHub Copilot, Gemini CLI, Antigravity, Windsurf, Devin, OpenCode, Cline, Roo Code and Kiro**. Detection finds local executables/configuration; it does not prove an agent is logged in or that every integration offers identical capabilities.

A browser is needed for rendered review. Blender/MCP, image generation and motion renderers are used when the chosen pipeline needs them. They are not silently installed with the skills. If delegation or another capability is unavailable, the agent reports the limit instead of fabricating evidence.

## Manuals and references

| Guide | What you will find |
| --- | --- |
| [Unparalleled manual](guides/unparalleled.md) | Installation, useful prompts, brand-kit review, progressive work, local fixes and validation tools |
| [Studio manual](guides/studio.md) | Page picking, agent connection, Vite, MCP, source patches, references and recovery |
| [Installation reference](docs/installation.md) | Command options, discovery paths, updates, backups and optional prompt hook |
| [Design intelligence](.agents/skills/unparalleled-website/references/intelligence/README.md) | Standards, allowed and banned practice per discipline |
| [Design reasoning ledger](.agents/skills/unparalleled/references/design-reasoning.md) | The nine-step reasoning an agent completes before a brand kit |
| [Motion engineering](.agents/skills/unparalleled/references/motion-engineering.md) | Lenis, GSAP ScrollTrigger, SplitText, scroll-driven CSS, page transitions, reduced motion |
| [Copy and positioning](.agents/skills/unparalleled/references/copy-positioning.md) | Naming, headline, value statement, CTA and plain language |
| [WCAG 2.2 checklist](.agents/skills/unparalleled/references/wcag-checklist.md) | Every criterion mapped to an audit rule or a rendered check |
| [Architecture](docs/ARCHITECTURE.md) | Repository map, pipeline and engines |
| [Changelog](CHANGELOG.md) | What changed in 1.4.0 |

## Development

```bash
git clone https://github.com/Phantom-Con-Artist/unparalleled-skillset.git
cd unparalleled-skillset
npm install
npm test
npm run validate-all
npm run check-contrast
```

`validate-all` checks skill structure and local links. `check-contrast` without input checks reference fixtures. Neither certifies a generated interface; inspect the render and measure its actual foreground/background pairs.

The repository contains the installer (`bin/`, `lib/`), standalone skills (`.agents/skills/`), Studio packages (`packages/`), and runnable examples (`examples/`). The website, its demo sites and the Color Engine research live in a separate repository, [unparalleled-site](https://github.com/Phantom-Con-Artist/unparalleled-site), so a clone of the skills stays small. Legacy unused layout fragments and retired catalog stubs have been removed; the examples remain illustrative, not universal design presets.

## Community

Issues and suggestions make this project better. Thank you to everyone who reads the code closely and takes the time to write.

**Special thanks to [John Cox](https://github.com/jcc2010)**. He read the 1.4.0 release closely and suggested, in [issue #1](https://github.com/Phantom-Con-Artist/unparalleled-skillset/issues/1), that the skills:
- respect an existing design system
- make the audit's WebAssembly verifiable
- slim the repository
- document the prompt hook
- list prerequisites up front

Each suggestion is now part of the project: system-bound mode and `--manual-only` installs, a reproducible and checksummed audit build, a repository that clones about six times smaller, and clearer installation docs.

[MIT License](LICENSE) · Created by [Subhradeep Sarkar](https://github.com/Phantom-Con-Artist)
