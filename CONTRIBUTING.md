# Contributing

Thank you for helping. Issues, suggestions and pull requests are all welcome. Please follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up

Requires Node.js 20+. Rust and Python are needed only for the audit and the Color Intelligence Layer.

```bash
git clone https://github.com/Phantom-Con-Artist/unparalleled-skillset.git
cd unparalleled-skillset
npm install
npm test               # unit, browser and engine tests
npm run validate-all   # skill structure, local links, shared files in sync
npm run check-contrast # contrast fixtures
```

Browser tests run when Playwright is available (`node .agents/skills/unparalleled-website/scripts/capture.mjs --install`) and are skipped otherwise.

## Rules that are easy to miss

- **Shared skill files live in `.agents/shared/`.** Edit them there, then run `npm run skills:sync`. Editing a skill's own copy fails `validate-all`.
- **After any Rust change**, run `npm run audit:build`. It rebuilds the WebAssembly reproducibly and updates its checksum; commit both files. `npm run audit:verify` must pass.
- **The intent model's committed copy is in the core skill.** Run `npm run intent:sync` before Python work; never commit the Python copy.
- **Keep the two intent runtimes identical.** A change to `intent.py` needs the same change in `engine/intent/index.mjs`.

## Changing what the skills tell an agent

Skill text changes what models build, so show the effect, not only the wording:

- Say which behaviour you are changing and why, ideally with a capture of a page built before and after.
- Prefer one clear instruction over several bans. Bans move the default rather than removing it.
- Keep the essentials near the top of a `SKILL.md`; low-effort runs read only the first few thousand characters.
- Engine values and check results are measurements. Never present them as quality scores.

## Pull requests

Branch from `main`, keep each pull request to one change, and make sure the checks above pass. The `verify` workflow runs them again on GitHub. Describe what changed and how you checked it.

## Reporting security problems

Please do not open a public issue. See [SECURITY.md](SECURITY.md).
