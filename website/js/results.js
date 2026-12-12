/**
 * results.js
 * ----------
 * Renders the assessment result. It only formats the object produced by
 * assessment.js: no engineering values and no rules live in this file.
 *
 * Layout (compact revision):
 *  1. the current outcome, the chosen measure and the essential warnings;
 *  2. two key facts: maximum extra weight and missing information;
 *  3. why this outcome (decisive reason, others collapsed);
 *  4. fixing, materials and installation;
 *  5. maintenance and permit;
 *  6. remaining warnings;
 *  7. disclaimers (always visible) and collapsible sources/research.
 *
 * The advisory content is unchanged: missing values are still shown with the
 * honest labels from recommendations.fixedValues.
 */

import { el, externalLink } from './dom.js';

const STATUS_CLASS = {
  possible: 'status--possible',
  research: 'status--research',
  unsuitable: 'status--unsuitable',
};

/**
 * @param {HTMLElement} root
 * @param {object} ctx
 * @param {object} ctx.result result of assess()
 * @param {() => void} ctx.onEditAnswers go back to the summary of the questionnaire
 * @param {() => void} ctx.onRestart clear answers and start over
 */
export function renderResults(root, ctx) {
  const { result, onEditAnswers, onRestart } = ctx;
  const { essential, additional } = splitWarnings(result.sections.warnings);

  root.innerHTML = '';
  root.append(renderOutcome(result, essential, { onEditAnswers, onRestart }));
  root.append(renderKeyFacts(result));

  const why = renderWhy(result);
  if (why) root.append(why);

  root.append(renderGroups(result));
  if (additional.length > 0) root.append(renderWarnings(additional));

  root.append(renderFooter(result, { onEditAnswers, onRestart }));
}

/**
 * The most important warnings are shown at the top of the page. "Essential"
 * means the highest severity that is actually present, so a measure whose only
 * warning is medium still shows that warning immediately instead of hiding it
 * in a lower section. Nothing is duplicated: the rest goes to the warning list.
 */
function splitWarnings(warnings) {
  const rank = { high: 0, medium: 1, info: 2 };
  const sorted = [...warnings].sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
  if (sorted.length === 0) return { essential: [], additional: [] };
  const topRank = rank[sorted[0].severity] ?? 3;
  const essential = sorted.filter((warning) => (rank[warning.severity] ?? 3) === topRank).slice(0, 3);
  const additional = warnings.filter((warning) => !essential.includes(warning));
  return { essential, additional };
}

/* ------------------------------------------------------------------ *
 * 1. Outcome
 * ------------------------------------------------------------------ */

function renderOutcome(result, essentialWarnings, { onEditAnswers, onRestart }) {
  const statusClass = STATUS_CLASS[result.status.id] ?? 'status--research';
  const block = el('section', { class: `result-status ${statusClass}` });

  block.append(
    el('div', { class: 'result-status-head' }, [
      el('div', {}, [
        el('p', { class: 'eyebrow' }, 'Voorlopige uitkomst'),
        el('h2', { class: 'result-status-title', tabindex: '-1', id: 'results-title' }, result.status.label),
      ]),
      el('div', { class: 'result-actions' }, [
        button('Antwoorden aanpassen', 'btn btn-secondary btn-sm', onEditAnswers),
        button('Opnieuw beginnen', 'btn btn-ghost btn-sm', onRestart),
      ]),
    ])
  );

  block.append(el('p', { class: 'result-status-short' }, result.status.short));
  block.append(el('p', { class: 'result-status-description' }, result.status.description));

  const meta = el('ul', { class: 'result-meta' });
  if (result.measure) {
    meta.append(el('li', {}, [el('span', { class: 'muted' }, 'Maatregel: '), el('strong', {}, result.measure.label)]));
  }
  if (result.substrate) {
    meta.append(el('li', {}, [el('span', { class: 'muted' }, 'Dragende laag: '), el('strong', {}, result.substrate.label)]));
  }
  if (meta.children.length > 0) block.append(meta);

  if (result.flags?.professionalInspectionRequired) {
    block.append(
      el('p', { class: 'status-flag' }, [
        el('strong', {}, 'Laat de gevel eerst inspecteren. '),
        'Op basis van je antwoorden adviseren wij een beoordeling door een constructeur of gevelspecialist voordat je bevestigingspunten aanbrengt.',
      ])
    );
  }

  if (essentialWarnings.length > 0) {
    const list = el('ul', { class: 'result-essentials' });
    for (const warning of essentialWarnings) {
      list.append(el('li', {}, [el('strong', {}, warning.title), el('span', {}, warning.text)]));
    }
    block.append(el('div', { class: 'result-essentials-wrap' }, [
      el('p', { class: 'result-essentials-title' }, 'Belangrijk'),
      list,
    ]));
  }

  return block;
}

/* ------------------------------------------------------------------ *
 * 2. Key facts
 * ------------------------------------------------------------------ */

function renderKeyFacts(result) {
  const grid = el('div', { class: 'result-key' });
  const weight = result.sections.weight;

  const weightCard = el('section', { class: 'card card--key' }, [
    el('h3', { class: 'card-title' }, 'Maximaal extra gewicht'),
    el('p', { class: 'big-value' }, weight.display),
    el('p', { class: 'badge badge--warning' }, weight.isValidated ? 'Gevalideerd' : 'Niet gevalideerd'),
    el('p', { class: 'card-intro' }, weight.explanation),
  ]);
  if (weight.research.length > 0) {
    const details = el('details', { class: 'explain' });
    details.append(el('summary', {}, 'Wat is er nodig om dit vast te stellen?'));
    details.append(bulletList(weight.research));
    weightCard.append(details);
  }

  const missingCard = el('section', { class: 'card card--key' }, [
    el('h3', { class: 'card-title' }, 'Nog niet vastgesteld'),
  ]);

  if (result.missingInformation.length > 0) {
    missingCard.append(
      el('p', { class: 'card-intro' }, 'Deze gegevens ontbreken nog. Zonder deze informatie is geen onderbouwd advies mogelijk.')
    );
    const list = el('ul', { class: 'plain-list compact' });
    for (const item of result.missingInformation) list.append(el('li', {}, item.label.replace(/\?$/, '')));
    missingCard.append(list);
  } else {
    missingCard.append(
      el('p', { class: 'card-intro' }, 'Je hebt alle gevraagde informatie ingevuld. Constructieve toetsing blijft nodig: er zijn geen gewichten, ankers of capaciteiten gevalideerd.')
    );
  }
  missingCard.append(el('p', { class: 'badge badge--warning' }, 'Nader constructief onderzoek nodig'));

  grid.append(weightCard, missingCard);
  return grid;
}

/* ------------------------------------------------------------------ *
 * 3. Why this outcome
 * ------------------------------------------------------------------ */

function renderWhy(result) {
  if (!Array.isArray(result.influence) || result.influence.length === 0) return null;

  const card = el('section', { class: 'card' }, [
    el('h3', { class: 'card-title' }, 'Waarom deze uitkomst'),
  ]);

  const decisive = result.influence.find((item) => item.isDecisive) ?? null;
  const others = result.influence.filter((item) => item !== decisive);

  if (decisive) {
    const entry = el('div', { class: 'reason reason--decisive' }, [el('h4', {}, decisive.title)]);
    if (decisive.reason?.text) entry.append(el('p', {}, decisive.reason.text));
    if (decisive.answers.length > 0) entry.append(renderAnswerList(decisive.answers));
    card.append(entry);
  }

  if (others.length > 0) {
    const details = el('details', { class: 'explain' });
    details.append(el('summary', {}, `Overige overwegingen (${others.length})`));
    for (const item of others) {
      const entry = el('div', { class: 'reason' }, [el('h4', {}, item.title)]);
      if (item.reason?.text) entry.append(el('p', {}, item.reason.text));
      if (item.answers.length > 0) entry.append(renderAnswerList(item.answers));
      if (item.status === null) {
        entry.append(el('p', { class: 'muted small' }, 'Dit punt verandert de uitkomst niet, maar is wel belangrijk voor je plan.'));
      }
      details.append(entry);
    }
    card.append(details);
  }

  return card;
}

function renderAnswerList(answers) {
  const list = el('ul', { class: 'plain-list compact small' });
  for (const answer of answers) {
    list.append(el('li', {}, [el('span', { class: 'muted' }, `${answer.questionLabel}: `), answer.answerLabel]));
  }
  return list;
}

/* ------------------------------------------------------------------ *
 * 4 and 5. Recommendation groups
 * ------------------------------------------------------------------ */

function renderGroups(result) {
  const sections = result.sections;
  const wrapper = el('div', { class: 'result-groups' });

  wrapper.append(
    group('Bevestiging en materialen', [
      block('Mogelijk te onderzoeken bevestigingsmethoden', 'Kandidaten uit ons onderzoek. Geen enkele methode is voor jouw situatie gevalideerd.', () =>
        fixingList(sections.fixingMethods)
      ),
      block('Benodigde materialen', 'Eerste inventarisatie. Specificaties zijn nog niet vastgesteld.', () =>
        materialList(sections.requiredMaterials)
      ),
      block('Aandachtspunten bij montage', null, () => bulletList(sections.installation)),
    ])
  );

  wrapper.append(
    group('Onderhoud en vergunning', [
      block('Onderhoud', null, () => bulletList(sections.maintenance)),
      block('Vergunning', sections.permit.summary, () => {
        const content = el('div', {});
        content.append(
          el('p', { class: 'notice notice--info notice--compact' }, [
            el('strong', {}, sections.permit.verificationRequired ? 'Zelf verifiëren: ' : ''),
            'Wij geven geen juridisch oordeel. Doe de Vergunningcheck in het Omgevingsloket voor jouw adres en situatie.',
          ])
        );
        if (sections.permit.sources.length > 0) {
          const list = el('ul', { class: 'source-list compact' });
          for (const source of sections.permit.sources) list.append(el('li', {}, externalLink(source.url, source.title)));
          content.append(list);
        }
        return content;
      }),
    ])
  );

  return wrapper;
}

function group(title, children) {
  const section = el('section', { class: 'card' }, [el('h3', { class: 'card-title' }, title)]);
  const body = el('div', { class: 'card-blocks' });
  for (const child of children) body.append(child);
  section.append(body);
  return section;
}

function block(title, intro, renderContent) {
  const wrapper = el('div', { class: 'card-block' }, [el('h4', { class: 'card-block-title' }, title)]);
  if (intro) wrapper.append(el('p', { class: 'card-intro' }, intro));
  wrapper.append(renderContent());
  return wrapper;
}

function fixingList(methods) {
  const list = el('ul', { class: 'card-list compact' });
  for (const method of methods) {
    const item = el('li', { class: 'card-item' }, [
      el('div', { class: 'card-item-head' }, [
        el('h5', { class: 'card-item-title' }, method.label),
        el('span', { class: 'badge badge--warning' }, method.capacityDisplay),
      ]),
    ]);
    if (method.description) item.append(el('p', { class: 'small' }, method.description));
    if (method.note) item.append(el('p', { class: 'muted small' }, method.note));
    list.append(item);
  }
  if (list.children.length === 0) list.append(el('li', { class: 'muted' }, 'Nog niet vastgesteld.'));
  return list;
}

function materialList(materials) {
  const list = el('ul', { class: 'spec-list compact' });
  for (const item of materials) {
    list.append(
      el('li', {}, [
        el('span', { class: 'spec-label' }, item.label),
        el('span', { class: `spec-value${item.specification ? '' : ' spec-value--empty'}` }, item.specificationDisplay),
        item.note ? el('span', { class: 'spec-note' }, item.note) : null,
      ])
    );
  }
  if (list.children.length === 0) list.append(el('li', { class: 'muted' }, 'Nog niet vastgesteld.'));
  return list;
}

/* ------------------------------------------------------------------ *
 * 6. Remaining warnings
 * ------------------------------------------------------------------ */

function renderWarnings(warnings) {
  const card = el('section', { class: 'card' }, [
    el('h3', { class: 'card-title' }, 'Aanvullende aandachtspunten'),
  ]);
  const list = el('ul', { class: 'warning-list compact' });
  for (const warning of warnings) {
    list.append(
      el('li', { class: `warning warning--${warning.severity ?? 'info'}` }, [
        el('strong', {}, warning.title),
        el('span', {}, warning.text),
      ])
    );
  }
  card.append(list);
  return card;
}

/* ------------------------------------------------------------------ *
 * 7. Footer: disclaimers, sources, actions
 * ------------------------------------------------------------------ */

function renderFooter(result, { onEditAnswers, onRestart }) {
  const wrapper = el('div', { class: 'result-footer' });

  const disclaimers = el('section', { class: 'card card--disclaimer' }, [
    el('h3', { class: 'card-title' }, 'Belangrijk om te weten'),
  ]);
  const list = el('ul', { class: 'plain-list small compact' });
  for (const text of result.disclaimers) list.append(el('li', {}, text));
  disclaimers.append(list);

  const sources = result.sections.sources;
  if (sources.length > 0) {
    const details = el('details', { class: 'explain' });
    details.append(el('summary', {}, `Bronnen (${sources.length})`));
    const sourceList = el('ul', { class: 'source-list compact' });
    for (const source of sources) {
      sourceList.append(el('li', {}, [externalLink(source.url, source.title), el('span', { class: 'muted small' }, ` ${source.note}`)]));
    }
    details.append(sourceList);
    disclaimers.append(details);
  }

  wrapper.append(disclaimers);

  const actions = el('div', { class: 'results-actions' }, [
    button('Antwoorden aanpassen', 'btn btn-secondary', onEditAnswers),
    button('Opnieuw beginnen', 'btn btn-ghost', onRestart),
  ]);
  wrapper.append(actions);

  return wrapper;
}

/* ------------------------------------------------------------------ *
 * Small helpers
 * ------------------------------------------------------------------ */

function button(label, className, onClick) {
  const node = el('button', { type: 'button', class: className }, label);
  node.addEventListener('click', onClick);
  return node;
}

function bulletList(items) {
  const list = el('ul', { class: 'plain-list compact' });
  const values = Array.isArray(items) ? items : [];
  if (values.length === 0) {
    list.append(el('li', { class: 'muted' }, 'Nog niet vastgesteld.'));
    return list;
  }
  for (const item of values) list.append(el('li', {}, item));
  return list;
}
