// Betonilastaus 2.0: pienet apurit, joita useampi käyttöliittymän tiedosto tarvitsee. Ei pelin tilaa.
(function () {
  'use strict';
  const { desimaali } = window.Kieli;

  const tonnit = (kg) => desimaali(kg / 1000);
  const kello = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  const MERKIT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  // Tekee tekstistä turvallisen HTML:n sisään. Käytä aina, kun teksti tulee pelaajalta tai pelin tilasta.
  const esc = (x) => String(x).replace(/[&<>"']/g, (merkki) => MERKIT[merkki]);

  // Napin tai ilmoituksen sisältö: lihavoitu otsikko ja sen alla selite.
  const otsikkoJaSelite = (otsikko, selite) => `<b>${otsikko}</b><span>${selite}</span>`;

  // Aina suomeksi, koska nimi tallentuu pistetauluun. Näytettäessä se käännetään peliTeksti-funktiolla.
  function tehtaanNimi(peli) {
    const seina = peli.tehdas === 'seina';
    if (peli.hyryla) return seina ? 'Nurmijärvi' : 'Hyrylä';
    return seina ? 'Seinätehdas' : 'Ontelotehdas';
  }

  window.Apurit = { tonnit, kello, esc, otsikkoJaSelite, tehtaanNimi };
})();
