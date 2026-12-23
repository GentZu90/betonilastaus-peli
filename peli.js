// Betonilastaus-pelin logiikka. Ei DOM-viittauksia, jotta säännöt voidaan testata Nodella.
(function (juuri) {
  'use strict';

  const SAANNOT = {
    yritys: 'PARMA CONSOLIS',
    kalusto: [
      { nimi: 'Puoliperävaunuyhdistelmä', lyhyt: 'Puoliperävaunu', minT: 26, maxT: 36, osuus: 0.6 },
      { nimi: 'Täysperävaunuyhdistelmä', lyhyt: 'Täysperävaunu', minT: 42, maxT: 46, osuus: 0.3 },
      { nimi: 'Raskas yhdistelmä', lyhyt: 'Raskas yhdistelmä', minT: 50, maxT: 53, osuus: 0.1 },
    ],
    painoeroMaxKg: 2000,
    kuljetuskorkeusMaxMm: 3300,
    seina: {
      // Tunnuksen alku kertoo elementin tyypin ja sen, millaisia aukkoja siinä voi olla.
      // Lähde: elementtisuunnittelu.fi, Elementtitunnukset (V, SK, AS, AN).
      tyypit: {
        V: { nimi: 'Väliseinä', ovi: 0.5, ikkuna: 0 },
        SK: { nimi: 'Sisäkuori', ovi: 0.5, ikkuna: 0.7 },
        SKE: { nimi: 'Eristetty sisäkuori', ovi: 0.5, ikkuna: 0.7 }, // SK + eriste; ei ole lähteen luettelossa, käyttäjän vahvistama
        AS: { nimi: 'Kantava sokkeli', ovi: 0, ikkuna: 0 },
        AN: { nimi: 'Sokkeli', ovi: 0, ikkuna: 0 },
      },
      minKg: 5000, maxKg: 11000, lastausjarjestys: [2, 1, 4, 3], vasen: [1, 3], oikea: [2, 4],
    },
    laatta: { minKg: 2000, maxKg: 8000, minPituusMm: 3000, maxPituusMm: 12000, tyypit: ['P20', 'P27', 'P32', 'P37', 'P40', 'P50'],
      pinoMaxKpl: 4, pinoMaxKorkeusMm: 3000, pankkoMaxEtaisyysMm: 300 },
    kiroiluRajaS: 60,
    jonoMaksimi: 4,
    saapumisvaliAlkuS: 60,
    saapumisvaliLyheneeS: 5,
    saapumisvaliMinS: 40,
    lahtoViiveS: 2,
    virhePisteet: -10,
    kuormaPisteet: 100,
    nopeusbonusRajaS: 60,
    varastonHamayksia: 8,
    // Ainoa pelitapa on Realistinen taso.
    tasot: [
      { nimi: 'Realistinen', alkuvaliVahennysS: 0, realistinen: true },
    ],
    hyrylaVarastoKerroin: 2,
    // Realistinen taso: häiriöiden todennäköisyydet ja seuraukset.
    realistinen: {
      puuttuvaTodennakoisyys: 0.1, // rekan kuormasta puuttuu yksi elementti varastosta
      rikkoutumisTodennakoisyys: 0.05, // nosturi rikkoo nostetun elementin
      kiireTodennakoisyys: 0.15, // rekan saapuessa tulee lisäksi kiiretoimitus
      mustaTodennakoisyys: 0.15, // saapuva rekka on musta, ennakkoon tuleva rekka
      korvaavaToimitusS: 15, // tilattu uusi elementti saapuu varastoon tämän ajan kuluttua
      turhaTilausPisteet: -10,
      poistoMaksimi: 3,
      poistoPisteet: -200,
      // ARVAUS: kiiretoimituksen 300 p korvaa kuorman 100 peruspistettä; odotusbonus säilyy.
      kiireKuormaPisteet: 300,
      mustaLisapisteet: 50, // mustan rekan täyttämisestä peruspisteiden lisäksi
    },
    laituriVaihtoehdot: [1, 2],
    kaksiLaituriaVahennysS: 15,
    musiikkiTempoAlkuBpm: 160,
    musiikkiKiihtyyBpmPerS: 2,
  };

  // --- Satunnaisuus (siemenellinen, jotta testit ovat toistettavia) ---
  function luoArpoja(siemen) {
    let s = (siemen >>> 0) || 1;
    const arvo = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    arvo.kokonais = (min, max) => min + Math.floor(arvo() * (max - min + 1));
    arvo.valitse = (lista) => lista[Math.floor(arvo() * lista.length)];
    return arvo;
  }

  const KIRJAIMET = 'ABCEFGHIJKLMNOPRSTUVXYZ';
  function arvoRekkari(arpa) {
    let k = '';
    for (let i = 0; i < 3; i++) k += KIRJAIMET[arpa.kokonais(0, KIRJAIMET.length - 1)];
    return `${k}-${arpa.kokonais(100, 999)}`;
  }

  function arvoKalusto(arpa) {
    let x = arpa();
    for (const k of SAANNOT.kalusto) {
      if (x < k.osuus) return k;
      x -= k.osuus;
    }
    return SAANNOT.kalusto[0];
  }

  // --- Elementit ---
  let tunnusLaskuri = 1000;
  // Numero on aina nelinumeroinen (1001–9999) ja alkaa alusta, kun 9999 täyttyy.
  function uusiTunnus(etuliite) { tunnusLaskuri = tunnusLaskuri >= 9999 ? 1001 : tunnusLaskuri + 1; return `${etuliite}-${tunnusLaskuri}`; }

  function arvoSeinaelementti(arpa, painoKg) {
    const alku = arpa.valitse(Object.keys(SAANNOT.seina.tyypit)), tyyppi = SAANNOT.seina.tyypit[alku];
    const paino = painoKg ?? arpa.kokonais(SAANNOT.seina.minKg / 100, SAANNOT.seina.maxKg / 100) * 100;
    return {
      tunnus: uusiTunnus(alku),
      laji: 'seina',
      alku,
      tyyppi: tyyppi.nimi,
      painoKg: paino,
      korkeusMm: arpa.kokonais(28, 33) * 100,
      ovi: arpa() < tyyppi.ovi,
      ikkuna: arpa() < tyyppi.ikkuna,
    };
  }

  function laatanPaino(pituusMm) {
    const L = SAANNOT.laatta;
    const suhde = (pituusMm - L.minPituusMm) / (L.maxPituusMm - L.minPituusMm);
    return Math.round((L.minKg + suhde * (L.maxKg - L.minKg)) / 100) * 100;
  }

  function arvoLaatta(arpa, pituusMm, kavennettu) {
    const L = SAANNOT.laatta;
    const pituus = pituusMm ?? arpa.kokonais(L.minPituusMm / 100, L.maxPituusMm / 100) * 100;
    const tyyppi = arpa.valitse(L.tyypit);
    return {
      tunnus: uusiTunnus(tyyppi),
      laji: 'laatta',
      tyyppi: kavennettu ? 'Kavennettu ontelolaatta' : 'Ontelolaatta',
      painoKg: laatanPaino(pituus),
      pituusMm: pituus,
      korkeusMm: Number(tyyppi.slice(1)) * 10, // P27 = 270 mm paksu laatta
      kavennettu: !!kavennettu,
    };
  }

  // --- Kuormatila: seinäalusta (paikat 1–4) tai kaksi laattapinoa ---
  function luoKuormatila(tehdas) {
    if (tehdas === 'seina') return { tehdas, paikat: { 1: null, 2: null, 3: null, 4: null } };
    return { tehdas, pinot: { vasen: [], oikea: [] } };
  }

  function kuormatilanElementit(tila) {
    if (tila.tehdas === 'seina') return Object.values(tila.paikat).filter(Boolean);
    return [...tila.pinot.vasen, ...tila.pinot.oikea];
  }

  function puoltenPainot(tila) {
    let vasen = 0, oikea = 0;
    if (tila.tehdas === 'seina') {
      for (const p of SAANNOT.seina.vasen) vasen += tila.paikat[p]?.painoKg ?? 0;
      for (const p of SAANNOT.seina.oikea) oikea += tila.paikat[p]?.painoKg ?? 0;
    } else {
      vasen = tila.pinot.vasen.reduce((a, e) => a + e.painoKg, 0);
      oikea = tila.pinot.oikea.reduce((a, e) => a + e.painoKg, 0);
    }
    return { vasen, oikea, ero: Math.abs(vasen - oikea), yhteensa: vasen + oikea };
  }

  function seuraavaSeinapaikka(tila) {
    return SAANNOT.seina.lastausjarjestys.find((p) => !tila.paikat[p]) ?? null;
  }

  // Tarkistaa, voiko elementin laskea kohteeseen (paikka 1–4 tai 'vasen'/'oikea').
  // Palauttaa { ok: true } tai { ok: false, syy }.
  function tarkistaLasku(tila, kuormakirja, elementti, kohde) {
    if (!kuormakirja.elementit.includes(elementti.tunnus)) {
      return { ok: false, syy: `${elementti.tunnus} ei kuulu tähän kuormaan.` };
    }
    const ohje = kuormakirja.sijainnit?.[elementti.tunnus];
    if (ohje && ohje !== String(kohde)) {
      return { ok: false, syy: `Lastausohjeen mukaan ${elementti.tunnus} kuuluu ${tila.tehdas === 'seina' ? `paikkaan ${ohje}` : `${ohje === 'vasen' ? 'vasempaan' : 'oikeaan'} pinoon`}.` };
    }
    if (kuormatilanElementit(tila).some((e) => e.tunnus === elementti.tunnus)) {
      return { ok: false, syy: `${elementti.tunnus} on jo kyydissä.` };
    }
    if (elementti.korkeusMm > SAANNOT.kuljetuskorkeusMaxMm) {
      return { ok: false, syy: 'Elementti on liian korkea kuljetukseen.' };
    }
    const kuormaKg = puoltenPainot(tila).yhteensa + elementti.painoKg;
    if (kuormaKg > kuormakirja.lastirajaKg) {
      return { ok: false, syy: 'Lastiraja ylittyy.' };
    }
    let uusi;
    if (tila.tehdas === 'seina') {
      const seuraava = seuraavaSeinapaikka(tila);
      if (Number(kohde) !== seuraava) {
        return { ok: false, syy: `Väärä järjestys: seuraavaksi lastataan paikka ${seuraava}.` };
      }
      uusi = { ...tila, paikat: { ...tila.paikat, [seuraava]: elementti } };
    } else {
      const L = SAANNOT.laatta;
      const pino = tila.pinot[kohde];
      if (!pino) return { ok: false, syy: 'Valitse vasen tai oikea pino.' };
      if (pino.length >= L.pinoMaxKpl) return { ok: false, syy: `Pinossa on jo ${L.pinoMaxKpl} laattaa.` };
      if (pino.reduce((s, e) => s + e.korkeusMm, 0) + elementti.korkeusMm > L.pinoMaxKorkeusMm) return { ok: false, syy: 'Pino nousee yli 3 m.' };
      const alla = pino[pino.length - 1];
      if (alla && alla.kavennettu) return { ok: false, syy: 'Kavennetun laatan päälle ei saa lastata.' };
      if (alla && (elementti.pituusMm > alla.pituusMm || elementti.painoKg > alla.painoKg)) {
        return { ok: false, syy: 'Pidempi ja raskaampi laatta kuuluu alemmaksi.' };
      }
      uusi = { ...tila, pinot: { ...tila.pinot, [kohde]: [...pino, elementti] } };
    }
    // Painoero tarkistetaan vasta valmiista kuormasta.
    if (kuormatilanElementit(uusi).length === kuormakirja.elementit.length
        && puoltenPainot(uusi).ero > SAANNOT.painoeroMaxKg) {
      return { ok: false, syy: 'Puolten painoero ylittää 2,0 t.' };
    }
    return { ok: true, tila: uusi };
  }

  function onValmis(tila, kuormakirja) {
    const kyydissa = kuormatilanElementit(tila).map((e) => e.tunnus).sort();
    const lista = [...kuormakirja.elementit].sort();
    return kyydissa.length === lista.length && kyydissa.every((t, i) => t === lista[i])
      && puoltenPainot(tila).ero <= SAANNOT.painoeroMaxKg;
  }

  // Nostaa viimeksi lasketun elementin takaisin koukkuun ilman pistemenetystä.
  function nostaViimeinen(tila) {
    if (tila.tehdas === 'seina') {
      const jarj = SAANNOT.seina.lastausjarjestys;
      const p = [...jarj].reverse().find((x) => tila.paikat[x]);
      if (!p) return null;
      return { elementti: tila.paikat[p], tila: { ...tila, paikat: { ...tila.paikat, [p]: null } } };
    }
    return null;
  }

  function nostaPinosta(tila, puoli) {
    const pino = tila.pinot?.[puoli];
    if (!pino || pino.length === 0) return null;
    return { elementti: pino[pino.length - 1], tila: { ...tila, pinot: { ...tila.pinot, [puoli]: pino.slice(0, -1) } } };
  }

  // --- Kuormakirjan arvonta: aina toteutettavissa rajojen sisällä ---
  function arvoSeinakuorma(arpa, rajaKg) {
    const S = SAANNOT.seina;
    for (let yritys = 0; yritys < 500; yritys++) {
      const p = () => arpa.kokonais(S.minKg / 100, S.maxKg / 100) * 100;
      const a = p(), b = p(), c = p();
      const d = a + b - c + arpa.kokonais(-15, 15) * 100;
      if (d < S.minKg || d > S.maxKg) continue;
      if (a + b + c + d > rajaKg) continue;
      return [a, b, c, d].map((kg) => arvoSeinaelementti(arpa, kg));
    }
    return [5000, 5000, 5000, 5000].map((kg) => arvoSeinaelementti(arpa, kg));
  }

  function arvoLaattakuorma(arpa, rajaKg) {
    const L = SAANNOT.laatta;
    for (let yritys = 0; yritys < 500; yritys++) {
      const pino = () => {
        const n = arpa.kokonais(2, L.pinoMaxKpl);
        const pituudet = Array.from({ length: n }, () => arpa.kokonais(L.minPituusMm / 100, L.maxPituusMm / 100) * 100)
          .sort((x, y) => y - x);
        const kavennettu = arpa() < 0.3;
        return pituudet.map((pit, i) => arvoLaatta(arpa, pit, kavennettu && i === n - 1));
      };
      const v = pino(), o = pino();
      const kg = (l) => l.reduce((s, e) => s + e.painoKg, 0);
      if (Math.abs(kg(v) - kg(o)) > SAANNOT.painoeroMaxKg) continue;
      if (kg(v) + kg(o) > rajaKg) continue;
      return Object.assign([...v, ...o], { vasenLkm: v.length });
    }
    return Object.assign([arvoLaatta(arpa, 3000), arvoLaatta(arpa, 3000)], { vasenLkm: 1 });
  }

  let kuormaNumero = 4100;
  function luoRekka(arpa, tehdas) {
    const kalusto = arvoKalusto(arpa);
    const rajaKg = arpa.kokonais(kalusto.minT, kalusto.maxT) * 1000;
    // Lastausohje: kuormakirja kertoo jokaisen elementin paikan, joten lastarin ei tarvitse laskea painojakaumaa.
    // Kuormakirjan järjestys on lastausjärjestys.
    let elementit;
    const sijainnit = {};
    if (tehdas === 'seina') {
      const [a, b, c, d] = arvoSeinakuorma(arpa, rajaKg); // a, b vasemmalle; c, d oikealle
      const paikat = { 2: c, 1: a, 4: d, 3: b };
      elementit = SAANNOT.seina.lastausjarjestys.map((p) => { sijainnit[paikat[p].tunnus] = String(p); return paikat[p]; });
    } else {
      elementit = arvoLaattakuorma(arpa, rajaKg);
      elementit.forEach((e, i) => { sijainnit[e.tunnus] = i < elementit.vasenLkm ? 'vasen' : 'oikea'; });
    }
    kuormaNumero += 1;
    return {
      rekkari: arvoRekkari(arpa),
      kalusto,
      kuormakirja: { numero: kuormaNumero, lastirajaKg: rajaKg, elementit: elementit.map((e) => e.tunnus), sijainnit },
      elementit,
    };
  }

  // --- Pelin tila ja aika ---
  function sekoita(arpa, lista) {
    const l = [...lista];
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(arpa() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  }

  function luoLaituri(tehdas) { return { rekka: null, tila: luoKuormatila(tehdas) }; }

  // Asetukset: taso = SAANNOT.tasot-indeksi, hyryla = Hyrylän tehdas (tuplasti elementtivaihtoehtoja varastossa).
  function uusiPeli(tehdas, siemen = Date.now(), laituriLkm = 1, asetukset = {}) {
    const taso = SAANNOT.tasot[asetukset.taso ?? 0] ?? SAANNOT.tasot[0];
    const hyryla = !!asetukset.hyryla;
    const arpa = luoArpoja(siemen);
    const peli = {
      tehdas, arpa, aikaS: 0, pisteet: 0, valmiitKuormia: 0, ohi: false,
      laiturit: [], jono: [], tulevat: [], varasto: [], koukku: null,
      alusta: null, valmiskuormat: [],
      seuraavaSaapuminenS: 0, viesti: null, virheita: 0,
      loki: [], puuttuvat: [], tilatut: [], poistoja: 0,
      taso, hyryla, alkuvaliS: SAANNOT.saapumisvaliAlkuS - taso.alkuvaliVahennysS,
    };
    // Ensimmäinen laituri myös lyhyillä nimillä (laituri, kuormatila).
    Object.defineProperty(peli, 'laituri', { get() { return this.laiturit[0].rekka; } });
    Object.defineProperty(peli, 'kuormatila', {
      get() { return this.laiturit[0].tila; },
      set(arvo) { this.laiturit[0].tila = arvo; },
    });
    asetaLaiturit(peli, laituriLkm);
    for (let i = 0; i < 2; i++) lisaaTuleva(peli);
    const hamayksia = SAANNOT.varastonHamayksia * (hyryla ? SAANNOT.hyrylaVarastoKerroin : 1);
    for (let i = 0; i < hamayksia; i++) {
      peli.varasto.push(tehdas === 'seina' ? arvoSeinaelementti(arpa) : arvoLaatta(arpa, null, arpa() < 0.2));
    }
    peli.varasto = sekoita(arpa, peli.varasto);
    return peli;
  }

  // Pelaaja valitsee yläreunasta, lastataanko yhtä vai kahta rekkaa yhtä aikaa.
  function asetaLaiturit(peli, lkm) {
    if (!SAANNOT.laituriVaihtoehdot.includes(lkm)) return { ok: false, syy: 'Laitureita voi olla 1 tai 2.' };
    while (peli.laiturit.length < lkm) peli.laiturit.push(luoLaituri(peli.tehdas));
    while (peli.laiturit.length > lkm) {
      const viimeinen = peli.laiturit[peli.laiturit.length - 1];
      if (viimeinen.rekka) return { ok: false, syy: 'Toisella laiturilla on vielä rekka.' };
      peli.laiturit.pop();
    }
    return { ok: true };
  }

  function kirjaa(peli, teksti, laji = 'tieto') {
    peli.loki.push({ aikaS: peli.aikaS, teksti, laji });
  }

  function luoRekkaPeliin(peli) {
    const rekka = luoRekka(peli.arpa, peli.tehdas);
    let varastoon = rekka.elementit;
    if (peli.taso.realistinen) {
      const R = SAANNOT.realistinen;
      if (peli.arpa() < R.mustaTodennakoisyys) rekka.musta = true;
      if (peli.arpa() < R.puuttuvaTodennakoisyys) {
        // Yksi kuorman elementti ei ole varastossa; pelaajan pitää huomata ja tilata uusi.
        const puuttuva = peli.arpa.valitse(rekka.elementit);
        peli.puuttuvat.push(puuttuva.tunnus);
        varastoon = rekka.elementit.filter((e) => e !== puuttuva);
        rekka.puuttuvaElementti = puuttuva;
      }
    }
    // Elementit ilmestyvät varastoon jo ennen rekkaa, jotta alustaa voi lastata ennakkoon.
    peli.varasto = sekoita(peli.arpa, [...peli.varasto, ...varastoon]);
    return rekka;
  }

  function lisaaTuleva(peli) {
    peli.tulevat.push(luoRekkaPeliin(peli));
  }

  function saapumisvaliS(peli) {
    return Math.max(SAANNOT.saapumisvaliMinS,
      (peli.alkuvaliS ?? SAANNOT.saapumisvaliAlkuS) - SAANNOT.saapumisvaliLyheneeS * peli.valmiitKuormia
      - (peli.laiturit.length > 1 ? SAANNOT.kaksiLaituriaVahennysS : 0));
  }

  // Musiikki kiihtyy samassa tahdissa kuin rekkojen saapumisväli lyhenee.
  function musiikinTempo(peli) {
    return SAANNOT.musiikkiTempoAlkuBpm
      + SAANNOT.musiikkiKiihtyyBpmPerS * (SAANNOT.saapumisvaliAlkuS - saapumisvaliS(peli));
  }

  function odotusS(peli, rekka) { return peli.aikaS - rekka.saapuiS; }
  function kiroileeko(peli, rekka) { return odotusS(peli, rekka) >= SAANNOT.kiroiluRajaS; }

  function laskeKuormanPisteet(odotus) {
    return SAANNOT.kuormaPisteet + Math.max(0, Math.floor(SAANNOT.nopeusbonusRajaS - odotus));
  }

  function siirraLaitureille(peli) {
    for (const l of peli.laiturit) {
      if (l.rekka || peli.jono.length === 0) continue;
      const rekka = peli.jono.shift();
      rekka.lahteeS = null;
      l.rekka = rekka;
      l.tila = luoKuormatila(peli.tehdas);
    }
  }

  // Valmis alusta siirtyy laiturin rekkaan ilman nosturivaihetta.
  function siirraValmisAlusta(peli) {
    for (const l of peli.laiturit) {
      const rekka = l.rekka;
      if (!rekka || rekka.lahteeS != null) continue;
      const i = peli.valmiskuormat.findIndex((a) => a.kuormaNumero === rekka.kuormakirja.numero);
      if (i < 0 || kuormatilanElementit(l.tila).length > 0) continue;
      l.tila = peli.valmiskuormat[i].tila;
      peli.valmiskuormat.splice(i, 1);
      merkitseValmiiksi(peli, l);
    }
  }

  function merkitseValmiiksi(peli, laituri) {
    const rekka = laituri.rekka;
    if (!rekka || rekka.lahteeS != null) return;
    rekka.lahteeS = peli.aikaS + SAANNOT.lahtoViiveS;
    const R = SAANNOT.realistinen;
    let saadut = laskeKuormanPisteet(odotusS(peli, rekka));
    if (rekka.kiire) saadut += R.kiireKuormaPisteet - SAANNOT.kuormaPisteet;
    if (rekka.musta) saadut += R.mustaLisapisteet;
    peli.pisteet += saadut;
    peli.valmiitKuormia += 1;
    peli.viesti = { teksti: `Kuorma ${rekka.kuormakirja.numero} valmis! +${saadut}`, laji: 'ok', aikaS: peli.aikaS };
    kirjaa(peli, `Kuorma ${rekka.kuormakirja.numero} (${rekka.rekkari}${rekka.musta ? ', musta rekka' : ''}${rekka.kiire ? ', kiire' : ''}) valmis, +${saadut} p.`, 'valmis');
  }

  function paivita(peli, dtS) {
    if (peli.ohi) return peli;
    peli.aikaS += dtS;
    while (peli.aikaS >= peli.seuraavaSaapuminenS) {
      const rekka = peli.tulevat.shift();
      rekka.saapuiS = peli.seuraavaSaapuminenS;
      peli.jono.push(rekka);
      if (rekka.musta) kirjaa(peli, `Musta rekka ${rekka.rekkari} tuli hakemaan kuormaa ${rekka.kuormakirja.numero} ennakkoon.`, 'musta');
      lisaaTuleva(peli);
      if (peli.taso.realistinen && peli.arpa() < SAANNOT.realistinen.kiireTodennakoisyys) {
        const kiire = luoRekkaPeliin(peli);
        kiire.kiire = true;
        kiire.musta = false;
        kiire.saapuiS = peli.aikaS;
        peli.jono.push(kiire);
        peli.viesti = { teksti: `KIIRE TOIMITUS! Lisärekka ${kiire.rekkari}`, laji: 'kiire', aikaS: peli.aikaS };
        kirjaa(peli, `KIIRE TOIMITUS: lisärekka ${kiire.rekkari} (kuorma ${kiire.kuormakirja.numero}).`, 'kiire');
      }
      peli.seuraavaSaapuminenS += saapumisvaliS(peli);
    }
    // Tilatut korvaavat elementit saapuvat varastoon.
    for (const t of peli.tilatut.filter((x) => peli.aikaS >= x.saapuuS)) {
      peli.varasto.push(t.elementti);
      peli.puuttuvat = peli.puuttuvat.filter((x) => x !== t.elementti.tunnus);
      kirjaa(peli, `Uusi elementti ${t.elementti.tunnus} saapui varastoon.`, 'toimitus');
    }
    peli.tilatut = peli.tilatut.filter((x) => peli.aikaS < x.saapuuS);
    for (const l of peli.laiturit) {
      if (l.rekka && l.rekka.lahteeS != null && peli.aikaS >= l.rekka.lahteeS) {
        const lahtenyt = new Set(l.rekka.kuormakirja.elementit);
        peli.varasto = peli.varasto.filter((e) => !lahtenyt.has(e.tunnus));
        // Samalle kuormalle haettu keskeneräinen alusta vapautuu, muuten vetomestari jäisi jumiin.
        if (peli.alusta?.kuormaNumero === l.rekka.kuormakirja.numero) peli.alusta = null;
        l.rekka = null;
      }
    }
    siirraLaitureille(peli);
    siirraValmisAlusta(peli);
    if (peli.jono.length >= SAANNOT.jonoMaksimi && !peli.ohi) {
      peli.ohi = true;
      kirjaa(peli, `Peli päättyi: jonossa ${peli.jono.length} rekkaa.`, 'loppu');
    }
    return peli;
  }

  // --- Pelaajan toiminnot ---
  function nosta(peli, tunnus) {
    if (peli.ohi || peli.koukku) return false;
    const e = peli.varasto.find((x) => x.tunnus === tunnus);
    if (!e || onKuormassa(peli, tunnus)) return false;
    if (peli.taso.realistinen && peli.arpa() < SAANNOT.realistinen.rikkoutumisTodennakoisyys) {
      // Nosturi rikkoi elementin: se poistuu varastosta ja pitää tilata uusi.
      peli.varasto = peli.varasto.filter((x) => x !== e);
      peli.puuttuvat.push(e.tunnus);
      peli.rikkoutuneet = [...(peli.rikkoutuneet || []), e];
      peli.viesti = { teksti: `Nosturi rikkoi elementin ${e.tunnus}! Tilaa uusi punaisesta napista.`, laji: 'virhe', aikaS: peli.aikaS };
      kirjaa(peli, `Nosturi rikkoi elementin ${e.tunnus}.`, 'rikki');
      return 'rikki';
    }
    peli.koukku = e;
    return true;
  }

  // Aktiiviset rekat: laitureilla ja jonossa olevat sekä alustan kuorma.
  function aktiivisetKuormakirjat(peli) {
    const rekat = [...peli.laiturit.map((l) => l.rekka).filter(Boolean), ...peli.jono];
    const kirjat = rekat.map((r) => r.kuormakirja);
    if (peli.alusta) kirjat.push(peli.alusta.kuormakirja);
    return kirjat;
  }

  // Punainen nappi: elementti puuttuu tai rikkoutui, tilaa uusi.
  function tilaaUusi(peli) {
    const R = SAANNOT.realistinen;
    // Rikkoutuneen elementin saa tilata aina, koska peli pyytää sitä; puuttuvan vasta, kun sen kuorma on pihalla.
    const ehdokkaat = [...aktiivisetKuormakirjat(peli).flatMap((kirja) => kirja.elementit), ...(peli.rikkoutuneet || []).map((e) => e.tunnus)];
    const tilattavat = new Set(ehdokkaat.filter((tunnus) => peli.puuttuvat.includes(tunnus)
      && !peli.tilatut.some((t) => t.elementti.tunnus === tunnus)));
    if (tilattavat.size === 0) {
      peli.pisteet += R.turhaTilausPisteet;
      peli.viesti = { teksti: `Kaikki elementit ovat varastossa – turha tilaus ${R.turhaTilausPisteet} p`, laji: 'virhe', aikaS: peli.aikaS };
      kirjaa(peli, 'Turha tilaus: mitään ei puuttunut.', 'virhe');
      return { ok: false, tilatut: [] };
    }
    for (const tunnus of tilattavat) {
      const malli = [...(peli.rikkoutuneet || []), ...peli.jono.flatMap((r) => r.elementit),
        ...peli.laiturit.flatMap((l) => l.rekka?.elementit ?? []), ...peli.tulevat.flatMap((r) => r.elementit)]
        .find((e) => e.tunnus === tunnus);
      peli.tilatut.push({ elementti: { ...malli }, saapuuS: peli.aikaS + R.korvaavaToimitusS });
      kirjaa(peli, `Tilattiin uusi elementti ${tunnus}.`, 'tilaus');
    }
    peli.viesti = { teksti: `Tilattu: ${[...tilattavat].join(', ')} – saapuu ${R.korvaavaToimitusS} s kuluttua`, laji: 'ok', aikaS: peli.aikaS };
    return { ok: true, tilatut: [...tilattavat] };
  }

  // Sininen nappi: poista rekka varastoalueelta. Musta rekka poistuu ilmaiseksi,
  // muita voi poistaa 3 kertaa ja jokaisesta menee 200 pistettä.
  function poistaRekka(peli, rekkari) {
    const R = SAANNOT.realistinen;
    const laituri = peli.laiturit.find((l) => l.rekka?.rekkari === rekkari);
    const rekka = laituri ? laituri.rekka : peli.jono.find((r) => r.rekkari === rekkari);
    if (!rekka) return { ok: false, syy: 'Rekkaa ei löydy.' };
    if (rekka.lahteeS != null) return { ok: false, syy: 'Rekka on jo lähdössä.' };
    if (!rekka.musta) {
      if (peli.poistoja >= R.poistoMaksimi) return { ok: false, syy: `Olet jo poistanut ${R.poistoMaksimi} rekkaa.` };
      peli.poistoja += 1;
      peli.pisteet += R.poistoPisteet;
    }
    if (laituri) { laituri.rekka = null; laituri.tila = luoKuormatila(peli.tehdas); } else peli.jono = peli.jono.filter((r) => r !== rekka);
    const pois = new Set(rekka.kuormakirja.elementit);
    peli.varasto = peli.varasto.filter((e) => !pois.has(e.tunnus));
    peli.puuttuvat = peli.puuttuvat.filter((t) => !pois.has(t));
    peli.tilatut = peli.tilatut.filter((t) => !pois.has(t.elementti.tunnus));
    if (peli.alusta?.kuormaNumero === rekka.kuormakirja.numero) peli.alusta = null;
    peli.valmiskuormat = peli.valmiskuormat.filter((a) => a.kuormaNumero !== rekka.kuormakirja.numero);
    if (peli.koukku && pois.has(peli.koukku.tunnus)) peli.koukku = null;
    const teksti = rekka.musta ? `Musta rekka ${rekkari} poistettiin varastoalueelta.` : `Rekka ${rekkari} poistettiin varastoalueelta ${R.poistoPisteet} p.`;
    peli.viesti = { teksti, laji: rekka.musta ? 'ok' : 'virhe', aikaS: peli.aikaS };
    kirjaa(peli, teksti, 'poisto');
    return { ok: true };
  }

  function onKuormassa(peli, tunnus) {
    const tilat = [...peli.laiturit.map((l) => l.tila), peli.alusta?.tila, ...peli.valmiskuormat.map((a) => a.tila)].filter(Boolean);
    return tilat.some((t) => kuormatilanElementit(t).some((e) => e.tunnus === tunnus));
  }

  function laskeKoukusta(peli, kohdeAlue, kohde, laituriNro = 0) {
    if (!peli.koukku) return { ok: false, syy: 'Koukussa ei ole elementtiä.' };
    let tila, kirja;
    const l = peli.laiturit[laituriNro];
    if (kohdeAlue === 'rekka') {
      if (!l || !l.rekka) return { ok: false, syy: 'Laiturilla ei ole rekkaa.' };
      if (l.rekka.lahteeS != null) return { ok: false, syy: 'Rekka on jo lähdössä.' };
      tila = l.tila; kirja = l.rekka.kuormakirja;
    } else {
      if (!peli.alusta) return { ok: false, syy: 'Hae ensin alusta vetomestarilla.' };
      tila = peli.alusta.tila; kirja = peli.alusta.kuormakirja;
    }
    const tulos = tarkistaLasku(tila, kirja, peli.koukku, kohde);
    if (!tulos.ok) {
      peli.pisteet += SAANNOT.virhePisteet;
      peli.virheita += 1;
      peli.viesti = { teksti: `${tulos.syy} ${SAANNOT.virhePisteet} p`, laji: 'virhe', aikaS: peli.aikaS };
      kirjaa(peli, `Virhe: ${tulos.syy}`, 'virhe');
      return tulos;
    }
    peli.koukku = null;
    if (kohdeAlue === 'rekka') {
      l.tila = tulos.tila;
      if (onValmis(l.tila, kirja)) merkitseValmiiksi(peli, l);
    } else {
      peli.alusta.tila = tulos.tila;
    }
    return { ok: true };
  }

  function palautaKoukusta(peli) { peli.koukku = null; }

  function nostaTakaisin(peli, kohdeAlue, puoli, laituriNro = 0) {
    if (peli.koukku) return false;
    const onRekka = kohdeAlue === 'rekka';
    const l = peli.laiturit[laituriNro];
    if (onRekka && (!l || !l.rekka || l.rekka.lahteeS != null)) return false;
    const tila = onRekka ? l.tila : peli.alusta?.tila;
    if (!tila) return false;
    const tulos = tila.tehdas === 'seina' ? nostaViimeinen(tila) : nostaPinosta(tila, puoli);
    if (!tulos) return false;
    if (onRekka) l.tila = tulos.tila; else peli.alusta.tila = tulos.tila;
    peli.koukku = tulos.elementti;
    return true;
  }

  // Vetomestari hakee tyhjän alustan tulevaa tai jonossa odottavaa kuormaa varten.
  function haeAlusta(peli, kuormaNumero) {
    if (peli.alusta) return { ok: false, syy: 'Lastattavana on jo alusta.' };
    const rekka = [...peli.jono, ...peli.tulevat].find((r) => r.kuormakirja.numero === kuormaNumero);
    if (!rekka) return { ok: false, syy: 'Kuormaa ei löydy.' };
    if (peli.valmiskuormat.some((a) => a.kuormaNumero === kuormaNumero)) return { ok: false, syy: 'Kuorma on jo valmiina.' };
    peli.alusta = { kuormaNumero, kuormakirja: rekka.kuormakirja, tila: luoKuormatila(peli.tehdas) };
    return { ok: true };
  }

  function vieAlustaValmiskuormiin(peli) {
    const a = peli.alusta;
    if (!a) return { ok: false, syy: 'Ei alustaa.' };
    if (!onValmis(a.tila, a.kuormakirja)) return { ok: false, syy: 'Alustan kuorma on kesken.' };
    peli.valmiskuormat.push(a);
    peli.alusta = null;
    return { ok: true };
  }

  function seuraavaKohde(tila) {
    return tila.tehdas === 'seina' ? seuraavaSeinapaikka(tila) : null;
  }

  const api = {
    SAANNOT, luoArpoja, luoRekka, luoKuormatila, tarkistaLasku, onValmis, puoltenPainot,
    seuraavaSeinapaikka, seuraavaKohde, nostaViimeinen, nostaPinosta, arvoSeinaelementti, arvoLaatta,
    uusiPeli, asetaLaiturit, paivita, nosta, laskeKoukusta, palautaKoukusta, nostaTakaisin, haeAlusta,
    vieAlustaValmiskuormiin, tilaaUusi, poistaRekka, odotusS, kiroileeko, laskeKuormanPisteet, saapumisvaliS, musiikinTempo, kuormatilanElementit,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else juuri.Peli = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
