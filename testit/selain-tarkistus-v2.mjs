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
const TAULU = 'https://script.google.com/macros/s/testi/exec';
const virheet = [];
let leveysMax = 0;

async function avaa(korkeus, kieli = 'fi') {
  const sivu = await selain.newPage({ viewport: { width: 390, height: korkeus }, hasTouch: true });
  sivu.on('console', (v) => { if (v.type() === 'error') virheet.push(v.text()); });
  sivu.on('pageerror', (v) => virheet.push(String(v.stack || v)));
  // Jäljitelty Google-pistetaulu: ensimmäinen lähetys epäonnistuu, toinen onnistuu.
  let lahetyksia = 0; const lista = [{ nimi: 'Toinen <b>pelaaja</b>', pisteet: 900, tehdas: 'Ontelotehdas' }];
  await sivu.route(TAULU, (r) => {
    if (r.request().method() === 'POST') { if (++lahetyksia === 1) { r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":false}' }); return; } const x = JSON.parse(r.request().postData()); lista.push({ nimi: x.nimi, pisteet: x.pisteet, tehdas: x.tehdas }); }
    r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, parhaat: lista }) });
  });
  // Kello etenee vain käskystä, jotta tarkistus on nopea ja toistettava.
  await sivu.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await sivu.goto(osoite);
  await sivu.waitForFunction(() => window.Testi); await sivu.evaluate((o) => { window.Pistetaulu.osoite = o; }, TAULU);
  if (kieli !== 'fi') await sivu.click(`[data-kieli="${kieli}"]`);
  return sivu;
}
const aja = (sivu, s) => sivu.evaluate((s_) => { for (let i = 0; i < s_ * 20; i++) window.Testi.askel(0.05, false); }, s);
const mittaa = async (sivu) => { leveysMax = Math.max(leveysMax, await sivu.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth))); };
const kuva = async (sivu, nimi) => { if (process.env.KUVAT) { await sivu.evaluate(() => window.Testi.askel(0.016, true)); await sivu.screenshot({ path: path.join(process.env.KUVAT, nimi), timeout: 60000 }); } };
const vaadi = (ehto, teksti) => { if (!ehto) virheet.push(teksti); };

// Englanninkielisessä pelissä ei saa näkyä suomea, eikä teksti saa valua kehyksensä yli kummallakaan kielellä.
const SUOMEA = /[äöåÄÖ]|\b(rekka|rekkaa|kuorma|laituri|alusta|jono|seuraava|elementti|tilaa|peru|poista|koukku|koukussa|palauta|virhe|valmis|paikka|pino|vasen|oikea|kpl|yht|kiire|musta|saapuu|uusi|tallenna|pisteet|p)\b/i;
async function tarkistaKieli(sivu, nimi, kieli) {
  const { suomea, leikkaantuu } = await sivu.evaluate((lahde) => {
    const muoto = new RegExp(lahde, 'i'), suomea = new Set(), leikkaantuu = new Set(), nakyy = (e) => e.getClientRects().length > 0;
    const kaikki = [...document.querySelectorAll('#nayttamo *')].filter((e) => nakyy(e) || e.closest('details'));
    for (const e of kaikki) {
      const omat = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data.trim()).filter(Boolean);
      for (const x of [...omat, e.getAttribute('aria-label') || '', e.title || '']) if (!e.closest('.kieli') && muoto.test(x.replace(/Nurmijärvi|Hyrylä/g, ''))) suomea.add(x);
    }
    for (const e of document.querySelectorAll('#koukku em, #napit b, #napit span, .kirja h2, .kirja li, .kirja p, #tehdas span, #paikat span, .tehtaat b, .tehtaat span, .otsikko h1')) {
      const v = document.createRange(); v.selectNodeContents(e); const r = v.getBoundingClientRect(), kehys = (e.closest('button, .kirja, #koukku, #tehdas') || document.body).getBoundingClientRect();
      if (nakyy(e) && (r.right > kehys.right + 1 || r.left < kehys.left - 1)) leikkaantuu.add(e.textContent.trim());
    }
    return { suomea: [...suomea], leikkaantuu: [...leikkaantuu] };
  }, SUOMEA.source);
  if (await sivu.locator('#alku').isVisible()) vaadi(await sivu.evaluate(() => /Parma Consoli[^]*@Eetu Lahtinen/.test(document.querySelector('.vastuu').innerText) && document.querySelectorAll('.ohje li').length === 11 && !/undefined|NaN/.test(document.querySelector('.ohje').textContent)), `${nimi}: vastuuvapaus tai ohje puuttuu`);
  if (kieli === 'en') vaadi(!suomea.length, `${nimi}: suomea englanninkielisessä pelissä: ${suomea.join(' | ')}`);
  vaadi(!leikkaantuu.length, `${nimi}: teksti ei mahdu: ${leikkaantuu.join(' | ')}`);
}

// Napauttaa elementtiä varastosta oikealla kosketuksella; pyyhkäisee ensin näkyviin.
async function napauta(sivu, tunnus) {
  const p = await sivu.evaluate((x) => { const T = window.Testi; T.nakyma.vieritykseen(x); T.askel(0.016, false); const r = T.nakyma.elementinRuutu(x); return r && { x: ((r.x0 + r.x1) / 2) * T.mitat.leveys, y: (r.y0 + (r.y1 - r.y0) * 0.3) * T.mitat.korkeus }; }, tunnus);
  if (!p) { virheet.push(`${tunnus} ei ole varastossa`); return; }
  await sivu.touchscreen.tap(p.x, p.y);
}

async function pelaa(tehdas, korkeus, kieli) {
  const sivu = await avaa(korkeus, kieli), nimi = `${tehdas} ${korkeus} ${kieli}`, tarkista = () => tarkistaKieli(sivu, nimi, kieli);
  await tarkista();
  // Häiriöt pois, jotta kulku on toistettava; koeajo pelaa ne mukana.
  await sivu.evaluate(() => { for (const k of ['puuttuvaTodennakoisyys', 'rikkoutumisTodennakoisyys', 'kiireTodennakoisyys', 'mustaTodennakoisyys']) window.Peli.SAANNOT.realistinen[k] = 0; });
  await sivu.click(`[data-tehdas="${tehdas}"][data-hyryla="0"]`);
  vaadi(await sivu.evaluate(() => window.Aani.soiko()), `${nimi}: musiikki ei käynnistynyt`);
  await aja(sivu, 3); await tarkista();

  // 1. Koko rekka täyteen kosketuksilla lastausohjeen mukaan.
  const kirja = await sivu.evaluate(() => { const r = window.Testi.peli.laituri; return { ...r.kuormakirja }; });
  for (const tunnus of kirja.elementit) {
    vaadi((await sivu.locator('.kirja li.seuraava').getAttribute('data-kk')) === tunnus, `${nimi}: kuormakirja ei korosta seuraavaa elementtiä ${tunnus}`);
    await napauta(sivu, tunnus);
    vaadi((await sivu.evaluate(() => window.Testi.peli.koukku?.tunnus)) === tunnus, `${nimi}: napautus ei nostanut elementtiä ${tunnus}`);
    await sivu.click(`#lavat [data-alue="rekka"][data-kohde="${kirja.sijainnit[tunnus]}"]`);
    if (tunnus === kirja.elementit[1]) { await aja(sivu, 1.2); await tarkista(); await kuva(sivu, `v2-${tehdas}-${korkeus}.png`); }
  }
  vaadi((await sivu.evaluate(() => window.Testi.peli.valmiitKuormia)) === 1, `${nimi}: kuorma ei valmistunut`);
  await aja(sivu, 10);
  vaadi(await sivu.evaluate((n) => window.Testi.nakyma.rekanPaikka(n) === null, kirja.numero), `${nimi}: valmis rekka jäi pihalle`);

  // 2. Alusta vetomestarilla ja siirto rekkaan.
  await sivu.click('[data-toiminto="hae-alusta"]');
  await tarkista(); await sivu.click('[data-toiminto="valitse-alusta"]');
  await aja(sivu, 2); await tarkista();
  const alusta = await sivu.evaluate(() => ({ ...window.Testi.peli.alusta.kuormakirja }));
  for (const tunnus of alusta.elementit) { await napauta(sivu, tunnus); await sivu.click(`#lavat [data-alue="alusta"][data-kohde="${alusta.sijainnit[tunnus]}"]`); await aja(sivu, 1); }
  await kuva(sivu, `v2-${tehdas}-${korkeus}-alusta.png`);
  await sivu.click('[data-toiminto="vie-alusta"]'); await tarkista();
  await aja(sivu, 120);
  vaadi(await sivu.evaluate(() => window.Testi.peli.valmiitKuormia >= 2 && window.Testi.peli.valmiskuormat.length === 0), `${nimi}: alusta ei siirtynyt rekkaan`);
  vaadi(await sivu.evaluate(() => window.Testi.nakyma.tehtavia === 0 && window.Testi.nakyma.alustoja === 0), `${nimi}: nosturi tai alusta jäi jumiin`);
  // Nopea nosto ja palautus: elementin pitää jäädä napautettavaksi.
  vaadi(await sivu.evaluate(() => { const T = window.Testi, P = window.Peli, t = T.peli.varasto.find((e) => T.nakyma.elementinRuutu(e.tunnus)).tunnus; T.nostaElementti(t); P.palautaKoukusta(T.peli); T.nakyma.sovita(); for (let i = 0; i < 60; i++) T.askel(0.05, false); return !!T.nakyma.elementinRuutu(t); }), `${nimi}: nopeasti palautettu elementti katosi pihalta`);

  // 3. Väärä paikka maksaa pisteitä ja elementti jää koukkuun.
  const r2 = await sivu.evaluate(() => { const p = window.Testi.peli, r = p.laituri; return r && { t: r.kuormakirja.elementit[0], k: r.kuormakirja.sijainnit[r.kuormakirja.elementit[0]], p: p.pisteet }; });
  if (r2) {
    await napauta(sivu, r2.t);
    await sivu.click(`#lavat [data-alue="rekka"][data-kohde="${{ 2: '3', vasen: 'oikea' }[r2.k]}"]`);
    await tarkista();
    vaadi(await sivu.evaluate((p) => window.Testi.peli.pisteet === p - 10 && !!window.Testi.peli.koukku, r2.p), `${nimi}: väärä paikka ei maksanut 10 pistettä`);
    await sivu.click('[data-toiminto="palauta"]');
  } else virheet.push(`${nimi}: rekkaa ei tullut laiturille`);

  // 4. Kaksi lastauspaikkaa, punainen ja sininen nappi, äänet.
  await sivu.click('[data-toiminto="laiturit"][data-lkm="2"]');
  await sivu.click('[data-toiminto="tilaa-uusi"]');
  await sivu.click('[data-toiminto="poisto-valinta"]');
  await tarkista(); await mittaa(sivu); await kuva(sivu, `v2-${tehdas}-${korkeus}-poisto.png`);
  await sivu.click('[data-toiminto="poista-rekka"]');
  vaadi((await sivu.evaluate(() => window.Testi.peli.poistoja)) === 1, `${nimi}: rekan poisto ei toiminut`);
  await sivu.click('#aani'); await sivu.click('#aani');
  vaadi(!(await sivu.evaluate(() => window.Aani.soiko())), `${nimi}: äänet eivät sammuneet`);
  await sivu.click('#aani');

  // Koukussa olevan elementin rekka poistetaan: koukun ja kuvan pitää tyhjentyä. Sama valmiille alustalle.
  await sivu.click('[data-toiminto="laiturit"][data-lkm="1"]').catch(() => {});
  const haamu = await sivu.evaluate(() => {
    const T = window.Testi, P = window.Peli, p = T.peli, aja = (s) => { for (let i = 0; i < s * 20; i++) T.askel(0.05, false); };
    for (let i = 0; i < 70 && !p.laituri; i++) aja(1); aja(4);
    const r = p.laituri; if (!r) return 'ei rekkaa';
    const t = r.kuormakirja.elementit.find((x) => p.varasto.some((e) => e.tunnus === x) && !P.kuormatilanElementit(p.kuormatila).some((e) => e.tunnus === x));
    T.nostaElementti(t); aja(2); P.poistaRekka(p, r.rekkari); aja(2);
    if (p.koukku || T.nakyma.nosturi.kuormassa || T.nakyma.elementinRuutu(t)) return `elementti jäi koukkuun (peli ${p.koukku?.tunnus}, kuva ${T.nakyma.nosturi.kuormassa}, piha ${!!T.nakyma.elementinRuutu(t)}, tilaus ${t})`;
    const u = p.tulevat[0], k = u.kuormakirja; P.haeAlusta(p, k.numero); aja(2);
    for (const x of k.elementit) { T.nostaElementti(x); P.laskeKoukusta(p, 'alusta', k.sijainnit[x]); aja(1); }
    if (!P.vieAlustaValmiskuormiin(p).ok) return 'alusta ei valmistunut';
    aja(3); p.jono.push(p.tulevat.shift()); u.saapuiS = p.aikaS;
    P.poistaRekka(p, u.rekkari); T.nakyma.sovita(); aja(3);
    return p.valmiskuormat.length || T.nakyma.alustoja ? 'valmis alusta jäi pihalle' : '';
  });
  vaadi(!haamu, `${nimi}: rekan poisto: ${haamu}`);

  // 5. Peli loppuun ja pisteiden tallennus.
  await aja(sivu, 330); await sivu.waitForSelector('#nimimerkki', { timeout: 15000 }); await tarkista();
  await mittaa(sivu); await sivu.fill('#nimimerkki', 'Testaaja'); await sivu.click('[data-toiminto="tallenna-pisteet"]');
  vaadi(await sivu.evaluate(() => JSON.parse(localStorage.getItem('betonilastaus-pisteet') || '[]').some((x) => x.nimi === 'Testaaja')), `${nimi}: pisteet eivät tallentuneet`);
  await sivu.click('[data-toiminto="laheta-pisteet"]'); await sivu.waitForSelector('.lahetysvirhe'); await tarkista();
  await kuva(sivu, `v2-${tehdas}-${korkeus}-lahetysvirhe.png`);
  await sivu.click('[data-toiminto="laheta-pisteet"]'); await sivu.waitForSelector('#lahetys .tallessa');
  vaadi(await sivu.evaluate(() => { const t = document.querySelector('#yhteinen-taulu'); return /Testaaja/.test(t.textContent) && !t.querySelector('b b'); }), `${nimi}: tulos ei näy yhteisessä pistetaulussa`);
  await sivu.evaluate(() => document.querySelector('#lahetys').scrollIntoView());
  await tarkista(); await kuva(sivu, `v2-${tehdas}-${korkeus}-loppu.png`);
  await sivu.click('[data-toiminto="uudestaan"]'); await aja(sivu, 1);
  vaadi(await sivu.evaluate(() => !window.Testi.peli.ohi && window.Testi.peli.aikaS < 3), `${nimi}: uusi vuoro ei alkanut`);
  // 6. Kielivalinta säilyy, kun sivu avataan uudelleen, ja pistetaulu tallentaa tehtaan aina suomeksi.
  vaadi(await sivu.evaluate(() => /tehdas$/.test(JSON.parse(localStorage.getItem('betonilastaus-pisteet'))[0].tehdas)), `${nimi}: tehdas ei tallentunut suomeksi`);
  await sivu.reload(); await sivu.waitForFunction(() => window.Testi);
  vaadi(await sivu.evaluate((k) => document.documentElement.lang === k && document.querySelector('.kieli [aria-pressed="true"]').dataset.kieli === k, kieli), `${nimi}: kielivalinta ei säilynyt`);
  await sivu.close();
}

// Ruudun kertomat asiat: ilmoitukset, kiroilukupla, raportin luvut ja tulosten järjestys.
async function ruudunViestit(kieli) {
  const sivu = await avaa(844, kieli), nimi = `viestit ${kieli}`, fi = kieli === 'fi';
  const todennakoisyydet = (t) => sivu.evaluate((t_) => Object.assign(window.Peli.SAANNOT.realistinen, t_), t);
  const vaadiIlmoitus = async (laji, osat) => {
    const teksti = (await sivu.locator(`.ilmoitus.${laji}`).allInnerTexts()).join(' ');
    for (const osa of osat) vaadi(teksti.toLowerCase().includes(osa.toLowerCase()), `${nimi}: ilmoituksesta ${laji} puuttuu "${osa}"`);
  };
  await sivu.evaluate(() => localStorage.setItem('betonilastaus-pisteet', JSON.stringify([
    { nimi: 'Huonoin', pisteet: -9999, tehdas: 'Seinätehdas' }, { nimi: 'Paras', pisteet: 9999, tehdas: 'Seinätehdas' },
  ])));
  await todennakoisyydet({ puuttuvaTodennakoisyys: 0, rikkoutumisTodennakoisyys: 0, kiireTodennakoisyys: 0, mustaTodennakoisyys: 0 });
  await sivu.click('[data-tehdas="seina"][data-hyryla="0"]');
  await aja(sivu, 3);

  // Kaksi virhettä samalla elementillä: ensimmäisen elementin oikea paikka on 2.
  const [eka, toka] = await sivu.evaluate(() => window.Testi.peli.laituri.kuormakirja.elementit);
  await napauta(sivu, eka);
  for (const paikka of ['3', '4']) await sivu.click(`#lavat [data-alue="rekka"][data-kohde="${paikka}"]`);
  await sivu.click('[data-toiminto="palauta"]');
  await aja(sivu, 3);

  await todennakoisyydet({ rikkoutumisTodennakoisyys: 1 });
  await napauta(sivu, toka);
  await vaadiIlmoitus('rikki', [fi ? 'Elementti rikkoutui' : 'Element broken', toka]);

  // Rekan väri arvotaan jo ennen saapumista, joten seuraava rekka vaihdetaan mustaksi suoraan.
  await todennakoisyydet({ kiireTodennakoisyys: 1 });
  await sivu.evaluate(() => { const T = window.Testi; T.peli.tulevat[0].musta = true; while (!T.peli.jono.length) T.askel(0.05, false); });
  await todennakoisyydet({ kiireTodennakoisyys: 0 });
  const jonossa = await sivu.evaluate(() => ({ musta: window.Testi.peli.jono.find((r) => r.musta).rekkari, kiire: window.Testi.peli.jono.find((r) => r.kiire).rekkari }));
  await vaadiIlmoitus('musta', [fi ? 'Musta rekka' : 'Black truck', jonossa.musta]);
  await vaadiIlmoitus('kiire', [fi ? 'Kiiretoimitus!' : 'Rush delivery!', jonossa.kiire]);

  // Kiroilukupla näkyy vasta, kun kiroiluraja ylittyy. Kiirerekan odotus alkaa saapumisesta.
  const kuplia = () => sivu.locator('.kupla:visible').count();
  const odota = (s) => sivu.evaluate((s_) => { const T = window.Testi, r = T.peli.jono.find((x) => x.kiire); while (r && window.Peli.odotusS(T.peli, r) < s_) T.askel(0.05, false); }, s);
  await sivu.evaluate(() => { const p = window.Testi.peli; p.laituri.saapuiS = p.aikaS; });
  await odota(50); vaadi((await kuplia()) === 0, `${nimi}: kuski kiroilee liian aikaisin`);
  await odota(65); vaadi((await kuplia()) > 0, `${nimi}: kiroilukupla ei näy`);

  await aja(sivu, 330); await sivu.waitForSelector('#nimimerkki', { timeout: 15000 });
  const luvut = await sivu.locator('#arkki dl dd').allInnerTexts();
  vaadi(luvut.join() === '0,2,1,0,1,1,0', `${nimi}: raportin luvut ovat ${luvut}, pitäisi olla 0,2,1,0,1,1,0`);
  await sivu.fill('#nimimerkki', 'Testaaja'); await sivu.click('[data-toiminto="tallenna-pisteet"]');
  const nimet = await sivu.locator('#arkki .taulu').last().locator('b').allInnerTexts();
  vaadi(nimet.join() === 'Paras,Testaaja,Huonoin', `${nimi}: parhaat tulokset ovat järjestyksessä ${nimet}`);
  await sivu.close();
}

// Pitkä koeajo: botti pelaa kaikilla häiriöillä, eikä kuva saa jäädä jälkeen pelin tilasta.
async function koeajo(tehdas, kieli) {
  const sivu = await avaa(844, kieli);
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
    const kaantamatta = p.loki.map((r) => r.teksti).filter((x) => window.Kieli.kaanna(x) === null);
    return { kaantamatta, jonoMax, aika: Math.round(p.aikaS), kuormia: p.valmiitKuormia, pisteet: p.pisteet };
  });
  console.log(`koeajo ${tehdas}: ${tulos.kuormia} kuormaa, ${tulos.aika} s, ${tulos.pisteet} p, nosturin työjono enintään ${tulos.jonoMax}`);
  vaadi(tulos.kuormia >= 5, `koeajo ${tehdas}: vain ${tulos.kuormia} kuormaa`);
  vaadi(!tulos.kaantamatta.length, `koeajo ${tehdas}: kääntämättä ${tulos.kaantamatta[0]}`);
  await tarkistaKieli(sivu, `koeajo ${tehdas}`, kieli);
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

const alku = await avaa(844); await aja(alku, 6); await mittaa(alku); await tarkistaKieli(alku, 'alku', 'fi'); await kuva(alku, 'v2-alku.png');
await alku.click('[data-kieli="en"]'); await alku.click('#alku summary'); await aja(alku, 2); await tarkistaKieli(alku, 'alku', 'en'); await mittaa(alku); await kuva(alku, 'v2-alku-ohjeet-en.png'); await alku.evaluate(() => { document.querySelector('#alku').scrollTop = 1e6; }); await kuva(alku, 'v2-alku-ohjeet-en-loppu.png');
await alku.click('#alku summary'); await kuva(alku, 'v2-alku-en.png'); await alku.click('[data-kieli="fi"]'); await tarkistaKieli(alku, 'alku', 'fi');
vaadi(await alku.evaluate(() => /Betoni/.test(document.querySelector('h1').textContent)), 'alku: kieli ei vaihtunut takaisin suomeksi'); await alku.close();
const tulokset = await Promise.allSettled([pelaa('seina', 844, 'fi'), pelaa('laatta', 664, 'en'), pelaa('seina', 664, 'en'), koeajo('seina', 'en'), koeajo('laatta', 'fi'), ruudunViestit('fi'), ruudunViestit('en'), aanet()]);
for (const t of tulokset) if (t.status === 'rejected') virheet.push(String(t.reason));
await selain.close(); palvelin.close();
console.log(`konsolivirheitä ${virheet.length}`);
for (const v of virheet) console.log('  ' + v);
console.log(`scrollWidth ${leveysMax}`);
process.exit(virheet.length === 0 && leveysMax <= 390 ? 0 : 1);
