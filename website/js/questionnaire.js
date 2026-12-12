/**
 * questionnaire.js
 * ----------------
 * Renders the multi-step questionnaire. All content (steps, questions, options,
 * explanations, illustrations) comes from data/questions.json, so this file
 * stays generic: it knows about question *types*, not about facades.
 *
 * Presentation rules introduced in the compact revision:
 *  - a short label and one-line help are always visible;
 *  - the longer explanation and the illustration live behind
 *    <details> "Wat betekent dit?" / "Wat zie ik hier?";
 *  - optional questions are marked "(optioneel)";
 *  - the photo field validates type, size and decodability, and can be removed.
 */

import { resolveOptions, isQuestionVisible, getAnswerLabel } from './data-utils.js';
import { el, img, figure } from './dom.js';
import { validatePhotoFile, PHOTO_ERRORS } from './photo.js';

/**
 * Render the questionnaire for one step.
 *
 * @param {HTMLElement} root container that receives the markup
 * @param {object} ctx
 * @param {object} ctx.data loaded data files
 * @param {object} ctx.answers current answers
 * @param {number} ctx.stepIndex active step
 * @param {boolean} [ctx.isEditing] true when the visitor jumped here from the summary
 * @param {(questionId: string, value: any) => void} ctx.onAnswer
 * @param {(stepIndex: number) => void} ctx.onNavigate
 * @param {() => void} ctx.onSubmit
 * @param {() => void} [ctx.onGoToSummary]
 * @param {boolean} [ctx.scrollToTitle] scroll the new step into view (default true)
 */
export function renderQuestionnaire(root, ctx) {
  const { data, answers, stepIndex, onAnswer, onNavigate, onSubmit, onEditStep, isEditing = false, onGoToSummary } = ctx;
  const steps = data.questions.steps;
  const step = steps[stepIndex];

  root.innerHTML = '';

  const wrapper = el('div', { class: 'wizard' });
  wrapper.append(renderProgress(steps, stepIndex, onNavigate));

  const form = el('form', { class: 'step-form', novalidate: 'novalidate' });
  form.append(
    el('header', { class: 'step-header' }, [
      el('p', { class: 'step-eyebrow' }, `Stap ${stepIndex + 1} van ${steps.length}`),
      el('h2', { class: 'step-title', tabindex: '-1', id: 'step-title' }, step.title),
      step.intro ? el('p', { class: 'step-intro' }, step.intro) : null,
      isEditing ? el('p', { class: 'notice notice--info notice--compact' }, 'Je past een eerder antwoord aan. Met “Naar overzicht” ga je direct terug.') : null,
    ])
  );

  // Step-level background information is subordinate: collapsed by default.
  if (step.explain || step.illustration) {
    const details = el('details', { class: 'explain' });
    details.append(el('summary', {}, 'Wat zie ik hier?'));
    if (step.explain) details.append(el('p', {}, step.explain));
    if (step.illustration) details.append(figure(step.illustration, step.illustrationCaption ?? 'Schematische doorsnede.'));
    if (Array.isArray(step.legend) && step.legend.length > 0) details.append(renderLegend(step.legend));
    form.append(details);
  }

  if (step.summary) {
    // "Aanpassen" in the summary opens that step in edit mode (R: efficient return).
    form.append(renderSummary(data, answers, (targetStepIndex) => (onEditStep ?? onNavigate)(targetStepIndex)));
  } else {
    for (const question of step.questions) {
      form.append(renderQuestion(question, { data, answers, onAnswer }));
    }
    applyVisibility(form, step, answers, data);
  }

  form.append(
    renderNavigation({
      stepIndex,
      total: steps.length,
      isSummary: Boolean(step.summary),
      isEditing,
      onNavigate,
      onNext: () => submit(form, step, answers, data, onSubmit),
      onGoToSummary,
    })
  );

  wrapper.append(form);
  root.append(wrapper);

  // R08: make sure the new step starts at its title, below the sticky header.
  const title = root.querySelector('#step-title');
  if (title) {
    title.focus({ preventScroll: true });
    if (ctx.scrollToTitle !== false) {
      title.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
  }
}

/* ------------------------------------------------------------------ *
 * Progress indicator
 * ------------------------------------------------------------------ */

function renderProgress(steps, stepIndex, onNavigate) {
  const nav = el('nav', { class: 'progress', 'aria-label': 'Voortgang van de gevelcheck' });
  const list = el('ol', { class: 'progress-list' });

  steps.forEach((step, index) => {
    const item = el('li', {
      class: `progress-item${index === stepIndex ? ' is-active' : ''}${index < stepIndex ? ' is-complete' : ''}`,
    });
    const button = el(
      'button',
      {
        type: 'button',
        class: 'progress-button',
        'aria-current': index === stepIndex ? 'step' : null,
        'aria-label': `Stap ${index + 1} van ${steps.length}: ${step.title}`,
      },
      [
        el('span', { class: 'progress-number', 'aria-hidden': 'true' }, index < stepIndex ? '✓' : String(index + 1)),
        el('span', { class: 'progress-label' }, step.title),
      ]
    );
    // Users may jump back to steps they already visited, not forward.
    button.disabled = index > stepIndex;
    button.addEventListener('click', () => {
      if (index < stepIndex) onNavigate(index);
    });
    item.append(button);
    list.append(item);
  });

  nav.append(list);
  return nav;
}

/* ------------------------------------------------------------------ *
 * Question rendering
 * ------------------------------------------------------------------ */

function renderQuestion(question, { data, answers, onAnswer }) {
  const options = resolveOptions(question, data);
  const helpId = `help-${question.id}`;
  const wrapper = el('div', { class: 'question-card', 'data-question-id': question.id });

  const fieldset = el('fieldset', {
    class: 'fieldset',
    'aria-required': question.required ? 'true' : null,
    'aria-describedby': question.help ? helpId : null,
  });

  const legend = el('legend', { class: 'q-label' }, question.label);
  if (question.required) legend.append(el('span', { class: 'visually-hidden' }, ' (verplicht)'));
  else legend.append(el('span', { class: 'q-optional' }, ' optioneel'));
  fieldset.append(legend);

  if (question.help) fieldset.append(el('p', { class: 'q-help', id: helpId }, question.help));

  switch (question.type) {
    case 'radio':
      fieldset.append(renderRadioGroup(question, options, answers, onAnswer));
      break;
    case 'checkboxes':
      fieldset.append(renderCheckboxGroup(question, options, answers, onAnswer));
      break;
    case 'select':
      fieldset.append(renderSelect(question, options, answers, onAnswer));
      break;
    case 'file':
      fieldset.append(renderFileInput(question, answers, onAnswer));
      break;
    case 'textarea':
    case 'text':
    case 'number':
      fieldset.append(renderTextInput(question, answers, onAnswer));
      break;
    default:
      fieldset.append(el('p', { class: 'muted' }, `Onbekend vraagtype: ${question.type}`));
  }

  // Background information and illustrations are subordinate to the question.
  if (question.explain || question.illustration) {
    const details = el('details', { class: 'explain' });
    details.append(el('summary', {}, 'Wat betekent dit?'));
    if (question.explain) details.append(el('p', {}, question.explain));
    if (question.illustration) {
      details.append(figure(question.illustration, question.illustrationCaption ?? 'Schematische uitleg bij deze vraag.'));
    }
    fieldset.append(details);
  }

  fieldset.append(
    el('p', { class: 'field-error', role: 'alert', id: `error-${question.id}`, hidden: 'hidden' }, '')
  );
  wrapper.append(fieldset);
  return wrapper;
}

function renderLegend(items) {
  const list = el('dl', { class: 'figure-legend' });
  for (const item of items) {
    list.append(el('div', {}, [el('dt', {}, item.term), el('dd', {}, item.text)]));
  }
  return list;
}

function optionId(questionId, value) {
  return `${questionId}-${String(value).replace(/[^a-zA-Z0-9-_]/g, '-')}`;
}

function renderRadioGroup(question, options, answers, onAnswer) {
  const group = el('div', { class: 'options' });
  const current = answers[question.id];
  const isIllustrated = options.some((option) => option.illustration);

  for (const option of options) {
    const id = optionId(question.id, option.value);
    const input = el('input', {
      type: 'radio',
      name: question.id,
      id,
      value: option.value,
      class: 'sr-input',
      checked: current === option.value ? 'checked' : null,
    });
    input.addEventListener('change', () => {
      onAnswer(question.id, option.value);
      clearQuestionError(question.id);
    });

    const label = el('label', { class: `option${option.illustration ? ' option--illustrated' : ''}`, for: id }, [
      option.illustration ? img(option.illustration, '') : null,
      el('span', { class: 'option-body' }, [
        el('span', { class: 'option-label' }, option.label),
        option.description ? el('span', { class: 'option-description' }, option.description) : null,
      ]),
    ]);
    group.append(el('div', { class: `option-wrap${isIllustrated ? ' option-wrap--grid' : ''}` }, [input, label]));
  }
  return group;
}

function renderCheckboxGroup(question, options, answers, onAnswer) {
  const group = el('div', { class: 'options' });
  const current = Array.isArray(answers[question.id]) ? answers[question.id] : [];
  for (const option of options) {
    const id = optionId(question.id, option.value);
    const input = el('input', {
      type: 'checkbox',
      name: question.id,
      id,
      value: option.value,
      class: 'sr-input',
      checked: current.includes(option.value) ? 'checked' : null,
    });
    input.addEventListener('change', () => {
      const next = new Set(Array.isArray(answers[question.id]) ? answers[question.id] : []);
      if (input.checked) next.add(option.value);
      else next.delete(option.value);
      onAnswer(question.id, [...next]);
      clearQuestionError(question.id);
    });
    group.append(
      el('div', { class: 'option-wrap' }, [
        input,
        el('label', { class: 'option', for: id }, [
          el('span', { class: 'option-body' }, [
            el('span', { class: 'option-label' }, option.label),
            option.description ? el('span', { class: 'option-description' }, option.description) : null,
          ]),
        ]),
      ])
    );
  }
  return group;
}

function renderSelect(question, options, answers, onAnswer) {
  const select = el('select', { name: question.id, class: 'select', id: optionId(question.id, 'select') });
  select.append(el('option', { value: '' }, 'Maak een keuze'));
  for (const option of options) {
    select.append(
      el('option', { value: option.value, selected: answers[question.id] === option.value ? 'selected' : null }, option.label)
    );
  }
  select.addEventListener('change', () => {
    onAnswer(question.id, select.value);
    clearQuestionError(question.id);
  });
  return select;
}

function renderTextInput(question, answers, onAnswer) {
  const input = el('input', {
    type: question.type === 'number' ? 'number' : 'text',
    class: 'text-input',
    id: optionId(question.id, 'input'),
    name: question.id,
    value: answers[question.id] ?? '',
  });
  input.addEventListener('input', () => {
    onAnswer(question.id, input.value);
    clearQuestionError(question.id);
  });
  return input;
}

/**
 * Optional photo upload (R07).
 * The file is checked (type, size, decodability) before it is accepted, and the
 * preview is a local blob URL that is revoked whenever it is replaced or removed.
 * Nothing is uploaded.
 */
function renderFileInput(question, answers, onAnswer) {
  const wrapper = el('div', { class: 'file-field' });
  const stored = answers[question.id];

  const input = el('input', {
    type: 'file',
    class: 'file-input',
    id: optionId(question.id, 'file'),
    name: question.id,
    accept: question.accept ?? 'image/jpeg,image/png,image/webp',
    'aria-describedby': `photo-error-${question.id}`,
  });

  const preview = el('div', { class: 'photo-preview', hidden: 'hidden' });
  const error = el('p', { class: 'field-error', role: 'alert', id: `photo-error-${question.id}`, hidden: 'hidden' }, '');

  const remove = el('button', { type: 'button', class: 'btn btn-secondary btn-sm', hidden: 'hidden' }, 'Foto verwijderen');

  const showError = (message) => {
    error.hidden = false;
    error.textContent = message;
  };
  const clearError = () => {
    error.hidden = true;
    error.textContent = '';
  };

  const resetInput = () => {
    input.value = '';
    preview.hidden = true;
    preview.innerHTML = '';
    remove.hidden = true;
  };

  const showPreview = (value) => {
    preview.hidden = false;
    preview.innerHTML = '';
    preview.append(img(value.previewUrl, 'Voorbeeld van de toegevoegde gevelfoto'));
    preview.append(el('p', { class: 'muted small' }, `${value.name} · blijft lokaal in je browser`));
    remove.hidden = false;
  };

  if (stored?.previewUrl) showPreview(stored);

  remove.addEventListener('click', () => {
    resetInput();
    clearError();
    onAnswer(question.id, undefined);
  });

  input.addEventListener('change', () => {
    clearError();
    const file = input.files?.[0];
    if (!file) return;

    const result = validatePhotoFile(file);
    if (!result.ok) {
      resetInput();
      onAnswer(question.id, undefined);
      showError(result.message);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    const probe = new Image();
    probe.onload = () => {
      onAnswer(question.id, { name: file.name, type: file.type, size: file.size, previewUrl });
      showPreview({ name: file.name, previewUrl });
    };
    probe.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      resetInput();
      onAnswer(question.id, undefined);
      showError(PHOTO_ERRORS.decode);
    };
    probe.src = previewUrl;
  });

  wrapper.append(input, remove, preview, error);
  return wrapper;
}

/* ------------------------------------------------------------------ *
 * Summary step
 * ------------------------------------------------------------------ */

function renderSummary(data, answers, onEdit) {
  const steps = data.questions.steps;
  const container = el('div', { class: 'summary' });

  steps.forEach((step, index) => {
    if (step.summary) return;
    const visibleQuestions = step.questions.filter((question) => isQuestionVisible(question, answers));
    if (visibleQuestions.length === 0) return;

    const block = el('section', { class: 'summary-block' });
    const editButton = el('button', { type: 'button', class: 'btn-link', 'aria-label': `${step.title} aanpassen` }, 'Aanpassen');
    editButton.addEventListener('click', () => onEdit(index));

    block.append(el('div', { class: 'summary-head' }, [el('h3', { class: 'summary-title' }, step.title), editButton]));

    const list = el('dl', { class: 'summary-list' });
    for (const question of visibleQuestions) {
      const value = answers[question.id];
      const display =
        value === undefined || value === '' || value === null
          ? question.required
            ? 'Nog niet ingevuld'
            : 'Niet ingevuld'
          : getAnswerLabel(question, value, data, data.recommendations);

      list.append(
        el('div', { class: `summary-row${value === undefined ? ' is-empty' : ''}` }, [
          el('dt', {}, question.label),
          el('dd', {}, display),
        ])
      );
    }
    block.append(list);
    container.append(block);
  });

  container.append(
    el('p', { class: 'muted small summary-note' }, 'Je antwoorden blijven in je browser. Er wordt niets verstuurd of opgeslagen.')
  );
  return container;
}

/* ------------------------------------------------------------------ *
 * Navigation and validation
 * ------------------------------------------------------------------ */

function renderNavigation({ stepIndex, total, isSummary, isEditing, onNavigate, onNext, onGoToSummary }) {
  const nav = el('div', { class: 'wizard-nav' });

  const previous = el('button', { type: 'button', class: 'btn btn-secondary' }, 'Vorige');
  previous.disabled = stepIndex === 0;
  previous.addEventListener('click', () => onNavigate(stepIndex - 1));
  nav.append(previous);

  const actions = el('div', { class: 'wizard-nav-actions' });

  if (isEditing && typeof onGoToSummary === 'function') {
    const next = el('button', { type: 'button', class: 'btn btn-secondary' }, 'Volgende');
    next.addEventListener('click', onNext);
    actions.append(next);

    const back = el('button', { type: 'button', class: 'btn btn-primary' }, 'Naar overzicht');
    back.addEventListener('click', onGoToSummary);
    actions.append(back);
  } else if (isSummary) {
    const submit = el('button', { type: 'button', class: 'btn btn-primary' }, 'Bekijk het advies');
    submit.addEventListener('click', onNext);
    actions.append(submit);
  } else {
    const next = el('button', { type: 'button', class: 'btn btn-primary' }, 'Volgende');
    next.addEventListener('click', onNext);
    actions.append(next);
  }

  nav.append(actions);
  return nav;
}

/**
 * Validate the current step before moving on. Only visible, required questions
 * are checked; technical questions always offer an "Ik weet het niet" option, so
 * a visitor is never forced to invent an answer.
 */
export function validateStep(step, answers) {
  const missing = [];
  for (const question of step.questions ?? []) {
    if (!question.required) continue;
    if (!isQuestionVisible(question, answers)) continue;
    const value = answers[question.id];
    if (value === undefined || value === null || value === '') missing.push(question);
  }
  return missing;
}

/** Remove a previously shown error for one question (R10: no stale states). */
function clearQuestionError(questionId) {
  const card = document.querySelector(`[data-question-id="${questionId}"]`);
  if (!card) return;
  card.classList.remove('has-error');
  const fieldset = card.querySelector('.fieldset');
  if (fieldset) {
    fieldset.removeAttribute('aria-invalid');
    fieldset.removeAttribute('aria-describedby');
    const help = fieldset.querySelector('.q-help');
    if (help?.id) fieldset.setAttribute('aria-describedby', help.id);
  }
  const error = card.querySelector('.field-error');
  if (error) {
    error.hidden = true;
    error.textContent = '';
  }
}

function submit(form, step, answers, data, onSubmit) {
  const missing = validateStep(step, answers);

  // Reset earlier errors before showing the current ones.
  form.querySelectorAll('.question-card').forEach((card) => {
    card.classList.remove('has-error');
    const fieldset = card.querySelector('.fieldset');
    if (fieldset) {
      fieldset.removeAttribute('aria-invalid');
      const help = fieldset.querySelector('.q-help');
      if (help?.id) fieldset.setAttribute('aria-describedby', help.id);
      else fieldset.removeAttribute('aria-describedby');
    }
    const error = card.querySelector('.field-error');
    if (error) {
      error.hidden = true;
      error.textContent = '';
    }
  });

  if (missing.length > 0) {
    for (const question of missing) {
      const card = form.querySelector(`[data-question-id="${question.id}"]`);
      if (!card) continue;
      card.classList.add('has-error');
      const error = card.querySelector('.field-error');
      if (error) {
        error.hidden = false;
        error.textContent = 'Kies een antwoord om verder te gaan. Weet je het niet? Kies dan “Ik weet het niet”.';
      }
      const fieldset = card.querySelector('.fieldset');
      if (fieldset) {
        fieldset.setAttribute('aria-invalid', 'true');
        fieldset.setAttribute('aria-describedby', `error-${question.id}`);
      }
    }
    const firstCard = form.querySelector('.question-card.has-error');
    if (firstCard) {
      firstCard.scrollIntoView({ block: 'start', behavior: 'auto' });
      const firstInput = firstCard.querySelector('.sr-input, input, select');
      if (firstInput) firstInput.focus({ preventScroll: true });
    }
    return;
  }

  onSubmit();
}

/* ------------------------------------------------------------------ *
 * Visibility (conditional questions)
 * ------------------------------------------------------------------ */

/**
 * Show or hide questions with a showIf rule. Runs after every answer change so
 * that measure-specific questions appear immediately, without re-rendering (and
 * therefore without losing keyboard focus).
 */
export function applyVisibility(form, step, answers, data) {
  for (const question of step.questions ?? []) {
    if (!question.showIf) continue;
    const card = form.querySelector(`[data-question-id="${question.id}"]`);
    if (!card) continue;
    const visible = isQuestionVisible(question, answers);
    card.hidden = !visible;
    const fieldset = card.querySelector('.fieldset');
    if (fieldset) fieldset.disabled = !visible;
  }
}
