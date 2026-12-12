/**
 * photo.js
 * --------
 * Validation rules for the optional facade photo.
 *
 * Deliberately pure (no DOM, no fetch): the same rules can be unit tested in
 * Node (tests/photo.test.js) and reused by the interface. Nothing here uploads
 * or stores anything — the photo never leaves the browser.
 */

/** Maximum accepted file size: 8 MB. Documented in questions.json and README. */
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;

/** Only formats every modern browser can decode and display. */
export const PHOTO_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Dutch, user-facing messages. Kept here so the interface stays generic. */
export const PHOTO_ERRORS = {
  type: 'Dit bestandstype wordt niet ondersteund. Kies een JPG-, PNG- of WebP-afbeelding.',
  size: 'Deze foto is te groot. Kies een bestand van maximaal 8 MB.',
  empty: 'Dit bestand is leeg. Kies een andere foto.',
  decode: 'Deze afbeelding kon niet worden geopend. Het bestand is beschadigd of geen geldige afbeelding.',
};

/**
 * Check a file object (anything with `type`, `size` and optional `name`).
 * @param {{type?: string, size?: number, name?: string}|null|undefined} file
 * @param {{maxBytes?: number, allowedTypes?: string[]}} [options]
 * @returns {{ok: boolean, code: 'type'|'size'|'empty'|'none'|null, message: string}}
 */
export function validatePhotoFile(file, options = {}) {
  const maxBytes = options.maxBytes ?? PHOTO_MAX_BYTES;
  const allowedTypes = options.allowedTypes ?? PHOTO_ALLOWED_TYPES;

  if (!file) return { ok: false, code: 'none', message: 'Kies een foto.' };

  const size = typeof file.size === 'number' ? file.size : 0;
  if (size === 0) return { ok: false, code: 'empty', message: PHOTO_ERRORS.empty };

  const type = (file.type || '').toLowerCase();
  if (!allowedTypes.includes(type)) {
    return { ok: false, code: 'type', message: PHOTO_ERRORS.type };
  }

  if (size > maxBytes) {
    return { ok: false, code: 'size', message: PHOTO_ERRORS.size };
  }

  return { ok: true, code: null, message: '' };
}

/**
 * Human readable size for documentation and help texts.
 * @param {number} bytes
 */
export function formatBytes(bytes) {
  if (!bytes) return '0 MB';
  return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
}
