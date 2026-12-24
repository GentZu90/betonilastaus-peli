// Betonilastaus 2.0: yhteinen pistetaulu. Pisteet menevät Google-taulukkoon skriptillä pistetaulu/pistetaulu.gs.
(function (juuri) {
  'use strict';
  const AIKARAJA_MS = 20000; // ARVAUS: Google-skriptin käynnistys voi kestää useita sekunteja.

  async function kutsu(asetukset) {
    const katkaisin = new AbortController(),
      ajastin = setTimeout(() => katkaisin.abort(), AIKARAJA_MS);
    try {
      const v = await fetch(Pistetaulu.osoite, { ...asetukset, signal: katkaisin.signal }),
        tieto = await v.json();
      if (!tieto.ok || !Array.isArray(tieto.parhaat)) throw new Error('pistetaulu ei hyväksynyt pyyntöä');
      return tieto.parhaat;
    } finally {
      clearTimeout(ajastin);
    }
  }

  const Pistetaulu = {
    osoite: '', // verkkosovelluksen osoite (…/exec); tyhjänä yhteinen pistetaulu ei näy pelissä
    hae: () => kutsu({}),
    // Pelkkä teksti ilman omia otsakkeita, koska Google-skripti ei vastaa selaimen esikyselyyn (CORS).
    laheta: (tulos) => kutsu({ method: 'POST', body: JSON.stringify(tulos) }),
  };
  juuri.Pistetaulu = Pistetaulu;
})(typeof globalThis !== 'undefined' ? globalThis : this);
