/**
 * structure.test.js
 * -----------------
 * Checks that no file path in the prototype is broken:
 *   - every local href/src in index.html exists;
 *   - every ES module import inside js/ resolves;
 *   - every illustration referenced from the JSON data exists;
 *   - the documentation files exist.
 *
 * Run with: node tests/structure.test.js
 */

import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');

let failures = 0;
let total = 0;

function test(name, fn) {
  total += 1;
  try {
    fn();
    console.log(`  ok    ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`  FAIL  ${name}`);
    console.error(`        ${error.message}`);
  }
}

const read = (relative) => readFileSync(join(root, relative), 'utf8');
const isExternal = (target) => /^(https?:|mailto:|tel:|data:)/.test(target);

/** Collect local references from an HTML document. */
function localHtmlReferences(html) {
  const references = [];
  const attribute = /(?:src|href)\s*=\s*"([^"]+)"/g;
  let match;
  while ((match = attribute.exec(html)) !== null) {
    const target = match[1];
    if (target.startsWith('#') || isExternal(target)) continue;
    references.push(target);
  }
  return references;
}

console.log('\nRepository structure · website/\n');

test('index.html exists at the root of the publish directory', () => {
  assert.ok(existsSync(join(root, 'index.html')));
});

test('every local file referenced by index.html exists', () => {
  const html = read('index.html');
  for (const reference of localHtmlReferences(html)) {
    const target = join(root, reference.split('?')[0]);
    assert.ok(existsSync(target), `index.html refers to a missing file: ${reference}`);
  }
});

test('index.html uses relative paths only (Netlify and GitHub Pages safe)', () => {
  const html = read('index.html');
  for (const reference of localHtmlReferences(html)) {
    assert.ok(!reference.startsWith('/'), `absolute path found: ${reference}`);
  }
});

test('index.html declares Dutch, a viewport and the three views', () => {
  const html = read('index.html');
  assert.match(html, /<html lang="nl">/);
  assert.match(html, /name="viewport"/);
  for (const view of ['home', 'gevelcheck', 'resultaten']) {
    assert.ok(html.includes(`data-view="${view}"`), `view "${view}" is missing`);
  }
  assert.match(html, /<script type="module" src="js\/app\.js">/);
});

test('every ES module import inside js/ resolves to an existing file', () => {
  const jsDir = join(root, 'js');
  for (const file of readdirSync(jsDir).filter((name) => name.endsWith('.js'))) {
    const source = readFileSync(join(jsDir, file), 'utf8');
    const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1]);
    for (const specifier of imports) {
      if (!specifier.startsWith('.')) continue; // only local modules are checked
      const target = resolve(jsDir, specifier);
      assert.ok(existsSync(target), `${file} imports a missing module: ${specifier}`);
    }
  }
});

test('no module imports a third-party package', () => {
  const jsDir = join(root, 'js');
  for (const file of readdirSync(jsDir).filter((name) => name.endsWith('.js'))) {
    const source = readFileSync(join(jsDir, file), 'utf8');
    const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1]);
    for (const specifier of imports) {
      assert.ok(specifier.startsWith('.'), `${file} imports the external package "${specifier}"`);
    }
  }
});

test('every illustration referenced from the JSON data exists', () => {
  const questions = JSON.parse(read('data/questions.json'));
  const recommendations = JSON.parse(read('data/recommendations.json'));
  const illustrations = new Set();

  for (const step of questions.steps) {
    if (step.illustration) illustrations.add(step.illustration);
    for (const question of step.questions) {
      if (question.illustration) illustrations.add(question.illustration);
      for (const option of question.options ?? []) {
        if (option.illustration) illustrations.add(option.illustration);
      }
    }
  }
  for (const measure of recommendations.measures) {
    if (measure.illustration) illustrations.add(measure.illustration);
  }

  assert.ok(illustrations.size > 0, 'no illustrations found in the data');
  for (const illustration of illustrations) {
    assert.ok(existsSync(join(root, illustration)), `missing illustration: ${illustration}`);
  }
});

test('every asset in assets/ is actually used (no decorative leftovers)', () => {
  const haystack = [
    read('index.html'),
    read('data/questions.json'),
    read('data/recommendations.json'),
    read('js/results.js'),
    read('js/questionnaire.js'),
  ].join('\n');

  const walk = (directory) =>
    readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
      const relative = `${directory}/${entry.name}`;
      return entry.isDirectory() ? walk(relative) : [relative];
    });

  const assets = walk('assets').filter((file) => !file.endsWith('README.md'));
  assert.ok(assets.length > 0, 'no assets found');
  for (const asset of assets) {
    const name = asset.split('/').pop();
    assert.ok(haystack.includes(name), `${asset} is not referenced anywhere`);
  }
});

test('every image in index.html has an alt attribute', () => {
  const html = read('index.html');
  const images = [...html.matchAll(/<img\b[^>]*>/g)].map((match) => match[0]);
  assert.ok(images.length >= 4, 'expected at least four images on the home page');
  for (const image of images) {
    assert.match(image, /alt="/, `image without alt: ${image.slice(0, 80)}`);
  }
});

test('illustrations are never cropped by CSS', () => {
  const css = read('css/style.css');
  assert.ok(!/object-fit:\s*cover/.test(css), 'object-fit: cover crops illustrations');
  assert.ok(!/\.measure-card img\s*\{[^}]*height:\s*\d+px/.test(css), 'a fixed image height crops the SVGs');
});

test('README states that publication is not yet allowed (R13)', () => {
  const readme = read('README.md');
  assert.match(readme, /publication is not (yet )?(allowed|permitted)|not yet permitted/i);
  assert.ok(!/every push to `?main`? then publishes automatically/i.test(readme));
});

test('the documentation files exist and are not empty', () => {
  for (const file of ['README.md', 'website.md']) {
    assert.ok(existsSync(join(root, file)), `${file} is missing`);
    assert.ok(read(file).trim().length > 200, `${file} looks empty or too short`);
  }
});

test('the original project planning document is preserved', () => {
  const planning = read('website.md');
  assert.match(planning, /website/i);
  assert.match(planning, /netlify/i);
});

test('.gitignore covers dependencies, caches and secrets', () => {
  const ignore = read('.gitignore');
  for (const pattern of ['node_modules/', '*.log', '.env']) {
    assert.ok(ignore.includes(pattern), `.gitignore does not ignore ${pattern}`);
  }
});

test('the data directory contains exactly the three expected files', () => {
  const files = readdirSync(join(root, 'data')).sort();
  assert.deepEqual(files, ['materials.json', 'questions.json', 'recommendations.json']);
});

test('no placeholder "implement later" comments are left in the interface code', () => {
  const jsDir = join(root, 'js');
  for (const file of readdirSync(jsDir).filter((name) => name.endsWith('.js'))) {
    const source = readFileSync(join(jsDir, file), 'utf8');
    assert.ok(!/TODO|FIXME|implement later/i.test(source), `${file} still contains a TODO/FIXME marker`);
  }
});

console.log(`\n${total - failures}/${total} tests passed\n`);
if (failures > 0) {
  console.error(`${failures} test(s) failed.`);
  process.exit(1);
}
