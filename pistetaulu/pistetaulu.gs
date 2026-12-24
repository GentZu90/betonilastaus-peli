/**
 * Betonilastaus 2.0: yhteinen pistetaulu Google-taulukossa.
 * Liitä tämä taulukon kohtaan Laajennukset > Apps Script ja julkaise verkkosovelluksena
 * (Suorita käyttäjänä: Minä, Käyttöoikeus: Kaikki). Ohje: pistetaulu/asennus.md.
 * Lupa rajataan vain tähän taulukkoon:
 * @OnlyCurrentDoc
 */
var OTSIKOT = ['Aika', 'Nimimerkki', 'Pisteet', 'Tehdas', 'Kuormia', 'Peliaika s', 'Tunniste'];
var TEHTAAT = ['Seinätehdas', 'Ontelotehdas', 'Nurmijärvi', 'Hyrylä'];
var NAYTETAAN = 10;
// Pelin sääntöjen ylärajat (CLAUDE.md, Pelin säännöt): kiiretoimitus 300 p + odotusbonus 60 p,
// ja rekka enintään 40 s välein, jokaisen mukana korkeintaan yksi kiiretoimitus.
var KUORMAN_PISTEET_MAX = 360;
var SAAPUMISVALI_MIN_S = 40;

function doGet() { return vastaus({ ok: true, parhaat: parhaat(taulukko()) }); }

function doPost(pyynto) {
  var tulos;
  try { tulos = tarkista(JSON.parse(pyynto.postData.contents)); } catch (virhe) { tulos = null; }
  if (!tulos) return vastaus({ ok: false });
  var lukko = LockService.getScriptLock();
  if (!lukko.tryLock(10000)) return vastaus({ ok: false });
  try {
    var sivu = taulukko();
    // Sama peli tallentuu vain kerran, vaikka puhelin lähettäisi sen uudelleen.
    var tallessa = rivit(sivu).some(function (r) { return String(r[6]) === tulos.id; });
    if (!tallessa) {
      var alue = sivu.getRange(sivu.getLastRow() + 1, 1, 1, OTSIKOT.length);
      alue.setNumberFormats([['yyyy-mm-dd hh:mm', '@', '0', '@', '0', '0', '@']]);
      alue.setValues([[new Date(), tulos.nimi, tulos.pisteet, tulos.tehdas, tulos.kuormia, tulos.aikaS, tulos.id]]);
      SpreadsheetApp.flush();
    }
    return vastaus({ ok: true, parhaat: parhaat(sivu) });
  } finally { lukko.releaseLock(); }
}

// Palauttaa siistityn tuloksen tai null, jos tulos ei ole pelissä mahdollinen.
function tarkista(x) {
  if (!x) return null;
  // Alun merkit = + - @ poistetaan, jotta nimi ei muutu taulukossa kaavaksi.
  var nimi = String(x.nimi || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/^[\s=+\-@']+/, '').trim().slice(0, 20);
  var kokonais = function (n) { return typeof n === 'number' && isFinite(n) && Math.floor(n) === n && Math.abs(n) < 1e6; };
  if (!nimi || TEHTAAT.indexOf(x.tehdas) < 0 || !/^[\w-]{8,40}$/.test(String(x.id))) return null;
  if (!kokonais(x.pisteet) || !kokonais(x.kuormia) || !kokonais(x.aikaS) || x.kuormia < 0 || x.aikaS < 0) return null;
  if (x.pisteet > x.kuormia * KUORMAN_PISTEET_MAX) return null;
  if (x.kuormia > 2 * (Math.floor(x.aikaS / SAAPUMISVALI_MIN_S) + 1)) return null;
  return { nimi: nimi, pisteet: x.pisteet, tehdas: x.tehdas, kuormia: x.kuormia, aikaS: x.aikaS, id: String(x.id) };
}

function taulukko() {
  var kirja = SpreadsheetApp.getActiveSpreadsheet();
  var sivu = kirja.getSheetByName('Pisteet') || kirja.insertSheet('Pisteet');
  if (sivu.getLastRow() === 0) { sivu.appendRow(OTSIKOT); sivu.setFrozenRows(1); }
  return sivu;
}

function rivit(sivu) {
  var n = sivu.getLastRow() - 1;
  return n > 0 ? sivu.getRange(2, 1, n, OTSIKOT.length).getValues() : [];
}

function parhaat(sivu) {
  return rivit(sivu)
    .filter(function (r) { return r[1] !== '' && typeof r[2] === 'number'; })
    .sort(function (a, b) { return b[2] - a[2]; })
    .slice(0, NAYTETAAN)
    .map(function (r) { return { nimi: String(r[1]), pisteet: r[2], tehdas: String(r[3]) }; });
}

function vastaus(tieto) {
  return ContentService.createTextOutput(JSON.stringify(tieto)).setMimeType(ContentService.MimeType.JSON);
}
