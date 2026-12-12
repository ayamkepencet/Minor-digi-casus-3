#!/usr/bin/env node
// Validates the Rhino/Grasshopper evolving harness as data.
// Dependency-free by design: no jq, yq or python on this machine, only node.
// Run: node .rhino-evolving-harness/validate.mjs
// Exit code 0 = every check passed. Any failure prints the file and line.

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const failures = [];
const checked = { entries: 0, citations: 0, routes: 0, rows: 0, scans: 0 };

const fail = (where, message) => failures.push({ where, message });
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const rel = (p) => relative(ROOT, p).replace(/\\/g, '/');

// ---------------------------------------------------------------- manifest
const manifest = JSON.parse(read(join(ROOT, 'manifest.json')));
const REQUIRED_FIELDS = manifest.entry_sources.frontmatter_fields;
const SECTIONS = manifest.entry_sections_order ?? manifest.entry_sources.section_schema;
const TYPES = new Set(['success', 'failure', 'lesson', 'pattern']);
const STATUSES = new Set(['open', 'mitigated', 'resolved']);
const SEVERITIES = new Set(['blocker', 'high', 'medium', 'low']);

// ---------------------------------------------------------------- entries
function parseFrontmatter(text) {
  const lines = text.split('\n');
  if (lines[0].trim() !== '---') return null;
  const end = lines.indexOf('---', 1);
  if (end < 0) return null;
  const fields = {};
  for (const line of lines.slice(1, end)) {
    const m = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!m) continue;
    const [, key, raw] = m;
    let value = raw.trim();
    if (value.startsWith('[') && value.endsWith(']')) {
      value = value
        .slice(1, -1)
        .split(',')
        .map((v) => v.trim().replace(/^["']|["']$/g, ''))
        .filter(Boolean);
    } else {
      value = value.replace(/^["']|["']$/g, '');
    }
    fields[key] = value;
  }
  return { fields, body: lines.slice(end + 1).join('\n') };
}

const entryDir = join(ROOT, 'entries');
const entryFiles = readdirSync(entryDir).filter((f) => /^rh-\d{4}.*\.md$/.test(f)).sort();
const entries = new Map();

for (const file of entryFiles) {
  const path = join(entryDir, file);
  const parsed = parseFrontmatter(read(path));
  if (!parsed) {
    fail(rel(path), 'no YAML frontmatter');
    continue;
  }
  const { fields, body } = parsed;
  const id = fields.id;
  checked.entries += 1;

  if (!id) fail(rel(path), 'frontmatter has no id');
  else if (!/^rh-\d{4}$/.test(id)) fail(rel(path), `id "${id}" is not rh-NNNN`);
  else if (!file.startsWith(id)) fail(rel(path), `id ${id} does not match filename`);
  if (entries.has(id)) fail(rel(path), `duplicate id ${id}`);
  entries.set(id, { file, fields, body, path });

  for (const field of REQUIRED_FIELDS) {
    if (fields[field] === undefined) fail(rel(path), `missing frontmatter field "${field}"`);
  }
  if (fields.type && !TYPES.has(fields.type)) fail(rel(path), `unknown type "${fields.type}"`);
  if (fields.status && !STATUSES.has(fields.status)) fail(rel(path), `unknown status "${fields.status}"`);
  if (fields.severity && !SEVERITIES.has(fields.severity)) {
    fail(rel(path), `unknown severity "${fields.severity}"`);
  }
  if (fields.date && !/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) {
    fail(rel(path), `date "${fields.date}" is not YYYY-MM-DD`);
  }

  let cursor = -1;
  for (const section of SECTIONS) {
    const at = body.indexOf(`## ${section}`);
    if (at < 0) {
      fail(rel(path), `missing section "## ${section}"`);
      continue;
    }
    if (at < cursor) fail(rel(path), `section "## ${section}" is out of order`);
    cursor = at;
  }
}

for (const [id, entry] of entries) {
  for (const related of entry.fields.related ?? []) {
    if (!entries.has(related)) fail(rel(entry.path), `related ${related} does not exist`);
  }
}

// ---------------------------------------------------------------- invariants
const seenN = new Set();
for (const inv of manifest.invariants) {
  if (seenN.has(inv.n)) fail('manifest.json', `duplicate invariant number ${inv.n}`);
  seenN.add(inv.n);
  if (!inv.rule || !inv.rule.trim()) fail('manifest.json', `invariant ${inv.n} has no rule`);
  if (!Array.isArray(inv.entries) || inv.entries.length === 0) {
    fail('manifest.json', `invariant ${inv.n} cites no entry`);
  }
  for (const id of inv.entries ?? []) {
    if (!entries.has(id)) fail('manifest.json', `invariant ${inv.n} cites missing entry ${id}`);
    else if (entries.get(id).fields.status === 'resolved' && (inv.supersedes ?? []).includes(id)) {
      fail('manifest.json', `invariant ${inv.n} cites ${id} as evidence and supersedes it`);
    }
  }
  for (const id of inv.supersedes ?? []) {
    if (!entries.has(id)) fail('manifest.json', `invariant ${inv.n} supersedes missing entry ${id}`);
    if ((inv.entries ?? []).includes(id)) {
      fail('manifest.json', `invariant ${inv.n} both cites and supersedes ${id}`);
    }
  }
  // a superseded entry must say so, or the next session inherits it silently
  for (const id of inv.supersedes ?? []) {
    const entry = entries.get(id);
    if (!entry) continue;
    const banner = entry.body.slice(0, 800).toLowerCase();
    if (!/superseded|wrong conclusion|see rh-\d{4}/.test(banner)) {
      fail(rel(entry.path), `${id} is superseded by invariant ${inv.n} but carries no retraction banner`);
    }
    if (entry.fields.status === 'open') {
      fail(rel(entry.path), `${id} is superseded but still status: open`);
    }
  }
}
const numbers = [...seenN].sort((a, b) => a - b);
numbers.forEach((n, i) => {
  if (n !== i + 1) fail('manifest.json', `invariants are not numbered 1..${numbers.length} (found ${numbers.join(',')})`);
});

// ---------------------------------------------------------------- routes
for (const route of manifest.routes) {
  checked.routes += 1;
  if (!route.match?.length) fail('manifest.json', 'route with no match keywords');
  if (!route.load?.length) fail('manifest.json', `route ${route.match?.[0]} loads nothing`);
  for (const file of route.load ?? []) {
    if (!existsSync(join(ROOT, file))) fail('manifest.json', `route loads missing file ${file}`);
  }
}

// ---------------------------------------------------------------- citations
const CITE = /rh-\d{4}/g;
function collect(value, out) {
  if (typeof value === 'string') out.push(...(value.match(CITE) ?? []));
  else if (Array.isArray(value)) value.forEach((v) => collect(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collect(v, out));
  return out;
}

for (const doc of ['INDEX.md', 'README.md']) {
  const path = join(ROOT, doc);
  if (!existsSync(path)) {
    fail(doc, 'missing');
    continue;
  }
  const text = read(path);
  for (const id of text.match(CITE) ?? []) {
    checked.citations += 1;
    if (!entries.has(id)) fail(doc, `cites ${id}, which has no entry`);
  }
  // every recipes/ or workflows/ path named must exist
  for (const m of text.matchAll(/(?:recipes|workflows)\/[0-9a-z.-]+\.md/g)) {
    if (!existsSync(join(ROOT, m[0]))) fail(doc, `names missing file ${m[0]}`);
  }
}
for (const id of collect(manifest, [])) {
  checked.citations += 1;
  if (!entries.has(id)) fail('manifest.json', `cites ${id}, which has no entry`);
}
// retire-by-number: an entry cited as superseded anywhere must not be cited as
// evidence by a *different* invariant (checked above per invariant)

// ---------------------------------------------------------------- index budget
const indexText = read(join(ROOT, manifest.index.file));
const indexBytes = Buffer.byteLength(indexText, 'utf8');
if (indexBytes > manifest.index.budget_bytes) {
  fail(
    manifest.index.file,
    `${indexBytes} bytes exceeds the ${manifest.index.budget_bytes}-byte budget; move detail into recipes/ or workflows/`
  );
}

// ---------------------------------------------------------------- README table
const README = read(join(ROOT, 'README.md'));
const rows = new Map();
for (const line of README.split('\n')) {
  const cells = line.split('|').map((c) => c.trim());
  if (cells.length < 6) continue;
  const [, id, type, area, status, summary] = cells;
  if (!/^rh-\d{4}$/.test(id)) continue;
  checked.rows += 1;
  if (rows.has(id)) fail('README.md', `index table lists ${id} twice`);
  rows.set(id, { type, area, status, summary });
}
for (const [id, row] of rows) {
  const entry = entries.get(id);
  if (!entry) {
    fail('README.md', `index table lists ${id}, which has no entry`);
    continue;
  }
  for (const field of ['type', 'area', 'status']) {
    if (row[field] !== entry.fields[field]) {
      fail('README.md', `index table says ${id} ${field}=${row[field]}, frontmatter says ${entry.fields[field]}`);
    }
  }
  if (!row.summary) fail('README.md', `index table row ${id} has no summary`);
}
for (const id of entries.keys()) {
  if (!rows.has(id)) fail('README.md', `index table has no row for ${id}`);
}

// ---------------------------------------------------------------- retired claims
function expand(targets) {
  const files = [];
  for (const target of targets) {
    const path = resolve(ROOT, target);
    if (!existsSync(path)) {
      fail('manifest.json', `retired-claim scope names missing path ${target}`);
      continue;
    }
    if (statSync(path).isDirectory()) {
      for (const child of readdirSync(path)) {
        if (child.endsWith('.md')) files.push(join(path, child));
      }
    } else {
      files.push(path);
    }
  }
  return files;
}

// Markdown emphasis and inline code sit inside these sentences, so a literal
// match misses exactly the copies that were written with care.
const normalise = (line) => line.replace(/[`*_>]/g, '').replace(/\s+/g, ' ').toLowerCase();

for (const claim of manifest.validation.retired_claims ?? []) {
  for (const file of expand(claim.must_not_appear_in)) {
    const lines = read(file).split('\n');
    lines.forEach((line, i) => {
      const flat = normalise(line);
      for (const phrase of claim.phrases) {
        if (flat.includes(phrase.toLowerCase())) {
          checked.scans += 1;
          fail(
            `${rel(file)}:${i + 1}`,
            `retired claim "${claim.claim}" (retracted by ${claim.entry}): "${phrase}"`
          );
        }
      }
    });
  }
}

// An instruction file must not cite a retracted entry as its authority: the
// citation survives retraction and re-teaches the wrong rule. INDEX.md is the
// retraction record itself, and README's table lists every entry by design, so
// both are exempt.
const superseded = new Set(manifest.invariants.flatMap((inv) => inv.supersedes ?? []));
for (const file of expand(['playbook.md', 'recipes/', 'workflows/', '../.vibe/'])) {
  const lines = read(file).split('\n');
  lines.forEach((line, i) => {
    for (const id of line.match(CITE) ?? []) {
      if (superseded.has(id)) {
        checked.scans += 1;
        fail(
          `${rel(file)}:${i + 1}`,
          `cites ${id} as authority, but ${id} is retracted (superseded by an invariant)`
        );
      }
    }
  });
}

// ---------------------------------------------------------------- report
const manifestYaml = join(ROOT, 'manifest.yaml');
if (existsSync(manifestYaml)) {
  fail('manifest.yaml', 'exists alongside manifest.json; one source of truth only');
}

if (failures.length === 0) {
  console.log(
    `harness: PASS  (${checked.entries} entries, ${checked.citations} citations, ` +
      `${checked.routes} routes, ${checked.rows} index rows, ${checked.scans} retired-claim hits, ` +
      `INDEX ${indexBytes}/${manifest.index.budget_bytes} bytes)`
  );
  process.exit(0);
}

console.log(`harness: FAIL  ${failures.length} problem${failures.length === 1 ? '' : 's'}\n`);
for (const { where, message } of failures) console.log(`  ${where}\n    ${message}`);
process.exit(1);
