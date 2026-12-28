// Betonilastaus 2.0: kosketusohjaus, pelisilmukka ja sivun päivitys.
// Säännöt: ../peli.js, kuva: nakyma.js, äänet: aani.js, sivun HTML: sivut.js, ohje.js ja raportti.js.
(function () {
  'use strict';
  const P = window.Peli;
  const S = P.SAANNOT;
  const A = window.Aani;
  const K = window.Kieli;
  const { T, peliTeksti } = K;
  const { esc, otsikkoJaSelite, tehtaanNimi } = window.Apurit;
  const $ = (id) => document.getElementById(id);
  const nayttamo = $('nayttamo');
  const kangas = $('piha');
  const MUTINA_VALI_S = 20; // sama väli kuin 1.0:ssa (CLAUDE.md, Jono, pisteet ja häviö)
  const KIRJOJA_NAKYVISSA = 2;
  const SANOMAT = ['#!@%', '&%$#!', '@#*!'];

  let nakyma = null; // 3D-piha, null jos WebGL2 puuttuu
  let peli = null; // pelattava peli, null aloitusruudulla
  let viimeAsetukset = null; // tehdas uutta vuoroa varten
  let lokiI = 0; // montako pelin lokin riviä on jo näytetty
  let naytetytPisteet = 0; // pistelaskuri vierii kohti oikeaa arvoa
  let seuraavaTeksti = 0; // sekunteja tekstien seuraavaan päivitykseen

  let esittely = null; // aloitusruudun taustalla pyörivä peli
  let esittelyS = 0; // sekunteja esittelyn seuraavaan siirtoon

  let arkkiAuki = null; // auki olevan alareunan arkin nimi
  let tallennettu = null; // nimimerkki, jolla tulos on tallennettu
  let yhteinen = uusiYhteinen(); // yhteisen pistetaulun tila

  let edellinen = 0; // edellisen ruudun aikaleima
  let tarkkuus = 1; // piirtotarkkuuden kerroin
  let ruutuAjat = [];

  const saadut = new Map(); // kuorman numero -> siitä saadut pisteet
  const ankkurit = new Map(); // kuorman numero -> rekan kyltti ja kiroilukupla
  const mitat = { yla: 150, ala: 112, leveys: 390, korkeus: 844 };

  // Päivittää sisällön vain muuttuessa, jotta napit eivät vaihdu kesken kosketuksen.
  const aseta = (el, html) => {
    if (el.dataset.nyt !== html) {
      el.dataset.nyt = html;
      el.innerHTML = html;
    }
  };
  const muisti = {
    lue: (k) => {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    kirjoita: (k, v) => {
      try {
        localStorage.setItem(k, v);
      } catch (e) {
        /* ei tallennusta */
      }
    },
  };

  const kuvake = (sisalto) => `<svg viewBox="0 0 24 24">${sisalto}</svg>`;
  const KAIUTIN = 'M4 9v6h4l5 4V5L8 9z';
  const KUVAKE = {
    paalla: kuvake('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
    tehosteet: kuvake(`<path d="${KAIUTIN}M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>`),
    pois: kuvake(`<path d="${KAIUTIN}M16.5 9.5l5 5M21.5 9.5l-5 5"/>`),
  };
  const AANITILAT = { paalla: 'tehosteet', tehosteet: 'pois', pois: 'paalla' };
  const aanenSelite = () =>
    ({
      paalla: T('Musiikki ja tehosteet päällä', 'Music and effects on'),
      tehosteet: T('Vain tehosteet päällä', 'Effects only'),
      pois: T('Äänet pois', 'Sound off'),
    })[A.tila];

  // Tunnisteen ansiosta sama peli tallentuu yhteiseen pistetauluun vain kerran.
  function uusiYhteinen() {
    return { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`, lista: null, lahetys: null };
  }

  // --- Aloitusruutu ---
  function alkuruutu() {
    const ohjeAuki = !!$('alku').querySelector('details')?.open;
    $('alku').innerHTML = window.Sivut.alku(ohjeAuki);
  }

  // Kieli vaihtuu heti koko aloitusruutuun, taustan 3D-pihaan ja sivun tietoihin.
  function paivitaKieli() {
    document.documentElement.lang = K.nyt;
    document.title = T('Betonilastaus 2.0 – Parma Consolis', 'Concrete Loader 2.0 – Parma Consolis');
    kangas.setAttribute(
      'aria-label',
      T('Lastauspiha: varasto edessä, rekat takana', 'Loading yard: elements in front, trucks behind'),
    );
    $('paikat').setAttribute('aria-label', T('Lastauspaikat', 'Loading docks'));
    $('aani').setAttribute('aria-label', T('Äänet', 'Sound'));
    alkuruutu();
    nakyma?.paivitaKyltit();
  }

  function aloita(tehdas, hyryla) {
    viimeAsetukset = { tehdas, hyryla };
    esittely = null;
    peli = P.uusiPeli(tehdas, Date.now(), 1, { hyryla });
    P.paivita(peli, 0);
    lokiI = 0;
    naytetytPisteet = 0;
    tallennettu = null;
    yhteinen = uusiYhteinen();
    saadut.clear();
    $('ankkurit').innerHTML = '';
    ankkurit.clear();
    $('ilmoitukset').innerHTML = '';
    suljeArkki();
    nayttamo.classList.remove('valikossa');
    $('alku').hidden = true;
    $('hud').hidden = false;
    $('saadin').hidden = false;
    A.alusta();
    A.asetaTempo(P.musiikinTempo(peli));
    paivitaTekstit();
    mittaa();
    nakyma?.aseta(peli, mitat.korkeus >= 760 ? 3 : 2);
  }
  // Aloitusruudun taustalla nosturi lastaa itsekseen häiriötöntä esittelypeliä.
  function aloitaEsittely() {
    esittely = P.uusiPeli('seina', Date.now(), 2, {});
    esittely.taso = { ...esittely.taso, realistinen: false };
    P.paivita(esittely, 0);
    P.paivita(esittely, S.saapumisvaliAlkuS);
    esittelyS = 1.5;
    nakyma?.aseta(esittely, 2, true);
  }
  function jatkaEsittelya(dt) {
    P.paivita(esittely, dt * 0.6);
    if (esittely.ohi) {
      aloitaEsittely();
      return;
    }
    esittelyS -= dt;
    if (esittelyS > 0 || nakyma.kiireinen) return;
    esittelyS = 0.7;
    const l = esittely.laiturit.findIndex((x) => x.rekka && x.rekka.lahteeS == null);
    if (l < 0) return;
    const { kuormakirja } = esittely.laiturit[l].rekka;
    if (esittely.koukku) P.laskeKoukusta(esittely, 'rekka', kuormakirja.sijainnit[esittely.koukku.tunnus], l);
    else {
      const kyydissa = P.kuormatilanElementit(esittely.laiturit[l].tila).map((e) => e.tunnus);
      P.nosta(
        esittely,
        kuormakirja.elementit.find((x) => !kyydissa.includes(x)),
      );
    }
  }
  function valikkoon() {
    peli = null;
    aloitaEsittely();
    suljeArkki();
    $('ankkurit').innerHTML = '';
    ankkurit.clear();
    $('lavat').innerHTML = '';
    $('lavat').dataset.nyt = '';
    $('ilmoitukset').innerHTML = '';
    nayttamo.classList.add('valikossa');
    $('alku').hidden = false;
    $('hud').hidden = true;
    $('saadin').hidden = true;
    A.alusta();
  }

  // --- Pelin tekstit: yläpalkki, kuormakirjat ja alareunan ohjain ---
  function paivitaTekstit() {
    if (!peli) return;
    aseta($('tehdas'), window.Sivut.tehdas(peli));
    aseta($('paikat'), window.Sivut.lastauspaikat(peli));
    aseta($('aani'), KUVAKE[A.tila]);
    $('aani').title = aanenSelite();

    const ensimmainen = nakyma ? nakyma.ikkunat.nyt : 0;
    const kirjat = window.Sivut.kirjat(peli).slice(ensimmainen, ensimmainen + KIRJOJA_NAKYVISSA);
    aseta($('kirjat'), kirjat.join(''));
    aseta($('jono'), window.Sivut.jono(peli));
    aseta($('koukku'), window.Sivut.koukku(peli));
    aseta($('napit'), window.Sivut.napit(peli));
  }

  // --- Rekkojen kyltit, kiroilukuplat ja lastauspaikkojen kosketusalueet pysyvät 3D-kuvan päällä ---
  function rekanAnkkuri(numero) {
    let ankkuri = ankkurit.get(numero);
    if (!ankkuri) {
      ankkuri = { kyltti: document.createElement('div'), kupla: document.createElement('div') };
      ankkuri.kyltti.className = 'kyltti';
      ankkuri.kupla.className = 'kupla';
      $('ankkurit').append(ankkuri.kyltti, ankkuri.kupla);
      ankkurit.set(numero, ankkuri);
    }
    return ankkuri;
  }

  // `paikka` on nakyma.rekanPaikka: rekan vaihe ja sen ylä- ja alareuna suhteessa ruutuun.
  function sijoitaRekka(rekka, jonossa, paikka) {
    const { leveys, korkeus } = mitat;
    const numero = rekka.kuormakirja.numero;
    const { kyltti, kupla } = rekanAnkkuri(numero);
    const odotus = P.odotusS(peli, rekka);
    const paikallaan = paikka.vaihe === (jonossa ? 'jono' : 'laituri');
    const kiroilee = P.kiroileeko(peli, rekka) && rekka.lahteeS == null && paikallaan;

    kyltti.hidden = !(jonossa && paikallaan);
    if (!kyltti.hidden) {
      const [x, y] = paikka.ala;
      kyltti.style.transform = `translate(${x * leveys}px, ${y * korkeus}px) translate(-50%, 0)`;
      const aika = `<span class="${kiroilee ? 'vaara' : ''}">${Math.floor(odotus)} s</span>`;
      aseta(kyltti, `<b>${esc(rekka.rekkari)}</b>${aika}`);
      kyltti.style.setProperty('--o', Math.min(1, odotus / S.kiroiluRajaS));
    }

    kupla.hidden = !kiroilee;
    if (kiroilee) {
      const x = Math.max(56, Math.min(leveys - 56, paikka.yla[0] * leveys));
      const y = Math.max(mitat.yla + 34, paikka.yla[1] * korkeus);
      kupla.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      const sanoma = SANOMAT[Math.floor(peli.aikaS / 2 + numero) % SANOMAT.length];
      aseta(kupla, `<span>${sanoma} ${odotus > S.kiroiluRajaS * 1.5 ? '💣' : '🧨'}</span>`);
      if (rekka.mutisiS == null || peli.aikaS - rekka.mutisiS >= MUTINA_VALI_S) {
        rekka.mutisiS = peli.aikaS;
        A.tehoste('mutina', { pan: paikka.yla[0] * 1.4 - 0.7 });
      }
    }
  }

  function sijoitaRekat() {
    const nahty = new Set();
    const sijoita = (rekka, jonossa) => {
      const paikka = rekka && nakyma.rekanPaikka(rekka.kuormakirja.numero);
      if (!paikka) return;
      nahty.add(rekka.kuormakirja.numero);
      sijoitaRekka(rekka, jonossa, paikka);
    };
    peli.jono.forEach((rekka) => sijoita(rekka, true));
    peli.laiturit.forEach((laituri) => sijoita(laituri.rekka, false));
    for (const [numero, { kyltti, kupla }] of ankkurit) {
      if (nahty.has(numero)) continue;
      kyltti.remove();
      kupla.remove();
      ankkurit.delete(numero);
    }
  }

  function sijoitaKosketusalueet() {
    const alueet = nakyma.lavaAlueet().filter((a) => a.x + a.w > 0 && a.x < 1);
    aseta($('lavat'), alueet.map((alue) => window.Sivut.lava(peli, alue)).join(''));
    const pikseleina = (osuus, koko) => `${(osuus * koko).toFixed(1)}px`;
    const ilmanValeja = (tyyli) => tyyli.replace(/[\s;]/g, '');
    alueet.forEach((a, i) => {
      const { style } = $('lavat').children[i];
      const uusi = [
        `left:${pikseleina(a.x, mitat.leveys)}`,
        `top:${pikseleina(a.y, mitat.korkeus)}`,
        `width:${pikseleina(a.w, mitat.leveys)}`,
        `height:${pikseleina(a.h, mitat.korkeus)}`,
      ].join(';');
      if (ilmanValeja(style.cssText) !== ilmanValeja(uusi)) style.cssText = uusi;
    });
  }

  function paivitaIkkunanVaihto() {
    let vaihto = $('vaihto');
    if (!vaihto) {
      vaihto = document.createElement('div');
      vaihto.id = 'vaihto';
      $('hud').append(vaihto);
    }
    aseta(vaihto, window.Sivut.ikkunanVaihto(nakyma.ikkunat));
  }

  // Varaston vierityspalkki kertoo, kuinka suuri osa sarakkeista näkyy.
  function paivitaVieritin() {
    const { nyt, max } = nakyma.vieritys;
    const { sarakkeitaNakyvissa, sarakeVali } = window.Nakyma.MITAT;
    const pituus = sarakkeitaNakyvissa / (sarakkeitaNakyvissa + max / sarakeVali);
    const kohta = max ? Math.max(0, Math.min(1, nyt / max)) * (1 - pituus) : 0;
    $('vieritin').classList.toggle('on', max > 0.1);
    $('vieritin').firstElementChild.style.cssText = `width:${pituus * 100}%;left:${kohta * 100}%`;
  }

  // --- Ilmoitukset ---
  function ilmoita(teksti, laji = 'tieto', kesto = 2600) {
    const el = document.createElement('div');
    el.className = `ilmoitus ${laji}`;
    el.innerHTML = teksti;
    if (laji !== 'suuri')
      $('ilmoitukset')
        .querySelectorAll('.ilmoitus:not(.suuri)')
        .forEach((x) => x.remove());
    $('ilmoitukset').append(el);
    setTimeout(() => {
      el.classList.add('pois');
      setTimeout(() => el.remove(), 300);
    }, kesto);
  }
  function pistelappu(teksti, x, y, huono) {
    const el = document.createElement('div');
    el.className = `pistelappu ${huono ? 'huono' : ''}`;
    el.textContent = teksti;
    el.style.left = `${x * mitat.leveys}px`;
    el.style.top = `${y * mitat.korkeus}px`;
    $('ankkurit').append(el);
    setTimeout(() => el.remove(), 1500);
  }
  function virhe(teksti, menetys) {
    nakyma.valahda();
    nakyma.tarise(0.12);
    A.tehoste('virhe');
    if (teksti) ilmoita(esc(teksti), 'virhe');
    if (menetys) pistelappu(String(menetys), 0.5, 0.52, true);
  }

  // Pelin loki toimii tapahtumajonona: jokainen uusi rivi näytetään ja kuullaan kerran.
  function kasitteleLoki() {
    for (; lokiI < peli.loki.length; lokiI++) {
      const r = peli.loki[lokiI],
        teksti = peliTeksti(r.teksti);
      if (r.laji === 'kiire') {
        A.tehoste('kiire');
        nakyma.valahda([1, 0.4, 0]);
        const kuka = teksti.replace(/^[A-Z ]+: (.)/, (_, kirjain) => kirjain.toUpperCase());
        ilmoita(otsikkoJaSelite(T('Kiire toimitus!', 'Rush delivery!'), esc(kuka)), 'suuri kiire', 3400);
      } else if (r.laji === 'musta') {
        A.tehoste('musta');
        const kuka = esc(teksti.replace(/^(Musta rekka|Black truck) /, ''));
        const neuvo = T('Lastaa tai poista sinisellä napilla.', 'Load it or send it away with the blue button.');
        ilmoita(otsikkoJaSelite(T('Musta rekka', 'Black truck'), `${kuka} ${neuvo}`), 'suuri musta', 4200);
      } else if (r.laji === 'toimitus') {
        A.tehoste('toimitus');
        ilmoita(esc(teksti), 'ok');
      } else if (r.laji === 'valmis') {
        const m = r.teksti.match(/Kuorma (\d+).*\+(-?\d+) p/);
        if (m) saadut.set(Number(m[1]), Number(m[2]));
      } else if (r.laji === 'loppu') {
        A.tehoste('loppu');
        nakyma.valahda([0.6, 0, 0]);
        setTimeout(() => peli?.ohi && avaaLoppu(), 1500);
      }
    }
  }
  function nakymanTapahtuma(nimi, d) {
    if (!peli) return;
    if (nimi === 'valmis') {
      const p = saadut.get(d.numero);
      if (p != null) pistelappu(`+${p}`, d.pan * 0.5 + 0.5, 0.42);
      A.tehoste('valmis', d);
      return;
    }
    if (nimi === 'lahto') {
      A.tehoste(d.poistettu ? 'moottori' : 'lahto', d);
      return;
    }
    if (nimi === 'rekkaSaapuu') {
      A.tehoste('moottori', { pan: 0.4, kesto: 1.5 });
      return;
    }
    A.tehoste(nimi, d);
  }

  // --- Alareunan arkit: valinnat ja loppuraportti ---
  function avaaArkki(nimi, html) {
    arkkiAuki = nimi;
    const a = $('arkki');
    a.className = nimi;
    a.innerHTML = `<div class="paperi">${html}</div>`;
    a.hidden = false;
  }
  function suljeArkki() {
    arkkiAuki = null;
    $('arkki').hidden = true;
    $('arkki').innerHTML = '';
  }
  const avaaPoisto = () => avaaArkki('poisto', window.Sivut.poistonValinta(peli));
  const avaaAlusta = () => avaaArkki('alustat', window.Sivut.alustanValinta(peli));

  // --- Tulokset: tallennus laitteelle ja yhteinen pistetaulu ---
  const AVAIN = 'betonilastaus-pisteet';
  const NIMEN_AVAIN = 'betonilastaus-nimi';
  const TULOKSIA_TALLESSA = 20;
  const paikalliset = () => {
    try {
      return JSON.parse(muisti.lue(AVAIN) || '[]');
    } catch (e) {
      return [];
    }
  };
  function paivitaYhteinen() {
    if ($('lahetys')) $('lahetys').innerHTML = tallennettu ? window.Raportti.lahetys(yhteinen) : '';
    if ($('yhteinen-taulu')) $('yhteinen-taulu').innerHTML = window.Raportti.yhteinenTaulu(yhteinen);
  }
  function haeYhteinen() {
    if (!window.Pistetaulu.osoite || yhteinen.lista) return;
    const oma = yhteinen;
    oma.lista = 'ladataan';
    paivitaYhteinen();
    window.Pistetaulu.hae()
      .catch(() => 'virhe')
      .then((l) => {
        if (oma.lista === 'ladataan') oma.lista = l;
        if (oma === yhteinen) paivitaYhteinen();
      });
  }
  function lahetaPisteet() {
    const oma = yhteinen;
    if (oma.lahetys === 'kesken' || oma.lahetys === 'ok') return;
    const { nimi, pisteet, tehdas, kuormia } = peli.tulos;
    oma.lahetys = 'kesken';
    paivitaYhteinen();
    window.Pistetaulu.laheta({ id: oma.id, nimi, pisteet, tehdas, kuormia, aikaS: Math.floor(peli.aikaS) })
      .then((l) => {
        oma.lahetys = 'ok';
        oma.lista = l;
      })
      .catch(() => {
        oma.lahetys = 'virhe';
      })
      .then(() => {
        if (oma === yhteinen) paivitaYhteinen();
      });
  }
  function avaaLoppu() {
    const viimeNimi = muisti.lue(NIMEN_AVAIN) || '';
    avaaArkki('loppu', window.Raportti.html(peli, { tallennettu, viimeNimi, yhteinen, omat: paikalliset() }));
    haeYhteinen();
  }

  // --- Toiminnot ---
  function nostaElementti(tunnus) {
    if (peli.ohi) return;
    if (peli.koukku) {
      if (peli.koukku.tunnus === tunnus) return;
      P.palautaKoukusta(peli);
      nakyma.sovita();
    }
    const tulos = P.nosta(peli, tunnus);
    if (tulos === 'rikki') {
      const pan = nakyma.riko(tunnus) || 0;
      A.tehoste('rikki', { pan });
      const neuvo = T(
        'hajosi nosturiin. Tilaa uusi punaisesta napista.',
        'broke in the crane. Order a new one with the red button.',
      );
      const otsikko = T('Elementti rikkoutui', 'Element broken');
      ilmoita(otsikkoJaSelite(otsikko, `${esc(tunnus)} ${neuvo}`), 'suuri rikki', 3600);
    } else if (tulos) A.tehoste('napautus');
  }
  const TOIMINNOT = {
    kieli: (d) => {
      if (d.kieli !== K.nyt) {
        K.aseta(d.kieli);
        paivitaKieli();
        if (nakyma) {
          aloitaEsittely();
          mittaa();
        }
      }
    },
    aloita: (d) => aloita(d.tehdas, d.hyryla === '1'),
    aani: () => {
      A.aseta(AANITILAT[A.tila]);
      if (peli) ilmoita(aanenSelite(), 'tieto', 1300);
    },
    laiturit: (d) => {
      const r = P.asetaLaiturit(peli, Number(d.lkm));
      if (!r.ok) ilmoita(esc(peliTeksti(r.syy)), 'virhe');
      else P.paivita(peli, 0);
    },
    palauta: () => P.palautaKoukusta(peli),
    laske: (d) => {
      const nro = Number(d.laituri);
      if (peli.koukku) {
        const ennen = peli.pisteet,
          r = P.laskeKoukusta(peli, d.alue, d.kohde, nro);
        if (!r.ok) {
          virhe(peliTeksti(r.syy), peli.pisteet - ennen);
        } else A.tehoste('napautus');
      } else if (P.nostaTakaisin(peli, d.alue, d.kohde, nro)) A.tehoste('napautus');
      else ilmoita(T('Napauta ensin elementtiä varastosta', 'Tap an element in the yard first'), 'tieto', 1600);
    },
    'tilaa-uusi': () => {
      const ennen = peli.pisteet,
        r = P.tilaaUusi(peli);
      if (!r.ok) virhe(peliTeksti(peli.viesti.teksti), peli.pisteet - ennen);
      else {
        A.tehoste('tilaus');
        ilmoita(esc(peliTeksti(peli.viesti.teksti)), 'ok');
      }
    },
    'hae-alusta': avaaAlusta,
    'poisto-valinta': avaaPoisto,
    sulje: suljeArkki,
    'valitse-alusta': (d) => {
      const r = P.haeAlusta(peli, Number(d.kuorma));
      suljeArkki();
      if (!r.ok) ilmoita(esc(peliTeksti(r.syy)), 'virhe');
    },
    'vie-alusta': () => {
      const r = P.vieAlustaValmiskuormiin(peli);
      if (!r.ok)
        ilmoita(
          T(
            'Lastaa alusta ensin täyteen kuormakirjan mukaan',
            'Load the trailer fully first, following the load sheet',
          ),
          'tieto',
        );
      else ilmoita(T('Vetomestari vie alustan valmiskuormiin', 'The yard tractor parks the finished trailer'), 'ok');
    },
    'poista-rekka': (d) => {
      const ennen = peli.pisteet,
        r = P.poistaRekka(peli, d.rekkari);
      suljeArkki();
      if (!r.ok) ilmoita(esc(peliTeksti(r.syy)), 'virhe');
      else {
        ilmoita(esc(peliTeksti(peli.viesti.teksti)), peli.viesti.laji);
        if (peli.pisteet < ennen) pistelappu(String(peli.pisteet - ennen), 0.5, 0.4, true);
      }
    },
    ikkuna: (d) => nakyma.asetaIkkuna(Number(d.i)),
    'laheta-pisteet': lahetaPisteet,
    'tallenna-pisteet': () => {
      const nimi = ($('nimimerkki').value || '').trim().slice(0, 20);
      if (!nimi) {
        $('nimimerkki').focus();
        return;
      }
      const nyt = new Date();
      const kaksi = (luku) => String(luku).padStart(2, '0');
      const pvm = `${nyt.getFullYear()}-${kaksi(nyt.getMonth() + 1)}-${kaksi(nyt.getDate())}`;
      peli.tulos = {
        nimi,
        pisteet: peli.pisteet,
        tehdas: tehtaanNimi(peli),
        taso: peli.taso.nimi,
        kuormia: peli.valmiitKuormia,
        pvm,
      };
      const parhaat = [...paikalliset(), peli.tulos].sort((a, b) => b.pisteet - a.pisteet);
      muisti.kirjoita(AVAIN, JSON.stringify(parhaat.slice(0, TULOKSIA_TALLESSA)));
      muisti.kirjoita(NIMEN_AVAIN, nimi);
      tallennettu = nimi;
      avaaLoppu();
    },
    uudestaan: () => aloita(viimeAsetukset.tehdas, viimeAsetukset.hyryla),
    valikko: valikkoon,
  };
  nayttamo.addEventListener('click', (e) => {
    const n = e.target.closest('[data-toiminto]');
    if (!n) {
      if (e.target === $('arkki') && arkkiAuki !== 'loppu') suljeArkki();
      return;
    }
    if (
      peli?.ohi &&
      !['aani', 'tallenna-pisteet', 'laheta-pisteet', 'uudestaan', 'valikko'].includes(n.dataset.toiminto)
    )
      return;
    TOIMINNOT[n.dataset.toiminto](n.dataset);
    if (peli && nakyma) {
      nakyma.sovita();
      paivitaTekstit();
    }
  });

  // Varasto: napautus nostaa elementin, pyyhkäisy vierittää kiskovaunuja.
  let veto = null;
  kangas.addEventListener('pointerdown', (e) => {
    veto = { x: e.clientX, y: e.clientY, ed: e.clientX, aika: performance.now(), nopeus: 0, liikkui: false };
    try {
      kangas.setPointerCapture(e.pointerId);
    } catch (x) {
      /* ei haittaa */
    }
  });
  kangas.addEventListener('pointermove', (e) => {
    if (!veto || !peli) return;
    if (!veto.liikkui && Math.abs(e.clientX - veto.x) > 9) {
      veto.liikkui = true;
      veto.ed = e.clientX;
    }
    if (veto.liikkui) {
      const dx = e.clientX - veto.ed,
        nyt = performance.now();
      veto.nopeus = veto.nopeus * 0.6 + (dx / Math.max(1, nyt - veto.aika)) * 1000 * 0.4;
      veto.aika = nyt;
      veto.ed = e.clientX;
      nakyma.vierita(dx, mitat.leveys);
    }
  });
  kangas.addEventListener('pointerup', (e) => {
    const v = veto;
    veto = null;
    if (!v || !peli || !nakyma) return;
    if (v.liikkui) {
      if (performance.now() - v.aika < 80) nakyma.heita(v.nopeus, mitat.leveys);
      return;
    }
    const r = kangas.getBoundingClientRect(),
      tunnus = nakyma.osuma((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (tunnus) {
      nostaElementti(tunnus);
      nakyma.sovita();
      paivitaTekstit();
    }
  });
  kangas.addEventListener('pointercancel', () => {
    veto = null;
  });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // --- Koko, tarkkuus ja pelisilmukka ---
  function mittaa() {
    const r = nayttamo.getBoundingClientRect();
    mitat.leveys = r.width;
    mitat.korkeus = r.height;
    mitat.ala = $('saadin').hidden
      ? r.bottom - ($('alku').querySelector('.tehtaat')?.getBoundingClientRect().top ?? r.bottom) - 6
      : r.bottom - $('saadin').getBoundingClientRect().top;
    mitat.yla = $('hud').hidden ? 0 : $('kirjat').getBoundingClientRect().bottom - r.top;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.25) * tarkkuus;
    nakyma?.koko(Math.round(r.width * dpr), Math.round(r.height * dpr));
  }
  window.addEventListener('resize', mittaa);

  // Jos puhelin ei pysy perässä, piirtotarkkuus laskee portaittain.
  function saadaTarkkuus(ms) {
    ruutuAjat.push(ms);
    if (ruutuAjat.length < 50) return;
    const keski = ruutuAjat.sort((a, b) => a - b)[30];
    ruutuAjat = [];
    if (keski > 24 && tarkkuus > 0.5) {
      tarkkuus *= 0.82;
      mittaa();
    }
  }

  function ruutu(nyt) {
    requestAnimationFrame(ruutu);
    const ms = nyt - edellinen;
    edellinen = nyt;
    if (!nakyma) return;
    if (ms > 0 && ms < 500) saadaTarkkuus(ms);
    askel(Math.min(0.25, Math.max(0, ms / 1000))); // taustalla ollut sivu ei hyppää ajassa eteenpäin
  }
  function askel(dt, piirretaan = true) {
    if (peli) {
      if (!peli.ohi) P.paivita(peli, dt);
      nakyma.sovita();
      kasitteleLoki();
      naytetytPisteet += (peli.pisteet - naytetytPisteet) * Math.min(1, dt * 9);
      if (Math.abs(peli.pisteet - naytetytPisteet) < 0.6) naytetytPisteet = peli.pisteet;
      aseta($('pisteet'), String(Math.round(naytetytPisteet)));
      A.asetaTempo(P.musiikinTempo(peli));
      seuraavaTeksti -= dt;
      if (seuraavaTeksti <= 0) {
        seuraavaTeksti = 0.15;
        paivitaTekstit();
        const ala = $('kirjat').getBoundingClientRect().bottom - nayttamo.getBoundingClientRect().top;
        mitat.yla = ala;
        $('ilmoitukset').style.top = `${ala + 6}px`;
      }
    } else if (esittely) {
      jatkaEsittelya(dt);
      nakyma.sovita();
    }
    nakyma.ruutu(dt, mitat, piirretaan);
    if (peli) {
      sijoitaRekat();
      sijoitaKosketusalueet();
      paivitaIkkunanVaihto();
      paivitaVieritin();
    }
    const n = nakyma.nosturi;
    A.taustat({
      nosturi: n.nopeus,
      pan: n.pan,
      rekkoja: peli ? peli.jono.length + peli.laiturit.filter((l) => l.rekka).length : 0,
    });
  }

  function luoNakyma() {
    const kevyt = /laatu=kevyt/.test(location.search);
    nakyma = window.Nakyma.luo(kangas, {
      tapahtuma: nakymanTapahtuma,
      varjoKoko: kevyt ? 512 : 2048,
      naytteita: kevyt ? 1 : 4,
    });
    if (kevyt) tarkkuus = 0.35;
    return nakyma;
  }
  kangas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    nakyma = null;
  });
  kangas.addEventListener('webglcontextrestored', () => {
    luoNakyma();
    mittaa();
    if (peli) nakyma.aseta(peli);
    else aloitaEsittely();
  });

  // Musiikki soi oletuksena: se alkaa ensimmäisestä kosketuksesta, koska selain ei salli ääntä ennen sitä.
  for (const tapahtuma of ['touchend', 'click'])
    document.addEventListener(
      tapahtuma,
      () => {
        if (A.tila !== 'pois') A.kaynnista();
      },
      { capture: true },
    );
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (A.soiko()) A.pysayta();
    } else if (A.tila !== 'pois' && peli) A.kaynnista();
  });

  const fontit = document.fonts
    ? Promise.all([500, 700, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'PARMA 123'))).catch(
        () => {},
      )
    : Promise.resolve();
  paivitaKieli();
  Promise.race([fontit, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    let virheTeksti = '';
    try {
      luoNakyma();
    } catch (e) {
      virheTeksti = e.message;
      console.error(e);
    }
    if (!nakyma) {
      $('alku').innerHTML = window.Sivut.eiKaynnisty(virheTeksti);
      return;
    }
    aloitaEsittely();
    mittaa();
    edellinen = performance.now();
    requestAnimationFrame(ruutu);
    // Selaintestejä varten.
    window.Testi = {
      get peli() {
        return peli;
      },
      get nakyma() {
        return nakyma;
      },
      askel,
      nostaElementti: (x) => {
        nostaElementti(x);
        nakyma.sovita();
        paivitaTekstit();
      },
      mitat,
    };
  });
})();
