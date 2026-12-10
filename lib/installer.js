import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { AGENTS, detectAgents, environment, nativeSkillRoots } from './agents.js';

export const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const packageInfo = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
export const skillNames = ['unparalleled-ui', 'unparalleled-website'];
// The core skill holds the /unparalleled commands, the intent model and the audit engine; it ships with every install.
export const coreSkill = 'unparalleled';
const start = '<!-- unparalleled-skillset:start -->';
const end = '<!-- unparalleled-skillset:end -->';

// Manual-only installs: agents load a skill only when the user names it or types a command, never on their own.
export const MANUAL_ONLY_KEY = 'disable-model-invocation: true';

/** Add `disable-model-invocation: true` to a SKILL.md frontmatter (Claude Code reads it; other agents ignore it). */
export function manualOnlySkill(text) {
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match || /^disable-model-invocation:/m.test(match[1])) return text;
  return `---\n${match[1]}\n${MANUAL_ONLY_KEY}\n---\n${text.slice(match[0].length)}`;
}

export function skillPolicy(skills, skillsRoot, { manualOnly = false } = {}) {
  const routes = skills.filter(skill => skill !== coreSkill).map(skill => `Read ${skillsRoot}/${skill}/SKILL.md for the complete ${skill} workflow.`).join('\n\n');
  const core = `Commands: /unparalleled upgrade | polish | audit | intent | brandkit | palette | copy | motion | brief | review (read ${skillsRoot}/${coreSkill}/SKILL.md). Read every brief with ${skillsRoot}/${coreSkill}/scripts/intent.mjs, walk the design reasoning ledger (intent, color, contrast, brightness, typography scale, rhythm, negative space, motion, voice) before any brand kit, and verify builds with ${skillsRoot}/${coreSkill}/scripts/audit.mjs.`;
  const manual = manualOnly ? `Manual only: use these skills only when the user names one (unparalleled, unparalleled-ui, unparalleled-website) or types an /unparalleled command. Otherwise do not load them, and follow the project's own design system and conventions.\n\n` : '';
  return `# Unparalleled design routing\n\n${manual}${routes}\n\n${core}\n\nFollow the user's brief and the full skill contract. New surfaces and overhauls follow one fixed flow: a prompt architect subagent turns the request into a high-performance prompt; the main agent writes product.md with vocabulary, then design.md in order (brand personality, color through the Color Intelligence Layer when available, typography, spatial and negative space, visual assets, components, UX/IA, responsive, motion, accessibility, conversion) and design.html; a Playwright check against design.md and an explicit human design review gate development (No means refine); the built product is checked against design.md with Playwright before human review. Apply each discipline's standards, allowed and banned practice from the skill's references/intelligence files; negative space governs and every element must earn its place. Local fixes inherit product.md and design.md. Preserve explicit choices, brand commitments, accessibility (WCAG 2.2 AA) and honest data. Derive geometry from product, task and brand: pills, rounded forms and square edges are valid. Words are design: say what it is, for whom and what to do next in plain language (grade 8–9), with no buzzwords. Motion answers a question and always has a reduced-motion path. No emoji decoration, bullet-point marketing inventories, stock genre or palette recipes, generic sans identities, buzzword slogans or fabricated proof. Read \"bespoke\" as precise product-specific craft, not handwriting; honor a named 2D or 3D dimension. Scripts check records and rendered tokens; they never replace opened screenshots, task runs or the human's actual words.\n`;
}

export function managedInstructions(existing, content, filePath = 'instructions') {
  const starts = existing.split(start).length - 1;
  const ends = existing.split(end).length - 1;
  const from = existing.indexOf(start), to = existing.indexOf(end);
  if (starts !== ends || starts > 1 || (starts && to < from)) throw new Error(`Malformed managed instruction block: ${filePath}`);
  const block = `${start}\n${content.trim()}\n${end}`;
  return starts
    ? existing.slice(0, from) + block + existing.slice(to + end.length)
    : existing + (existing && !existing.endsWith('\n\n') ? (existing.endsWith('\n') ? '\n' : '\n\n') : '') + block + '\n';
}

function readFile(file) {
  try { return fs.readFileSync(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
function contained(file, parent) {
  const relative = path.relative(parent, file);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}
function assertWritePath(file, boundary) {
  // Do not follow an installed skill or instruction symlink outside its declared install scope.
  if (!contained(file, boundary)) throw new Error(`Destination is outside its declared scope: ${file}`);
  for (let current = file; ; current = path.dirname(current)) {
    try {
      if (fs.lstatSync(current).isSymbolicLink()) throw new Error(`Refusing to overwrite a linked destination: ${current}. Choose a real destination or remove the link explicitly.`);
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (current === boundary) break;
  }
}

function planBuilder() {
  const writes = new Map();
  function add(file, content, boundary) {
    writes.set(path.resolve(file), { content: Buffer.isBuffer(content) ? content : Buffer.from(content), boundary: path.resolve(boundary) });
  }
  function copyTree(source, destination, boundary, transform = (_, bytes) => bytes) {
    if (!fs.statSync(source).isDirectory()) throw new Error(`Missing source directory: ${source}`);
    for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
      const from = path.join(source, entry.name), to = path.join(destination, entry.name);
      if (entry.isDirectory()) copyTree(from, to, boundary, transform);
      else if (entry.isFile()) add(to, transform(from, fs.readFileSync(from)), boundary);
      else throw new Error(`Unexpected link or special file in packaged skill: ${from}`);
    }
  }
  function instructions(file, content, boundary, initial = '') {
    const existing = writes.get(file)?.content.toString('utf8') ?? readFile(file)?.toString('utf8') ?? initial;
    add(file, managedInstructions(existing, content, file), boundary);
  }
  function changes() {
    return [...writes].flatMap(([file, value]) => {
      assertWritePath(file, value.boundary);
      const previous = readFile(file);
      if (previous?.equals(value.content)) return [];
      return [{ file, ...value, previous }];
    });
  }
  return { add, copyTree, instructions, changes };
}

function commitPlan(changes, stateDir, dryRun) {
  if (dryRun) return { files: changes.map(({ file, previous }) => ({ path: file, action: previous ? 'update' : 'create' })), backupDir: null };
  const replacing = changes.filter(change => change.previous);
  let backupDir = null;
  if (replacing.length) {
    backupDir = path.join(stateDir, 'backups', `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`);
    assertWritePath(backupDir, stateDir);
    fs.mkdirSync(backupDir, { recursive: true });
    const entries = [];
    replacing.forEach((change, i) => {
      const name = `${String(i).padStart(4, '0')}-${path.basename(change.file)}`;
      fs.writeFileSync(path.join(backupDir, name), change.previous);
      entries.push({ original: change.file, backup: name });
    });
    fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(entries, null, 2) + '\n');
  }
  const applied = [];
  try {
    for (const change of changes) {
      fs.mkdirSync(path.dirname(change.file), { recursive: true });
      applied.push(change);
      fs.writeFileSync(change.file, change.content);
    }
  } catch (error) {
    for (const change of applied.reverse()) {
      if (change.previous) fs.writeFileSync(change.file, change.previous);
      else if (fs.existsSync(change.file)) fs.unlinkSync(change.file);
    }
    throw new Error(`Installation failed and changed files were rolled back: ${error.message}`);
  }
  return { files: changes.map(({ file, previous }) => ({ path: file, action: previous ? 'update' : 'create' })), backupDir };
}

export function install(options = {}, overrides = {}) {
  const context = environment(overrides);
  const global = Boolean(options.global);
  if (global && options.dest) throw new Error('--global and --dest cannot be combined.');
  // The core skill always ships; a recorded selection may include it (update replays the manifest).
  const requested = (options.skills ?? skillNames).filter(name => name !== coreSkill);
  if (!requested.length || requested.some(name => !skillNames.includes(name))) throw new Error('Choose ui, website, or all.');
  const stateBase = global ? context.homeDir : context.projectDir;
  const stateDir = path.join(stateBase, '.agents/unparalleled');
  const manifestFile = path.join(stateDir, 'install.json');
  const previous = readFile(manifestFile);
  let manifest = {};
  if (previous) {
    try { manifest = JSON.parse(previous.toString('utf8')); }
    catch { throw new Error(`Cannot read installation manifest: ${manifestFile}`); }
    if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.skills)) throw new Error(`Unsupported installation manifest: ${manifestFile}`);
  }
  const canonicalRoot = options.dest ? path.resolve(context.projectDir, options.dest) : path.join(stateBase, '.agents/skills');
  const names = [coreSkill, ...skillNames.filter(name => requested.includes(name) || manifest.skills?.includes(name) || fs.existsSync(path.join(canonicalRoot, name, 'SKILL.md')))];
  const available = detectAgents(context);
  let selected;
  if (options.noConfig) selected = [];
  else if (options.allAgents) selected = available;
  else if (options.agents?.length) {
    for (const id of options.agents) if (!AGENTS.some(a => a.id === id)) throw new Error(`Unknown agent '${id}'. Run unparalleled agents for supported names.`);
    selected = available.filter(agent => options.agents.includes(agent.id));
  } else selected = available.filter(agent => agent.detected);
  // A recorded manual-only choice survives reinstalls and updates until the user passes --auto-invoke.
  const manualOnly = options.manualOnly ?? Boolean(manifest.manualOnly);
  const transform = manualOnly ? (file, bytes) => path.basename(file) === 'SKILL.md' ? Buffer.from(manualOnlySkill(bytes.toString('utf8'))) : bytes : undefined;
  const plan = planBuilder();
  const canonicalBoundary = options.dest ? canonicalRoot : stateBase;
  for (const name of names) plan.copyTree(path.join(packageRoot, '.agents/skills', name), path.join(canonicalRoot, name), canonicalBoundary, transform);
  for (const agent of selected) {
    for (const destination of nativeSkillRoots(agent, global, context)) {
      if (path.resolve(destination) === canonicalRoot) continue;
      const nativeBoundary = global && !contained(destination, context.homeDir) ? context.configDir : stateBase;
      for (const name of names) plan.copyTree(path.join(packageRoot, '.agents/skills', name), path.join(destination, name), nativeBoundary, transform);
    }
  }
  const instructionsRoot = path.relative(context.projectDir, canonicalRoot).split(path.sep).join('/') || '.';
  const policy = skillPolicy(names, instructionsRoot, { manualOnly });
  if (!global && !options.noConfig) {
    plan.instructions(path.join(context.projectDir, 'AGENTS.md'), policy, stateBase);
    for (const agent of selected) {
      const files = { claude: ['CLAUDE.md'], gemini: ['GEMINI.md'], antigravity: ['GEMINI.md'], cursor: ['.cursorrules'], copilot: ['.github/copilot-instructions.md'], windsurf: ['.windsurfrules'] }[agent.id] || [];
      for (const file of files) plan.instructions(path.join(context.projectDir, file), policy, stateBase);
      if (agent.id === 'cursor') {
        for (const name of names) {
          const file = path.join(context.projectDir, '.cursor/rules', `${name}.mdc`);
          const frontmatter = `---\ndescription: ${name} design workflow\nglobs: **/*.{tsx,jsx,vue,svelte,html,css}\nalwaysApply: false\n---\n`;
          plan.instructions(file, skillPolicy([name], instructionsRoot, { manualOnly }), stateBase, frontmatter);
        }
      }
    }
  }
  const configuredAgents = [...new Set([...(Array.isArray(manifest.agents) ? manifest.agents : []), ...selected.map(agent => agent.id)])].sort();
  plan.add(manifestFile, JSON.stringify({ schemaVersion: 1, package: packageInfo.name, version: packageInfo.version, scope: global ? 'global' : 'project', canonicalRoot, skills: names, agents: configuredAgents, ...(manualOnly ? { manualOnly: true } : {}) }, null, 2) + '\n', stateBase);
  const changes = plan.changes();
  const result = commitPlan(changes, stateDir, options.dryRun);
  return { ...result, dryRun: Boolean(options.dryRun), scope: global ? 'global' : 'project', canonicalRoot, skills: names, manualOnly, agents: selected.map(({ id, name, detected, evidence }) => ({ id, name, detected, evidence })) };
}

export function scaffold(kind, options = {}, overrides = {}) {
  if (!['ui', 'website'].includes(kind)) throw new Error('Choose scaffold ui or scaffold website.');
  const context = environment(overrides);
  const name = `unparalleled-${kind}-demo`;
  const plan = planBuilder();
  plan.copyTree(path.join(packageRoot, 'examples', name), path.join(context.projectDir, name), context.projectDir);
  return { ...commitPlan(plan.changes(), path.join(context.projectDir, '.agents/unparalleled'), options.dryRun), destination: path.join(context.projectDir, name) };
}
