# Security

## Reporting a problem

Please do **not** open a public issue. Use [Report a vulnerability](https://github.com/Phantom-Con-Artist/unparalleled-skillset/security/advisories/new) on this repository. The report stays private between you and the maintainer. If you cannot use GitHub, email personalsarkar345@gmail.com.

Say what you ran, what happened, and which commit or version you used. A small project that reproduces it helps. Never include real keys, tokens or private file contents.

## What is supported

Only the newest commit on `main` gets fixes.

## What we care about most

- **The installer** writing outside the project or user folders it reports, overwriting a file without a backup, or changing agent credentials, trust or permissions.
- **Studio** letting a web page, another program or another origin queue edits, read files or change source outside the served project.
- **The prompt hook** (`hook --write`) running anything beyond `structure-prompt.mjs`, or sending a prompt anywhere.
- **Skill scripts** (`capture.mjs`, `inspect-motion.mjs`, `audit.mjs`, `palette-library.mjs` and the others) reaching the network, or writing outside the output folder you gave them.
- **The audit WebAssembly** not matching its source. Check it with `npm run audit:verify`; the `verify` workflow checks every push.

Skills are instructions that your agent follows with your agent's own permissions. An agent doing something you approved is not a vulnerability in this project.
