// Betonilastaus 2.0: lastauspihan 3D-näkymä. Näyttää pelin tilan, mutta ei muuta sitä.
// Säännöt: ../peli.js, mitat ja värit: mitat.js, kappaleiden piirto: kappaleet.js, kyltit: kartta.js.
(function () {
  'use strict';
  const P = window.Peli;
  const S = P.SAANNOT;
  const { M } = window.Piirto;
  const { ALA } = window.Kartta;
  const { MITAT, V, REKKAVARIT, JOULUVALOT, BETONIT, SEINAVARIT, lerp, raja, pehmea, lahesty } = window.Mitat;
  const { T, peliTeksti, desimaali } = window.Kieli;
  const tonnit = (kg) => desimaali(kg / 1000) + ' t';
  const metrit = (mm) => desimaali(mm / 1000) + ' m';
  const hajautus = (teksti) => {
    let h = 7;
    for (const c of teksti) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return h;
  };

  // Valaistus iltapäivän viimeisestä auringosta (0) pimeään jouluiltaan (1).
  function ymparisto(ilta) {
    const v = (a, b) => a.map((x, i) => lerp(x, b[i], ilta));
    return {
      aurinko: window.Piirto.yksikko([-0.52, 0.62, 0.42]),
      aurinkoVari: v([2.55, 1.42, 0.78], [0.16, 0.26, 0.5]),
      taivas: v([0.33, 0.42, 0.68], [0.085, 0.125, 0.27]),
      maa: v([0.26, 0.21, 0.23], [0.07, 0.07, 0.11]),
      sumu: v([0.92, 0.58, 0.44], [0.075, 0.1, 0.2]),
      sumuRaja: [15, 46],
      taivasYla: v([0.16, 0.27, 0.52], [0.008, 0.014, 0.05]),
      taivasAla: v([1.0, 0.56, 0.36], [0.1, 0.1, 0.23]),
      tahdet: raja(ilta * 1.6 - 0.6, 0, 1),
      lumiVari: v([1, 0.97, 0.95], [0.78, 0.85, 1]),
    };
  }

  function luo(kangas, asetukset = {}) {
    const piirto = window.Piirto.luo(kangas, asetukset);
    if (!piirto) return null;
    const kartta = window.Kartta.luo(piirto);
    const kuuntelija = asetukset.tapahtuma || (() => {});

    let peli = null,
      aika = 0,
      ilta = 0.35,
      camX = 0,
      ikkuna = 0,
      riveja = 3;
    let vieritys = 0,
      vieritysNopeus = 0,
      vieritysMax = 0,
      tarina = 0,
      valahdysArvo = 0,
      valahdysVari = [1, 0, 0],
      harmaa = 0;
    let esittely = false,
      kamera = null,
      laitureita = 1,
      kiinteaX = null;
    let elementit = new Map(),
      rekat = new Map(),
      alustat = new Map(),
      hiukkaset = [],
      tehtavat = [];
    const nosturi = { x: 0, z: 1, y: MITAT.koukkuYla, vx: 0, vz: 0, heiluri: 0, heiluriV: 0, kuorma: null, nopeus: 0 };

    const laituriX = (i) => i * MITAT.laituriVali;

    // Kappaleiden piirtäjät lukevat pihan tilaa tämän kautta.
    const kappaleet = window.Kappaleet.luo(piirto, {
      get peli() {
        return peli;
      },
      get aika() {
        return aika;
      },
      get ilta() {
        return ilta;
      },
      get camX() {
        return camX;
      },
      get riveja() {
        return riveja;
      },
      get laitureita() {
        return laitureita;
      },
      get alustat() {
        return alustat;
      },
      get esittely() {
        return esittely;
      },
      get kamera() {
        return kamera;
      },
      nosturi,
      laituriX,
    });
    const { L, tarraMaahan, hehku } = kappaleet;

    // --- Hiukkaset: savu, pöly, lumi ja kipinät ---
    function hiukkanen(o) {
      if (hiukkaset.length < 160)
        hiukkaset.push({
          ika: 0,
          max: 1,
          vx: 0,
          vy: 0,
          vz: 0,
          koko: 0.5,
          kasvu: 1,
          a: 0.5,
          vari: V.lumi,
          paino: 0,
          ...o,
        });
    }
    function polypilvi(x, y, z, kpl, vari_ = V.lumi, leveys = 1.4) {
      for (let i = 0; i < kpl; i++) {
        const a = Math.random() * 6.28,
          r = Math.random();
        hiukkanen({
          x: x + Math.cos(a) * leveys * r,
          y: y + 0.1,
          z: z + Math.sin(a) * leveys * 0.6 * r,
          vx: Math.cos(a) * 1.8,
          vy: 0.5 + Math.random(),
          vz: Math.sin(a) * 1.4,
          max: 0.5 + Math.random() * 0.5,
          koko: 0.35,
          kasvu: 2.2,
          a: 0.5,
          vari: vari_,
          paino: 1.2,
        });
      }
    }
    function kipinat(x, y, z, kpl, varit = [V.ikkuna]) {
      for (let i = 0; i < kpl; i++) {
        const a = Math.random() * 6.28,
          n = 2 + Math.random() * 4;
        hiukkanen({
          x,
          y,
          z,
          vx: Math.cos(a) * n,
          vy: 3 + Math.random() * 4,
          vz: Math.sin(a) * n,
          max: 0.6 + Math.random() * 0.6,
          koko: 0.32,
          kasvu: 0,
          a: 1,
          vari: varit[i % varit.length],
          paino: 11,
          hehku: true,
        });
      }
    }

    // --- Rekat ja alustat ---
    const jonoX = (i) => camX + (i - (S.jonoMaksimi - 1) / 2) * MITAT.jonoVali;
    const puoliSuunta = (i) => (laitureita > 1 && i === 0 ? -1 : 1);
    function kaari(a, b, c, t, eteenpain) {
      const u = 1 - t,
        x = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0],
        z = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
      const dx = u * (b[0] - a[0]) + t * (c[0] - b[0]),
        dz = u * (b[1] - a[1]) + t * (c[1] - b[1]),
        e = eteenpain ? -1 : 1;
      return { x, z, ky: Math.atan2(e * dx, e * dz) };
    }
    const laituriKaari = (i, t, eteen) => {
      const x = laituriX(i),
        s = puoliSuunta(i) * 15;
      return kaari([x + s, MITAT.tieZ], [x, MITAT.tieZ], [x, MITAT.laituriZ], t, eteen);
    };

    function uusiRekka(r) {
      const h = hajautus(r.rekkari);
      return {
        r,
        numero: r.kuormakirja.numero,
        vari: r.musta ? V.musta : REKKAVARIT[h % REKKAVARIT.length],
        h,
        kilpi: kartta.lappu(r.rekkari, '', true),
        vaihe: 'uusi',
        t: 0,
        x: camX + 18,
        z: MITAT.jonoZ,
        ky: Math.PI,
        s: MITAT.jonoSkaala,
        tarina: 0,
        paikka: -1,
        akseleita: 2 + S.kalusto.findIndex((k) => k.lyhyt === r.kalusto.lyhyt),
      };
    }

    // --- Elementit ---
    function vapaaPaikka() {
      const varatut = new Set();
      let kpl = 0;
      for (const el of elementit.values())
        if (el.rivi != null) {
          varatut.add(el.rivi + ':' + el.sarake);
          kpl += 1;
        }
      const sarakkeita = Math.max(MITAT.sarakkeitaNakyvissa, Math.ceil((kpl + 1) / riveja));
      const vapaat = [];
      for (let s = 0; s < sarakkeita; s++)
        for (let r = 0; r < riveja; r++) if (!varatut.has(r + ':' + s)) vapaat.push([r, s]);
      return vapaat[Math.floor(Math.random() * vapaat.length)];
    }
    function uusiElementti(e, heti) {
      const h = hajautus(e.tunnus),
        [rivi, sarake] = vapaaPaikka();
      const el = {
        e,
        tila: 'varasto',
        haluttu: 'varasto',
        rivi,
        sarake,
        siemen: (h % 97) / 9.7,
        h,
        ky: 0,
        venytys: 1,
        ilmesty: heti ? 1 : -Math.random() * 0.7,
        vari: (SEINAVARIT[e.alku] || BETONIT)[h % (SEINAVARIT[e.alku] || BETONIT).length],
      };
      if (e.laji === 'laatta') {
        const L = S.laatta;
        el.pituus = 0.95 + ((e.pituusMm - L.minPituusMm) / (L.maxPituusMm - L.minPituusMm)) * 1.3;
        el.kork = 0.14 + (e.korkeusMm / 1000) * 0.85;
        el.leveys = e.kavennettu ? 1.5 : 2.05;
        el.lappu = kartta.lappu(
          e.tunnus,
          `${tonnit(e.painoKg)} · ${metrit(e.pituusMm)}${e.kavennettu ? T(' · KAV.', ' · NARROW') : ''}`,
        );
      } else {
        el.kork = MITAT.seinaK;
        el.lappu = kartta.lappu(e.tunnus, `${tonnit(e.painoKg)} · ${peliTeksti(e.tyyppi)}`);
      }
      elementit.set(e.tunnus, el);
    }
    function poistaElementti(el) {
      kartta.vapauta(el.lappu);
      elementit.delete(el.e.tunnus);
      if (nosturi.kuorma === el) nosturi.kuorma = null;
    }

    const varastoX = (el) => camX + (el.sarake - (MITAT.sarakkeitaNakyvissa - 1) / 2) * MITAT.sarakeVali - vieritys;
    const varastoZ = (el) => MITAT.riviZ + el.rivi * MITAT.riviVali;
    const varastoY = (el) => (el.e.laji === 'laatta' ? 0.62 : 0.42);
    // Lavan avain: a4102 = vetomestarin alusta, r4102 = rekan oma lava samalle kuormalle.
    const lavanKuva = (avain) => (avain[0] === 'a' ? alustat : rekat).get(Number(avain.slice(1)));
    const lavanMatriisi = (avain) => lavanKuva(avain)?.m;
    function lavapaikka(el) {
      if (el.e.laji === 'seina') {
        const x = MITAT.paikkaX[el.kohde];
        return { x, y: MITAT.kansiY, z: 1.1, ky: Math.PI / 2, kx: x > 0 ? -0.045 : 0.045 };
      }
      return { x: MITAT.pinoX[el.kohde], y: MITAT.kansiY + MITAT.pankko + el.alla, z: 1.1, ky: 0, kx: 0 };
    }
    function elementinMatriisi(el) {
      const v = el.venytys,
        sx = el.e.laji === 'seina' ? v : 1,
        sz = el.e.laji === 'seina' ? 1 : v;
      if (el.tila === 'lava') {
        const lava = lavanMatriisi(el.lava);
        if (!lava) return null;
        const p = lavapaikka(el);
        return M.kerro(lava, M.luo(p.x, p.y, p.z, p.ky, p.kx, 0, 1, sx, 1, sz));
      }
      if (el.tila === 'koukku')
        return M.luo(
          nosturi.x + Math.sin(nosturi.heiluri) * 1.2,
          nosturi.y - 0.62 - el.kork,
          nosturi.z,
          el.ky,
          0,
          nosturi.heiluri * 0.35,
          1,
          sx,
          1,
          sz,
        );
      const i = pehmea(el.ilmesty);
      return M.luo(
        varastoX(el),
        varastoY(el) + (1 - i) * 3.2,
        varastoZ(el),
        0,
        el.e.laji === 'seina' ? -0.05 : 0,
        0,
        Math.max(0.01, raja(el.ilmesty * 4 + 0.05, 0, 1)),
        sx,
        1,
        sz,
      );
    }

    // --- Pelin tilan sovitus kuvaan: erot muuttuvat nosturin tehtäviksi ja rekkojen ajoiksi ---
    function sovita(heti = false) {
      if (!peli) return;
      laitureita = peli.laiturit.length;
      sovitaElementit(heti);
      sovitaRekat(heti);
      sovitaAlustat();
    }

    // Elementin tunnus -> lava, kohta lavalla ja pinossa alla olevien laattojen korkeus.
    function paikatLavoilla() {
      const paikat = new Map();
      const lavalta = (tila, numero) => {
        if (tila.tehdas === 'seina') {
          for (const [k, e] of Object.entries(tila.paikat))
            if (e) paikat.set(e.tunnus, { lava: numero, kohde: k, alla: 0 });
          return;
        }
        for (const puoli of ['vasen', 'oikea']) {
          let alla = 0;
          for (const e of tila.pinot[puoli]) {
            paikat.set(e.tunnus, { lava: numero, kohde: puoli, alla });
            alla += 0.14 + (e.korkeusMm / 1000) * 0.85 + MITAT.pankko;
          }
        }
      };
      for (const l of peli.laiturit) if (l.rekka) lavalta(l.tila, 'r' + l.rekka.kuormakirja.numero);
      if (peli.alusta) lavalta(peli.alusta.tila, 'a' + peli.alusta.kuormaNumero);
      for (const a of peli.valmiskuormat) lavalta(a.tila, 'a' + a.kuormaNumero);
      return paikat;
    }

    function sovitaElementit(heti) {
      const paikat = paikatLavoilla();
      const varastossa = new Set(peli.varasto.map((e) => e.tunnus));
      for (const e of peli.varasto)
        if (!elementit.has(e.tunnus)) {
          uusiElementti(e, heti);
        }
      const otot = [];
      for (const [tunnus, el] of elementit) {
        if (!varastossa.has(tunnus)) {
          if (el.haluttu.startsWith('lava')) continue; // lähtee rekan mukana
          // Rekan mukana poistettu elementti: nosturi unohtaa sen tehtävät, ja koukussa oleva häviää heti.
          tehtavat = tehtavat.filter((x) => x.el !== el);
          if (el.tila === 'koukku') {
            polypilvi(nosturi.x, nosturi.y - el.kork, nosturi.z, 9, V.lumi, 1.5);
            poistaElementti(el);
          } else if (el.kuolee == null && el.tila === 'varasto') {
            el.kuolee = 0;
          }
          continue;
        }
        const p = paikat.get(tunnus);
        const haluttu = p ? `lava:${p.lava}:${p.kohde}` : peli.koukku?.tunnus === tunnus ? 'koukku' : 'varasto';
        if (haluttu === el.haluttu) continue;
        const vanha = el.haluttu;
        el.haluttu = haluttu;
        if (haluttu === 'koukku') otot.push(el);
        else if (p && vanha.startsWith('lava'))
          continue; // valmis alusta siirtyi rekkaan: elementti kulkee alustan mukana
        else if (p) tehtavat.push({ laji: 'lasku', el, ...p });
        else if (vanha === 'koukku') {
          if (el.rivi == null) [el.rivi, el.sarake] = vapaaPaikka();
          tehtavat.push({ laji: 'palautus', el });
        }
      }
      for (const el of otot) tehtavat.push({ laji: 'nouto', el });
    }

    function sovitaRekat(heti) {
      const elossa = new Set();
      peli.jono.forEach((r, i) => {
        elossa.add(r.kuormakirja.numero);
        let v = rekat.get(r.kuormakirja.numero);
        if (!v) {
          v = uusiRekka(r);
          rekat.set(v.numero, v);
          v.vaihe = 'jonoon';
          v.t = heti ? 1 : 0;
          kuuntelija('rekkaSaapuu', { musta: r.musta, kiire: r.kiire, i });
        }
        v.paikka = i;
      });
      peli.laiturit.forEach((l, i) => {
        const r = l.rekka;
        if (!r) return;
        elossa.add(r.kuormakirja.numero);
        let v = rekat.get(r.kuormakirja.numero);
        if (!v) {
          v = uusiRekka(r);
          rekat.set(v.numero, v);
        }
        if (v.laituri == null) {
          v.laituri = i;
          v.jonosta = v.vaihe === 'uusi' ? null : { x: v.x, z: v.z };
          v.vaihe = v.jonosta ? 'jonosta' : 'laituriin';
          v.t = heti && !v.jonosta ? 0.35 : 0;
        }
        if (r.lahteeS != null) v.valmis = true;
      });
      for (const v of rekat.values())
        if (!elossa.has(v.numero) && !v.poistuu) {
          v.poistuu = true;
          v.tyhjana = !v.valmis;
          if (v.laituri == null) {
            v.jonosta = { x: v.x, z: v.z };
            v.vaihe = 'poistoon';
            v.t = 0;
          }
        }
    }

    // Vetomestarin alustat
    function sovitaAlustat() {
      if (peli.alusta && !alustat.has(peli.alusta.kuormaNumero)) {
        alustat.set(peli.alusta.kuormaNumero, {
          numero: peli.alusta.kuormaNumero,
          vaihe: 'sisaan',
          t: 0,
          laituri: laitureita,
        });
        ikkuna = 99;
        kuuntelija('vetomestari', {});
      }
      const valmiit = new Set(peli.valmiskuormat.map((a) => a.kuormaNumero));
      for (const a of alustat.values()) {
        const v = rekat.get(a.numero);
        if (peli.alusta?.kuormaNumero === a.numero) {
          if (a.laituri !== laitureita) a.laituri = laitureita;
        } else if (valmiit.has(a.numero)) {
          if (a.vaihe === 'paikalla' || a.vaihe === 'sisaan') {
            a.vaihe = 'pois';
            a.t = 0;
            kuuntelija('vetomestari', {});
          }
        } else if (
          v &&
          v.laituri != null &&
          peli.laiturit.some((l) => l.rekka === v.r && P.onValmis(l.tila, l.rekka.kuormakirja))
        ) {
          // Rekka saa alustan vasta, kun nosturi on laskenut viimeisen elementin sille.
          v.ilmanLavaa = true;
          if (a.vaihe !== 'kiinni' && !tehtavat.some((x) => x.lava === 'a' + a.numero)) a.vaihe = 'odottaa';
        } else if (a.vaihe === 'parkissa' || a.vaihe === 'pois')
          a.vaihe = 'hukkaan'; // jo viety pois tai matkalla: ei palaa pihalle
        else if (a.vaihe !== 'hukkaan') {
          a.vaihe = 'hukkaan';
          a.t = 0;
        }
      }
    }

    // --- Nosturi: yksi tehtävä kerrallaan; jono nopeuttaa liikettä, jotta kuva pysyy pelin perässä ---
    function tehtavanPaikka(teht) {
      const el = teht.el;
      if (teht.laji === 'lasku' || el.tila === 'lava') {
        const lava = lavanMatriisi(teht.laji === 'lasku' ? teht.lava : el.lava);
        if (!lava) return null;
        const p = lavapaikka(teht.laji === 'lasku' ? { e: el.e, kohde: teht.kohde, alla: teht.alla } : el);
        const q = M.piste(lava, p.x, p.y, p.z);
        return { x: q[0], y: q[1] + el.kork + 0.62, z: q[2], ky: p.ky, lava: true };
      }
      return { x: varastoX(el), y: varastoY(el) + el.kork + 0.62, z: varastoZ(el), ky: 0, lava: false };
    }
    // Pois vietävä alusta (t = 0) odottaa nosturia paikallaan, joten sille voi yhä laskea.
    function lavaValmis(avain) {
      const l = lavanKuva(avain);
      return (
        !l || l.vaihe === 'laituri' || l.vaihe === 'paikalla' || (['pois', 'hukkaan'].includes(l.vaihe) && l.t === 0)
      );
    }

    function paivitaNosturi(dt) {
      const vanhaX = nosturi.x,
        vanhaZ = nosturi.z,
        vanhaY = nosturi.y;
      const teht = tehtavat[0];
      const kerroin = 1 + Math.max(0, tehtavat.length - 1) * 0.8;
      if (teht) {
        // Jos elementti palautettiin jo ennen tartuntaa, sen vanha paikka on ehtinyt vapautua.
        if (teht.laji === 'palautus' && teht.el.rivi == null && elementit.has(teht.el.e.tunnus))
          [teht.el.rivi, teht.el.sarake] = vapaaPaikka();
        const el = teht.el,
          k = elementit.has(el.e.tunnus) ? tehtavanPaikka(teht) : null;
        if (!k) {
          tehtavat.shift();
          if (el.tila === 'koukku' && nosturi.kuorma === el) nosturi.kuorma = null;
          return;
        }
        if (!teht.vaihe) {
          teht.vaihe = 'siirto';
          teht.t = 0;
          teht.x0 = nosturi.x;
          teht.z0 = nosturi.z;
          teht.y0 = nosturi.y;
          teht.ky0 = el.ky;
          teht.v0 = el.venytys;
          teht.kesto = Math.max(0.16, Math.hypot(k.x - nosturi.x, k.z - nosturi.z) / MITAT.nosturiNopeus);
          if (teht.laji === 'nouto' && el.haluttu === 'koukku') {
            const s = varastoX(el) - camX;
            if (el.tila === 'varasto' && Math.abs(s) > 6) vieritys = raja(vieritys + s, 0, vieritysMax);
          }
        }
        const odota =
          (teht.laji === 'lasku' && !lavaValmis(teht.lava)) ||
          (teht.laji === 'nouto' && el.tila === 'lava' && !lavaValmis(el.lava));
        teht.t += (dt * kerroin) / teht.kesto;
        if (teht.vaihe === 'siirto') {
          const t = pehmea(teht.t);
          nosturi.x = lerp(teht.x0, k.x, t);
          nosturi.z = lerp(teht.z0, k.z, t);
          nosturi.y = lerp(teht.y0, MITAT.koukkuYla, pehmea(teht.t * 2));
          if (teht.laji !== 'nouto') {
            el.ky = lerp(teht.ky0, k.ky, t);
            el.venytys = lerp(teht.v0, k.lava ? venytys(el) : 1, t);
          }
          if (teht.t >= 1) {
            if (odota) teht.t = 1;
            else {
              teht.vaihe = 'lasku';
              teht.t = 0;
              teht.kesto = MITAT.laskuS;
            }
          }
        } else if (teht.vaihe === 'lasku') {
          nosturi.x = k.x;
          nosturi.z = k.z;
          nosturi.y = lerp(MITAT.koukkuYla, k.y, teht.t < 1 ? 1 - Math.pow(1 - teht.t, 2) : 1);
          if (teht.t >= 1) {
            if (teht.laji === 'nouto') {
              el.tila = 'koukku';
              el.rivi = null;
              nosturi.kuorma = el;
              if (el.kuolee != null) el.kuolee = null;
              kuuntelija('tartunta', { pan: suunta(k.x) });
            } else {
              nosturi.kuorma = null;
              el.tila = teht.laji === 'lasku' ? 'lava' : 'varasto';
              el.ky = k.ky;
              el.venytys = k.lava ? venytys(el) : 1;
              if (teht.laji === 'lasku') {
                el.lava = teht.lava;
                el.kohde = teht.kohde;
                el.alla = teht.alla;
                tarina = Math.max(tarina, 0.16);
                const l = lavanKuva(teht.lava);
                if (l) l.tarina = 1;
              }
              polypilvi(k.x, k.y - el.kork - 0.6, k.z, 9, V.lumi, 1.5);
              kuuntelija(teht.laji === 'lasku' ? 'laskettu' : 'palautettu', { pan: suunta(k.x), paino: el.e.painoKg });
            }
            teht.vaihe = 'nosto';
            teht.t = 0;
            teht.kesto = MITAT.nostoS;
            teht.y0 = nosturi.y;
          }
        } else {
          nosturi.y = lerp(teht.y0, MITAT.koukkuYla, pehmea(teht.t));
          if (teht.t >= 1) tehtavat.shift();
        }
      } else {
        // Vapaana: kuorma viedään odottamaan laiturien eteen, tyhjä koukku pihan keskelle.
        const kx = camX + (nosturi.kuorma ? 0 : Math.sin(aika * 0.25) * 0.8),
          kz = nosturi.kuorma ? 0.4 : 1.2;
        nosturi.x = lahesty(nosturi.x, kx, 3.2, dt);
        nosturi.z = lahesty(nosturi.z, kz, 3.2, dt);
        nosturi.y = lahesty(nosturi.y, MITAT.koukkuYla, 6, dt);
      }
      const vx = (nosturi.x - vanhaX) / Math.max(dt, 0.001),
        kiihtyvyys = (vx - nosturi.vx) / Math.max(dt, 0.001);
      nosturi.vx = vx;
      nosturi.vz = (nosturi.z - vanhaZ) / Math.max(dt, 0.001);
      nosturi.heiluriV += (-raja(kiihtyvyys, -160, 160) * 0.02 - nosturi.heiluri * 42 - nosturi.heiluriV * 4.5) * dt;
      nosturi.heiluri = raja(nosturi.heiluri + nosturi.heiluriV * dt, -0.3, 0.3);
      nosturi.nopeus = Math.hypot(vx, nosturi.vz) + (Math.abs(nosturi.y - vanhaY) / Math.max(dt, 0.001)) * 0.6;
    }
    const venytys = (el) => (el.e.laji === 'seina' ? MITAT.seinaVenytys : MITAT.laattaVenytys);
    const suunta = (x) => raja((x - camX) / 7, -1, 1);

    // Lavat, joille nosturilla on vielä asiaa. Ne eivät saa lähteä.
    const varatutLavat = () =>
      new Set(tehtavat.filter((t) => t.lava != null || t.el.tila === 'lava').map((t) => t.lava ?? t.el.lava));

    function paivitaRekat(dt, varattu) {
      for (const v of rekat.values()) {
        const ajoon = (kesto) => {
          v.t = Math.min(1, v.t + dt / kesto);
          return v.t;
        };
        let liike = false;
        if (v.vaihe === 'jonoon') {
          const t = 1 - Math.pow(1 - ajoon(MITAT.jonoonS), 2),
            x = jonoX(v.paikka);
          Object.assign(v, kaari([x + 14, MITAT.jonoZ - 5], [x, MITAT.jonoZ - 5], [x, MITAT.jonoZ], t, true));
          liike = t < 1;
          v.s = MITAT.jonoSkaala;
          if (v.t >= 1) v.vaihe = 'jono';
        } else if (v.vaihe === 'jono') {
          v.x = lahesty(v.x, jonoX(v.paikka), 4, dt);
          v.z = MITAT.jonoZ;
          v.ky = Math.PI;
        } else if (v.vaihe === 'jonosta' || v.vaihe === 'poistoon') {
          const s = v.vaihe === 'poistoon' ? (v.x > camX ? 1 : -1) : puoliSuunta(v.laituri),
            t = ajoon(MITAT.jonostaS) ** 1.5;
          liike = true;
          Object.assign(
            v,
            kaari(
              [v.jonosta.x, v.jonosta.z],
              [v.jonosta.x, MITAT.tieZ - 0.6],
              [camX + s * 16, MITAT.tieZ - 0.6],
              t,
              true,
            ),
          );
          v.s = lerp(MITAT.jonoSkaala, 1, t);
          if (v.t >= 1) {
            if (v.vaihe === 'poistoon') {
              hyvasti(v);
              continue;
            }
            v.vaihe = 'laituriin';
            v.t = 0;
          }
        } else if (v.vaihe === 'laituriin') {
          const tukossa = [...rekat.values()].some(
            (u) => u !== v && u.laituri === v.laituri && (u.vaihe === 'laituri' || (u.vaihe === 'ulos' && u.t < 0.45)),
          );
          if (!tukossa && v.t === 0) kuuntelija('peruutus', { pan: suunta(laituriX(v.laituri)) });
          const t = pehmea(tukossa ? v.t : ajoon(MITAT.laituriinS));
          liike = t > 0 && t < 1;
          v.s = 1;
          Object.assign(v, laituriKaari(v.laituri, t, false));
          if (v.t >= 1) {
            v.vaihe = 'laituri';
            v.tarina = 0.8;
            kuuntelija('paikalla', { pan: suunta(v.x), musta: v.r.musta, kiire: v.r.kiire });
          }
        } else if (v.vaihe === 'laituri') {
          v.x = laituriX(v.laituri);
          v.z = MITAT.laituriZ;
          v.ky = 0;
          if (v.valmis && !v.juhlittu && !varattu.has('r' + v.numero) && !alustat.has(v.numero)) {
            v.juhlittu = true;
            kipinat(v.x, 3.6, v.z + 1, 26, JOULUVALOT);
            kuuntelija('valmis', { numero: v.numero, pan: suunta(v.x), kiire: v.r.kiire, musta: v.r.musta });
          }
          if (v.poistuu && !varattu.has('r' + v.numero) && (!alustat.has(v.numero) || v.tyhjana)) {
            v.vaihe = 'ulos';
            v.t = 0;
            kuuntelija('lahto', { pan: suunta(v.x), poistettu: v.tyhjana });
          }
        } else if (v.vaihe === 'ulos') {
          const t = ajoon(MITAT.ulosS) ** 1.7;
          liike = true;
          Object.assign(v, laituriKaari(v.laituri, 1 - t, false));
          if (v.t >= 1) {
            hyvasti(v);
            continue;
          }
        }
        v.liike = liike;
        v.tarina = Math.max(0, v.tarina - dt * 2.5);
        const vihainen = !v.poistuu && P.kiroileeko(peli, v.r);
        const tar = Math.sin(aika * 47) * (0.006 + (vihainen ? 0.022 : 0)) + Math.sin(aika * 38) * v.tarina * 0.05;
        v.m = M.luo(v.x, tar, v.z, v.ky, 0, Math.sin(aika * 31) * (vihainen ? 0.008 : 0.001), v.s);
        v.savu = (v.savu || 0) + dt * (liike ? 16 : vihainen ? 7 : 2.4);
        if (v.savu > 1) {
          v.savu = 0;
          const p = M.piste(v.m, 1.75, 3.5, -1.95);
          hiukkanen({
            x: p[0],
            y: p[1],
            z: p[2],
            vx: 0.3,
            vy: 1.3,
            vz: 0,
            max: 1.3,
            koko: 0.28,
            kasvu: 0.9,
            a: vihainen || liike ? 0.34 : 0.2,
            vari: vihainen ? [0.12, 0.11, 0.11] : [0.55, 0.57, 0.62],
          });
        }
        if (liike && Math.random() < dt * 40) {
          const p = M.piste(v.m, (Math.random() - 0.5) * 4, 0.1, 3.4);
          hiukkanen({
            x: p[0],
            y: 0.15,
            z: p[2],
            vy: 0.8,
            vx: (Math.random() - 0.5) * 2,
            max: 0.6,
            koko: 0.4,
            kasvu: 1.8,
            a: 0.4,
          });
        }
      }
    }

    function paivitaAlustat(dt, varattu) {
      for (const a of alustat.values()) {
        const x = laituriX(a.laituri),
          kohde = (lx) => (t) => kaari([lx + 15, MITAT.tieZ], [lx, MITAT.tieZ], [lx, MITAT.laituriZ], t, false);
        a.liike = false;
        if (a.vaihe === 'sisaan') {
          a.t = Math.min(1, a.t + dt / MITAT.alustaS);
          Object.assign(a, kohde(x)(pehmea(a.t)));
          a.liike = true;
          if (a.t >= 1) {
            a.vaihe = 'paikalla';
            kuuntelija('paikalla', { pan: 0.6 });
          }
        } else if (a.vaihe === 'paikalla') {
          a.x = lahesty(a.x, x, 5, dt);
          a.z = MITAT.laituriZ;
          a.ky = 0;
        } else if (a.vaihe === 'pois' || a.vaihe === 'hukkaan') {
          if (!varattu.has('a' + a.numero)) a.t = Math.min(1, a.t + dt / MITAT.alustaS);
          Object.assign(a, kohde(x)(1 - pehmea(a.t)));
          a.liike = a.t < 1;
          if (a.t >= 1) {
            if (a.vaihe === 'hukkaan') {
              poistaLavalta('a' + a.numero);
              alustat.delete(a.numero);
            } else a.vaihe = 'parkissa';
          }
        } else if (a.vaihe === 'odottaa') {
          const v = rekat.get(a.numero);
          a.x = 60;
          a.z = 0;
          a.ky = 0;
          if (v?.vaihe === 'laituri') {
            a.vaihe = 'kiinni';
            a.t = 0;
            kuuntelija('vetomestari', {});
          }
        } else if (a.vaihe === 'kiinni') {
          const v = rekat.get(a.numero);
          a.t = Math.min(1, a.t + dt / 0.9);
          // Valmis alusta liukuu rekan alle takakautta.
          a.x = v ? v.x : 0;
          a.z = lerp(18, MITAT.laituriZ, 1 - Math.pow(1 - a.t, 2));
          a.ky = 0;
          a.liike = true;
          if (a.t >= 1) {
            for (const el of elementit.values()) if (el.lava === 'a' + a.numero) el.lava = 'r' + a.numero;
            alustat.delete(a.numero);
            if (v) {
              v.ilmanLavaa = false;
              v.tarina = 1;
            }
            tarina = 0.2;
            kuuntelija('laskettu', { pan: 0, paino: 9000 });
            continue;
          }
        } else {
          a.x = 60;
          a.z = 0;
          a.ky = 0;
        }
        a.m = M.luo(a.x ?? 60, 0, a.z ?? 0, a.ky ?? 0);
      }
    }
    function poistaLavalta(avain) {
      for (const el of [...elementit.values()])
        if (
          el.haluttu.startsWith(`lava:${avain}:`) ||
          (el.tila === 'lava' && el.lava === avain && el.haluttu === 'varasto')
        )
          poistaElementti(el);
    }
    function hyvasti(v) {
      kartta.vapauta(v.kilpi);
      poistaLavalta('r' + v.numero);
      rekat.delete(v.numero);
    }

    // --- Joka ruudun vaiheet ---
    function paivitaVieritys(dt) {
      const sarakkeita = Math.max(
        MITAT.sarakkeitaNakyvissa,
        ...[...elementit.values()].map((el) => (el.rivi == null ? 0 : el.sarake + 1)),
      );
      vieritysMax = Math.max(
        0,
        (sarakkeita - MITAT.sarakkeitaNakyvissa) * MITAT.sarakeVali +
          (sarakkeita > MITAT.sarakkeitaNakyvissa ? 0.3 : 0),
      );
      vieritys += vieritysNopeus * dt;
      vieritysNopeus *= Math.exp(-4 * dt);
      if (vieritys < 0 || vieritys > vieritysMax) {
        vieritys = lahesty(vieritys, raja(vieritys, 0, vieritysMax), 14, dt);
        vieritysNopeus *= Math.exp(-14 * dt);
      }
    }

    // Uudet elementit laskeutuvat varastoon ja poistuvat vajoavat pois.
    function paivitaIlmestyvat(dt) {
      for (const el of [...elementit.values()]) {
        if (el.ilmesty < 1) {
          const ennen = el.ilmesty;
          el.ilmesty = Math.min(1, el.ilmesty + dt / 0.55);
          if (el.ilmesty === 1 && ennen < 1) polypilvi(varastoX(el), 0.4, varastoZ(el), 5);
        }
        if (el.kuolee != null) {
          el.kuolee += dt / 0.45;
          if (el.rikki == null && el.kuolee >= 1) poistaElementti(el);
        }
      }
    }

    // Kallistus loivenee matalalla ruudulla, jotta koko piha mahtuu näkyviin.
    function asetaKamera(alueet) {
      const W = alueet.leveys,
        H = alueet.korkeus,
        vapaa = H - alueet.yla - alueet.ala;
      const kallistus = (lerp(35, 47, raja((vapaa / W - 0.95) / 0.6, 0, 1)) * Math.PI) / 180;
      const tx = camX + Math.sin(aika * 0.23) * 0.05 + Math.sin(aika * 71) * tarina * 0.5,
        ty = Math.sin(aika * 83) * tarina * 0.6;
      const kohde = [tx, ty, 4.5],
        d = MITAT.etaisyys,
        lev = riveja < 3 && !esittely ? MITAT.leveysMatala : MITAT.leveys;
      const kierto = esittely ? Math.sin(aika * 0.15) * 0.16 : 0;
      const silma = [
        tx + Math.sin(kierto) * d * Math.cos(kallistus),
        ty + Math.sin(kallistus) * d,
        4.5 + Math.cos(kierto) * Math.cos(kallistus) * d,
      ];
      let k0 = piirto.kamera(silma, kohde, lev, 0);
      const etu = MITAT.riviZ + (riveja - 1) * MITAT.riviVali + 1.05;
      const y0 = k0.ruudulle(camX, 0, etu)[1];
      kamera = piirto.kamera(silma, kohde, lev, (y0 - (H - alueet.ala - 4) / H) * 2);
    }

    // Jouluvalot hallin räystäässä ja koristekuusissa
    function piirraJouluvalot() {
      const I = M.paikka(0, 0, 0);
      for (let i = 0; i < 34; i++) {
        const x = camX - 9.9 + i * 0.6;
        L(I, x, 6.95 - Math.abs(Math.sin(i * 0.785)) * 0.28, -19.75, 0.2, 0.24, 0.2, JOULUVALOT[i % 4], {
          hehku: (i + Math.floor(aika * 2)) % 4 < 2 ? 3 : 0.5,
          r: 0.1,
        });
      }
      for (const [kx, kz, s] of [
        [-7.6, -17.2, 1.15],
        [7.9, -17.4, 1.3],
      ]) {
        for (let i = 0; i < 22; i++) {
          const t = i / 22,
            a = t * 19,
            r = (1.5 - t * 1.25) * s;
          L(
            I,
            camX + kx + Math.cos(a) * r,
            (0.75 + t * 3.6) * s,
            kz + Math.sin(a) * r,
            0.17,
            0.17,
            0.17,
            JOULUVALOT[i % 4],
            { hehku: Math.sin(aika * 3 + i * 1.7) > -0.3 ? 3 : 0.4, r: 0.08 },
          );
        }
        hehku(camX + kx, 5.0 * s, kz, 1.8, [1, 0.8, 0.35], 0.9, 0.7);
      }
    }

    function piirraRekat(y) {
      for (const v of rekat.values()) {
        if (!v.m) continue;
        const laituri = v.laituri != null ? peli.laiturit[v.laituri] : null,
          oma = laituri?.rekka?.kuormakirja.numero === v.numero && v.vaihe === 'laituri' && !v.valmis;
        if (!v.ilmanLavaa)
          kappaleet.piirraLava(
            v.m,
            peli.tehdas,
            v.akseleita,
            v.kilpi,
            oma ? P.seuraavaKohde(laituri.tila) : null,
            oma && !!peli.koukku,
            v.vaihe === 'laituri',
          );
        kappaleet.piirraOhjaamo(v.m, v, v.vaihe === 'jono' || v.vaihe === 'jonoon' || v.vaihe === 'jonosta');
        if (v.r.kiire && y.valot.length < 6)
          y.valot.push({ p: [v.x, 4.6, v.z + 1], r: 8, v: Math.sin(aika * 9) > 0 ? [4, 1.4, 0.1] : [1.4, 0.5, 0.1] });
      }
    }

    function piirraAlustat() {
      for (const a of alustat.values()) {
        if (!a.m || a.vaihe === 'parkissa' || a.vaihe === 'odottaa') continue;
        const oma = peli.alusta?.kuormaNumero === a.numero && a.vaihe === 'paikalla';
        const valmis = oma && P.onValmis(peli.alusta.tila, peli.alusta.kuormakirja);
        kappaleet.piirraLava(
          a.m,
          peli.tehdas,
          2,
          null,
          oma && !valmis ? P.seuraavaKohde(peli.alusta.tila) : null,
          oma && !valmis && !!peli.koukku,
        );
        if (a.vaihe !== 'kiinni') kappaleet.piirraVetomestari(a.m);
      }
    }

    function piirraElementit() {
      for (const el of elementit.values()) {
        if (el.tila === 'varasto') {
          const x = varastoX(el);
          if (Math.abs(x - camX) > 9) continue;
          const I2 = M.paikka(x, 0, varastoZ(el));
          // Kiskovaunu elementin alla
          L(I2, 0, 0.3, 0, 2.5, 0.16, 0.95, V.tumma, { r: 0.03, lumi: 0.35 });
          for (const s of [-0.85, 0.85])
            for (const q of [-0.45, 0.45])
              piirto.lierio(M.luo(x + s, 0.2, varastoZ(el) + q, 0, Math.PI / 2, 0), 0, 0, 0, 0.17, 0.1, V.teras, {
                karheus: 0.3,
              });
          if (el.e.laji === 'laatta')
            for (const s of [-0.36, 0.36]) L(I2, 0, 0.5, s, 2, 0.24, 0.14, V.puu, { pinta: 6, r: 0.01 });
          else for (const s of [-1.12, 1.12]) L(I2, s, 0.72, -0.24, 0.1, 0.9, 0.1, V.kelta, { r: 0.02 });
          tarraMaahan(I2, 0, 0.025, 0, 3.1, 1.8, ALA.varjo, [0, 0, 0], 0.4, { valaisematon: true });
          if (el.kuolee != null) {
            const m = M.luo(
              x,
              varastoY(el) - el.kuolee * 0.4,
              varastoZ(el),
              0,
              0,
              el.kuolee * 0.25,
              Math.max(0.01, 1 - el.kuolee),
            );
            kappaleet.piirraElementti(el, m);
            continue;
          }
        }
        const m = elementinMatriisi(el);
        if (m) kappaleet.piirraElementti(el, m);
      }
    }

    function paivitaHiukkaset(dt) {
      hiukkaset = hiukkaset.filter((h) => (h.ika += dt) < h.max);
      for (const h of hiukkaset) {
        h.vy -= h.paino * dt;
        h.x += h.vx * dt;
        h.y = Math.max(0.05, h.y + h.vy * dt);
        h.z += h.vz * dt;
        const t = h.ika / h.max,
          s = h.koko * (1 + h.kasvu * t);
        if (h.lohkare) {
          L(
            M.luo(h.x, h.y, h.z, h.ika * 7, h.ika * 9, 0, 1 - t * 0.5),
            0,
            0,
            0,
            h.koko,
            h.koko * 0.7,
            h.koko * 0.8,
            h.vari,
            { pinta: 1, siemen: h.koko * 9, r: 0.02 },
          );
          continue;
        }
        const o = kamera.oikea,
          u = kamera.yla,
          e = kamera.eteen;
        piirto.tarra(
          [o[0] * s, o[1] * s, o[2] * s, u[0] * s, u[1] * s, u[2] * s, e[0], e[1], e[2], h.x, h.y, h.z],
          h.hehku ? ALA.hehku : ALA.savu,
          h.vari,
          h.a * (1 - t),
          h.hehku ? { hehku: true, hohto: 0.9 } : { valaisematon: true },
        );
      }
    }

    // --- Joka ruudun päivitys ja piirto. alueet: ylä- ja alareunan peittävät paneelit pikseleinä ---
    function ruutu(dt, alueet, piirretaan = true) {
      aika += dt;
      const nakyvia =
        laitureita + (peli?.alusta || [...alustat.values()].some((a) => ['pois', 'sisaan'].includes(a.vaihe)) ? 1 : 0);
      const maxIkkuna = Math.max(0, nakyvia - 2);
      if (!peli?.alusta && nakyvia <= 2) ikkuna = 0;
      const ik = Math.min(ikkuna, maxIkkuna);
      const kohdeX = peli ? (nakyvia > 1 ? (ik + 0.5) * MITAT.laituriVali : 0) : 0;
      if (Math.abs(camX - kohdeX) > 0.002) {
        const vanha = camX;
        camX = Math.abs(camX - kohdeX) < 0.01 ? kohdeX : lahesty(camX, kohdeX, 7, dt);
        if (!tehtavat.length) nosturi.x += camX - vanha;
      }

      if (peli) {
        paivitaVieritys(dt);
        paivitaIlmestyvat(dt);
        const varattu = varatutLavat();
        paivitaRekat(dt, varattu);
        paivitaAlustat(dt, varattu);
        paivitaNosturi(dt);
      } else {
        nosturi.x = Math.sin(aika * 0.4) * 3;
        nosturi.z = 1.5 + Math.sin(aika * 0.27) * 2.5;
        nosturi.y = 5.2 + Math.sin(aika * 0.5) * 0.6;
      }
      const iltaKohde = esittely ? 0.45 : peli ? raja(peli.aikaS / MITAT.iltaKestoS, 0, 1) : 0.42;
      ilta = lahesty(ilta, iltaKohde, 0.8, dt);

      tarina = Math.max(0, tarina - dt * 0.8);
      asetaKamera(alueet);

      const y = ymparisto(ilta);
      y.aika = aika;
      y.horisontti = 1 - kamera.ruudulle(camX, 0, -40)[1];
      if (kiinteaX !== camX + nakyvia * 100 + laitureita * 1000 + riveja * 1e4) {
        kappaleet.rakennaKiinteat();
        kiinteaX = camX + nakyvia * 100 + laitureita * 1000 + riveja * 1e4;
      }
      piirto.aloita();

      const valoteho = 0.55 + ilta * 0.75;
      y.valot = [
        { p: [nosturi.x, 7.4, nosturi.z + 0.6], r: 12, v: [2.3 * valoteho, 1.9 * valoteho, 1.35 * valoteho] },
        { p: [camX - 5.6, 6.3, -11.2], r: 15, v: [3.4 * valoteho, 2.1 * valoteho, 1.0 * valoteho] },
        { p: [camX + 5.6, 6.3, -11.2], r: 15, v: [3.4 * valoteho, 2.1 * valoteho, 1.0 * valoteho] },
        { p: [camX, 5.4, -17.4], r: 11, v: [2.2 * valoteho, 1.7 * valoteho, 1.2 * valoteho] },
      ];
      for (const s of [-1, 1]) hehku(camX + s * 5.9, 6.6, -11.7, 3.2, [1, 0.72, 0.4], 0.35 + 0.3 * ilta, 0.4);

      piirraJouluvalot();
      if (peli) {
        piirraRekat(y);
        piirraAlustat();
        piirraElementit();
      }
      kappaleet.piirraNosturi();

      paivitaHiukkaset(dt);
      valahdysArvo = Math.max(0, valahdysArvo - dt * 2.4);
      harmaa = lahesty(harmaa, peli?.ohi ? 0.75 : 0, 2, dt);
      y.valahdys = valahdysVari.map((x) => x * valahdysArvo * 0.55);
      y.harmaa = harmaa;
      while (y.valot.length > 6) y.valot.pop();
      if (piirretaan) piirto.piirra(kamera, y);
    }

    // --- Rajapinta käyttöliittymälle ---
    return {
      piirto,
      aseta(uusi, rivimaara = 3, esittely_ = false) {
        esittely = esittely_;
        for (const el of [...elementit.values()]) poistaElementti(el);
        for (const v of rekat.values()) kartta.vapauta(v.kilpi);
        peli = uusi;
        riveja = rivimaara;
        elementit = new Map();
        rekat = new Map();
        alustat = new Map();
        hiukkaset = [];
        tehtavat = [];
        vieritys = 0;
        vieritysNopeus = 0;
        ikkuna = 0;
        laitureita = 1;
        ilta = esittely ? 0.45 : 0;
        nosturi.kuorma = null;
        harmaa = 0;
        kiinteaX = null;
        sovita(true);
      },
      sovita,
      ruutu,
      koko: piirto.koko,
      // Napautuksen osuma varaston elementtiin: palauttaa tunnuksen tai null. Koordinaatit 0…1.
      osuma(px, py) {
        if (!kamera) return null;
        let paras = null,
          parasZ = -99;
        for (const el of elementit.values()) {
          if (el.haluttu !== 'varasto' || el.rivi == null || el.kuolee != null) continue;
          const r = this.elementinRuutu(el.e.tunnus);
          if (px >= r.x0 && px <= r.x1 && py >= r.y0 && py <= r.y1 && varastoZ(el) > parasZ) {
            paras = el.e.tunnus;
            parasZ = varastoZ(el);
          }
        }
        return paras;
      },
      elementinRuutu(tunnus) {
        const el = elementit.get(tunnus);
        if (!el || el.rivi == null || !kamera) return null;
        const x = varastoX(el),
          z = varastoZ(el),
          seina = el.e.laji === 'seina',
          w = MITAT.sarakeVali / 2;
        const yla = seina
          ? kamera.ruudulle(x, varastoY(el) + el.kork, z)
          : kamera.ruudulle(x, varastoY(el) + el.kork, z - el.pituus / 2);
        const ala_ = kamera.ruudulle(x, seina ? 0.1 : 0.4, z + (seina ? 0.3 : el.pituus / 2));
        return { x0: kamera.ruudulle(x - w, 1, z)[0], x1: kamera.ruudulle(x + w, 1, z)[0], y0: yla[1], y1: ala_[1] };
      },
      paivitaKyltit: kartta.paivitaKyltit,
      vierita(dxPx, leveysPx) {
        vieritys -= (dxPx / leveysPx) * MITAT.leveys;
        vieritysNopeus = 0;
        if (vieritys < -1) vieritys = -1;
        if (vieritys > vieritysMax + 1) vieritys = vieritysMax + 1;
      },
      heita(nopeusPx, leveysPx) {
        vieritysNopeus = raja((-nopeusPx / leveysPx) * MITAT.leveys, -26, 26);
      },
      vieritykseen(tunnus) {
        const el = elementit.get(tunnus);
        if (el && el.rivi != null) {
          vieritys = raja((el.sarake - 1.5) * MITAT.sarakeVali, 0, vieritysMax);
          vieritysNopeus = 0;
        }
      },
      get vieritys() {
        return { nyt: vieritys, max: vieritysMax };
      },
      // Lastauspaikkojen kosketusalueet: { avain, x, y, w, h } suhteessa ruutuun.
      lavaAlueet() {
        if (!peli || !kamera) return [];
        const tulos = [];
        const lisaa = (x, tiedot) => {
          const n = peli.tehdas === 'seina' ? [3, 1, 2, 4] : ['vasen', 'oikea'],
            puolikas = 2.75;
          const a = kamera.ruudulle(x - puolikas, 1.2, -1.2),
            b = kamera.ruudulle(x + puolikas, 1.2, -1.2);
          const y0 = kamera.ruudulle(x, 3.2, -5.2)[1],
            y1 = kamera.ruudulle(x, 0.6, 0.1)[1],
            w = (b[0] - a[0]) / n.length;
          n.forEach((kohde, i) =>
            tulos.push({ ...tiedot, kohde: String(kohde), x: a[0] + i * w, y: y0, w, h: y1 - y0 }),
          );
        };
        peli.laiturit.forEach((l, i) => {
          if (l.rekka && l.rekka.lahteeS == null) lisaa(laituriX(i), { alue: 'rekka', laituri: i });
        });
        if (peli.alusta) lisaa(laituriX(laitureita), { alue: 'alusta', laituri: 0 });
        return tulos;
      },
      rekanPaikka(numero) {
        const v = rekat.get(numero);
        if (!v?.m || !kamera) return null;
        const p = M.piste(v.m, 0, 4.4, -3.5),
          q = M.piste(v.m, 0, 0, -4.4);
        return { vaihe: v.vaihe, yla: kamera.ruudulle(...p), ala: kamera.ruudulle(...q) };
      },
      laituriPaikka(i) {
        return kamera ? kamera.ruudulle(laituriX(i), 2, -3) : [0.5, 0.5];
      },
      get ikkunat() {
        const n = laitureita + (peli?.alusta ? 1 : 0);
        return { nyt: Math.min(ikkuna, Math.max(0, n - 2)), max: Math.max(0, n - 2) };
      },
      asetaIkkuna(i) {
        ikkuna = i;
      },
      valahda(vari_ = [1, 0.05, 0.02]) {
        valahdysArvo = 1;
        valahdysVari = vari_;
      },
      tarise(maara) {
        tarina = maara;
      },
      // Nosturi rikkoi elementin: sirpaleet lentävät siitä kohdasta, jossa elementti oli.
      riko(tunnus) {
        const el = elementit.get(tunnus);
        if (!el) return;
        const x = varastoX(el),
          z = varastoZ(el);
        for (let i = 0; i < 26; i++)
          hiukkanen({
            x: x + (Math.random() - 0.5) * 2.2,
            y: 0.5 + Math.random() * 1.6,
            z,
            vx: (Math.random() - 0.5) * 6,
            vy: 2 + Math.random() * 5,
            vz: Math.random() * 5 - 1.5,
            max: 0.9 + Math.random() * 0.6,
            koko: 0.16 + Math.random() * 0.34,
            kasvu: 0,
            vari: el.vari,
            paino: 16,
            lohkare: true,
          });
        polypilvi(x, 0.8, z, 18, [0.55, 0.53, 0.5], 1.6);
        poistaElementti(el);
        tarina = 0.35;
        return suunta(x);
      },
      get nosturi() {
        return { nopeus: nosturi.nopeus, pan: suunta(nosturi.x), kuormassa: !!nosturi.kuorma };
      },
      get kiireinen() {
        return tehtavat.length > 0;
      },
      get alustoja() {
        return alustat.size;
      },
      get tehtavia() {
        return tehtavat.length;
      },
    };
  }

  window.Nakyma = { luo, MITAT };
})();
