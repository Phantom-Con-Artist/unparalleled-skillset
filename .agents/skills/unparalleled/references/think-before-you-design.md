# Think before you design (adaptive)

Decide the few things that make or break the work deliberately, decide the many small things quickly, and stop to ask only when a question cannot be settled any other way. This applies to every skill and command: new pages, upgrades, polish passes, palettes and application screens.

## 1. Size each decision first

| Size | What it covers | How much thinking |
| --- | --- | --- |
| **Small** | Easy to undo and local: a spacing step, an easing, a hover colour | Decide. No record. |
| **Visible** | Cheap to change but seen: a section's layout, an icon family, a caption style | One line: the choice and its because. |
| **Identity** | Hard to undo, or it defines the work: the opening, the palette structure, the type voice, the signature element, where the primary action lives, the stack, anything a user's choice or a brand touches | The block below. |

A page usually has five to seven identity decisions. If you list more, most of them are visible decisions; give them one line.

## 2. The block, for identity decisions only

```text
Decision  what is being decided
Options   the default (what a capable model would do here) · two others, one from the unlikely end
For       the need, fact or quoted user words each option serves
Against   pre-mortem: "It is review day and this decision is why the page failed. What happened?"
          Answer it for the leading option and for the default.
Weigh     which top needs it helps, which it hurts, how hard it is to undo, what it costs to build
Decide    the option that serves the top needs with the weakest Against, or ASK (section 3)
Check     the capture or measurement that will show whether it worked
```

How to use it well:

- **The default needs an Against too.** "It is familiar" is the default's only strength. Name the top need it fails, or the fact it ignores. A safe option has to earn its place like a bold one.
- **Against means needs, facts and floors.** "Nobody does this" is not an Against. "On a phone the join button falls below two screens of type" is.
- **Settle taste by looking, not arguing.** When the Against is "it might look cheap" or "it might feel cluttered", build it and judge the capture. Reasoning in words makes judgement worse on tasks where intuition works better, for models as for people (Liu et al., 2025).
- **When For and Against are close, choose what is easier to undo**, and build that decision first so the captures decide before the rest of the page depends on it.
- **One sentence per line.** The block exists to change a decision. If writing it changed nothing, the decision was a visible one.

## 3. When to stop and ask

Ask the user only when one of these is visibly true. Feeling unsure is not a trigger: a model's sense of its own uncertainty is unreliable, so the triggers are things you can point to.

1. Two of the top three needs conflict, and no fact settles which wins.
2. A missing fact would change an identity decision: whether the brand has colours, whether the photographs exist, who the page is really for.
3. The user's words point two ways. Quote both.
4. The decision is hard to undo, and its For rests on an assumption rather than a fact.

**How to ask:** one question at a time, with two or three concrete options, what each trades off, and your recommendation. Keep working on everything the answer does not touch.

**When nobody can answer** (autonomous or headless runs): choose the option that is easiest to undo, write the assumption beside the decision, and list it first in the hand-off so the human checks it first.

Never ask what the brief, the repository, the assets or a quick look can answer.

## 4. Where it is written

- **New pages:** the decisions table in `direction.md` ([creative direction](creative-direction.md), step 6). Identity rows carry For, Against and the undo cost; the rest get one line.
- **Ledger:** the colour and typography steps of `design-reasoning.md` may add an `Against:` line ([design reasoning](design-reasoning.md)).
- **Upgrade:** each identity decision is "keep or change"; "change" needs the block and the human's approval.
- **Polish:** identity decisions are "keep" by definition. A polish change that would alter one stops and asks.
- **Application screens:** the identity decisions are the task structure, the density, the primary action and the system's tokens (or the existing design system, which wins).

## Why it works

- Professional design rationale records the options, the criteria and the reasons (Questions, Options and Criteria: MacLean, Young, Bellotti and Moran, 1991). Sizing decisions keeps that record to the few that matter.
- Imagining that a decision has already failed helps people find more of the ways it could fail (Mitchell, Russo and Pennington, 1989; Klein's premortem).
- Deliberately considering the opposite reduces one-sided reasoning (Lord, Lepper and Preston, 1984).
- Records cost effort the page needs. In this skill's own A/B tests, runs that spent their budget on paperwork produced worse pages, which is why small and visible decisions get no block.
