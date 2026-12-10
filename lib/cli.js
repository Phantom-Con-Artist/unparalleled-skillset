import path from 'node:path';
import { AGENTS, detectAgents, environment } from './agents.js';
import { spawnSync } from 'node:child_process';
import { install, scaffold, packageInfo, packageRoot } from './installer.js';
import { diagnose, formatDiagnosis } from './doctor.js';
import { prepareHook } from './hook.js';
import { update } from './update.js';

export const help = `Unparalleled ${packageInfo.version}

Usage:
  npx github:Phantom-Con-Artist/unparalleled-skillset install ui
  npx github:Phantom-Con-Artist/unparalleled-skillset install website
  npx github:Phantom-Con-Artist/unparalleled-skillset install all
  npx github:Phantom-Con-Artist/unparalleled-skillset setup               install, then check everything
  npx github:Phantom-Con-Artist/unparalleled-skillset update              refresh installed skills to this version
  npx github:Phantom-Con-Artist/unparalleled-skillset doctor
  npx github:Phantom-Con-Artist/unparalleled-skillset hook --write
  npx github:Phantom-Con-Artist/unparalleled-skillset studio --root ./my-site
  npx github:Phantom-Con-Artist/unparalleled-skillset agents
  npx github:Phantom-Con-Artist/unparalleled-skillset scaffold ui
  npx github:Phantom-Con-Artist/unparalleled-skillset scaffold website

Design engines (no install needed):
  npx github:Phantom-Con-Artist/unparalleled-skillset intent "calm cyberpunk, ultra professional"
  npx github:Phantom-Con-Artist/unparalleled-skillset audit ./site --capture evidence/captures/round-1
  npx github:Phantom-Con-Artist/unparalleled-skillset brandkit "warm ceramics studio" --name "Hollow Clay"
  npx github:Phantom-Con-Artist/unparalleled-skillset ledger design-reasoning.md
  npx github:Phantom-Con-Artist/unparalleled-skillset color generate "<brief>"   (after npm run color:setup)

In your agent: /unparalleled upgrade | polish | audit | intent | brandkit | palette | copy | motion | brief | review

Install configures supported agents detected from executable paths, app/config
folders, project settings, and editor extension directories. No agent commands
are executed and no API keys, trust settings, or permissions are changed.

Get everything working:
  npx github:Phantom-Con-Artist/unparalleled-skillset setup               one step: install the skills, then show what else is ready
  npx github:Phantom-Con-Artist/unparalleled-skillset doctor              see what is ready and the exact fix for what is not
  npx github:Phantom-Con-Artist/unparalleled-skillset hook --write        optional: structure every design prompt (Claude Code)
  npx github:Phantom-Con-Artist/unparalleled-skillset studio --root ./my-site   use Studio on your own site (add --demo for a practice page)
  npx github:Phantom-Con-Artist/unparalleled-skillset update              later: refresh to the version in the GitHub checkout

Options:
  --global              Install across projects in user-level discovery paths
  --local               Install in this project (default)
  --project <path>      Choose the project directory
  --dest <path>         Custom canonical skill directory (project scope only)
  --agent <names>       Configure named agents, comma-separated or repeated
  --all-agents          Configure every supported integration, even if undetected
  --no-config           Copy only the shared skills; skip agent integrations
  --manual-only         Skills load only when you name them or type /unparalleled; agents never pick them
                        on their own (for projects with an established design system). Kept on update
  --auto-invoke         Undo --manual-only: agents may load the skills when a request matches
  --dry-run             Show the plan without writing files
  --json                Print machine-readable detection or installation results
  --hook                With setup: also add the optional prompt hook (Claude Code)
  --write               With hook: add the prompt hook to this project's .claude/settings.json
  --yes, -y             Accepted for automation; installation never prompts
  --help, -h            Show help
  --version, -v         Show version

Legacy --ui, --website, --all, --claude, --codex, --cursor, --copilot,
--gemini, --antigravity, --windsurf, and --scaffold flags remain supported.

Supported agents:
  ${AGENTS.map(agent => agent.id).join(', ')}

Example:
  npx github:Phantom-Con-Artist/unparalleled-skillset install website --global
  npx github:Phantom-Con-Artist/unparalleled-skillset install ui --agent claude,codex
  npx github:Phantom-Con-Artist/unparalleled-skillset install all --dry-run

Website prompt:
  Build a website for a neighborhood ceramics studio using unparalleled-website.
  Tell its making story through purposeful 2D/3D interaction, bespoke marks,
  distinctive typography, and honest personal writing.
`;

export function parseArgs(args, binaryName = 'unparalleled') {
  const options = { agents: [] };
  const positionals = [];
  let action;
  const kinds = new Set();
  const choose = value => {
    const name = value === 'web' ? 'website' : value;
    if (['all', 'both'].includes(name)) { kinds.add('ui'); kinds.add('website'); }
    else if (['ui', 'website'].includes(name)) kinds.add(name);
    else throw new Error(`Unknown skill '${value}'. Choose ui, website, or all.`);
  };
  for (let i = 0; i < args.length; i++) {
    let arg = args[i];
    if (['--help', '-h'].includes(arg)) return { action: 'help', options };
    if (['--version', '-v'].includes(arg)) return { action: 'version', options };
    const equal = arg.indexOf('=');
    const flag = equal > 0 ? arg.slice(0, equal) : arg;
    if (['--agent', '--dest', '--project', '--scaffold'].includes(flag)) {
      const value = equal > 0 ? arg.slice(equal + 1) : args[++i];
      if (!value || value.startsWith('-')) throw new Error(`${flag} requires a value.`);
      if (flag === '--agent') {
        const names = value.split(',').map(v => v.trim()).filter(Boolean);
        if (!names.length) throw new Error('--agent requires at least one agent name.');
        options.agents.push(...names);
      }
      else if (flag === '--scaffold') { action = 'scaffold'; options.kind = value; }
      else options[flag.slice(2)] = value;
    } else if (arg === '--manual-only' || arg === '--auto-invoke') {
      options.manualOnly = arg === '--manual-only';
    } else if (['--global', '--local', '--dry-run', '--json', '--all-agents', '--no-config', '--write', '--hook'].includes(arg)) {
      options[{ '--dry-run': 'dryRun', '--all-agents': 'allAgents', '--no-config': 'noConfig' }[arg] || arg.slice(2)] = true;
    } else if (['--yes', '-y'].includes(arg)) { /* Installation is noninteractive. */ }
    else if (['--ui', '--website', '--all'].includes(arg)) choose(arg.slice(2));
    else if (AGENTS.some(agent => arg === `--${agent.id}`)) options.agents.push(arg.slice(2));
    else if (arg.startsWith('-')) throw new Error(`Unknown option '${arg}'. Run unparalleled --help.`);
    else positionals.push(arg);
  }
  if (options.global && options.local) throw new Error('Choose either --local or --global.');
  if (options.global && options.dest) throw new Error('--global and --dest cannot be combined.');
  if (options.allAgents && options.agents.length) throw new Error('Use --all-agents or --agent, not both.');
  if (options.noConfig && (options.allAgents || options.agents.length)) throw new Error('--no-config cannot be combined with an agent selection.');
  if (!action && ['install', 'agents', 'scaffold', 'doctor', 'hook', 'update', 'setup'].includes(positionals[0])) action = positionals.shift();
  action ||= 'install';
  if (action === 'setup') { options.setup = true; action = 'install'; }
  if (action === 'scaffold') {
    if (options.global || options.dest) throw new Error('Scaffolds are project-local; use --project to choose a directory.');
    options.kind ||= positionals.shift();
    if (!['ui', 'website'].includes(options.kind)) throw new Error('Choose scaffold ui or scaffold website.');
  } else if (action === 'install') {
    for (const value of positionals.splice(0)) choose(value);
    if (!kinds.size && binaryName.includes('unparalleled-ui')) choose('ui');
    if (!kinds.size && binaryName.includes('unparalleled-website')) choose('website');
    if (!kinds.size) choose('all');
    options.skills = ['ui', 'website'].filter(kind => kinds.has(kind)).map(kind => `unparalleled-${kind}`);
  }
  if (positionals.length) throw new Error(`Unexpected arguments: ${positionals.join(' ')}`);
  options.agents = [...new Set(options.agents)];
  for (const id of options.agents) if (!AGENTS.some(agent => agent.id === id)) throw new Error(`Unknown agent '${id}'. Run unparalleled agents for supported names.`);
  return { action, options };
}

export function runStudio(args, { spawn = spawnSync } = {}) {
  const sub = ['agent', 'mcp'].includes(args[0]) ? args[0] : null;
  const script = path.join(packageRoot, 'packages', sub ? 'studio-agent-tools' : 'studio-engine', 'src', sub === 'mcp' ? 'mcp.mjs' : 'cli.mjs');
  const run = spawn(process.execPath, [script, ...args.slice(sub ? 1 : 0)], { stdio: 'inherit' });
  return { status: run.status ?? 1 };
}

export const ENGINE_COMMANDS = { intent: 'intent.mjs', audit: 'audit.mjs', brandkit: 'brandkit.mjs', ledger: 'ledger-check.mjs' };

/** Run a core-skill engine script (intent model, Rust/WASM audit, brand kit, ledger check) from this package. */
export function runEngine(command, args, { spawn = spawnSync } = {}) {
  const script = path.join(packageRoot, '.agents/skills/unparalleled/scripts', ENGINE_COMMANDS[command]);
  const run = spawn(process.execPath, [script, ...args], { stdio: 'inherit' });
  return { status: run.status ?? 1 };
}

/** Proxy to the Color Intelligence Layer CLI when it has been set up (npm run color:setup). */
export function runColor(args, { spawn = spawnSync } = {}) {
  const bin = path.join(packageRoot, 'packages/color-intelligence/.venv', process.platform === 'win32' ? 'Scripts/color-intelligence.exe' : 'bin/color-intelligence');
  const exe = process.env.COLOR_INTELLIGENCE_BIN ?? bin;
  const run = spawn(exe, args, { stdio: 'inherit' });
  if (run.error) { console.error('Color Intelligence is not installed. From an Unparalleled checkout run: npm run color:setup (needs Python 3.11+).'); return { status: 1 }; }
  return { status: run.status ?? 1 };
}

export function runCLI(args = process.argv.slice(2), overrides = {}) {
  const log = overrides.log ?? console.log;
  if (args[0] === 'studio') return runStudio(args.slice(1), overrides);
  if (args[0] in ENGINE_COMMANDS) return runEngine(args[0], args.slice(1), overrides);
  if (args[0] === 'color') return runColor(args.slice(1), overrides);
  const { action, options } = parseArgs(args, overrides.binaryName ?? path.basename(process.argv[1] || 'unparalleled'));
  const context = environment(overrides);
  if (options.project) context.projectDir = path.resolve(context.projectDir, options.project);
  if (action === 'help') return log(help);
  if (action === 'version') return log(packageInfo.version);
  if (action === 'agents') {
    const agents = detectAgents(context);
    if (options.json) log(JSON.stringify(agents.map(({ id, name, detected, evidence }) => ({ id, name, detected, evidence })), null, 2));
    else {
      log('Supported agents available or configured on this machine:');
      for (const agent of agents) log(`${agent.detected ? 'Detected' : 'Not detected'}: ${agent.name}${agent.detected ? ` (${agent.evidence.join('; ')})` : ''}`);
    }
    return agents;
  }
  if (action === 'update') {
    const outcome = update(options, context);
    if (options.json) log(JSON.stringify(outcome, null, 2));
    else {
      for (const item of outcome.results) {
        if (item.upToDate) log(`${item.scope} install is already up to date (${item.skills.join(', ')}).`);
        else log(`${options.dryRun ? 'Would update' : 'Updated'} ${item.scope} install: ${item.skills.join(', ')} (${item.from ?? 'unknown'} -> ${item.to}, ${item.changed} file${item.changed === 1 ? '' : 's'}).`);
        if (item.backupDir) log(`Previous file contents backed up: ${item.backupDir}`);
      }
      if (!outcome.upToDate && !options.dryRun) log('Start a new agent session to use the updated skills.');
    }
    return outcome;
  }
  if (action === 'doctor') {
    const result = diagnose(context);
    log(options.json ? JSON.stringify(result, null, 2) : formatDiagnosis(result));
    return result;
  }
  if (action === 'hook') {
    const result = prepareHook(options, context);
    if (options.json) log(JSON.stringify(result, null, 2));
    else if (result.written) log(`Added the prompt hook to ${result.settingsPath}.\nStart a new Claude Code session for it to take effect. Remove the entry from that file to undo.`);
    else if (result.alreadyPresent) log(`The prompt hook is already in ${result.settingsPath}.`);
    else {
      log(`${options.write ? 'Would add' : 'Add'} this to ${result.settingsPath}, or run: npx github:Phantom-Con-Artist/unparalleled-skillset hook --write\n${JSON.stringify(result.snippet, null, 2)}`);
    }
    return result;
  }
  const result = action === 'scaffold' ? scaffold(options.kind, options, context) : install(options, context);
  if (options.json) log(JSON.stringify(result, null, 2));
  else if (action === 'scaffold') log(`${options.dryRun ? 'Would create' : 'Created'} demo: ${result.destination}`);
  else {
    log(`${options.dryRun ? 'Plan' : 'Installed'}: ${result.skills.join(', ')} (${result.scope})`);
    log(`Shared skills: ${result.canonicalRoot}`);
    if (result.manualOnly) log('Manual only: agents load these skills only when you name one or type /unparalleled. Undo with --auto-invoke.');
    if (result.agents.length) for (const agent of result.agents) log(`${options.dryRun ? 'Would configure' : 'Configured'}: ${agent.name}${agent.detected ? '' : ' (explicit selection)'}`);
    else if (!options.noConfig) log('No supported agent detected. Shared skills and AGENTS.md are available; use --agent to target an integration explicitly.');
    if (result.backupDir) log(`Previous file contents backed up: ${result.backupDir}`);
    log(`${result.files.length} file${result.files.length === 1 ? '' : 's'} ${options.dryRun ? 'would change' : 'changed'}.`);
    if (!options.dryRun) {
      log('Start a new agent session or refresh its skill list to discover the installed skills.');
      if (options.setup) {
        if (options.hook) { const hook = prepareHook({ write: true }, context); log(hook.written ? `Added the prompt hook to ${hook.settingsPath}.` : 'The prompt hook was already set up.'); }
        log('');
        log(formatDiagnosis(diagnose(context)));
      } else log('Next: npx github:Phantom-Con-Artist/unparalleled-skillset doctor   (checks the browser, Blender, Remotion and the optional prompt hook, and prints the exact fix for anything missing)');
    }
  }
  if (options.dryRun && !options.json) for (const file of result.files) log(`${file.action}: ${file.path}`);
  return result;
}
