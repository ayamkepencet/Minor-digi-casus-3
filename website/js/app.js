/**
 * app.js
 * ------
 * Entry point of the website. Responsibilities:
 *  1. load the JSON data files (no data is hardcoded in the interface);
 *  2. switch between the three views (home, questionnaire, results);
 *  3. keep the answers in memory while the visitor navigates;
 *  4. call assessment.js (pure logic) and hand the result to results.js.
 *
 * State is kept in memory only: nothing is stored in localStorage or sent to a
 * server, so personal answers and photos stay in the browser session.
 *
 * Important rule (R03): every change to an answer invalidates an earlier result,
 * so a result can never be shown as current after the answers have changed.
 */

import { renderQuestionnaire, applyVisibility } from './questionnaire.js';
import { assess } from './assessment.js';
import { renderResults } from './results.js';

const DATA_FILES = {
  questions: 'data/questions.json',
  materials: 'data/materials.json',
  recommendations: 'data/recommendations.json',
};

const ROUTES = {
  home: 'home',
  check: 'gevelcheck',
  results: 'resultaten',
};

const state = {
  data: null,
  answers: {},
  stepIndex: 0,
  result: null,
  editing: false,
  photoPreviewUrl: null,
  dataError: null,
};

let dom = {};

/* ------------------------------------------------------------------ *
 * Data loading
 * ------------------------------------------------------------------ */

async function loadJson(path) {
  const response = await fetch(path, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${path} kon niet worden geladen (HTTP ${response.status}).`);
  return response.json();
}

async function loadData() {
  const [questions, materials, recommendations] = await Promise.all([
    loadJson(DATA_FILES.questions),
    loadJson(DATA_FILES.materials),
    loadJson(DATA_FILES.recommendations),
  ]);
  return { questions, materials, recommendations };
}

/* ------------------------------------------------------------------ *
 * Answers and result invalidation (R03)
 * ------------------------------------------------------------------ */

/**
 * Single place where answers change. Also releases the previous photo object URL
 * (R07) and invalidates any earlier result.
 * @param {string} questionId
 * @param {any} value
 */
function setAnswer(questionId, value) {
  const previous = state.answers[questionId];

  if (questionId === 'photo' && previous?.previewUrl && previous.previewUrl !== value?.previewUrl) {
    URL.revokeObjectURL(previous.previewUrl);
  }

  if (value === undefined || value === null || value === '') delete state.answers[questionId];
  else state.answers[questionId] = value;

  // An earlier result is no longer current.
  state.result = null;
}

/* ------------------------------------------------------------------ *
 * Routing
 * ------------------------------------------------------------------ */

function currentRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === ROUTES.check) return ROUTES.check;
  if (hash === ROUTES.results) return ROUTES.results;
  return ROUTES.home;
}

function navigate(route) {
  const target = `#${route}`;
  if (window.location.hash === target) {
    renderRoute();
    return;
  }
  window.location.hash = target;
}

function renderRoute() {
  const route = currentRoute();
  const hash = window.location.hash.replace(/^#\/?/, '');
  const isKnownRoute = hash === '' || Object.values(ROUTES).includes(hash);

  // A results view without a current result (never calculated, or invalidated by
  // an answer change) falls back to the questionnaire.
  if (route === ROUTES.results && !state.result) {
    navigate(ROUTES.check);
    return;
  }

  dom.views.forEach((view) => {
    view.hidden = view.dataset.view !== route;
  });

  dom.navLinks.forEach((link) => {
    if (link.dataset.routeTarget === route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  if (route === ROUTES.check) renderCheckView();
  if (route === ROUTES.results) renderResultsView();

  // In-page anchors (for example "#achtergrond") scroll to a section on the
  // home page instead of top. Everything else is a view change.
  if (!isKnownRoute) {
    const target = document.getElementById(hash);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
  }

  window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  moveFocusToView(route);
}

function moveFocusToView(route) {
  const headingIdByRoute = {
    [ROUTES.check]: 'step-title',
    [ROUTES.results]: 'results-title',
    [ROUTES.home]: 'home-title',
  };
  const heading = document.getElementById(headingIdByRoute[route]);
  if (heading) heading.focus({ preventScroll: true });
}

/* ------------------------------------------------------------------ *
 * Questionnaire view
 * ------------------------------------------------------------------ */

function renderCheckView() {
  if (!state.data) return;
  const steps = state.data.questions.steps;
  state.stepIndex = Math.min(Math.max(state.stepIndex, 0), steps.length - 1);

  renderQuestionnaire(dom.checkMount, {
    data: state.data,
    answers: state.answers,
    stepIndex: state.stepIndex,
    isEditing: state.editing,
    onAnswer: handleAnswer,
    onNavigate: goToStep,
    onEditStep: editStep,
    onGoToSummary: goToSummary,
    onSubmit: handleStepSubmit,
  });
}

function handleAnswer(questionId, value) {
  setAnswer(questionId, value);

  // Update conditional questions in place so focus is not lost.
  const step = state.data.questions.steps[state.stepIndex];
  const form = dom.checkMount.querySelector('.step-form');
  if (form && step) applyVisibility(form, step, state.answers, state.data);
}

function goToStep(index) {
  const steps = state.data.questions.steps;
  state.stepIndex = Math.min(Math.max(index, 0), steps.length - 1);
  renderCheckView();
}

/** Jump from the summary to one step to change an answer. */
function editStep(index) {
  state.editing = true;
  goToStep(index);
}

/** Return from an edit back to the summary. */
function goToSummary() {
  state.editing = false;
  goToStep(state.data.questions.steps.length - 1);
}

function handleStepSubmit() {
  const steps = state.data.questions.steps;
  const isLastStep = state.stepIndex >= steps.length - 1;
  if (isLastStep) {
    showResults();
    return;
  }
  goToStep(state.stepIndex + 1);
}

/* ------------------------------------------------------------------ *
 * Results view
 * ------------------------------------------------------------------ */

function showResults() {
  if (!state.data) return;
  state.result = assess(state.answers, state.data);
  state.editing = false;
  navigate(ROUTES.results);
  renderResultsView();
}

function renderResultsView() {
  if (!state.result) return;
  renderResults(dom.resultsMount, {
    result: state.result,
    onEditAnswers: () => {
      state.stepIndex = state.data.questions.steps.length - 1;
      state.editing = false;
      navigate(ROUTES.check);
    },
    onRestart: restart,
  });
}

function restart() {
  // Release the photo preview URL before clearing the answers (R07).
  if (state.answers.photo?.previewUrl) URL.revokeObjectURL(state.answers.photo.previewUrl);
  if (state.photoPreviewUrl) {
    URL.revokeObjectURL(state.photoPreviewUrl);
    state.photoPreviewUrl = null;
  }
  state.answers = {};
  state.result = null;
  state.stepIndex = 0;
  state.editing = false;
  navigate(ROUTES.home);
}

/* ------------------------------------------------------------------ *
 * Start actions
 * ------------------------------------------------------------------ */

function startCheck(preselectMeasure = null) {
  if (preselectMeasure) setAnswer('measure', preselectMeasure); // invalidates an old result
  state.editing = false;
  // Always enter at step 1 so the flow is predictable, whether the visitor uses
  // the header button or a measure card on the homepage. Answers are kept.
  state.stepIndex = 0;
  navigate(ROUTES.check);
}

/* ------------------------------------------------------------------ *
 * Skip link (R09)
 * ------------------------------------------------------------------ */

/**
 * The skip link must keep the current view. Changing the hash to "#main" would
 * be interpreted as a route change, so the click is handled here: focus and
 * scroll to the content of the view that is visible right now.
 */
function bindSkipLink() {
  const link = document.querySelector('.skip-link');
  if (!link) return;

  link.addEventListener('click', (event) => {
    event.preventDefault();
    const route = currentRoute();
    const targetId =
      route === ROUTES.check ? 'step-title' : route === ROUTES.results ? 'results-title' : 'home-title';
    const node = document.getElementById(targetId) ?? document.getElementById('main');
    if (!node) return;
    if (!node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1');
    node.focus({ preventScroll: true });
    node.scrollIntoView({ block: 'start', behavior: 'auto' });
  });
}

/* ------------------------------------------------------------------ *
 * Bootstrap
 * ------------------------------------------------------------------ */

function cacheDom() {
  dom = {
    views: [...document.querySelectorAll('[data-view]')],
    navLinks: [...document.querySelectorAll('[data-route-target]')],
    checkMount: document.getElementById('questionnaire'),
    resultsMount: document.getElementById('results'),
    errorPanel: document.getElementById('data-error'),
    errorDetail: document.getElementById('data-error-detail'),
  };
}

function bindEvents() {
  document.querySelectorAll('[data-action="start-check"]').forEach((button) => {
    button.addEventListener('click', () => startCheck());
  });

  document.querySelectorAll('[data-measure]').forEach((card) => {
    card.addEventListener('click', () => startCheck(card.dataset.measure));
  });

  document.querySelectorAll('[data-route-target]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const target = link.dataset.routeTarget;
      if (target === ROUTES.results && !state.result) {
        startCheck();
        return;
      }
      if (target === ROUTES.check && !state.data) return;
      navigate(target);
    });
  });

  bindSkipLink();

  window.addEventListener('hashchange', renderRoute);

  // Release the photo object URL when the page is left.
  window.addEventListener('beforeunload', () => {
    if (state.answers.photo?.previewUrl) URL.revokeObjectURL(state.answers.photo.previewUrl);
    if (state.photoPreviewUrl) URL.revokeObjectURL(state.photoPreviewUrl);
  });
}

function showDataError(error) {
  state.dataError = error;
  if (!dom.errorPanel) return;
  dom.errorPanel.hidden = false;
  if (dom.errorDetail) dom.errorDetail.textContent = String(error.message ?? error);
}

async function init() {
  cacheDom();
  bindEvents();

  try {
    state.data = await loadData();
  } catch (error) {
    console.error(error);
    showDataError(error);
    renderRoute();
    return;
  }

  renderRoute();
}

init();
