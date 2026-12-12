/**
 * assessment.js
 * -------------
 * The assessment engine. This file is deliberately free of any interface code:
 * it does not touch the DOM, the browser history or the styling.
 *
 * Input:  answers (plain object) + the loaded JSON data files.
 * Output: one plain object that results.js renders.
 *
 * Why this separation matters:
 *  - the structural team can change rules, values and sources in the JSON files
 *    (or replace this engine with real calculations) without touching the website;
 *  - the result object can be unit tested in Node (see tests/assessment.test.js);
 *  - nothing is invented here: missing engineering values stay null and are
 *    reported with the labels from recommendations.fixedValues.
 *
 * Future structural calculations can be added by replacing createSections()
 * with a calculator module that fills the same fields.
 */

import {
  allQuestions,
  isQuestionVisible,
  matchesCondition,
  getAnswerLabel,
  isUnknownValue,
} from './data-utils.js';

/**
 * Run the preliminary assessment.
 * @param {object} answers answers keyed by question id
 * @param {object} data { questions, materials, recommendations }
 * @returns {object} assessment result
 */
export function assess(answers = {}, data = {}) {
  const questions = allQuestions(data.questions);
  const recommendations = data.recommendations ?? {};
  const fixedValues = recommendations.fixedValues ?? {};

  // Only answers to questions that are currently visible count. This keeps a
  // hidden follow-up question (e.g. sunshade width after switching measure)
  // from influencing the outcome.
  const relevantAnswers = {};
  for (const question of questions) {
    const value = answers[question.id];
    if (!isQuestionVisible(question, answers)) continue;
    if (value === undefined || value === null || value === '') continue;
    relevantAnswers[question.id] = value;
  }

  const measure = findMeasure(relevantAnswers.measure, recommendations);
  const substrate = findEntry(data.materials?.backingMaterials, relevantAnswers.backingMaterial);

  const matchedRules = (recommendations.rules ?? [])
    .filter((rule) => matchesCondition(rule.when, relevantAnswers))
    .sort((a, b) => a.priority - b.priority);

  const decisiveRule = matchedRules.find((rule) => rule.status) ?? null;
  const statusId = decisiveRule?.status ?? recommendations.defaultStatus ?? 'research';
  const status = recommendations.statuses?.[statusId] ?? { label: statusId, short: '', description: '' };

  const warnings = collectWarnings(matchedRules, measure, recommendations);
  const missingInformation = collectMissingInformation(matchedRules, questions, relevantAnswers);

  return {
    status: {
      id: statusId,
      label: status.label,
      short: status.short ?? '',
      description: status.description ?? '',
    },
    decisiveRuleId: decisiveRule?.id ?? null,
    measure: measure
      ? { id: measure.id, label: measure.label, summary: measure.summary ?? '' }
      : null,
    substrate: substrate ? { id: substrate.id, label: substrate.label, note: substrate.note ?? '' } : null,
    influence: buildInfluence(matchedRules, decisiveRule, relevantAnswers, questions, data, recommendations),
    missingInformation,
    flags: {
      professionalInspectionRequired: matchedRules.some(
        (rule) => rule.flags?.professionalInspectionRequired === true
      ),
      missingInformationCount: missingInformation.length,
    },
    sections: createSections({
      measure,
      substrate,
      warnings,
      relevantAnswers,
      data,
      recommendations,
    }),
    fixedValues,
    disclaimers: recommendations.disclaimers ?? [],
  };
}

/* ------------------------------------------------------------------ *
 * Rule matching details
 * ------------------------------------------------------------------ */

/**
 * Explain every rule that fired, so the user can see which answers mattered.
 */
function buildInfluence(rules, decisiveRule, answers, questions, data, recommendations) {
  return rules.map((rule) => {
    const reason = recommendations.reasons?.[rule.reasonKey] ?? null;
    const usedAnswers = (rule.answerIds ?? [])
      .filter((questionId) => answers[questionId] !== undefined)
      .map((questionId) => {
        const question = questions.find((item) => item.id === questionId);
        return {
          questionId,
          questionLabel: question?.label ?? questionId,
          answerLabel: getAnswerLabel(question, answers[questionId], data, recommendations),
        };
      });

    return {
      ruleId: rule.id,
      title: rule.title ?? rule.id,
      status: rule.status ?? null,
      isDecisive: rule.id === decisiveRule?.id,
      reason,
      answers: usedAnswers,
    };
  });
}

/**
 * Merge warning keys from the fired rules, the chosen measure and the global
 * disclaimer set into readable warning objects (deduplicated).
 */
function collectWarnings(rules, measure, recommendations) {
  const catalogue = recommendations.warnings ?? {};
  const keys = [
    ...rules.flatMap((rule) => rule.warnings ?? []),
    ...(measure?.warnings ?? []),
  ];
  const unique = [...new Set(keys)];
  return unique
    .filter((key) => catalogue[key])
    .map((key) => ({ id: key, ...catalogue[key] }));
}

/**
 * Which information is missing to reach a conclusion? Two sources:
 *  1. rules that explicitly flag missing information;
 *  2. required questions that are unanswered or answered as "unknown".
 */
function collectMissingInformation(rules, questions, answers) {
  const fromRules = rules.flatMap((rule) => rule.flags?.missingInformation ?? []);
  const required = questions
    .filter((question) => question.required && isQuestionVisible(question, answers))
    .filter((question) => {
      const value = answers[question.id];
      return value === undefined || isUnknownValue(value);
    })
    .map((question) => question.id);

  return [...new Set([...fromRules, ...required])].map((questionId) => {
    const question = questions.find((item) => item.id === questionId);
    return { questionId, label: question?.label ?? questionId };
  });
}

/* ------------------------------------------------------------------ *
 * Recommendation sections
 * ------------------------------------------------------------------ */

function createSections({ measure, substrate, warnings, relevantAnswers, data, recommendations }) {
  const notDetermined = recommendations.fixedValues?.notDetermined ?? 'Nog niet vastgesteld';
  const researchRequired = recommendations.fixedValues?.researchRequired ?? 'Nader constructief onderzoek nodig';

  const weightValue = measure?.maxAdditionalWeightKgPerM2 ?? null;

  return {
    weight: {
      valueKgPerM2: weightValue,
      display: weightValue === null ? notDetermined : `${weightValue} kg/m²`,
      isValidated: weightValue !== null && measure?.validationStatus === 'validated',
      explanation:
        measure?.weightNote ??
        'Voor deze maatregel is nog geen gewichtsadvies beschikbaar. Dat volgt uit constructief onderzoek.',
      research: [
        ...(measure?.requiredResearch ?? []),
        ...(substrate?.requiredResearch ?? []),
      ],
    },

    fixingMethods: buildFixingMethods(measure, substrate, relevantAnswers, recommendations, researchRequired),

    requiredMaterials: (measure?.requiredMaterials ?? []).map((item) => ({
      label: item.label,
      specification: item.specification ?? null,
      specificationDisplay: item.specification ?? notDetermined,
      note: item.note ?? '',
    })),

    installation: measure?.installationConsiderations ?? [],

    maintenance: measure?.maintenance ?? [],

    permit: {
      summary:
        measure?.permit?.summary ??
        'Voor deze maatregel is de vergunningplicht nog niet beschreven. Controleer je situatie in het Omgevingsloket.',
      verificationRequired: measure?.permit?.verificationRequired ?? true,
      sources: (measure?.permit?.sources ?? []).map((id) => findSource(id, recommendations)).filter(Boolean),
    },

    warnings,

    sources: (measure?.sources ?? [])
      .map((id) => findSource(id, recommendations))
      .filter(Boolean),

    validationStatus: measure?.validationStatus ?? 'unvalidated',
  };
}

/**
 * Candidate fixing methods for the chosen measure and substrate.
 * A candidate is never presented as a validated or safe solution: the capacity
 * stays null and validationStatus stays "unvalidated" until research is done.
 */
function buildFixingMethods(measure, substrate, answers, recommendations, researchRequired) {
  if (!measure) return [];
  const methods = recommendations.fixingMethods ?? [];

  const candidates = methods.filter((method) => {
    const measureMatch = (method.suitableMeasures ?? []).includes(measure.id);
    const inMeasure = (measure.fixingMethodIds ?? []).includes(method.id);
    const substrateMatch = substrate ? (method.suitableSubstrates ?? []).includes(substrate.id) : true;
    return measureMatch && inMeasure && substrateMatch;
  });

  const list = candidates.map((method) => ({
    id: method.id,
    label: method.label,
    description: method.description ?? '',
    capacityKg: method.capacityKg ?? null,
    capacityDisplay: method.capacityKg === null ? researchRequired : `${method.capacityKg} kg`,
    validationStatus: method.validationStatus ?? 'unvalidated',
    note: method.note ?? '',
    sources: (method.sources ?? []).map((id) => findSource(id, recommendations)).filter(Boolean),
  }));

  if (list.length === 0) {
    return [
      {
        id: 'none-available',
        label: researchRequired,
        description:
          'Voor deze combinatie van maatregel en ondergrond is nog geen kandidaat-bevestigingsmethode beschreven in onze gegevens.',
        capacityKg: null,
        capacityDisplay: researchRequired,
        validationStatus: 'unvalidated',
        note: 'Dit is geen afkeuring: het betekent dat ons onderzoek deze combinatie nog niet heeft uitgewerkt.',
        sources: [],
      },
    ];
  }

  return list;
}

/* ------------------------------------------------------------------ *
 * Lookup helpers
 * ------------------------------------------------------------------ */

function findMeasure(measureId, recommendations) {
  if (!measureId) return null;
  return (recommendations.measures ?? []).find((measure) => measure.id === measureId) ?? null;
}

function findEntry(list, id) {
  if (!Array.isArray(list) || !id) return null;
  return list.find((entry) => entry.id === id) ?? null;
}

function findSource(sourceId, recommendations) {
  const sources = recommendations.meta?.sources ?? [];
  const found = sources.find((source) => source.id === sourceId);
  if (!found) return null;
  return { id: found.id, title: found.title, url: found.url, note: found.note ?? '' };
}

/**
 * Which question ids are answered, used by the interface for the summary step.
 * @param {object} answers
 * @param {object} questionsData
 */
export function countAnsweredQuestions(answers, questionsData) {
  const questions = allQuestions(questionsData).filter((question) => isQuestionVisible(question, answers));
  const answered = questions.filter((question) => {
    const value = answers[question.id];
    if (question.required) return value !== undefined && value !== null && value !== '';
    return value !== undefined && value !== null && value !== '';
  });
  return { answered: answered.length, total: questions.length };
}
