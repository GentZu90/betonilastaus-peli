// Betonilastaus 2.0: vuororaportin ja pistetaulujen HTML. Tallennus ja lähetys ovat tiedostossa ohjaus.js.
(function () {
  'use strict';
  const S = window.Peli.SAANNOT;
  const { T, peliTeksti } = window.Kieli;
  const { kello, esc, tehtaanNimi } = window.Apurit;
  const NAYTETAAN = 10;

  function taulu(tulokset) {
    if (!Array.isArray(tulokset) || !tulokset.length) return `<p>${T('Ei vielä tuloksia.', 'No scores yet.')}</p>`;
    const rivi = ({ nimi, tehdas, pisteet }) => {
      const tehtaalla = esc(peliTeksti(String(tehdas)));
      return `<li><b>${esc(nimi)}</b><span>${tehtaalla}</span><em>${Number(pisteet) || 0}</em></li>`;
    };
    return `<ol class="taulu">${tulokset.slice(0, NAYTETAAN).map(rivi).join('')}</ol>`;
  }

  // Yhteisen pistetaulun `lista` on taulukko, 'ladataan' tai 'virhe'.
  function yhteinenTaulu({ lista }) {
    if (lista === 'ladataan') return `<p>${T('Ladataan…', 'Loading…')}</p>`;
    if (lista === 'virhe') {
      return `<p>${T('Pistetaulu ei vastaa juuri nyt.', 'The leaderboard is not responding right now.')}</p>`;
    }
    return taulu(lista);
  }

  // `lahetys` on null, 'kesken', 'ok' tai 'virhe'.
  function lahetys({ lahetys: tila }) {
    if (!window.Pistetaulu.osoite) return '';
    if (tila === 'ok') {
      const valmis = T('Tulos on yhteisessä pistetaulussa.', 'Your score is on the shared leaderboard.');
      return `<p class="tallessa">${valmis}</p>`;
    }
    const kesken = tila === 'kesken';
    const virhe = T('Lähetys ei onnistunut. Yritä uudelleen.', 'Sending failed. Please try again.');
    const nappi = kesken
      ? T('Lähetetään…', 'Sending…')
      : T('Lähetä yhteiseen pistetauluun', 'Send to the shared leaderboard');
    const huomio = T(
      'Nimimerkki ja pisteet näkyvät kaikille pelaajille.',
      'Your nickname and score will be visible to all players.',
    );
    return `
      ${tila === 'virhe' ? `<p class="lahetysvirhe">${virhe}</p>` : ''}
      <button class="linkki" data-toiminto="laheta-pisteet" ${kesken ? 'disabled' : ''}>${nappi}</button>
      <p>${huomio}</p>`;
  }

  function yhteenveto(peli) {
    const kertoja = (laji) => peli.loki.filter((tapahtuma) => tapahtuma.laji === laji).length;
    const rivit = [
      [T('Valmiit kuormat', 'Loads completed'), peli.valmiitKuormia],
      [T('Virheet', 'Mistakes'), peli.virheita],
      [T('Rikkoutuneet elementit', 'Broken elements'), kertoja('rikki')],
      [T('Tilatut elementit', 'Ordered elements'), kertoja('tilaus')],
      [T('Kiiretoimitukset', 'Rush deliveries'), kertoja('kiire')],
      [T('Mustat rekat', 'Black trucks'), kertoja('musta')],
      [T('Poistetut rekat', 'Removed trucks'), kertoja('poisto')],
    ];
    return rivit.map(([nimi, arvo]) => `<div><dt>${nimi}</dt><dd>${arvo}</dd></div>`).join('');
  }

  function tapahtumat(peli) {
    const rivi = ({ aikaS, teksti }) => `<li><time>${kello(aikaS)}</time>${esc(peliTeksti(teksti))}</li>`;
    return `
      <details>
        <summary>${T('Varaston tapahtumat', 'Yard events')} (${peli.loki.length})</summary>
        <ol class="loki">${peli.loki.map(rivi).join('')}</ol>
      </details>`;
  }

  function tallennus({ tallennettu, viimeNimi, yhteinen }) {
    if (tallennettu) {
      const tallessa = T('Tallennettu tälle laitteelle nimellä', 'Saved on this device as');
      return `
        <p class="tallessa">${tallessa} ${esc(tallennettu)}.</p>
        <div id="lahetys">${lahetys(yhteinen)}</div>`;
    }
    const maareet = `id="nimimerkki" maxlength="20" autocomplete="nickname" value="${esc(viimeNimi)}"`;
    const kentta = [
      `<label for="nimimerkki">${T('Nimimerkki', 'Nickname')}</label><input ${maareet}>`,
      `<button data-toiminto="tallenna-pisteet">${T('Tallenna', 'Save')}</button>`,
    ].join('');
    return `<div class="nimi">${kentta}</div>`;
  }

  function yhteinenOsio(yhteinen) {
    if (!window.Pistetaulu.osoite) return '';
    return `
      <h3>${T('Yhteinen pistetaulu', 'Shared leaderboard')}</h3>
      <div id="yhteinen-taulu">${yhteinenTaulu(yhteinen)}</div>`;
  }

  // Koko vuororaportti. `tallennettu` on nimimerkki tai null, `omat` tämän laitteen tulokset.
  function html(peli, { tallennettu, viimeNimi, yhteinen, omat }) {
    const syy = T(
      `Jonossa odotti ${S.jonoMaksimi} rekkaa, joten portti meni kiinni.`,
      `There were ${S.jonoMaksimi} trucks in the queue, so the gate closed.`,
    );
    const lopuksi = [
      `<button data-toiminto="uudestaan">${T('Uusi vuoro', 'New shift')}</button>`,
      `<button data-toiminto="valikko">${T('Vaihda tehdas', 'Change plant')}</button>`,
    ].join('');
    return `
      <h2>${T('Vuororaportti', 'Shift report')}</h2>
      <p>${peliTeksti(tehtaanNimi(peli))}, ${kello(peli.aikaS)}. ${syy}</p>
      <div class="tulos">${peli.pisteet}<span>${T('pistettä', 'points')}</span></div>
      <dl>${yhteenveto(peli)}</dl>
      ${tapahtumat(peli)}
      ${tallennus({ tallennettu, viimeNimi, yhteinen })}
      ${yhteinenOsio(yhteinen)}
      <h3>${T('Tämän laitteen parhaat', 'Best on this device')}</h3>
      ${taulu(omat)}
      <div class="lopuksi">${lopuksi}</div>`;
  }

  window.Raportti = { html, lahetys, yhteinenTaulu };
})();
