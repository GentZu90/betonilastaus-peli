// Version 2.0 käännösten testit: jokaiselle peli.js:n tuottamalle tekstille on englanninkielinen vastine.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const P = require('../peli.js');
const K = require('../v2/kielet.js');

// Lukee merkkijonon alkaen kohdasta i; mallimerkkijonon upotukset jäävät mukaan sellaisinaan.
function lueTeksti(s, i) {
  const lainaus = s[i]; let j = i + 1, syvyys = 0;
  for (; j < s.length; j++) {
    if (lainaus === '`' && s.startsWith('${', j)) { syvyys++; j++; } else if (syvyys && s[j] === '}') syvyys--;
    else if (!syvyys && s[j] === lainaus) break;
  }
  return s.slice(i, j + 1);
}

test('kaikki peli.js:n tekstit kääntyvät englanniksi', () => {
  const lahde = fs.readFileSync(path.join(__dirname, '../peli.js'), 'utf8');
  const tekstit = [];
  for (const m of lahde.matchAll(/(?:syy: |teksti: |teksti = rekka\.musta \? |kirjaa\(peli, )(?=['`])/g)) tekstit.push(lueTeksti(lahde, m.index + m[0].length));
  tekstit.push(lueTeksti(lahde, lahde.indexOf('`Rekka ${rekkari} poistettiin')));
  assert.ok(tekstit.length > 35, `löytyi vain ${tekstit.length} tekstiä`);
  const e = { tunnus: 'SK-1001' }, kirja = { numero: 4101 };
  for (const musta of [false, true]) for (const kiire of [false, true]) for (const ohje of ['vasen', 'oikea', '2']) {
    const rekka = { rekkari: 'ABC-123', kuormakirja: kirja, musta, kiire };
    const arvot = { elementti: e, e, t: { elementti: e }, tunnus: e.tunnus, ohje, tila: { tehdas: ohje === '2' ? 'seina' : 'laatta' }, seuraava: 2, L: P.SAANNOT.laatta, R: P.SAANNOT.realistinen,
      SAANNOT: P.SAANNOT, rekka, kiire: rekka, rekkari: rekka.rekkari, saadut: 142, peli: { jono: [1, 2, 3, 4] }, tilattavat: new Set(['V-1001', 'AN-1002']), tulos: { syy: 'Lastiraja ylittyy.' } };
    for (const x of tekstit) {
      const fi = new Function(...Object.keys(arvot), `return ${x}`)(...Object.values(arvot)), en = K.kaanna(fi);
      assert.ok(en, `ei käännöstä: ${fi}`);
      assert.doesNotMatch(en, /[äöÄÖ]|\$\d|undefined/, `${fi} -> ${en}`);
    }
  }
});

test('elementtien, kaluston ja tehtaiden nimet kääntyvät', () => {
  for (const nimi of [...Object.values(P.SAANNOT.seina.tyypit).map((t) => t.nimi), ...P.SAANNOT.kalusto.map((k) => k.lyhyt), 'Seinätehdas', 'Ontelotehdas', 'Ontelolaattatehdas']) assert.ok(K.kaanna(nimi), nimi);
});

test('kieli on oletuksena suomi ja englanti vaihtaa tekstin ja desimaalipisteen', () => {
  assert.equal(K.nyt, 'fi'); assert.equal(K.T('rekka', 'truck'), 'rekka'); assert.equal(K.desimaali(7.25 + 0.05), '7,3');
  K.aseta('en');
  assert.equal(K.T('rekka', 'truck'), 'truck'); assert.equal(K.desimaali(7.3), '7.3'); assert.equal(K.peliTeksti('Lastiraja ylittyy.'), 'That exceeds the load limit.');
  K.aseta('sv'); assert.equal(K.nyt, 'en');
  K.aseta('fi'); assert.equal(K.peliTeksti('Lastiraja ylittyy.'), 'Lastiraja ylittyy.');
});
