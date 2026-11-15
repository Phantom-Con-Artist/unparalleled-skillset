# /unparalleled motion <path>

Run commands from the project root. `$U` is this skill's folder and `$D` the discipline skill's (`unparalleled-website` or `unparalleled-ui`), wherever your agent installed them, for example `.agents/skills/unparalleled`.

1. `node $U/scripts/audit.mjs --css <css> --scripts <js> --json`, then read the `interaction` dimension (libraries found, whether a reduced-motion branch exists) and the `motion/*` findings.
2. Read the motion profile from the intent read or brandkit (`parameters.motion`). Choose patterns from [motion engineering](../references/motion-engineering.md). Each pattern names the question it answers. Drop any motion that answers nothing.
3. Implement with Lenis on the GSAP ticker (when smooth scroll applies), ScrollTrigger and SplitText, or CSS scroll-driven animations for simple reveals. Hold every timeline in `gsap.matchMedia()` with a reduced branch.
4. Verify by re-running the audit, recording a screen capture of the scroll, opening the reduced-motion capture, and running a 4× CPU-throttled trace on the heaviest section. Report the frame rate you measured, or say it is unmeasured.
