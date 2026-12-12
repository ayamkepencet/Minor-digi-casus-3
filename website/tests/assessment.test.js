/**
 * assessment.test.js
 * ------------------
 * Automated tests for the assessment engine (js/assessment.js).
 * Run with:  node tests/assessment.test.js   (or: npm test)
 *
 * No test framework is used on purpose: the project has no dependencies.
 * Every test describes one situation a visitor can run into.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { assess } from '../js/assessment.js';

const here = dirname(fileURLToPath(import.meta.url));
const readJson = (relative) => JSON.parse(readFileSync(join(here, relative), 'utf8'));

const data = {
  questions: readJson('../data/questions.json'),
  materials: readJson('../data/materials.json'),
  recommendations: readJson('../data/recommendations.json'),
};

/* A complete, "nothing special" answer set: known substrate, healthy facade. */
const healthyTimberSlatsAnswers = {
  buildingType: 'terraced',
  constructionYear: '1975-1992',
  knowsFacade: 'yes',
  exteriorFinish: 'brickwork',
  cavity: 'cavity',
  insulation: 'cavity',
  insulationMaterial: 'mineral-wool',
  backingMaterial: 'concrete',
  cracks: 'none',
  moisture: 'none',
  looseMaterials: 'none',
  condition: 'good',
  measure: 'timberSlats',
  slatMounting: 'battens',
  slatCoverage: 'partial',
};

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

const warningIds = (result) => result.sections.warnings.map((warning) => warning.id);
const methodIds = (result) => result.sections.fixingMethods.map((method) => method.id);

console.log('\nAssessment engine · js/assessment.js\n');

test('complete healthy situation with a light measure gives "possible"', () => {
  const result = assess(healthyTimberSlatsAnswers, data);
  assert.equal(result.status.id, 'possible');
  assert.equal(result.status.label, 'Mogelijk geschikt');
  // It is an indication, never a structural approval.
  assert.match(result.status.description, /geen constructieve goedkeuring/i);
});

test('a sunshade always needs further research (cantilevered wind load)', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, measure: 'sunshade', sunshadeType: 'folding', sunshadeWidth: 'medium' }, data);
  assert.equal(result.status.id, 'research');
  assert.ok(
    result.influence.some((item) => item.ruleId === 'cantilever-measure'),
    'expected the cantilever rule in the explanation'
  );
  assert.ok(warningIds(result).includes('heavy-cantilever'));
});

test('unknown load-bearing layer leads to research plus a missing-information list', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, backingMaterial: 'unknown' }, data);
  assert.equal(result.status.id, 'research');
  assert.ok(result.missingInformation.some((item) => item.questionId === 'backingMaterial'));
  assert.ok(warningIds(result).includes('unknown-substrate'));
});

test('a facade with visible cracks requires a professional inspection', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, cracks: 'visible' }, data);
  assert.equal(result.status.id, 'research');
  assert.equal(result.flags.professionalInspectionRequired, true);
  assert.ok(warningIds(result).includes('damage-inspection'));
});

test('moisture damage alone also raises the inspection flag and changes the outcome', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, moisture: 'severe' }, data);
  assert.equal(result.status.id, 'research');
  assert.equal(result.flags.professionalInspectionRequired, true);
});

test('no load-bearing backing at all gives "unsuitable"', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, backingMaterial: 'none' }, data);
  assert.equal(result.status.id, 'unsuitable');
  assert.ok(result.influence.some((item) => item.ruleId === 'no-load-bearing-backing' && item.isDecisive));
});

test('external insulation (ETICS) leads to research and a specific warning', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, insulation: 'external' }, data);
  assert.equal(result.status.id, 'research');
  assert.ok(warningIds(result).includes('etics-complexity'));
});

test('green facade with planters needs research because wet weight is unknown', () => {
  const result = assess(
    { ...healthyTimberSlatsAnswers, measure: 'greenFacade', greenFacadeType: 'planters', greenFacadeWater: 'irrigation' },
    data
  );
  assert.equal(result.status.id, 'research');
  assert.ok(warningIds(result).includes('green-water'));
});

test('green facade with ground-bound climbers can stay "possible"', () => {
  const result = assess(
    { ...healthyTimberSlatsAnswers, measure: 'greenFacade', greenFacadeType: 'climbers-ground', greenFacadeWater: 'rain' },
    data
  );
  assert.equal(result.status.id, 'possible');
});

test('empty answers do not crash and never claim suitability', () => {
  const result = assess({}, data);
  assert.equal(result.status.id, 'research');
  assert.equal(result.measure, null);
  assert.equal(result.sections.weight.valueKgPerM2, null);
  assert.equal(result.sections.weight.display, 'Nog niet vastgesteld');
  assert.equal(result.sections.fixingMethods.length, 0);
});

test('an empty answer object still explains what is missing', () => {
  const result = assess({}, data);
  assert.ok(result.missingInformation.length > 0);
});

test('unknown engineering values are never replaced by invented numbers', () => {
  for (const measure of data.recommendations.measures) {
    const result = assess({ ...healthyTimberSlatsAnswers, measure: measure.id }, data);
    assert.equal(result.sections.weight.valueKgPerM2, null, `${measure.id} must not carry a weight`);
    assert.equal(result.sections.weight.display, 'Nog niet vastgesteld');
    assert.equal(result.sections.weight.isValidated, false);
    for (const method of result.sections.fixingMethods) {
      assert.equal(method.capacityKg, null, `${method.id} must not carry a capacity`);
      assert.equal(method.validationStatus, 'unvalidated');
    }
    for (const material of result.sections.requiredMaterials) {
      assert.equal(material.specification, null, `${material.label} must not have a specification`);
    }
  }
});

test('answers to hidden follow-up questions do not influence the result', () => {
  const answers = { ...healthyTimberSlatsAnswers, sunshadeWidth: 'large', sunshadeType: 'folding' };
  const withNoise = assess(answers, data);
  const clean = assess(healthyTimberSlatsAnswers, data);
  assert.equal(withNoise.status.id, clean.status.id);
  const usedQuestionIds = withNoise.influence.flatMap((item) => item.answers.map((answer) => answer.questionId));
  assert.ok(!usedQuestionIds.includes('sunshadeWidth'));
  assert.ok(!usedQuestionIds.includes('sunshadeType'));
});

test('fixing methods match the chosen substrate', () => {
  const timberFrame = assess({ ...healthyTimberSlatsAnswers, backingMaterial: 'timber-frame', measure: 'timberSlats' }, data);
  assert.equal(timberFrame.status.id, 'research', 'timber frame first needs research on stud positions');
  assert.ok(warningIds(timberFrame).includes('timber-frame-stud'));

  const concrete = assess(healthyTimberSlatsAnswers, data);
  assert.ok(methodIds(concrete).includes('mechanical-anchor'));
});

test('an apartment adds a VvE warning without changing a possible outcome', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, buildingType: 'apartment' }, data);
  assert.equal(result.status.id, 'possible');
  assert.ok(warningIds(result).includes('vve-permission'));
});

test('minor damage adds an attention point but is not fatal', () => {
  const result = assess({ ...healthyTimberSlatsAnswers, cracks: 'hairline' }, data);
  assert.equal(result.status.id, 'possible');
  assert.ok(warningIds(result).includes('minor-damage'));
  assert.equal(result.flags.professionalInspectionRequired, false);
});

test('every result carries disclaimers and a validation status', () => {
  const result = assess(healthyTimberSlatsAnswers, data);
  assert.ok(result.disclaimers.length >= 3);
  assert.equal(result.sections.validationStatus, 'unvalidated');
  assert.ok(result.disclaimers.some((text) => /vervangt nooit/i.test(text)));
});

test('permit information always asks for verification', () => {
  for (const measure of data.recommendations.measures) {
    const result = assess({ ...healthyTimberSlatsAnswers, measure: measure.id }, data);
    assert.equal(result.sections.permit.verificationRequired, true);
    assert.ok(result.sections.permit.sources.length > 0);
  }
});

test('the decisive rule is the highest priority rule that fired', () => {
  const result = assess(
    { ...healthyTimberSlatsAnswers, backingMaterial: 'unknown', cracks: 'visible' },
    data
  );
  assert.equal(result.decisiveRuleId, 'visible-damage');
  assert.equal(result.status.id, 'research');
});

console.log(`\n${total - failures}/${total} tests passed\n`);
if (failures > 0) {
  console.error(`${failures} test(s) failed.`);
  process.exit(1);
}
