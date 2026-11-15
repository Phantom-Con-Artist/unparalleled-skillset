# Architecture

```
unparalleled-skillset/
├── .agents/
│   ├── skills/
│   │   ├── unparalleled/            core skill: /unparalleled commands, pipeline, engines (always installed)
│   │   │   ├── SKILL.md             command router + fixed pipeline + invariants
│   │   │   ├── commands/            upgrade, polish, audit, intent, brandkit, palette, copy, motion, brief, review
│   │   │   ├── references/          design reasoning ledger, prompt architect, motion engineering,
│   │   │   │                        copy & positioning, WCAG 2.2 checklist, reference techniques
│   │   │   ├── engine/intent/       Node runtime for the intent model + model files (mirrored from Python package)
│   │   │   ├── engine/audit/        Node host + unparalleled_audit.wasm (built from packages/audit)
│   │   │   ├── scripts/             intent.mjs, audit.mjs, brandkit.mjs, ledger-check.mjs, validate-skill.mjs
│   │   │   └── templates/           design-reasoning.template.md
│   │   ├── unparalleled-ui/         discipline skill: application interfaces
│   │   └── unparalleled-website/    discipline skill: public websites
│   └── shared/                      single source for files both discipline skills carry (npm run skills:sync)
├── packages/
│   ├── audit/                       Rust crate: deterministic design audit → WASM + native CLI
│   ├── color-intelligence/          Python Color Intelligence Layer (imported from the Color Engine project)
│   │   ├── color_engine/            runtime: palettes, contrast certificates, MCP server, intent.py
│   │   │   └── resources/intent/    trained intent model (canonical copy)
│   │   ├── training/intent/         intent model training, lexicon, held-out evaluation set
│   │   ├── training/legacy/         v1/v2 aesthetic classifiers (research only)
│   │   ├── data/pat/                PAT caption→palette dataset (MIT)
│   │   ├── research/, review_runs/  reports and evidence from the Color Engine research
│   │   └── tests/
│   └── studio-*/                    Studio: in-browser review and edit requests for agents
├── lib/, bin/                       npm CLI: install, setup, doctor, update, hook, studio, intent, audit, brandkit, ledger, color
├── scripts/                         repo tooling: sync-skills, build-audit, sync-intent-model, setup-color-intelligence
├── tests/                           node --test suites (installer, CLI, contracts, engines, studio)
├── examples/                        demo design records (ui, website, studio)
└── site/                            the Unparalleled website and demo apps (workspace)
```

## The pipeline an agent follows

```
human words
  └─ prompt architect subagent ── intent.mjs ──► prompt-handoff.md (grounded words, intent read, copy + motion brief)
       └─ direction.md: default page to beat, facts inventory, signature artefact, asset system  (creative-direction.md)
       └─ product.md (verified facts)
            └─ design-reasoning.md  intent → color → contrast → brightness → type scale → rhythm → negative space → motion → voice
                 │   (ledger-check.mjs)
                 └─ brandkit.mjs ──► brandkit.json + tokens.css   (Color Intelligence Layer certifies the palette)
                      └─ design.md + design.html ── audit.mjs --expect brandkit.json ── human design review
                           └─ build ── critique loop ×2 (capture.mjs craft findings + three written findings) ── audit.mjs --strict ── human review
```

Autonomous runs (review waived, headless) take the lean path: intent read → direction.md → build to the ambition
floor → critique loop ×2 → audit floor. The audit is a floor; the critique loop on captures is where quality comes from.

## Engines

| Engine | Language | Runs where | Deterministic | Trained |
| --- | --- | --- | --- | --- |
| Intent model | Python (train) → Node + Python (run) | anywhere Node 20+ runs; Python 3.11+ for MCP | yes (fixed weights) | yes: PAT palettes, authored anchors, teacher distillation |
| Audit | Rust → WASM | anywhere Node 20+ runs; native binary optional | yes | no |
| Color Intelligence Layer | Python | after `npm run color:setup` | yes | linear PAT model (pat-ridge-1) |

## Keeping copies in sync

| Copy | Source | Command | Checked by |
| --- | --- | --- | --- |
| Shared skill files in ui and website | `.agents/shared/` | `npm run skills:sync` | `npm run validate-all` |
| Intent model in the core skill | `packages/color-intelligence/color_engine/resources/intent/` | `npm run intent:sync` | `tests/engines.test.mjs` |
| Audit WASM in the core skill | `packages/audit/` | `npm run audit:build` | `tests/engines.test.mjs` (behavior) |
