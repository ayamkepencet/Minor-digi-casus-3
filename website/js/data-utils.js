/**
 * data-utils.js
 * -------------
 * Small helpers that read the JSON data files.
 *
 * This file contains NO engineering values and NO interface code. It only maps
 * raw JSON into the shapes the interface and the assessment engine expect.
 * Keeping these helpers here means questionnaire.js and assessment.js resolve
 * answer labels in exactly the same way.
 */

/**
 * Read a nested value with a dotted path, e.g. getByPath(data, 'materials.finishMaterials').
 * @param {object} source
 * @param {string} path
 * @returns {any|undefined}
 */
export function getByPath(source, path) {
  if (!source || typeof path !== 'string') return undefined;
  return path.split('.').reduce((value, key) => (value == null ? undefined : value[key]), source);
}

/**
 * Normalise one option from a data file into the shape the interface uses.
 * Data files use "id" for materials and measures; questions may use "value".
 * @param {object} entry
 */
function normaliseOption(entry) {
  return {
    value: entry.value ?? entry.id,
    label: entry.label,
    description: entry.description ?? entry.summary ?? '',
    illustration: entry.illustration ?? null,
  };
}

/**
 * Resolve the options of a question.
 * A question either lists options inline, or points to a list in another data
 * file with "optionsSource" (e.g. "materials.finishMaterials"). The second
 * form prevents duplicated labels between data files.
 * @param {object} question
 * @param {object} data all loaded data files, e.g. { questions, materials, recommendations }
 * @returns {Array<{value: string, label: string, description: string, illustration: string|null}>}
 */
export function resolveOptions(question, data) {
  if (!question) return [];
  if (Array.isArray(question.options)) {
    return question.options.map(normaliseOption);
  }
  if (question.optionsSource) {
    const list = getByPath(data, question.optionsSource);
    if (!Array.isArray(list)) {
      console.warn(`[data-utils] optionsSource "${question.optionsSource}" bestaat niet of is geen lijst.`);
      return [];
    }
    return list.map(normaliseOption);
  }
  return [];
}

/**
 * Flat list of every question in the questionnaire, including conditional ones.
 * @param {object} questionsData content of data/questions.json
 */
export function allQuestions(questionsData) {
  const steps = questionsData?.steps ?? [];
  return steps.flatMap((step) =>
    (step.questions ?? []).map((question) => ({ ...question, stepId: step.id }))
  );
}

/**
 * Evaluate a "showIf" condition against the current answers.
 * Supported forms:
 *   { "question": "insulation", "in": ["cavity", "external"] }
 *   { "question": "backingMaterial", "notIn": ["unknown"] }
 *   { "matchesAny": [ { "question": "a", "in": ["x"] }, ... ] }
 * A question without showIf is always visible.
 * @param {object} question
 * @param {object} answers
 * @returns {boolean}
 */
export function isQuestionVisible(question, answers = {}) {
  const condition = question?.showIf;
  if (!condition) return true;
  return matchesCondition(condition, answers);
}

/**
 * Generic condition matcher, shared by the questionnaire and the assessment rules.
 * @param {object} condition
 * @param {object} answers
 * @returns {boolean}
 */
export function matchesCondition(condition, answers = {}) {
  if (!condition) return true;

  // Long form, used by showIf: { "question": "cracks", "in": ["visible"] }
  if (typeof condition.question === 'string' && (condition.in || condition.notIn)) {
    return evaluateRule(condition, answers[condition.question]);
  }

  // Optional OR-block: { "matchesAny": [ ... ] }
  if (Array.isArray(condition.matchesAny)) {
    const anyMatched = condition.matchesAny.some((sub) => matchesCondition(sub, answers));
    if (!anyMatched) return false;
  }

  // Short form, used by the rules: { "measure": { "in": ["sunshade"] } }
  // All keys must match (AND), and every key is a question id.
  return Object.entries(condition).every(([key, rule]) => {
    if (key === 'matchesAny') return true;
    if (!rule || typeof rule !== 'object' || Array.isArray(rule)) return true;
    if (!Array.isArray(rule.in) && !Array.isArray(rule.notIn)) return true;
    return evaluateRule(rule, answers[key]);
  });
}

/**
 * Small helper for the two condition shapes used in showIf and in the rule files.
 * @param {object} rule  { in: [...] } or { notIn: [...] }
 * @param {string|undefined} value
 */
function evaluateRule(rule, value) {
  if (Array.isArray(rule.in)) return rule.in.includes(value);
  if (Array.isArray(rule.notIn)) return value !== undefined && value !== '' && !rule.notIn.includes(value);
  return true;
}

/**
 * Human readable label for one answer.
 * @param {object} question
 * @param {string} value
 * @param {object} data
 * @param {object} recommendations content of data/recommendations.json (for fixed fallback labels)
 * @returns {string}
 */
export function getAnswerLabel(question, value, data, recommendations) {
  const notDetermined = recommendations?.fixedValues?.notDetermined ?? 'Nog niet vastgesteld';
  if (value === undefined || value === null || value === '') return 'Niet ingevuld';

  if (question?.type === 'file') {
    return typeof value === 'object' && value.name ? value.name : 'Foto toegevoegd';
  }

  const option = resolveOptions(question, data).find((item) => item.value === value);
  return option?.label ?? String(value);
}

/**
 * All answers for one question, always as an array (checkboxes return arrays).
 * @param {object} question
 * @param {object} answers
 */
export function getAnswerValues(question, answers = {}) {
  const raw = answers[question?.id];
  if (raw === undefined || raw === null || raw === '') return [];
  return Array.isArray(raw) ? raw : [raw];
}

/**
 * True when a required information field is effectively unknown, so the results
 * can be honest about missing data instead of guessing.
 * @param {string} value
 */
export function isUnknownValue(value) {
  return value === undefined || value === null || value === '' || value === 'unknown' || value === 'none';
}
