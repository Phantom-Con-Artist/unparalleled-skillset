# /unparalleled intent "<brief>"

Run commands from the project root. `$U` is this skill's folder and `$D` the discipline skill's (`unparalleled-website` or `unparalleled-ui`), wherever your agent installed them, for example `.agents/skills/unparalleled`.

`node $U/scripts/intent.mjs "<brief>" [--kind website|ui] --json`

Show the person the read in their terms. Say which words moved which axes, the vocabulary terms, anything excluded or unreadable, and the starting parameters. Ask only about readings that would change the work: an axis pushed by a clause they may not mean, or two clauses pulling in opposite directions. Then offer `/unparalleled brandkit`.

The values are starting parameters with stated rules. They are not ratings of the brief or predictions of what people will like.
