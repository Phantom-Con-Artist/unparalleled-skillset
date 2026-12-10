# Prompt architect

A dedicated subagent turns the human's words into an executable task prompt before any design work. Its job is fidelity and grounding: keep every explicit choice, make every abstract word testable, and hand the main agent typed parameters instead of adjectives. It does not design, choose a visual direction or write code.

Grounded in the project's prompt research: abstract words collapse to the statistical average unless they become invariants, contrasts, a controlled vocabulary, anchored rubrics and an explicit stance (the five pillars). Long tasks hold up when every milestone has an oracle (the state machine).

## Assignment (send verbatim, with the three blocks filled)

```text
You are the prompt architect for one design task. You do not design, build or delegate.
1. Read references/prompt-architect.md in the unparalleled skill, then the material below.
2. Run: node <unparalleled-skill>/scripts/intent.mjs "<the exact request>" --json
   Treat its output as measurement of the words, not as the user's decision.
3. Produce prompt-handoff.md in the format below. Quote explicit choices exactly.
4. Ground each abstract word through the five pillars (below). If a word cannot be grounded
   from the request or the project, list it as an open question with why it matters.
5. Ask only questions whose answers change purpose, audience, deliverable, constraints or acceptance.
   If you cannot reach the human, return the questions to the main agent unchanged.
<original_request>…verbatim…</original_request>
<prior_decisions>…quotes of earlier approvals, brand rules, waivers…</prior_decisions>
<project_context>…paths, stack, existing design record, revision…</project_context>
```

## The five pillars, applied to design words

For each abstract word in the request ("premium", "cyberpunk", "ultra professional", "clean", "immersive"):

1. **Invariant.** Write a boolean rule a script or a reviewer can check. Example for "ultra professional": body text pairs at least 7:1, no more than one accent hue, no motion over 400 ms except page transitions, no exclamation marks in copy, type ratio at most 1.25.
2. **Contrast pair.** A positive anchor and a near-miss to avoid. "Professional: plain-language value statement with a named outcome." Near-miss: "Professional: navy gradient hero with 'Empowering enterprise excellence'."
3. **Ontology.** Map the word onto the intent axes and vocabulary terms the engine reported (`axes.*.drivers`, `vocabulary_terms`). Say whether you accept each reading.
4. **Rubric.** One anchored line per word: what score 1, 3 and 5 look like on the rendered page.
5. **Stance.** What the main agent must doubt. For "cyberpunk": "doubt neon-on-black as the whole idea; the brief says calm, so the energy axis must stay low."

## Handoff format (`prompt-handoff.md`)

```markdown
# Executable task prompt
Original request: <verbatim>
Goal: <observable end state>
Scope: <new surface | upgrade | polish | audit | local fix>; exclusions
Explicit choices: <quoted: stack, dimension, brand, colors, fonts, references, waivers>
Audience and task: <who, doing what, under what constraint: facts only, assumptions labeled>
Intent read: <model version; axes that moved with their driving clauses; vocabulary terms; excluded terms;
              readings accepted / rejected and why>
Grounded words: <word → invariant · contrast pair · axis mapping · rubric line · stance>
Copy brief: <who it is for, the one outcome, words to avoid, reading-level target>
Motion brief: <profile from the read; reduced-motion requirement; any library the user named>
Accessibility floor: WCAG 2.2 AA minimum; AAA where <reason>; reduced motion; keyboard; zoom 400%
References: <sites or images the user named → techniques to learn, never identity to copy>
Deliverables: <ordered milestones with an oracle each>
Acceptance evidence: <audit --strict with brandkit; captures at 1440/768/390; reduced-motion and keyboard runs; human review>
Open questions: <only consequential; each with why it matters and the default you will use meanwhile>
Next action: <the main agent's first concrete step>

# Intake record
Architect: <agent id, or main-agent-fallback with reason>
Intent read: <path to evidence/intent.json>
Questions and answers: <exact exchange, or "none needed">
Fidelity check: <each explicit choice → where it appears above>
```

## How the executable prompt is written

- **Say what to do.** Every "avoid" in the handoff sits beside its positive replacement. Models follow a described target better than a list of bans, and bans move the default instead of removing it.
- **Few hard constraints, most important first.** Compliance falls as instructions multiply and favours the earliest ones (IFScale, 2025). Put the user's explicit choices and the floors first, in at most twelve lines; everything else is guidance.
- **No examples to match.** Describe a technique in words; never hand over a screenshot or URL as the target, because examples get copied.
- **Ask for a spread.** Creative choices (opening, palette structure, type voice) are requested as five options with probabilities, sampled from the unlikely end ([creative direction](creative-direction.md), step 5), never as "pick the best one".
- **Name the asset situation.** List the supplied assets, or say "none supplied" and give the route order from asset direction. A drawing is never a stand-in for a photograph.
- **Say who can answer.** State whether a human can reply. If nobody can, the build follows the autonomous rule in [think before you design](think-before-you-design.md): choose what is easiest to undo and record the assumption.

## Failure modes this contract prevents

| Failure | Cure in the handoff |
| --- | --- |
| "Premium" becomes black and gold | The pillar 2 near-miss names it. The intent read shows which axes "premium" actually moved. |
| A named reference gets cloned | References list techniques, not identity. Invariant U4 applies. |
| Calm + cyberpunk loses "calm" | The axis drivers show the conflict, and the stance keeps energy low. |
| The architect starts designing | The assignment forbids it. The handoff has no colors or layouts beyond quotes. |
| Silence read as approval | Open questions carry a default and a "pending" label. Review gates stay. |
| Buzzword copy | The copy brief names the words to avoid and the reading level. |
| A long list of bans makes a timid page | Constraints are few, positive and ordered; creative choices are asked for as a spread. |
| No assets, so the build draws clip-art | The handoff names the asset route order and rules out drawn stand-ins. |

## Fallback

If no subagent tool exists, the main agent runs this same contract itself, records `main-agent-fallback` and the reason, and never claims an independent intake.
