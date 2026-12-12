/**
 * dom.js
 * ------
 * Minimal DOM helpers shared by the interface modules. No framework, no
 * dependencies. Keeping these here avoids duplicating element-building code in
 * questionnaire.js and results.js.
 */

/**
 * Create an element.
 * @param {string} tag
 * @param {object} attrs attribute map; boolean-ish keys (checked, disabled, hidden,
 *   selected) are set as properties, `class` becomes className, everything else
 *   becomes an attribute. null/undefined/false values are skipped.
 * @param {Array|string|Node} children
 * @returns {HTMLElement}
 */
export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (['checked', 'selected', 'disabled', 'hidden'].includes(key)) node[key] = true;
    else if (key === 'novalidate' || key === 'tabindex') node.setAttribute(key, value === true ? '' : value);
    else node.setAttribute(key, value);
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false || child === '') continue;
    node.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

/**
 * Create an <img> with lazy loading.
 * @param {string} src
 * @param {string} alt empty string for decorative images
 */
export function img(src, alt = '') {
  return el('img', { src, alt, class: 'illustration-img', loading: 'lazy' });
}

/**
 * Create a <figure> with an illustration and caption.
 * @param {string} src
 * @param {string} caption
 * @param {string} extraClass
 */
export function figure(src, caption, extraClass = '') {
  return el('figure', { class: `figure ${extraClass}`.trim() }, [
    img(src, caption),
    el('figcaption', {}, caption),
  ]);
}

/**
 * Create an external link that opens in a new tab, with a safe rel attribute.
 * @param {string} href
 * @param {string} label
 */
export function externalLink(href, label) {
  return el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, label);
}
