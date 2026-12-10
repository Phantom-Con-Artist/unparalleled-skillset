<p align="center">
  <img src="assets/unparalleled-mark.svg" width="132" height="90" alt="Unparalleled: a hand-drawn eye with a red iris">
</p>

<h1 align="center">Unparalleled</h1>

<p align="center">Design skills for coding agents.<br>Build websites and app screens around the real product, not the page your category already has.</p>

<p align="center">
  <a href="https://unparalleled.pages.dev"><img src="https://img.shields.io/badge/website-unparalleled.pages.dev-e3000f?style=flat-square" alt="Website: unparalleled.pages.dev"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/version-1.4.0-111111?style=flat-square" alt="Version 1.4.0"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-%E2%89%A520-111111?style=flat-square" alt="Node.js 20 or newer"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-e3000f?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <a href="https://unparalleled.pages.dev">Website</a> ·
  <a href="#before-and-after">Before and after</a> ·
  <a href="#built-with-unparalleled">Showcase</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

Unparalleled is a set of skills your coding agent reads before it designs. It turns a loose prompt into a brief, works out what the page must do for whom, and decides the few things that make or break a design deliberately: the opening, the palette, the type, the signature element and the primary action. Then it builds, captures the result in a real browser, and fixes what the screenshots show. You approve the direction before development and the working page before delivery.

It works with Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI and more. **impeccable makes the page excellent; Unparalleled makes sure it is not the page your category already has** ([how the two differ, with measurements](https://unparalleled.pages.dev/docs/with-impeccable/)).

## Before and after

Same brief, same model, run once without any skill and once with Unparalleled only. These are examples, not a controlled study; the [gallery](https://unparalleled.pages.dev/gallery/) shows every model's pair.

| Without a skill | With Unparalleled |
| --- | --- |
| <img src="assets/showcase/leith-plain.webp" alt="Leith Tool Library without a skill: warm off-white page, dark headline, rust button and a teal stats strip"> | <img src="assets/showcase/leith-unparalleled.webp" alt="Leith Tool Library with Unparalleled: navy ground, condensed white and yellow headline, the tool count as a giant outlined numeral"> |
| **Leith Tool Library**, Claude Sonnet 5.5 at low effort, no assets supplied. The default paper-and-rust palette and card grids. | The library's real numbers set as type, three colour grounds and no drawn illustrations. |
| <img src="https://raw.githubusercontent.com/Phantom-Con-Artist/unparalleled-site/main/apps/unparalleled/public/gallery/demeter-sonnet-vanilla-hero.webp" alt="Demeter restaurant without a skill, Claude Sonnet"> | <img src="https://raw.githubusercontent.com/Phantom-Con-Artist/unparalleled-site/main/apps/unparalleled/public/gallery/demeter-sonnet-unparalleled-hero.webp" alt="Demeter restaurant with Unparalleled, Claude Sonnet"> |
| **Demeter**, Claude Sonnet, photographs supplied. Text left, plate right, small type. | The name at full width, the plate breaking into it. |
| <img src="https://raw.githubusercontent.com/Phantom-Con-Artist/unparalleled-site/main/apps/unparalleled/public/gallery/demeter-hydrogen-vanilla-hero.webp" alt="Demeter restaurant without a skill, Gemini"> | <img src="https://raw.githubusercontent.com/Phantom-Con-Artist/unparalleled-site/main/apps/unparalleled/public/gallery/demeter-hydrogen-unparalleled-hero.webp" alt="Demeter restaurant with Unparalleled, Gemini"> |
| **Demeter**, Gemini 4 Hydrogen, photographs supplied. A split hero with a gold serif name. | The plate fills the frame, then three grounds taken from the photographs. |

## Built with Unparalleled

Sites designed and built with these skills.

| | |
| --- | --- |
| <img src="assets/showcase/deity-and-devil.webp" alt="Deity & Devil: a two-sided editorial cover with an engraved portrait split down the middle"> | <img src="assets/showcase/squirrel.webp" alt="Squirrel: a landing page reading Find anything. Break nothing., with folders and files gathering"> |
| **Deity & Devil.** An editorial shop told as a magazine issue, with a seam you move between the two collections. | **Squirrel.** The site for a Linux file manager: find anything, break nothing. |
| <img src="assets/showcase/tundra.webp" alt="Tundra: The honest notebook. headline inside a glowing ring"> | <img src="assets/showcase/creamnet.webp" alt="CreamNet: Every molecule has a charge field. beside a molecule diagram"> |
| **Tundra.** The website for an open-source desktop notebook for Python. | **CreamNet.** A research tool that predicts atomic charges for metal complexes. |
| <img src="assets/showcase/algal-biotech-lab.webp" alt="Algal Biotechnology Laboratory: Microalgal biotechnology, from genes to biofuels, above a row of photographs"> | <img src="assets/showcase/elden-site-of-wisdom.webp" alt="Elden Site of Wisdom: a dark archive cover over a battlefield landscape"> |
| **Algal Biotechnology Laboratory.** A research lab at the Central University of Tamil Nadu. | **Elden Site of Wisdom.** An unofficial fan archive of ELDEN RING lore. Game imagery © BANDAI NAMCO Entertainment Inc. / © FromSoftware, Inc. |

The [website](https://unparalleled.pages.dev) shows more, including Poterie Céleste and Sovereign Quantum.

## Quick start

You need Node.js 20+ and a supported coding agent. Run these inside your project:

```bash
npx github:Phantom-Con-Artist/unparalleled-skillset setup
npx github:Phantom-Con-Artist/unparalleled-skillset doctor
```

Start a new agent session, then ask for the skill that fits:

> Use unparalleled-website to build our botanical research website. Start with the prompt architect, write product.md and design.md, and show me design.html before you build.

Use `unparalleled-ui` for application screens: dashboards, tables, editors, forms and settings.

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

The installer copies the skills and adds managed routing notes. It keeps your other project instructions, backs up anything it overwrites, and never changes agent credentials, trust or permissions. The optional Claude Code prompt hook is added only with `hook --write`. [Installation, options and recovery →](docs/installation.md)

</details>

<details>
<summary><strong>What you need, and what still works without it</strong></summary>

| Piece | Needed for | Without it |
| --- | --- | --- |
| **Node.js 20+ and npm** | The installer, the skill scripts and Studio | Required. Your project does not need to be a JavaScript project. |
| **A browser tool:** Playwright (`capture.mjs --install` fetches it into a user cache) or a browser MCP | Screenshots at phone, tablet and desktop widths | The agent reviews the source only and says what it could not see. Static checks and the audit still run. |
| **Python 3.11+** (`npm run color:setup`) | The Color Intelligence MCP server and CLI | Colour is derived in OKLCH and every pair is measured in Node. The palette library and the intent model also run in Node. |
| **Rust** | Only for rebuilding the audit WebAssembly | Not needed. The prebuilt `.wasm` ships with the skill; `npm run audit:verify` confirms it matches the source. |
| **Blender, image or video tools** | 3D, generated imagery and Remotion, when a brief asks | The agent checks what is available and does not block unrelated work. |

`doctor` reports Node.js, the screenshot browser, Blender and Remotion; `npm run color:doctor` reports the Color Intelligence runtime.

</details>

## What's inside

| | What it is |
| --- | --- |
| **[unparalleled-website](.agents/skills/unparalleled-website/SKILL.md)** | Public websites, portfolios, landing pages and product stories, in 2D, 3D or both |
| **[unparalleled-ui](.agents/skills/unparalleled-ui/SKILL.md)** | Application screens: dashboards, tables, editors, forms, settings and complete states |
| **[unparalleled](.agents/skills/unparalleled/SKILL.md)** (core) | The `/unparalleled` commands, the creative-direction method and the engines below |
| **Intent model** | Reads a brief's words into eleven design axes, fonts and starting parameters; offline, no dependencies |
| **Audit** | Rust compiled to WebAssembly: contrast (WCAG 2.2, APCA), type scale, rhythm, colour, motion safety, copy and negative space. [What it checks →](packages/audit/README.md) |
| **Palette library** | Sanzo Wada's 348 colour combinations and 949 colour names, measured and mapped to screen roles. [How it is used →](.agents/skills/unparalleled/references/palette-library.md) |
| **Motion inspector** | How a page moves: libraries, timings, easings, scroll behaviour and frame strips of an interaction |
| **Capture** | Screenshots at every width, plus the generic tells, drawn stand-ins and craft gaps they show |
| **Color Intelligence Layer** | An offline palette engine and MCP server that certifies contrast pairs (Python, optional) |
| **Studio** | Pick an element on your running page, describe a change, let your agent edit the source, then keep or undo it |

## How it works

```mermaid
flowchart LR
  A[Your prompt] --> B[Prompt architect + intent model]
  B --> C[Brief]
  C --> D[product.md]
  D --> R[Reasoning ledger → brand kit]
  R --> E[design.md]
  E --> F[design.html]
  F --> G{Screenshots + your review}
  G -- No: refine --> E
  G -- Yes --> H[Build]
  H --> I{Audit + screenshots match design.md?}
  I -- No: refine --> H
  I -- Yes --> J[Your review → delivery]
```

- **Think before you design.** Small decisions are made, visible ones get a line, and the few identity decisions get options including the default, a case for, a case against written as a pre-mortem, and a weighing. The agent asks only when a trigger it can point to is true. [The rule →](.agents/skills/unparalleled/references/think-before-you-design.md)
- **Directions from the unlikely end.** The agent writes five directions with the probability that any capable model would make each, and builds from the ones it rates under 10%. The riskiest decision is built first, so the first screenshot judges it.
- **No drawn stand-ins.** Without photographs, the page uses real material, licensed or generated images, or type and colour at full scale. The checks flag hand-drawn SVG illustrations and icon sets.
- **Reviews that rank and stop.** Findings are ranked from a broken floor to polish, judged only from screenshots, compared blind when it is a judgement call, and the loop stops when nothing above polish remains.

`design.md` follows a fixed order of disciplines: brand personality, colour, typography, spatial layout, negative space, visual assets, components, UX, responsive, motion, accessibility (WCAG 2.2 AA) and conversion. Each has its own reference with standards, allowed practice and banned practice.

## Commands

Type these in Claude Code, or name them in any agent that reads skills:

| Command | Does |
| --- | --- |
| `/unparalleled upgrade ./site` | Measure, diagnose, re-direct with your approval, rebuild and verify an existing site or UI |
| `/unparalleled polish ./site` | Raise craft without changing identity: type scale, rhythm, contrast, motion safety, copy |
| `/unparalleled audit ./site` | Report only: deterministic audit plus rendered review |
| `/unparalleled intent "calm cyberpunk, ultra professional"` | Read a brief into design axes, terms, the typical palette to beat, cliché warnings and fonts |
| `/unparalleled brandkit "<brief>"` | Run the reasoning ledger to tokens, type, rhythm, motion and voice |
| `/unparalleled palette`, `copy`, `motion`, `brief`, `review` | Focused passes on one discipline, intake only, or presenting evidence |

The engines also run from the terminal:

```bash
npx github:Phantom-Con-Artist/unparalleled-skillset intent "warm ceramics studio, slightly playful"
npx github:Phantom-Con-Artist/unparalleled-skillset audit ./site --capture evidence/captures/round-1 --strict
node .agents/skills/unparalleled/scripts/palette-library.mjs for "#b5651d"
node .agents/skills/unparalleled-website/scripts/inspect-motion.mjs --url <page> --out motion
```

<details>
<summary><strong>The engines in detail</strong></summary>

**Intent model.** A static sentence embedding distilled from a sentence transformer, with linear heads trained on 8,000 measured caption-to-palette pairs (PAT), project-authored anchors and teacher distillation. It reads modifiers ("ultra", "slightly", "not too", "avoid") and returns eleven axes (lightness, chroma, temperature, contrast, hue spread, energy, formality, density, expressiveness, technicality, era) with the words that moved each, plus Google Fonts candidates and starting parameters for type scale, spacing rhythm, negative space and motion. Its evaluation is in the model manifest and [training/README.md](packages/color-intelligence/training/README.md).

**Audit.** Rust compiled to WebAssembly: contrast (WCAG 2.2 and APCA), type scale fit, rhythm, colour discipline, motion safety in CSS and JavaScript (Lenis, GSAP, Barba), static WCAG checks, copy clarity and negative space measured from screenshots. Same input, same report. The build is reproducible, and `npm run audit:verify` confirms the shipped binary matches the source.

**Palette library.** Starts from your product's own colour: finds the Wada colours close to it, lists the partners Wada chose for them, names colours in plain words, and maps a combination onto ground, text, accent and support roles with every contrast pair measured.

**Motion inspector.** Reports the motion stack (GSAP and plugins, Lenis, page transitions, Three.js, Lottie, Rive, Spline, Framer, Webflow), every CSS and Web Animation with its duration and easing, what is scrubbed, triggered or pinned as you scroll, whether reduced motion is honoured, and a deterministic frame strip of one interaction. Learn the timing from a reference; never copy its code or assets.

**Color Intelligence Layer.** `packages/color-intelligence`, a local alpha (`0.3.0a1`, Apache-2.0): an offline palette engine with an MCP server that turns aesthetic terms into role-based palettes, keeps brand colours locked and certifies declared pairs against WCAG 2.2. Its similarity scores are uncalibrated, and certificates cover only the declared pairs. Set it up with `npm run color:setup` (Python 3.11+).

</details>

## Studio

<img src="assets/readme/studio-review.webp" width="1440" alt="Unparalleled Studio on its fictional Fieldwork practice page, showing a selected change and Keep edit / Undo source edit controls">

Studio brings the conversation onto your running page. Pick an element or the whole page, describe the change, and your existing agent edits the source. Review it in **Activity**, then **Keep edit** or **Undo source edit**.

```bash
npx github:Phantom-Con-Artist/unparalleled-skillset studio --demo --port 4310        # the practice page
npx github:Phantom-Con-Artist/unparalleled-skillset studio --root ./my-site --port 4310
```

Studio includes computed-style inspection, source-location hints, a durable request queue, guarded multi-file edits, reference picking, a Vite adapter and an MCP server. It uses your agent; the overlay runs no model of its own. [Studio manual →](guides/studio.md)

## Works with your agent

The installer supports **Codex, Claude Code, Cursor, GitHub Copilot, Gemini CLI, Antigravity, Windsurf, Devin, OpenCode, Cline, Roo Code and Kiro**. Detection finds local executables and configuration; it does not prove an agent is logged in. When a capability such as a browser, Blender or delegation is missing, the agent reports the limit instead of inventing evidence.

## Documentation

| Guide | What you will find |
| --- | --- |
| [Unparalleled manual](guides/unparalleled.md) | Useful prompts, brand-kit review, progressive work, local fixes and validation tools |
| [Studio manual](guides/studio.md) | Page picking, agent connection, Vite, MCP, source patches, references and recovery |
| [Installation reference](docs/installation.md) | Command options, discovery paths, updates, backups and the optional prompt hook |
| [Think before you design](.agents/skills/unparalleled/references/think-before-you-design.md) | Sizing decisions, the case for and against, and when to stop and ask |
| [Creative direction](.agents/skills/unparalleled/references/creative-direction.md) | The method: job, needs, facts, the default to beat, directions, decisions and the critique loop |
| [Design intelligence](.agents/skills/unparalleled-website/references/intelligence/README.md) | Standards, allowed and banned practice for each discipline |
| [Motion engineering](.agents/skills/unparalleled/references/motion-engineering.md) | Lenis, GSAP ScrollTrigger, scroll-driven CSS, page transitions and reduced motion |
| [WCAG 2.2 checklist](.agents/skills/unparalleled/references/wcag-checklist.md) | Every criterion mapped to an audit rule or a rendered check |
| [Architecture](docs/ARCHITECTURE.md) | Repository map, pipeline and engines |

## Development

```bash
git clone https://github.com/Phantom-Con-Artist/unparalleled-skillset.git
cd unparalleled-skillset
npm install
npm test               # unit, browser and engine tests
npm run validate-all   # skill structure and local links
npm run check-contrast # reference contrast fixtures
```

The repository holds the installer (`bin/`, `lib/`), the skills (`.agents/skills/`, with shared files in `.agents/shared/`), the Studio packages and engines (`packages/`) and examples (`examples/`). The website, its demo sites and the Color Engine research live in [unparalleled-site](https://github.com/Phantom-Con-Artist/unparalleled-site), so a clone of the skills stays small.

## Community

Issues and suggestions make this project better. Thank you to everyone who reads the code closely and takes the time to write. See [CONTRIBUTING.md](CONTRIBUTING.md) to get started, the [Code of Conduct](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) to report a vulnerability privately.

**Special thanks to [John Cox](https://github.com/jcc2010)**. He read the 1.4.0 release closely and suggested, in [issue #1](https://github.com/Phantom-Con-Artist/unparalleled-skillset/issues/1), that the skills:
- respect an existing design system
- make the audit's WebAssembly verifiable
- slim the repository
- document the prompt hook
- list prerequisites up front

Each suggestion is now part of the project: system-bound mode and `--manual-only` installs, a reproducible and checksummed audit build, a repository that clones about six times smaller, and clearer installation docs.

[MIT License](LICENSE) · Created by [Subhradeep Sarkar](https://github.com/Phantom-Con-Artist) · [unparalleled.pages.dev](https://unparalleled.pages.dev)
