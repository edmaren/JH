import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const {configure, setLocale, t} = await import('./core.js');
const {compile} = await import('./icu.js');
const {LOCALES, SOURCE_LOCALE, isSupported, matchLocale} = await import('./locales.js');
const {formatDate} = await import('./format.js');

const read = (code) => JSON.parse(readFileSync(new URL(`./locales/${code}.json`, import.meta.url), 'utf8'));
const en = read('en');

// The app speaks five languages: English, French, European Portuguese, Spanish and Japanese. A
// translation may lack a string (the app then shows the English one), but it never carries a string
// English does not have, and the ones it has use the English placeholders.
const SUPPORTED = ['en', 'es', 'fr', 'pt-PT', 'ja'];
const TRANSLATED = SUPPORTED.filter((code) => code !== SOURCE_LOCALE);

const placeholders = (text) => [...text.matchAll(/(?<!\b(?:one|other|few|many|zero|two|all|yes) )\{([A-Za-z_]\w*)\s*[,}]/g)].map((match) => match[1]).sort();

test('only the supported languages are registered, English first', () => {
  assert.deepEqual(LOCALES.map((locale) => locale.code), SUPPORTED);
});

test('a language that was removed is not supported, so a saved choice of it falls back', () => {
  for (const code of SUPPORTED) assert.equal(isSupported(code), true, code);
  for (const code of ['ko', 'pl', 'zh-Hans', 'ar', 'pt-BR', 'de', 'ru', '', undefined]) {
    assert.equal(isSupported(code), false, String(code));
  }
});

test('system language tags are matched to a supported language, or to none', () => {
  assert.equal(matchLocale('ja-JP'), 'ja');
  assert.equal(matchLocale('fr_FR'), 'fr');
  assert.equal(matchLocale('es-419'), 'es');
  assert.equal(matchLocale('pt-PT'), 'pt-PT');
  assert.equal(matchLocale('pt'), 'pt-PT');
  assert.equal(matchLocale('ko-KR'), null);
  assert.equal(matchLocale('zh-Hans'), null);
  assert.equal(matchLocale(null), null);
});

for (const code of TRANSLATED) {
  const translation = read(code);

  test(`${code} carries nothing English does not have`, () => {
    assert.deepEqual(Object.keys(translation).filter((key) => !(key in en)), []);
  });

  test(`every ${code} string is a valid message with the English placeholders`, () => {
    for (const [key, text] of Object.entries(translation)) {
      assert.doesNotThrow(() => compile(text), key);
      assert.deepEqual(placeholders(text), placeholders(en[key]), key);
    }
  });
}

test('a string a translation lacks is shown in English', () => {
  const partial = {'catalog.gameCount': read('es')['catalog.gameCount']};
  const [missing] = Object.keys(en).filter((key) => !(key in partial) && !/[{]/.test(en[key]));
  configure((code) => (code === 'es' ? partial : en), en);
  setLocale('es');
  assert.equal(t(missing), en[missing]);
});

test('plurals follow each language', () => {
  const ja = read('ja');
  const ptPT = read('pt-PT');
  configure((code) => ({ja, 'pt-PT': ptPT})[code] ?? en, en);
  setLocale('pt-PT');
  assert.equal(t('catalog.gameCount', {count: 1}), '1 jogo');
  assert.equal(t('catalog.gameCount', {count: 0}), '0 jogos', "Portugal's one is 1 alone");
  assert.equal(t('catalog.gameCount', {count: 5}), '5 jogos');
  setLocale('ja');
  for (const count of [0, 1, 2, 5, 21]) assert.equal(t('catalog.gameCount', {count}), `${count}本`);
  assert.equal(formatDate('ja', '2026-11-27'), '2026年11月27日');
});
