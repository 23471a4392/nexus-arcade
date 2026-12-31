import { en } from './en.js';
import { te } from './te.js';
import { hi } from './hi.js';
import { es } from './es.js';

export const LOCALES = { en, te, hi, es };
export const LANGUAGE_LABELS = {
  en: 'English',
  te: 'తెలుగు (Telugu)',
  hi: 'हिन्दी (Hindi)',
  es: 'Español'
};

function lookupKey(obj, path) {
  return path.split('.').reduce((cur, part) => (cur && cur[part] !== undefined ? cur[part] : undefined), obj);
}

export class I18nManager {
  constructor(initialLocale = 'en') {
    this.locale = LOCALES[initialLocale] ? initialLocale : 'en';
  }

  setLocale(locale) {
    if (!LOCALES[locale]) return false;
    this.locale = locale;
    return true;
  }

  getLocale() {
    return this.locale;
  }

  t(key, vars = {}) {
    const active = lookupKey(LOCALES[this.locale], key);
    const fallback = lookupKey(LOCALES.en, key);
    const template = active !== undefined ? active : (fallback !== undefined ? fallback : key);
    if (typeof template !== 'string') return String(template);
    return template.replace(/\{(\w+)\}/g, (_, name) => (vars[name] !== undefined ? String(vars[name]) : `{${name}}`));
  }

  applyToDOM(root = typeof document !== 'undefined' ? document : null) {
    if (!root) return 0;
    let updated = 0;
    root.querySelectorAll('[data-i18n]').forEach(node => {
      const key = node.getAttribute('data-i18n');
      if (key) {
        node.textContent = this.t(key);
        updated++;
      }
    });
    return updated;
  }

  listLocales() {
    return Object.entries(LANGUAGE_LABELS).map(([code, label]) => ({ code, label }));
  }
}

export const i18n = new I18nManager('en');
