// Version 2.0 selaintarkistus: pelaa peliä puhelinkoossa oikeilla kosketuksilla ja tarkistaa konsolin, leveyden, äänet ja näkymän.
// Aja: node testit/selain-tarkistus-v2.mjs   (KUVAT=kansio tallentaa kuvakaappaukset)
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const juuri = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYYPIT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const palvelin = http.createServer((q, v) => {
  const t = path.join(juuri, decodeURIComponent(q.url.split('?')[0]));
  if (!t.startsWith(juuri) || !fs.existsSync(t) || fs.statSync(t).isDirectory()) { v.writeHead(404); v.end(); return; }
  v.writeHead(200, { 'content-type': TYYPIT[path.extname(t)] || 'application/octet-stream' }); fs.createReadStream(t).pipe(v);
}).listen(0);
await new Promise((r) => palvelin.once('listening', r));
const osoite = `http://localhost:${palvelin.address().port}/v2/index.html?laatu=kevyt`;

const selain = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const virheet = [];
let leveysMax = 0;

async function avaa(korkeus) {
  const sivu = await selain.newPage({ viewport: { width: 390, height: korkeus }, hasTouch: true });
  sivu.on('console', (v) => { if (v.type() === 'error') virheet.push(v.text()); });
  sivu.on('pageerror', (v) => virheet.push(String(v.stack || v)));
  await sivu.route('https://api.github.com/**', (r) => r.fulfill({ contentType: 'application/json', body: '[]' }));
  // Kello etenee vain käskystä, jotta tarkistus on nopea ja toistettava.
  await sivu.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await sivu.goto(osoite);
  await sivu.waitForFunction(() => window.Testi);
  return sivu;
}
const aja = (sivu, s) => sivu.evaluate((s_) => { for (let i = 0; i < s_ * 20; i++) window.Testi.askel(0.05, false); }, s);
const mittaa = async (sivu) => { leveysMax = Math.max(leveysMax, await sivu.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth))); };
const kuva = async (sivu, nimi) => { if (process.env.KUVAT) { await sivu.evaluate(() => window.Testi.askel(0.016, true)); await sivu.screenshot({ path: path.join(process.env.KUVAT, nimi), timeout: 60000 }); } };
const vaadi = (ehto, teksti) => { if (!ehto) virheet.push(teksti); };

// Napauttaa elementtiä varastosta oikealla kosketuksella; pyyhkäisee ensin näkyviin.
async function napauta(sivu, tunnus) {
  const p = await sivu.evaluate((x) => { const T = window.Testi; T.nakyma.vieritykseen(x); T.askel(0.016, false); const r = T.nakyma.elementinRuutu(x); return r && { x: ((r.x0 + r.x1) / 2) * T.mitat.leveys, y: (r.y0 + (r.y1 - r.y0) * 0.3) * T.mitat.korkeus }; }, tunnus);
  if (!p) { virheet.push(`${tunnus} ei ole varastossa`); return; }
  await sivu.touchscreen.tap(p.x, p.y);
}

async function pelaa(tehdas, korkeus) {
  const sivu = await avaa(korkeus), nimi = `${tehdas} ${korkeus}`;
  // Häiriöt pois, jotta kulku on toistettava; koeajo pelaa ne mukana.
  await sivu.evaluate(() => { for (const k of ['puuttuvaTodennakoisyys', 'rikkoutumisTodennakoisyys', 'kiireTodennakoisyys', 'mustaTodennakoisyys']) window.Peli.SAANNOT.realistinen[k] = 0; });
  await sivu.click(`[data-tehdas="${tehdas}"][data-hyryla="0"]`);
  vaadi(await sivu.evaluate(() => window.Aani.soiko()), `${nimi}: musiikki ei käynnistynyt`);
  await aja(sivu, 3);

  // 1. Koko rekka täyteen kosketuksilla lastausohjeen mukaan.
  const kirja = await sivu.evaluate(() => { const r = window.Testi.peli.laituri; return { ...r.kuormakirja }; });
  for (const tunnus of kirja.elementit) {
    await napauta(sivu, tunnus);
    vaadi((await sivu.evaluate(() => window.Testi.peli.koukku?.tunnus)) === tunnus, `${nimi}: napautus ei nostanut elementtiä ${tunnus}`);
    await sivu.click(`#lavat [data-alue="rekka"][data-kohde="${kirja.sijainnit[tunnus]}"]`);
    if (tunnus === kirja.elementit[1]) { await aja(sivu, 1.2); await kuva(sivu, `v2-${tehdas}-${korkeus}.png`); }
  }
  vaadi((await sivu.evaluate(() => window.Testi.peli.valmiitKuormia)) === 1, `${nimi}: kuorma ei valmistunut`);
  await aja(sivu, 10);
  vaadi(await sivu.evaluate((n) => window.Testi.nakyma.rekanPaikka(n) === null, kirja.numero), `${nimi}: valmis rekka jäi pihalle`);

  // 2. Alusta vetomestarilla ja siirto rekkaan.
  await sivu.click('[data-toiminto="hae-alusta"]');
  await sivu.click('[data-toiminto="valitse-alusta"]');
  await aja(sivu, 2);
  const alusta = await sivu.evaluate(() => ({ ...window.Testi.peli.alusta.kuormakirja }));
  for (const tunnus of alusta.elementit) { await napauta(sivu, tunnus); await sivu.click(`#lavat [data-alue="alusta"][data-kohde="${alusta.sijainnit[tunnus]}"]`); await aja(sivu, 1); }
  await kuva(sivu, `v2-${tehdas}-${korkeus}-alusta.png`);
  await sivu.click('[data-toiminto="vie-alusta"]');
  await aja(sivu, 120);
  vaadi(await sivu.evaluate(() => window.Testi.peli.valmiitKuormia >= 2 && window.Testi.peli.valmiskuormat.length === 0), `${nimi}: alusta ei siirtynyt rekkaan`);

  // 3. Väärä paikka maksaa pisteitä ja elementti jää koukkuun.
  const r2 = await sivu.evaluate(() => { const p = window.Testi.peli, r = p.laituri; return r && { t: r.kuormakirja.elementit[0], k: r.kuormakirja.sijainnit[r.kuormakirja.elementit[0]], p: p.pisteet }; });
  if (r2) {
    await napauta(sivu, r2.t);
    await sivu.click(`#lavat [data-alue="rekka"][data-kohde="${{ 2: '3', vasen: 'oikea' }[r2.k]}"]`);
    vaadi(await sivu.evaluate((p) => window.Testi.peli.pisteet === p - 10 && !!window.Testi.peli.koukku, r2.p), `${nimi}: väärä paikka ei maksanut 10 pistettä`);
    await sivu.click('[data-toiminto="palauta"]');
  } else virheet.push(`${nimi}: rekkaa ei tullut laiturille`);

  // 4. Kaksi lastauspaikkaa, punainen ja sininen nappi, äänet.
  await sivu.click('[data-toiminto="laiturit"][data-lkm="2"]');
  await sivu.click('[data-toiminto="tilaa-uusi"]');
  await sivu.click('[data-toiminto="poisto-valinta"]');
  await mittaa(sivu); await kuva(sivu, `v2-${tehdas}-${korkeus}-poisto.png`);
  await sivu.click('[data-toiminto="poista-rekka"]');
  vaadi((await sivu.evaluate(() => window.Testi.peli.poistoja)) === 1, `${nimi}: rekan poisto ei toiminut`);
  await sivu.click('#aani'); await sivu.click('#aani');
  vaadi(!(await sivu.evaluate(() => window.Aani.soiko())), `${nimi}: äänet eivät sammuneet`);
  await sivu.click('#aani');

  // 5. Peli loppuun ja pisteiden tallennus.
  await aja(sivu, 330); await sivu.waitForSelector('#nimimerkki', { timeout: 15000 });
  await mittaa(sivu); await sivu.fill('#nimimerkki', 'Testaaja'); await sivu.click('[data-toiminto="tallenna-pisteet"]');
  vaadi(await sivu.evaluate(() => JSON.parse(localStorage.getItem('betonilastaus-pisteet') || '[]').some((x) => x.nimi === 'Testaaja')), `${nimi}: pisteet eivät tallentuneet`);
  await kuva(sivu, `v2-${tehdas}-${korkeus}-loppu.png`);
  await sivu.click('[data-toiminto="uudestaan"]'); await aja(sivu, 1);
  vaadi(await sivu.evaluate(() => !window.Testi.peli.ohi && window.Testi.peli.aikaS < 3), `${nimi}: uusi vuoro ei alkanut`);
  await sivu.close();
}

// Pitkä koeajo: botti pelaa kaikilla häiriöillä, eikä kuva saa jäädä jälkeen pelin tilasta.
async function koeajo(tehdas) {
  const sivu = await avaa(844);
  await sivu.click(`[data-tehdas="${tehdas}"][data-hyryla="1"]`);
  const tulos = await sivu.evaluate(() => {
    const T = window.Testi, P = window.Peli, p = T.peli; let jonoMax = 0;
    P.asetaLaiturit(p, 2);
    for (let i = 0; i < 20 * 900 && !p.ohi; i++) {
      if (i % 14 === 0) {
        const l = p.laiturit.findIndex((x) => x.rekka && x.rekka.lahteeS == null && x.rekka.kuormakirja.elementit.some((t) => p.varasto.some((e) => e.tunnus === t) && !P.kuormatilanElementit(x.tila).some((e) => e.tunnus === t)));
        const musta = p.jono.find((r) => r.musta);
        if (musta && p.jono.length > 2) P.poistaRekka(p, musta.rekkari);
        else if (l >= 0) {
          const k = p.laiturit[l].rekka.kuormakirja, on = P.kuormatilanElementit(p.laiturit[l].tila).map((e) => e.tunnus);
          const t = k.elementit.find((x) => !on.includes(x));
          if (p.koukku) { const r = P.laskeKoukusta(p, 'rekka', k.sijainnit[p.koukku.tunnus] || '1', l); if (!r.ok) P.palautaKoukusta(p); }
          else if (p.varasto.some((e) => e.tunnus === t)) T.nostaElementti(t); else if (!p.tilatut.length) P.tilaaUusi(p);
        } else if (!p.tilatut.length) P.tilaaUusi(p);
      }
      T.askel(0.05, false);
      jonoMax = Math.max(jonoMax, T.nakyma.tehtavia);
    }
    return { jonoMax, aika: Math.round(p.aikaS), kuormia: p.valmiitKuormia, pisteet: p.pisteet };
  });
  console.log(`koeajo ${tehdas}: ${tulos.kuormia} kuormaa, ${tulos.aika} s, ${tulos.pisteet} p, nosturin työjono enintään ${tulos.jonoMax}`);
  vaadi(tulos.kuormia >= 5, `koeajo ${tehdas}: vain ${tulos.kuormia} kuormaa`);
  vaadi(tulos.jonoMax < 9, `koeajo ${tehdas}: nosturi jäi jumiin`);
  await sivu.close();
}

// Äänet: jokainen tehoste ja musiikki lasketaan ja mitataan. Ei saa olla hiljainen eikä leikkautua.
async function aanet() {
  const sivu = await avaa(664);
  const tulos = await sivu.evaluate(async () => {
    const r = [];
    for (const n of ['musiikki', ...window.Aani.tehosteet]) {
      const b = await window.Aani.koelasku(n, n === 'musiikki' ? 12 : 3); let h = 0, s = 0;
      for (let k = 0; k < 2; k++) for (const x of b.getChannelData(k)) { h = Math.max(h, Math.abs(x)); s += x * x; }
      r.push([n, h, Math.sqrt(s / b.length / 2)]);
    }
    return r;
  });
  for (const [n, h, rms] of tulos) { if (process.env.AANET) console.log(n.padEnd(12), 'huippu', h.toFixed(2), 'rms', rms.toFixed(3)); if (!['lahto', 'loppu'].includes(n)) vaadi(h > 0.02, `ääni ${n} on hiljainen`); vaadi(h <= 1, `ääni ${n} leikkautuu (${h.toFixed(2)})`); }
  await sivu.close();
}

const alku = await avaa(844); await aja(alku, 6); await mittaa(alku); await kuva(alku, 'v2-alku.png'); await alku.close();
const tulokset = await Promise.allSettled([pelaa('seina', 844), pelaa('laatta', 664), koeajo('seina'), koeajo('laatta'), aanet()]);
for (const t of tulokset) if (t.status === 'rejected') virheet.push(String(t.reason));
await selain.close(); palvelin.close();
console.log(`konsolivirheitä ${virheet.length}`);
for (const v of virheet) console.log('  ' + v);
console.log(`scrollWidth ${leveysMax}`);
process.exit(virheet.length === 0 && leveysMax <= 390 ? 0 : 1);
