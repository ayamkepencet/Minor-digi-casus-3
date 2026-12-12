/**
 * data.test.js
 * ------------
 * Consistency tests for the JSON data files. These catch the mistakes that are
 * easy to make when several people edit the data:
 *   - a rule that points to a reason, warning or answer that does not exist;
 *   - an option source with a typo;
 *   - a showIf condition on a question id that was renamed;
 *   - a numeric engineering value sneaking in without validation.
 *
 * Run with: node tests/data.test.js
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { existsSync } from 'node:fs';
import { getByPath, allQuestions, resolveOptions } from '../js/data-utils.js';

const here = dirname(fileURLToPath(import.meta.url));
const readJson = (relative) => JSON.parse(readFileSync(join(here, relative), 'utf8'));

const questions = readJson('../data/questions.json');
const materials = readJson('../data/materials.json');
const recommendations = readJson('../data/recommendations.json');
const data = { questions, materials, recommendations };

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

const questionList = allQuestions(questions);
const questionIds = new Set(questionList.map((question) => question.id));
const measureIds = new Set(recommendations.measures.map((measure) => measure.id));
const substrateIds = new Set(materials.backingMaterials.map((entry) => entry.id));
const sourceIds = new Set((recommendations.meta.sources ?? []).map((source) => source.id));

console.log('\nData files · data/*.json\n');

test('every meta object has a version and a validation note', () => {
  for (const [name, file] of [['questions', questions], ['materials', materials], ['recommendations', recommendations]]) {
    assert.ok(file.meta?.version, `${name}.meta.version is missing`);
    assert.ok(file.meta?.validationNote, `${name}.meta.validationNote is missing`);
  }
});

test('step ids and question ids are unique', () => {
  const stepIds = questions.steps.map((step) => step.id);
  assert.equal(new Set(stepIds).size, stepIds.length, 'duplicate step id');
  assert.equal(questionIds.size, questionList.length, 'duplicate question id');
});

test('the questionnaire starts with woninggegevens and ends with a summary', () => {
  assert.equal(questions.steps[0].id, 'woning');
  const last = questions.steps[questions.steps.length - 1];
  assert.equal(last.summary, true, 'the last step must be the summary step');
});

test('every optionsSource points to an existing list', () => {
  for (const question of questionList) {
    if (!question.optionsSource) continue;
    const list = getByPath(data, question.optionsSource);
    assert.ok(Array.isArray(list), `optionsSource "${question.optionsSource}" (${question.id}) is not a list`);
    assert.ok(list.length > 0, `optionsSource "${question.optionsSource}" is empty`);
  }
});

test('every question resolves to at least one option, except free input fields', () => {
  const freeTypes = new Set(['textarea', 'text', 'number', 'file']);
  for (const question of questionList) {
    if (freeTypes.has(question.type)) continue;
    const options = resolveOptions(question, data);
    assert.ok(options.length > 0, `${question.id} has no options`);
    for (const option of options) {
      assert.ok(option.value, `${question.id} has an option without a value`);
      assert.ok(option.label, `${question.id} has an option without a label`);
    }
  }
});

test('every showIf condition refers to an existing question and a valid answer value', () => {
  for (const question of questionList) {
    const condition = question.showIf;
    if (!condition) continue;
    assert.ok(questionIds.has(condition.question), `${question.id} shows based on unknown question "${condition.question}"`);
    const source = questionList.find((item) => item.id === condition.question);
    const allowed = new Set(resolveOptions(source, data).map((option) => option.value));
    for (const value of condition.in ?? []) {
      assert.ok(allowed.has(value), `${question.id} uses value "${value}" that "${condition.question}" does not offer`);
    }
  }
});

test('technical questions offer an "Ik weet het niet" escape', () => {
  const technical = ['exteriorFinish', 'cavity', 'insulation', 'backingMaterial', 'cracks', 'moisture', 'looseMaterials'];
  for (const id of technical) {
    const question = questionList.find((item) => item.id === id);
    const values = resolveOptions(question, data).map((option) => option.value);
    assert.ok(values.includes('unknown'), `${id} must offer an "unknown" option`);
  }
});

test('every assessment rule is complete and traceable', () => {
  const statusKeys = new Set(Object.keys(recommendations.statuses));
  for (const rule of recommendations.rules) {
    assert.ok(typeof rule.priority === 'number', `${rule.id}: priority missing`);
    assert.ok(rule.status === null || statusKeys.has(rule.status), `${rule.id}: unknown status "${rule.status}"`);
    assert.ok(recommendations.reasons[rule.reasonKey], `${rule.id}: reasonKey "${rule.reasonKey}" not found in reasons`);
    for (const warning of rule.warnings ?? []) {
      assert.ok(recommendations.warnings[warning], `${rule.id}: warning "${warning}" not found in warnings`);
    }
    for (const questionId of rule.answerIds ?? []) {
      assert.ok(questionIds.has(questionId), `${rule.id}: answerIds contains unknown question "${questionId}"`);
    }
    assert.ok(rule.when, `${rule.id}: no assessment conditions ("when")`);
  }
});

test('rules that set a status have a unique priority', () => {
  const withStatus = recommendations.rules.filter((rule) => rule.status);
  const priorities = withStatus.map((rule) => rule.priority);
  assert.equal(new Set(priorities).size, priorities.length, 'two rules share a priority');
});

test('rule conditions only use known question ids', () => {
  const collectKeys = (condition, ruleId) => {
    if (!condition) return;
    // Long form used inside matchesAny: { question: "cracks", in: ["visible"] }
    if (typeof condition.question === 'string' && (condition.in || condition.notIn)) {
      assert.ok(questionIds.has(condition.question), `${ruleId}: condition on unknown question "${condition.question}"`);
      return;
    }
    if (Array.isArray(condition.matchesAny)) {
      condition.matchesAny.forEach((sub) => collectKeys(sub, ruleId));
      return;
    }
    // Short form: { "measure": { "in": ["sunshade"] } }
    for (const key of Object.keys(condition)) {
      if (key === 'matchesAny') continue;
      assert.ok(questionIds.has(key), `${ruleId}: condition on unknown question "${key}"`);
    }
  };
  for (const rule of recommendations.rules) collectKeys(rule.when, rule.id);
});

test('every reason and warning entry is complete', () => {
  for (const [key, reason] of Object.entries(recommendations.reasons)) {
    assert.ok(reason.title, `reason "${key}" has no title`);
    assert.ok(reason.text, `reason "${key}" has no text`);
  }
  for (const [key, warning] of Object.entries(recommendations.warnings)) {
    assert.ok(warning.title, `warning "${key}" has no title`);
    assert.ok(warning.text, `warning "${key}" has no text`);
    assert.ok(['high', 'medium', 'info'].includes(warning.severity), `warning "${key}" has an invalid severity`);
  }
});

test('every measure is complete, sources resolve and nothing claims validation', () => {
  for (const measure of recommendations.measures) {
    assert.ok(measure.label, `${measure.id}: label missing`);
    assert.ok(measure.summary, `${measure.id}: summary missing`);
    assert.ok(measure.illustration, `${measure.id}: illustration missing`);
    assert.ok('maxAdditionalWeightKgPerM2' in measure, `${measure.id}: weight field missing`);
    assert.equal(measure.maxAdditionalWeightKgPerM2, null, `${measure.id}: a weight must not be invented`);
    assert.equal(measure.validationStatus, 'unvalidated', `${measure.id}: prototype content must stay unvalidated`);
    assert.ok(Array.isArray(measure.requiredMaterials), `${measure.id}: requiredMaterials missing`);
    for (const material of measure.requiredMaterials) {
      assert.equal(material.specification, null, `${measure.id}/${material.label}: specification must stay null`);
    }
    for (const sourceId of measure.sources ?? []) {
      assert.ok(sourceIds.has(sourceId), `${measure.id}: source "${sourceId}" not found in meta.sources`);
    }
    for (const sourceId of measure.permit?.sources ?? []) {
      assert.ok(sourceIds.has(sourceId), `${measure.id}: permit source "${sourceId}" not found`);
    }
    assert.equal(measure.permit?.verificationRequired, true, `${measure.id}: permit must ask for verification`);
    for (const methodId of measure.fixingMethodIds ?? []) {
      assert.ok(
        recommendations.fixingMethods.some((method) => method.id === methodId),
        `${measure.id}: fixing method "${methodId}" not found`
      );
    }
  }
});

test('every fixing method is a candidate, never a validated capacity', () => {
  for (const method of recommendations.fixingMethods) {
    assert.ok(method.label, `${method.id}: label missing`);
    assert.equal(method.capacityKg, null, `${method.id}: capacity must not be invented`);
    assert.equal(method.validationStatus, 'unvalidated', `${method.id}: must stay unvalidated`);
    for (const substrate of method.suitableSubstrates ?? []) {
      assert.ok(substrateIds.has(substrate), `${method.id}: unknown substrate "${substrate}"`);
    }
    for (const measure of method.suitableMeasures ?? []) {
      assert.ok(measureIds.has(measure), `${method.id}: unknown measure "${measure}"`);
    }
  }
});

test('all material lists use null for unknown engineering data', () => {
  const lists = ['finishMaterials', 'cavityTypes', 'insulationTypes', 'insulationMaterials', 'backingMaterials'];
  for (const listName of lists) {
    for (const entry of materials[listName]) {
      assert.ok(entry.id, `${listName}: entry without id`);
      assert.ok(entry.label, `${listName}/${entry.id}: label missing`);
      assert.ok('maxAdditionalWeightKgPerM2' in entry, `${listName}/${entry.id}: weight field missing`);
      assert.equal(entry.maxAdditionalWeightKgPerM2, null, `${listName}/${entry.id}: weight must stay null`);
      assert.equal(entry.validationStatus, 'unvalidated', `${listName}/${entry.id}: must stay unvalidated`);
    }
  }
});

test('no numeric engineering value exists anywhere in the data files', () => {
  const engineeringKeys = new Set(['maxAdditionalWeightKgPerM2', 'capacityKg', 'specification', 'valueKgPerM2']);
  const walk = (node, path) => {
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
      return;
    }
    if (node && typeof node === 'object') {
      for (const [key, value] of Object.entries(node)) {
        const nextPath = path ? `${path}.${key}` : key;
        if (engineeringKeys.has(key)) {
          // Only null is acceptable until our own research is validated.
          assert.equal(value, null, `${nextPath} contains a value that is not validated research`);
        }
        walk(value, nextPath);
      }
    }
  };
  walk({ questions, materials, recommendations }, '');
});

test('every source link is reachable from the published website (R11)', () => {
  const root = join(here, '..');
  const sources = recommendations.meta.sources ?? [];
  assert.ok(sources.length > 0, 'no sources defined');

  for (const source of sources) {
    assert.ok(source.url, `${source.id}: url missing`);

    // Internal project documents may not point outside the publish directory:
    // they get a version-pinned repository link instead.
    if (source.id === 'marktonderzoek') {
      assert.match(source.url, /^https:\/\/github\.com\//, `${source.id}: internal document must link to the repository`);
      assert.match(source.url, /\/blob\/[0-9a-f]{40}\//, `${source.id}: repository link must be pinned to a commit`);
      continue;
    }

    if (/^https?:\/\//.test(source.url)) continue;

    assert.ok(!source.url.startsWith('..'), `${source.id}: url escapes the publish directory: ${source.url}`);
    assert.ok(existsSync(join(root, source.url)), `${source.id}: local url does not exist: ${source.url}`);
  }
});

test('questions stay compact: short labels, one-line help, optional explain', () => {
  for (const question of questionList) {
    assert.ok(question.label.length <= 70, `${question.id}: label is too long (${question.label.length} chars)`);
    if (question.help) {
      assert.ok(question.help.length <= 120, `${question.id}: help is not a one-liner (${question.help.length} chars)`);
    }
    if (question.explain) {
      assert.ok(question.explain.length <= 400, `${question.id}: explain is too long (${question.explain.length} chars)`);
    }
  }
});

test('every illustration comes with alt text through a caption or legend', () => {
  for (const question of questionList) {
    if (!question.illustration) continue;
    assert.ok(question.illustrationCaption, `${question.id}: illustration without caption`);
  }
  const step = questions.steps.find((item) => item.illustration && item.id === 'gevelopbouw');
  assert.ok(step.legend?.length >= 3, 'the layer schematic needs an HTML legend, not text inside the image');
});

test('no illustration contains baked-in text labels', () => {
  const readFile = (relative) => readFileSync(join(here, '..', relative), 'utf8');
  const illustrations = [
    ...questionList.map((question) => question.illustration).filter(Boolean),
    ...questions.steps.map((step) => step.illustration).filter(Boolean),
    ...recommendations.measures.map((measure) => measure.illustration).filter(Boolean),
  ];
  for (const illustration of new Set(illustrations)) {
    const svg = readFile(illustration);
    const textNodes = svg.match(/<text[\s>]/g) ?? [];
    assert.equal(textNodes.length, 0, `${illustration} still contains <text> labels; move them to HTML`);
    assert.match(svg, /<title[\s>]/, `${illustration} has no accessible <title>`);
  }
});

test('optional questions are explicitly marked as optional in the data', () => {
  const optional = questionList.filter((question) => question.required === false).map((question) => question.id);
  assert.deepEqual(optional.sort(), ['greenFacadeWater', 'insulationMaterial', 'photo']);
  // Everything else must be required, so the validation logic stays predictable.
  for (const question of questionList) {
    if (question.id === 'photo') continue;
    assert.equal(typeof question.required, 'boolean', `${question.id}: required must be a boolean`);
  }
  const questionnaireSource = readFileSync(join(here, '../js/questionnaire.js'), 'utf8');
  assert.match(questionnaireSource, /q-optional/, 'the interface must show an "optioneel" marker');
  const css = readFileSync(join(here, '../css/style.css'), 'utf8');
  assert.match(css, /\.q-optional/, 'the optional marker needs styling');
});

test('the three preliminary statuses exist and are not presented as approval', () => {
  assert.deepEqual(Object.keys(recommendations.statuses).sort(), ['possible', 'research', 'unsuitable']);
  assert.equal(recommendations.statuses.possible.label, 'Mogelijk geschikt');
  assert.equal(recommendations.statuses.research.label, 'Nader onderzoek nodig');
  assert.equal(recommendations.statuses.unsuitable.label, 'Ongeschikt op basis van de beschikbare informatie');
  assert.match(recommendations.statuses.possible.description, /geen constructieve goedkeuring/i);
});

console.log(`\n${total - failures}/${total} tests passed\n`);
if (failures > 0) {
  console.error(`${failures} test(s) failed.`);
  process.exit(1);
}
