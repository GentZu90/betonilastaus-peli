// Yhteisen pistetaulun Google-skriptin testit: skripti ajetaan Nodessa jäljitellyllä taulukolla.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const P = require('../peli.js');

function luoSkripti() {
  const data = [];
  const sivu = {
    getLastRow: () => data.length, setFrozenRows() {}, appendRow: (r) => data.push([...r]),
    getRange: (y, x, k) => ({ getValues: () => data.slice(y - 1, y - 1 + k).map((r) => [...r]), setNumberFormats() {}, setValues: (r) => r.forEach((rivi, i) => { data[y - 1 + i] = [...rivi]; }) }),
  };
  const ymparisto = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sivu }), flush() {} },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => t }) },
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../pistetaulu/pistetaulu.gs'), 'utf8'), ymparisto);
  return { data, hae: () => JSON.parse(ymparisto.doGet()), laheta: (x) => JSON.parse(ymparisto.doPost({ postData: { contents: typeof x === 'string' ? x : JSON.stringify(x) } })), ymparisto };
}
const tulos = (muutos = {}) => ({ id: 'testi-peli-1', nimi: 'Eetu', pisteet: 420, tehdas: 'Nurmijärvi', kuormia: 3, aikaS: 300, ...muutos });

test('pistetaulu tallentaa tuloksen ja palauttaa 10 parasta järjestyksessä', () => {
  const s = luoSkripti();
  assert.deepEqual(s.hae(), { ok: true, parhaat: [] });
  for (let i = 0; i < 12; i++) assert.equal(s.laheta(tulos({ id: `peli-numero-${i}`, nimi: `P${i}`, pisteet: (i * 7) % 12 })).ok, true);
  const { parhaat } = s.hae();
  assert.deepEqual(parhaat.map((x) => x.pisteet), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  assert.deepEqual(Object.keys(parhaat[0]), ['nimi', 'pisteet', 'tehdas']);
});

test('sama peli tallentuu vain kerran', () => {
  const s = luoSkripti();
  s.laheta(tulos()); assert.equal(s.laheta(tulos()).ok, true);
  assert.equal(s.data.length, 2); // otsikkorivi ja yksi tulos
});

test('mahdottomat ja vialliset tulokset hylätään', () => {
  const s = luoSkripti();
  for (const x of [{ pisteet: 3 * 360 + 1 }, { kuormia: 17 }, { pisteet: '420' }, { pisteet: 1.5 }, { kuormia: -1 }, { aikaS: null }, { nimi: '  ' }, { nimi: '=+' }, { tehdas: 'Muu' }, { id: 'x' }]) assert.equal(s.laheta(tulos(x)).ok, false, JSON.stringify(x));
  assert.equal(s.laheta('ei jsonia').ok, false); assert.equal(s.laheta('null').ok, false);
  assert.equal(s.data.length, 0);
});

test('nimimerkki ei voi olla kaava ja se lyhennetään 20 merkkiin', () => {
  const s = luoSkripti();
  assert.equal(s.laheta(tulos({ nimi: '=HYPERLINK("x")' })).parhaat[0].nimi, 'HYPERLINK("x")');
  assert.equal(s.laheta(tulos({ id: 'toinen-peli', pisteet: 500, nimi: 'a'.repeat(50) })).parhaat[0].nimi.length, 20);
});

test('skriptin ylärajat vastaavat pelin sääntöjä', () => {
  const S = P.SAANNOT, s = luoSkripti().ymparisto;
  assert.equal(s.KUORMAN_PISTEET_MAX, Math.max(S.realistinen.kiireKuormaPisteet, S.kuormaPisteet + S.realistinen.mustaLisapisteet) + S.nopeusbonusRajaS);
  assert.equal(s.SAAPUMISVALI_MIN_S, S.saapumisvaliMinS);
});
