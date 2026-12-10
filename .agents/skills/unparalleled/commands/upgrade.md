# /unparalleled upgrade <path|url>

Run commands from the project root. `$U` is this skill's folder and `$D` the discipline skill's (`unparalleled-website` or `unparalleled-ui`), wherever your agent installed them, for example `.agents/skills/unparalleled`.

Overhaul an existing website or interface. The identity may change, but only after the human approves a new direction. The work runs through the full pipeline in SKILL.md, with a measured baseline first.

## Steps

0. **Existing system.** Run `node $U/scripts/detect-design-system.mjs <root>`. If it reports an established system, or the user names one, ask before anything else: does this upgrade stay inside the system (the default) or may it change the system? Inside the system, follow the system-bound rules in [existing design system](../references/existing-design-system.md): the direction changes composition, task flow, states and copy, never the system's tokens or components. Changing a system someone else owns needs their approval, recorded with who gave it.
1. **Baseline (read-only).** Find the stylesheets, pages and scripts. Capture the current state with the discipline skill's `scripts/capture.mjs` (1440, 768 and 390 widths, plus reduced motion). Then run:
   `node $U/scripts/audit.mjs --css '<src>/**/*.css' --html '<src>/**/*.html' --scripts '<src>/**/*.{js,ts,tsx}' --capture <round-dir> --out evidence/baseline-audit.json`
   Open every screenshot. Record what works and must survive (brand marks, content people rely on, URLs, features).
2. **Diagnose.** Group findings by root cause, not by rule. Include the craft gap: capture.mjs's `display-timid`, `boxed-ui`, `asset-poor` and `hero-visual-weak` findings measure the distance to award-level pages ([art direction and polish](../references/art-direction-polish.md)). Six `body-line-height` findings usually come from one missing type system. Write a short diagnosis in plain words: what the page fails to do for its visitor, with evidence paths.
3. **Intake.** Run the prompt architect on the user's words plus the diagnosis ([prompt architect](../references/prompt-architect.md)). Read the intent with `node $U/scripts/intent.mjs "<brief>" --json --out evidence/intent.json`.
4. **Reason.** Write `design-reasoning.md` (all nine steps). Where the baseline already does something well, the decision can be "keep", with the evidence. Each identity decision is keep or change; a change gets the For and Against block ([think before you design](../references/think-before-you-design.md)). `node $U/scripts/ledger-check.mjs` must pass.
5. **Direction review.** Show the human the diagnosis, the ledger's key decisions, and a `design.html` specimen built on `tokens.css` from `node $U/scripts/brandkit.mjs`. A "No" means refine. Never build an unapproved identity change.
6. **Build** in slices: tokens and type first (global effect, low risk), then layout and rhythm, then assets and section transitions, then motion and micro-interactions, then copy. Run a critique loop on captures after each slice ([creative direction, critique loop](../references/creative-direction.md)). Re-run the audit after each slice and keep the reports.
7. **Verify** with `--expect brandkit.json --strict`, then compare against the baseline. Report the counts per dimension before and after, and every finding still open with its reason.
8. **Human review** with [review](review.md).

## Done means

Strict audit passes, or each remaining finding is recorded with a reason the human accepted. Before/after captures at every width have been opened. Reduced-motion and keyboard runs are recorded. No content, URL or feature disappeared without the user agreeing.
