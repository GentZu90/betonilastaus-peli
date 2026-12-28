// Selaintarkistus: avaa pelin puhelinkoossa, pelaa muutaman siirron ja tarkistaa konsolin ja leveyden.
// Aja: node testit/selain-tarkistus.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const juuri = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const osoite = 'file://' + path.join(juuri, 'index.html');
const kuvaKansio = process.env.KUVAT || '';

const selain = await chromium.launch();
const sivu = await selain.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const virheet = [];
sivu.on('console', (v) => { if (v.type() === 'error') virheet.push(v.text()); });
sivu.on('pageerror', (v) => virheet.push(String(v)));

let leveysMax = 0;
const mittaa = async () => {
  leveysMax = Math.max(leveysMax, await sivu.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth, ...[...document.querySelectorAll('#sovellus > *')].map((e) => Math.ceil(e.getBoundingClientRect().right)))));
};
const kuva = async (nimi) => { if (kuvaKansio) await sivu.screenshot({ path: path.join(kuvaKansio, nimi), fullPage: true }); };

await sivu.goto(osoite);
await mittaa();
if (!/ei ole Parma Consoliksen virallinen.*@Eetu Lahtinen/.test(await sivu.locator('.vastuu').innerText())) virheet.push('alku: vastuuvapaus puuttuu');
await kuva('alku.png');

for (const tehdas of ['seina', 'laatta']) {
  await sivu.goto(osoite);
  // Häiriöt pois, jotta lastaus on toistettava.
  await sivu.evaluate(() => { for (const k of ['puuttuvaTodennakoisyys', 'rikkoutumisTodennakoisyys', 'kiireTodennakoisyys', 'mustaTodennakoisyys']) window.Peli.SAANNOT.realistinen[k] = 0; });
  await sivu.click(`[data-toiminto="aloita"][data-tehdas="${tehdas}"]`);
  if (!(await sivu.evaluate(() => window.Musiikki.soiko()))) virheet.push(`${tehdas}: musiikki ei käynnistynyt`);
  await sivu.evaluate(() => { window.Musiikki.mutina(); window.Musiikki.tootti(); });
  await sivu.click('[data-toiminto="laiturit"][data-lkm="2"]');
  if ((await sivu.locator('section.laituri').count()) !== 2) virheet.push(`${tehdas}: toinen laituri ei näy`);
  await sivu.click('[data-toiminto="musiikki"]');
  if (await sivu.evaluate(() => window.Musiikki.soiko())) virheet.push(`${tehdas}: musiikki ei sammunut`);
  // Lastaa kuormakirjan ensimmäinen elementti oikeaan kohteeseen.
  const tunnus = await sivu.evaluate(() => document.querySelector('.kk-elementit span').dataset.kk);
  await sivu.click(`[data-toiminto="nosta"][data-tunnus="${tunnus}"]`);
  await sivu.click(tehdas === 'seina' ? '.laituri [data-kohde="2"]' : '.laituri [data-kohde="vasen"]');
  await sivu.click('[data-toiminto="hae-alusta"]');
  await sivu.click('[data-toiminto="valitse-alusta"]');
  await sivu.waitForTimeout(1200);
  await mittaa();
  const kyydissa = await sivu.evaluate(() => document.querySelectorAll('.kk-elementit span.kyydissa').length);
  if (kyydissa < 1) virheet.push(`${tehdas}: elementti ei noussut kyytiin`);
  const nimi = await sivu.evaluate(() => document.querySelector('.laituri .yritysteksti')?.textContent);
  if (nimi !== 'PARMA CONSOLIS') virheet.push(`${tehdas}: rekan kyljessä ei lue PARMA CONSOLIS`);
  await kuva(`${tehdas}.png`);
}

// Realistinen taso: häiriönapit, loppuraportti ja pisteiden tallennus.
{
  await sivu.clock.install();
  await sivu.goto(osoite);
  await sivu.click('[data-toiminto="aloita"][data-tehdas="seina"]');
  await sivu.click('[data-toiminto="musiikki"]');
  await sivu.click('[data-toiminto="tilaa-uusi"]');
  await sivu.click('[data-toiminto="poisto-valinta"]');
  if ((await sivu.locator('[data-toiminto="poista-rekka"]').count()) < 1) virheet.push('realistinen: poistolista on tyhjä');
  await sivu.click('[data-toiminto="peru-poisto"]');
  await mittaa();
  await kuva('realistinen.png');
  await sivu.clock.runFor(400000);
  if ((await sivu.locator('.loppu').count()) !== 1) virheet.push('realistinen: peli ei päättynyt');
  if ((await sivu.locator('.raportti tr').count()) < 5) virheet.push('realistinen: raportti puuttuu');
  await sivu.fill('#nimimerkki', 'Testaaja');
  await sivu.click('[data-toiminto="tallenna-pisteet"]');
  const tallessa = await sivu.evaluate(() => JSON.parse(localStorage.getItem('betonilastaus-pisteet') || '[]'));
  if (!tallessa.some((t) => t.nimi === 'Testaaja')) virheet.push('realistinen: pisteet eivät tallentuneet');
  await mittaa();
  await kuva('loppu.png');
}

await selain.close();
console.log(`konsolivirheitä ${virheet.length}`);
for (const v of virheet) console.log('  ' + v);
console.log(`scrollWidth ${leveysMax}`);
process.exit(virheet.length === 0 && leveysMax <= 390 ? 0 : 1);
