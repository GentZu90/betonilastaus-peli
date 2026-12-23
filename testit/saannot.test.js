// Pelisääntöjen testit. Aja: node --test testit/
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../peli.js');
const S = P.SAANNOT;

// Realistinen taso on ainoa pelitapa; tarkistetaan sen luvut ja kytketään
// satunnaiset häiriöt pois perustesteistä, jotta ne pysyvät toistettavina.
const HAIRIOTON = { puuttuvaTodennakoisyys: 0, rikkoutumisTodennakoisyys: 0, kiireTodennakoisyys: 0, mustaTodennakoisyys: 0 };
const OIKEAT = { ...S.realistinen };
test.beforeEach(() => Object.assign(S.realistinen, OIKEAT, HAIRIOTON));
test('realistinen on ainoa taso ja puuttuvan elementin todennäköisyys on 10 %', () => {
  assert.deepEqual(S.tasot.map((t) => t.nimi), ['Realistinen']);
  assert.equal(OIKEAT.puuttuvaTodennakoisyys, 0.1);
  assert.equal(OIKEAT.rikkoutumisTodennakoisyys, 0.05);
  assert.equal(OIKEAT.kiireTodennakoisyys, 0.15);
  assert.equal(OIKEAT.mustaTodennakoisyys, 0.15);
});

const seina = (tunnus, painoKg) => ({ tunnus, laji: 'seina', painoKg, korkeusMm: 3000 });
const laatta = (tunnus, pituusMm, painoKg, kavennettu = false) => ({ tunnus, laji: 'laatta', pituusMm, painoKg, korkeusMm: 270, kavennettu });
const kirja = (elementit, lastirajaKg = 40000) => ({ numero: 1, lastirajaKg, elementit: elementit.map((e) => e.tunnus) });

test('seinätehdas: lastausjärjestys on 2, 1, 4, 3', () => {
  const e = [seina('A', 8000), seina('B', 8000), seina('C', 8000), seina('D', 8000)];
  const k = kirja(e);
  let tila = P.luoKuormatila('seina');
  assert.equal(P.tarkistaLasku(tila, k, e[0], 1).ok, false);
  for (const [i, paikka] of [[0, 2], [1, 1], [2, 4], [3, 3]]) {
    const r = P.tarkistaLasku(tila, k, e[i], paikka);
    assert.equal(r.ok, true, `paikka ${paikka}`);
    tila = r.tila;
  }
  assert.equal(P.onValmis(tila, k), true);
});

test('seinätehdas: paikat 1 ja 3 vasemmalla, 2 ja 4 oikealla', () => {
  let tila = P.luoKuormatila('seina');
  tila = { ...tila, paikat: { 1: seina('A', 5000), 2: seina('B', 7000), 3: seina('C', 6000), 4: seina('D', 9000) } };
  assert.deepEqual(P.puoltenPainot(tila), { vasen: 11000, oikea: 16000, ero: 5000, yhteensa: 27000 });
});

test('valmiin kuorman painoero saa olla enintään 2,0 t', () => {
  const e = [seina('A', 11000), seina('B', 5000), seina('C', 5000), seina('D', 5000)];
  const k = kirja(e);
  let tila = P.luoKuormatila('seina');
  tila = P.tarkistaLasku(tila, k, e[0], 2).tila; // oikea 11 t, välivaiheessa sallittu
  tila = P.tarkistaLasku(tila, k, e[1], 1).tila;
  tila = P.tarkistaLasku(tila, k, e[2], 4).tila;
  const viimeinen = P.tarkistaLasku(tila, k, e[3], 3);
  assert.equal(viimeinen.ok, false);
  assert.match(viimeinen.syy, /painoero/);
});

test('kuorma ei saa ylittää lastirajaa', () => {
  const e = [seina('A', 11000), seina('B', 11000)];
  const k = kirja(e, 20000);
  const tila = P.tarkistaLasku(P.luoKuormatila('seina'), k, e[0], 2).tila;
  assert.equal(P.tarkistaLasku(tila, k, e[1], 1).ok, false);
});

test('kuormakirjaan kuulumaton elementti on virhe', () => {
  const k = kirja([seina('A', 8000)]);
  assert.equal(P.tarkistaLasku(P.luoKuormatila('seina'), k, seina('X', 8000), 2).ok, false);
});

test('elementin kuljetuskorkeus on enintään 3,3 m', () => {
  const korkea = { ...seina('A', 8000), korkeusMm: 3400 };
  assert.equal(P.tarkistaLasku(P.luoKuormatila('seina'), kirja([korkea]), korkea, 2).ok, false);
});

test('ontelolaatat: pidempi ja raskaampi alemmaksi', () => {
  const pitka = laatta('L1', 10000, 7000), lyhyt = laatta('L2', 5000, 3500);
  const k = kirja([pitka, lyhyt, laatta('L3', 9000, 6000)]); // kuorma kesken, joten painoeroa ei vielä tarkisteta
  const t1 = P.tarkistaLasku(P.luoKuormatila('laatta'), k, lyhyt, 'vasen').tila;
  assert.equal(P.tarkistaLasku(t1, k, pitka, 'vasen').ok, false);
  const t2 = P.tarkistaLasku(P.luoKuormatila('laatta'), k, pitka, 'vasen').tila;
  assert.equal(P.tarkistaLasku(t2, k, lyhyt, 'vasen').ok, true);
});

test('ontelolaatat: kavennetun päälle ei lastata', () => {
  const kav = laatta('K', 8000, 5000, true), muu = laatta('M', 4000, 2600);
  const k = kirja([kav, muu]);
  const t1 = P.tarkistaLasku(P.luoKuormatila('laatta'), k, kav, 'vasen').tila;
  assert.equal(P.tarkistaLasku(t1, k, muu, 'vasen').ok, false);
});

test('ontelolaatat: pinossa enintään 4 laattaa', () => {
  const l = [12000, 11000, 10000, 9000, 8000].map((p, i) => laatta(`L${i}`, p, 3000 - i * 100));
  const k = kirja(l, 60000);
  let tila = P.luoKuormatila('laatta');
  for (let i = 0; i < 4; i++) tila = P.tarkistaLasku(tila, k, l[i], 'vasen').tila;
  assert.equal(P.tarkistaLasku(tila, k, l[4], 'vasen').ok, false);
  assert.ok(4 * 500 <= S.laatta.pinoMaxKorkeusMm, 'neljä P50-laattaa mahtuu 3 metriin');
});

test('arvottu kuormakirja on aina toteutettavissa rajojen sisällä', () => {
  const arpa = P.luoArpoja(42);
  for (let i = 0; i < 300; i++) {
    for (const tehdas of ['seina', 'laatta']) {
      const r = P.luoRekka(arpa, tehdas);
      const summa = r.elementit.reduce((s, e) => s + e.painoKg, 0);
      assert.ok(summa <= r.kuormakirja.lastirajaKg, 'lastiraja');
      assert.ok(r.kuormakirja.lastirajaKg % 1000 === 0, 'täysiä tonneja');
      assert.ok(r.kuormakirja.lastirajaKg >= r.kalusto.minT * 1000 && r.kuormakirja.lastirajaKg <= r.kalusto.maxT * 1000);
      for (const e of r.elementit) {
        const raja = tehdas === 'seina' ? S.seina : S.laatta;
        assert.ok(e.painoKg >= raja.minKg && e.painoKg <= raja.maxKg, `paino ${e.painoKg}`);
      }
      if (tehdas === 'seina') {
        const [a, b, c, d] = r.elementit.map((e) => e.painoKg);
        const erot = [a + b - c - d, a + c - b - d, a + d - b - c].map(Math.abs);
        assert.ok(Math.min(...erot) <= S.painoeroMaxKg, 'jokin jako täyttää painoerorajan');
      }
    }
  }
});

test('jono: saapumisväli 60 s, lyhenee 5 s per kuorma, vähintään 40 s', () => {
  const peli = P.uusiPeli('seina', 1);
  assert.equal(P.saapumisvaliS(peli), 60);
  peli.valmiitKuormia = 3;
  assert.equal(P.saapumisvaliS(peli), 45);
  peli.valmiitKuormia = 50;
  assert.equal(P.saapumisvaliS(peli), 40);
});

test('peli loppuu, kun jonossa on 4 rekkaa', () => {
  const peli = P.uusiPeli('seina', 1);
  for (let s = 0; s < 90 * 4 + 1; s++) P.paivita(peli, 1);
  assert.equal(peli.jono.length, 4);
  assert.equal(peli.ohi, true);
});

test('kiroilu alkaa 60 s odotuksen jälkeen', () => {
  const peli = P.uusiPeli('seina', 1);
  P.paivita(peli, 0);
  P.paivita(peli, 59);
  assert.equal(P.kiroileeko(peli, peli.laituri), false);
  P.paivita(peli, 1);
  assert.equal(P.kiroileeko(peli, peli.laituri), true);
});

test('pisteet: kuorma 100 p + 1 p per sekunti alle 60 s, virhe -10 p', () => {
  assert.equal(P.laskeKuormanPisteet(20), 140);
  assert.equal(P.laskeKuormanPisteet(75), 100);
  const peli = P.uusiPeli('seina', 1);
  P.paivita(peli, 0);
  const vieras = peli.varasto.find((e) => !peli.laituri.kuormakirja.elementit.includes(e.tunnus));
  P.nosta(peli, vieras.tunnus);
  assert.equal(P.laskeKoukusta(peli, 'rekka', 2).ok, false);
  assert.equal(peli.pisteet, -10);
  assert.equal(peli.koukku.tunnus, vieras.tunnus, 'elementti palaa koukkuun');
});

function lastaaOikein(peli, alue) {
  const kirjaNyt = alue === 'rekka' ? peli.laituri.kuormakirja : peli.alusta.kuormakirja;
  // Lastausohje: kuormakirjan järjestys ja sijainnit.
  for (const tunnus of kirjaNyt.elementit) {
    assert.equal(P.nosta(peli, tunnus), true);
    const r = P.laskeKoukusta(peli, alue, kirjaNyt.sijainnit[tunnus]);
    assert.equal(r.ok, true, r.syy);
  }
}

test('lastausohjeen mukaan lastattu kuorma on aina valmis ja sallittu', () => {
  const arpa = P.luoArpoja(7);
  for (let i = 0; i < 300; i++) {
    for (const tehdas of ['seina', 'laatta']) {
      const r = P.luoRekka(arpa, tehdas);
      let tila = P.luoKuormatila(tehdas);
      for (const e of r.elementit) {
        const tulos = P.tarkistaLasku(tila, r.kuormakirja, e, r.kuormakirja.sijainnit[e.tunnus]);
        assert.equal(tulos.ok, true, tulos.syy);
        tila = tulos.tila;
      }
      assert.equal(P.onValmis(tila, r.kuormakirja), true);
    }
  }
});

test('lastausohjeesta poikkeava paikka on virhe', () => {
  const r = P.luoRekka(P.luoArpoja(9), 'seina');
  const eka = r.elementit[0];
  assert.equal(r.kuormakirja.sijainnit[eka.tunnus], '2');
  const k = { ...r.kuormakirja, sijainnit: { ...r.kuormakirja.sijainnit, [eka.tunnus]: '1' } };
  const tulos = P.tarkistaLasku(P.luoKuormatila('seina'), k, eka, 2);
  assert.equal(tulos.ok, false);
  assert.match(tulos.syy, /Lastausohjeen/);
  const l = P.luoRekka(P.luoArpoja(9), 'laatta');
  const ekaL = l.elementit[0];
  const vaara = l.kuormakirja.sijainnit[ekaL.tunnus] === 'vasen' ? 'oikea' : 'vasen';
  assert.equal(P.tarkistaLasku(P.luoKuormatila('laatta'), l.kuormakirja, ekaL, vaara).ok, false);
});

test('valmis rekka lähtee 2 s kuluttua ja seuraava ajaa laiturille', () => {
  const peli = P.uusiPeli('seina', 3);
  P.paivita(peli, 0);
  P.paivita(peli, 95); // toinen rekka jonoon
  const eka = peli.laituri.rekkari;
  lastaaOikein(peli, 'rekka');
  assert.equal(peli.valmiitKuormia, 1);
  P.paivita(peli, 1);
  assert.equal(peli.laituri.rekkari, eka);
  P.paivita(peli, 1.1);
  assert.notEqual(peli.laituri.rekkari, eka);
});

test('vetomestari: valmis alusta siirtyy rekkaan ilman nosturia', () => {
  const peli = P.uusiPeli('seina', 5);
  P.paivita(peli, 0);
  const tuleva = peli.tulevat[0].kuormakirja.numero;
  assert.equal(P.haeAlusta(peli, tuleva).ok, true);
  assert.equal(P.haeAlusta(peli, peli.tulevat[1].kuormakirja.numero).ok, false, 'yksi alusta kerrallaan');
  lastaaOikein(peli, 'alusta');
  assert.equal(P.vieAlustaValmiskuormiin(peli).ok, true);
  lastaaOikein(peli, 'rekka');
  P.paivita(peli, 90); // ensimmäinen lähtee, tuleva saapuu ja saa alustan
  assert.equal(peli.laituri.kuormakirja.numero, tuleva);
  assert.notEqual(peli.laituri.lahteeS, null);
  assert.equal(peli.valmiitKuormia, 2);
});

test('kaksi laituria: kaksi rekkaa lastataan yhtä aikaa', () => {
  const peli = P.uusiPeli('seina', 11, 2);
  P.paivita(peli, 0);
  P.paivita(peli, 46); // toinen rekka saapuu ja ajaa toiselle laiturille
  assert.ok(peli.laiturit[0].rekka && peli.laiturit[1].rekka);
  assert.equal(peli.jono.length, 0);
  const kirja = peli.laiturit[1].rekka.kuormakirja;
  for (const tunnus of kirja.elementit) {
    P.nosta(peli, tunnus);
    assert.equal(P.laskeKoukusta(peli, 'rekka', kirja.sijainnit[tunnus], 1).ok, true);
  }
  assert.notEqual(peli.laiturit[1].rekka.lahteeS, null);
  assert.equal(peli.laiturit[0].rekka.lahteeS, null);
});

test('laituri voidaan vähentää vain, kun toinen laituri on tyhjä', () => {
  const peli = P.uusiPeli('seina', 11, 2);
  P.paivita(peli, 0);
  P.paivita(peli, 91);
  assert.equal(P.asetaLaiturit(peli, 1).ok, false);
  assert.equal(P.asetaLaiturit(peli, 3).ok, false);
  const peli2 = P.uusiPeli('seina', 11, 1);
  assert.equal(P.asetaLaiturit(peli2, 2).ok, true);
  assert.equal(peli2.laiturit.length, 2);
  assert.equal(P.asetaLaiturit(peli2, 1).ok, true);
});

test('musiikki kiihtyy, kun saapumisväli lyhenee', () => {
  const peli = P.uusiPeli('seina', 1);
  assert.equal(P.musiikinTempo(peli), 160);
  peli.valmiitKuormia = 2; // väli 50 s
  assert.equal(P.musiikinTempo(peli), 180);
  peli.valmiitKuormia = 50; // väli 40 s
  assert.equal(P.musiikinTempo(peli), 200);
});

test('tunnukset: seinillä V-, SK-, SKE-, AS-, AN-; laatoilla P20–P50, ja numero on nelinumeroinen', () => {
  const arpa = P.luoArpoja(3);
  for (let i = 0; i < 100; i++) {
    const s = P.arvoSeinaelementti(arpa);
    assert.match(s.tunnus, /^(V|SK|SKE|AS|AN)-\d{4}$/);
    const l = P.arvoLaatta(arpa);
    assert.match(l.tunnus, /^P(20|27|32|37|40|50)-\d{4}$/);
    assert.equal(l.korkeusMm, Number(l.tunnus.slice(1, 3)) * 10);
  }
});

test('seinäelementin tunnus määrää tyypin ja sallitut aukot', () => {
  const arpa = P.luoArpoja(4), nahty = {};
  for (let i = 0; i < 1000; i++) {
    const e = P.arvoSeinaelementti(arpa), alku = e.tunnus.split('-')[0];
    assert.equal(e.alku, alku);
    assert.equal(e.tyyppi, { V: 'Väliseinä', SK: 'Sisäkuori', SKE: 'Eristetty sisäkuori', AS: 'Kantava sokkeli', AN: 'Sokkeli' }[alku]);
    if (!['SK', 'SKE'].includes(alku)) assert.equal(e.ikkuna, false, `${alku}: ikkuna`);
    if (['AS', 'AN'].includes(alku)) assert.equal(e.ovi, false, `${alku}: ovi`);
    nahty[alku] = { ovi: nahty[alku]?.ovi || e.ovi, ikkuna: nahty[alku]?.ikkuna || e.ikkuna };
  }
  assert.deepEqual(nahty, { V: { ovi: true, ikkuna: false }, SK: { ovi: true, ikkuna: true }, SKE: { ovi: true, ikkuna: true }, AS: { ovi: false, ikkuna: false }, AN: { ovi: false, ikkuna: false } });
});

test('ensimmäinen saapumisväli on 60 s ja alaraja 40 s', () => {
  const peli = P.uusiPeli('seina', 1, 1);
  assert.equal(P.saapumisvaliS(peli), 60);
  peli.valmiitKuormia = 50;
  assert.equal(P.saapumisvaliS(peli), 40);
});

test('Hyrylässä varastossa on tuplasti kuormaan kuulumattomia elementtejä', () => {
  for (const tehdas of ['seina', 'laatta']) {
    const tavallinen = P.uusiPeli(tehdas, 2);
    const hyryla = P.uusiPeli(tehdas, 2, 1, { hyryla: true });
    const kuormissa = (p) => new Set(p.tulevat.flatMap((r) => r.kuormakirja.elementit));
    const ylimaaraiset = (p) => p.varasto.filter((e) => !kuormissa(p).has(e.tunnus)).length;
    assert.equal(ylimaaraiset(tavallinen), 8);
    assert.equal(ylimaaraiset(hyryla), 16);
  }
});

test('kaksi lastauspaikkaa lyhentää saapumisväliä 15 s', () => {
  const peli = P.uusiPeli('seina', 1, 2);
  assert.equal(P.saapumisvaliS(peli), 45);
  peli.valmiitKuormia = 1;
  assert.equal(P.saapumisvaliS(peli), 40, 'alaraja 40 s');
  const yksi = P.uusiPeli('seina', 1, 1);
  assert.equal(P.saapumisvaliS(yksi), 60);
});

// --- Realistinen taso ---
// Testi asettaa todennäköisyydet; beforeEach palauttaa häiriöttömät arvot.
function realistinenPeli(siemen = 1, muutokset = {}) {
  Object.assign(S.realistinen, muutokset);
  return P.uusiPeli('seina', siemen, 1, {});
}

test('realistinen: puuttuva elementti tilataan punaisesta napista ja saapuu 15 s päästä', () => {
  const peli = realistinenPeli(4, { puuttuvaTodennakoisyys: 1, mustaTodennakoisyys: 0, kiireTodennakoisyys: 0 });
  P.paivita(peli, 0);
  const kirja = peli.laituri.kuormakirja;
  const puuttuva = kirja.elementit.find((t) => peli.puuttuvat.includes(t));
  assert.ok(puuttuva, 'kuormasta puuttuu elementti');
  assert.equal(peli.varasto.some((e) => e.tunnus === puuttuva), false);
  const tulos = P.tilaaUusi(peli);
  assert.equal(tulos.ok, true);
  assert.ok(tulos.tilatut.includes(puuttuva));
  P.paivita(peli, 14);
  assert.equal(peli.varasto.some((e) => e.tunnus === puuttuva), false);
  P.paivita(peli, 1.1);
  assert.equal(peli.varasto.some((e) => e.tunnus === puuttuva), true);
});

test('realistinen: turha tilaus maksaa 10 p', () => {
  const peli = realistinenPeli(4, { puuttuvaTodennakoisyys: 0, mustaTodennakoisyys: 0, kiireTodennakoisyys: 0 });
  P.paivita(peli, 0);
  assert.equal(P.tilaaUusi(peli).ok, false);
  assert.equal(peli.pisteet, -10);
});

test('realistinen: nosturi voi rikkoa elementin, joka tilataan uudelleen', () => {
  const peli = realistinenPeli(4, { puuttuvaTodennakoisyys: 0, rikkoutumisTodennakoisyys: 1, mustaTodennakoisyys: 0, kiireTodennakoisyys: 0 });
  P.paivita(peli, 0);
  const tunnus = peli.laituri.kuormakirja.elementit[0];
  assert.equal(P.nosta(peli, tunnus), 'rikki');
  assert.equal(peli.koukku, null);
  assert.equal(peli.varasto.some((e) => e.tunnus === tunnus), false);
  assert.deepEqual(P.tilaaUusi(peli).tilatut, [tunnus]);
  assert.ok(peli.loki.some((l) => l.laji === 'rikki'));
});

test('realistinen: kiiretoimitus tuo lisärekan jonoon', () => {
  const peli = realistinenPeli(4, { puuttuvaTodennakoisyys: 0, mustaTodennakoisyys: 0, kiireTodennakoisyys: 1 });
  P.paivita(peli, 0);
  assert.equal(peli.jono.filter((r) => r.kiire).length, 1);
  assert.ok(peli.loki.some((l) => l.laji === 'kiire'));
});

test('realistinen: musta rekka poistuu ilmaiseksi, muita voi poistaa 3 × −200 p', () => {
  const peli = realistinenPeli(4, { puuttuvaTodennakoisyys: 0, mustaTodennakoisyys: 1, kiireTodennakoisyys: 0 });
  P.paivita(peli, 0);
  const musta = peli.laituri;
  assert.equal(musta.musta, true);
  assert.equal(P.poistaRekka(peli, musta.rekkari).ok, true);
  assert.equal(peli.pisteet, 0);
  assert.equal(peli.poistoja, 0);
  for (const r of [...peli.jono, ...peli.tulevat]) r.musta = false;
  let poistettu = 0;
  for (let i = 0; i < 5; i++) {
    P.paivita(peli, 70);
    const r = peli.laituri || peli.jono[0];
    if (r && P.poistaRekka(peli, r.rekkari).ok) poistettu += 1;
    for (const x of [...peli.jono, ...peli.tulevat]) x.musta = false;
  }
  assert.equal(poistettu, 3);
  assert.equal(peli.pisteet, -600);
});

test('häiriöt kytkettynä pois peli kulkee ilman puuttuvia ja mustia rekkoja', () => {
  const peli = P.uusiPeli('seina', 4);
  for (let i = 0; i < 20; i++) P.paivita(peli, 30);
  assert.equal(peli.puuttuvat.length, 0);
  assert.equal([...peli.jono].some((r) => r.musta || r.kiire), false);
});

// Lastaa laiturin rekan valmiiksi ja palauttaa kuormasta saadut pisteet.
function kuormanPisteet(merkinta) {
  const peli = realistinenPeli(4, { puuttuvaTodennakoisyys: 0, rikkoutumisTodennakoisyys: 0, mustaTodennakoisyys: 0, kiireTodennakoisyys: 0 });
  P.paivita(peli, 0);
  Object.assign(peli.laituri, merkinta);
  const ennen = peli.pisteet;
  lastaaOikein(peli, 'rekka');
  assert.equal(peli.valmiitKuormia, 1);
  return peli.pisteet - ennen;
}

test('realistinen: valmis kiiretoimitus antaa 300 p peruspisteiden 100 p sijaan', () => {
  const tavallinen = kuormanPisteet({});
  assert.equal(kuormanPisteet({ kiire: true }) - tavallinen, S.realistinen.kiireKuormaPisteet - S.kuormaPisteet);
  assert.equal(S.realistinen.kiireKuormaPisteet, 300);
});

test('realistinen: mustan rekan täyttäminen antaa +50 p lisäpisteet', () => {
  const tavallinen = kuormanPisteet({});
  assert.equal(kuormanPisteet({ musta: true }) - tavallinen, 50);
});

test('vetomestarin keskeneräinen alusta vapautuu, kun saman kuorman rekka lähtee täytenä', () => {
  const peli = P.uusiPeli('seina', 11);
  const rekka = peli.tulevat[0];
  P.haeAlusta(peli, rekka.kuormakirja.numero);
  P.paivita(peli, 0);
  for (const e of rekka.elementit) {
    assert.equal(P.nosta(peli, e.tunnus), true);
    assert.equal(P.laskeKoukusta(peli, 'rekka', rekka.kuormakirja.sijainnit[e.tunnus]).ok, true);
  }
  assert.ok(peli.alusta);
  P.paivita(peli, S.lahtoViiveS + 0.1);
  assert.equal(peli.alusta, null);
});

test('rikkoutuneen elementin saa tilata, vaikka mikään pihalla oleva rekka ei tarvitse sitä', () => {
  for (const mika of ['täyte', 'tuleva rekka']) {
    const peli = P.uusiPeli('seina', 5);
    P.paivita(peli, 0);
    const kuormissa = new Set([...peli.laiturit.map((l) => l.rekka).filter(Boolean), ...peli.jono, ...peli.tulevat].flatMap((r) => r.kuormakirja.elementit));
    const tunnus = mika === 'täyte' ? peli.varasto.find((e) => !kuormissa.has(e.tunnus)).tunnus : peli.tulevat[0].kuormakirja.elementit[0];
    S.realistinen.rikkoutumisTodennakoisyys = 1;
    assert.equal(P.nosta(peli, tunnus), 'rikki', mika);
    S.realistinen.rikkoutumisTodennakoisyys = 0;
    assert.deepEqual(P.tilaaUusi(peli), { ok: true, tilatut: [tunnus] }, mika);
    assert.equal(peli.pisteet, 0, mika);
    // Sama elementti tilataan vain kerran: toinen painallus on turha tilaus.
    assert.equal(P.tilaaUusi(peli).ok, false, mika);
    P.paivita(peli, S.realistinen.korvaavaToimitusS);
    assert.ok(peli.varasto.some((e) => e.tunnus === tunnus), mika);
    assert.equal(P.tilaaUusi(peli).ok, false, mika);
  }
});

test('rekan poisto poistaa myös sen valmiin alustan', () => {
  const peli = P.uusiPeli('seina', 5);
  P.paivita(peli, 0); P.paivita(peli, S.saapumisvaliAlkuS);
  const rekka = peli.jono[0], { numero, elementit, sijainnit } = rekka.kuormakirja;
  P.haeAlusta(peli, numero);
  for (const t of elementit) { P.nosta(peli, t); assert.equal(P.laskeKoukusta(peli, 'alusta', sijainnit[t]).ok, true); }
  assert.equal(P.vieAlustaValmiskuormiin(peli).ok, true);
  assert.equal(P.poistaRekka(peli, rekka.rekkari).ok, true);
  assert.deepEqual(peli.valmiskuormat, []);
});

test('rekan poisto tyhjentää koukun vain poistetun kuorman elementistä', () => {
  const peli = P.uusiPeli('seina', 5);
  P.paivita(peli, 0); P.paivita(peli, S.saapumisvaliAlkuS);
  P.nosta(peli, peli.laituri.kuormakirja.elementit[0]);
  assert.equal(P.poistaRekka(peli, peli.jono[0].rekkari).ok, true);
  assert.ok(peli.koukku, 'toisen rekan elementti jää koukkuun');
  assert.equal(P.poistaRekka(peli, peli.laituri.rekkari).ok, true);
  assert.equal(peli.koukku, null);
});
