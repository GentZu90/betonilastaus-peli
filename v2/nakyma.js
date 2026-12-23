// Betonilastaus 2.0: lastauspihan 3D-näkymä. Säännöt tulevat tiedostosta ../peli.js; tämä vain näyttää pelin tilan.
(function () {
  'use strict';
  const P = window.Peli, S = P.SAANNOT, { M, vari } = window.Piirto;

  // Näkymän mitat ja kestot (eivät pelisääntöjä). Mitat ovat maailman yksiköitä, ajat sekunteja.
  const MITAT = {
    leveys: 11.6, leveysMatala: 12.5, etaisyys: 60, laituriVali: 6.4, laituriZ: -4.1, tieZ: -10.2, jonoZ: -16.2, jonoVali: 3.55, jonoSkaala: 0.8,
    riviZ: 2.9, riviVali: 2.5, sarakeVali: 2.72, sarakkeitaNakyvissa: 4,
    seinaL: 2.4, seinaK: 1.9, seinaP: 0.3, seinaVenytys: 1.95, laattaVenytys: 2.3, kansiY: 1.15,
    paikkaX: { 3: -1.62, 1: -0.56, 2: 0.56, 4: 1.62 }, pinoX: { vasen: -1.1, oikea: 1.1 }, pankko: 0.13,
    koukkuYla: 6.1, siltaY: 8.2, nosturiNopeus: 17, laskuS: 0.27, nostoS: 0.22,
    jonoonS: 1.6, laituriinS: 1.25, jonostaS: 0.65, ulosS: 1.8, alustaS: 1.3, iltaKestoS: 300,
  };

  const V = {
    kelta: vari('#d99a16'), musta: vari('#15171b'), teras: vari('#59616b'), tumma: vari('#262b33'), kumi: vari('#121316'), kromi: vari('#c9d2da'),
    puu: vari('#5f5247'), puna: vari('#a83226'), valko: vari('#f1f0ea'), halli: vari('#6e2a22'), lumi: vari('#d5e0f0'), kuusi: vari('#1f4a33'), runko: vari('#4a3323'),
    ikkuna: vari('#ffc477'), iho: vari('#d99b76'), lasi: vari('#1a2735'), pukki: vari('#3d6353'), karmi: vari('#efeee8'), sini: vari('#1d3f58'), yksi: [1, 1, 1], bitumi: vari('#1d1f23'),
  };
  const REKKAVARIT = ['#2a5b6b', '#cfcabd', '#96342a', '#3c5a46', '#b98434', '#40536f'].map(vari);
  const JOULUVALOT = ['#ff4b38', '#ffc53d', '#4fd46b', '#4fa8ff'].map(vari);
  const BETONIT = ['#9a9a96', '#a6a5a0', '#8d8f8f', '#a19d94'].map(vari);
  // Seinäelementin ulkonäkö määräytyy tunnuksen alusta: jokainen tyyppi erottuu yhdellä silmäyksellä.
  const SEINAVARIT = { V: ['#868d95', '#7e858d'].map(vari), SK: ['#d3cec2', '#dad6cc'].map(vari), SKE: ['#b39a62', '#a8905a'].map(vari), AS: ['#66696c', '#707375'].map(vari), AN: ['#66696c', '#707375'].map(vari) };

  // Kuvakartan alueet (pikseleinä 2048 × 2048 -kartassa).
  const K = 2048;
  const ala = (x, y, w, h) => [x / K, y / K, w / K, h / K];
  const ALA = {
    yritys: ala(4, 4, 1016, 120), numerot: { 1: ala(0, 128, 128, 128), 2: ala(128, 128, 128, 128), 3: ala(256, 128, 128, 128), 4: ala(384, 128, 128, 128), vasen: ala(512, 128, 128, 128), oikea: ala(640, 128, 128, 128) },
    kiire: ala(770, 130, 380, 124), laituri: [ala(1154, 130, 380, 124), ala(1538, 130, 380, 124)], alusta: ala(1026, 386, 380, 124),
    hehku: ala(1, 257, 254, 254), savu: ala(257, 257, 254, 254), kiila: ala(513, 257, 254, 254), tahti: ala(769, 257, 254, 254),
    ontelot: ala(1026, 258, 508, 124), varjo: ala(1537, 257, 254, 254), hammer: ala(1026, 4, 1018, 120),
  };
  const LAPPU = { w: 256, h: 96, alkuY: 512, riveja: 16, sarakkeita: 8 };

  const lerp = (a, b, t) => a + (b - a) * t;
  const raja = (x, a, b) => Math.max(a, Math.min(b, x));
  const pehmea = (t) => { t = raja(t, 0, 1); return t * t * (3 - 2 * t); };
  const lahesty = (a, b, nopeus, dt) => lerp(b, a, Math.exp(-nopeus * dt));
  const { T, peliTeksti, desimaali } = window.Kieli;
  const tonnit = (kg) => desimaali(kg / 1000) + ' t';
  const metrit = (mm) => desimaali(mm / 1000) + ' m';
  const hajautus = (teksti) => { let h = 7; for (const c of teksti) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

  function luoKartta(piirto) {
    const k = document.createElement('canvas'); k.width = K; k.height = LAPPU.alkuY;
    const c = k.getContext('2d');
    const teksti = (t, x, y, koko, paino = 800, vali = 0) => {
      c.font = `${paino} ${koko}px "Barlow Condensed", "Arial Narrow", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      if ('letterSpacing' in c) c.letterSpacing = vali + 'px';
      c.fillText(t, x + vali / 2, y);
    };
    // Pihan kyltit valitulla kielellä; kielen vaihtuessa ne maalataan uudelleen samoihin kohtiin.
    const kyltit = () => {
      c.clearRect(0, 0, K, 255); c.clearRect(1024, 390, 512, 122); c.fillStyle = '#fff';
      teksti(S.yritys, 512, 68, 118, 800, 14);
      teksti(T('BETONIELEMENTIT', 'PRECAST CONCRETE'), 1535, 68, 104, 700, T(10, 5));
      ['1', '2', '3', '4', T('V', 'L'), T('O', 'R')].forEach((t, i) => teksti(t, i * 128 + 64, 200, 124));
      teksti(T('KIIRE', 'RUSH'), 960, 198, 124); teksti(T('LAITURI 1', 'DOCK 1'), 1344, 198, 92); teksti(T('LAITURI 2', 'DOCK 2'), 1728, 198, 92); teksti(T('ALUSTA', 'TRAILER'), 1216, 454, 100);
    };
    kyltit();
    const pallo = (x, y, r, vaiheet) => { const g = c.createRadialGradient(x, y, 0, x, y, r); vaiheet.forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`)); c.fillStyle = g; c.fillRect(x - 128, y - 128, 256, 256); };
    pallo(128, 384, 126, [[0, 1], [0.12, 0.55], [0.35, 0.18], [0.7, 0.04], [1, 0]]);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 62; const g = c.createRadialGradient(384 + Math.cos(a) * r, 384 + Math.sin(a) * r, 0, 384 + Math.cos(a) * r, 384 + Math.sin(a) * r, 52); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(256, 256, 256, 256); }
    // Valokiila: kapea ylhäältä, levenee ja himmenee alas.
    const kiila = c.createImageData(254, 254);
    for (let y = 0; y < 254; y++) for (let x = 0; x < 254; x++) {
      const t = y / 253, l = 0.05 + t * 0.44, d = Math.abs(x / 253 - 0.5) / l;
      const i = (y * 254 + x) * 4; kiila.data[i] = kiila.data[i + 1] = kiila.data[i + 2] = 255;
      kiila.data[i + 3] = d < 1 ? 255 * Math.pow(1 - d, 1.4) * Math.pow(1 - t, 1.5) * 0.9 : 0;
    }
    c.putImageData(kiila, 513, 257);
    c.save(); c.translate(896, 384); c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 46 : 112, a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill(); c.restore();
    // Ontelolaatan pään ontelot: tummat soikiot, joiden yläreunassa on varjo.
    for (let i = 0; i < 5; i++) {
      const x = 1026 + 508 * ((i + 0.5) / 5), g = c.createLinearGradient(0, 270, 0, 370);
      g.addColorStop(0, '#050506'); g.addColorStop(1, '#3b3a38'); c.fillStyle = g; c.beginPath(); c.ellipse(x, 320, 35, 43, 0, 0, 7); c.fill();
    }
    const vk = c.createImageData(254, 254);
    for (let y = 0; y < 254; y++) for (let x = 0; x < 254; x++) {
      const r = (v) => { const d = Math.min(v, 253 - v) / 253; return pehmea(d / 0.26); };
      vk.data[(y * 254 + x) * 4 + 3] = 255 * r(x) * r(y);
    }
    c.putImageData(vk, 1537, 257);
    piirto.kartalle(k, 0, 0);

    // Laput ja rekisterikilvet: pieni varasto kartan paikkoja.
    const vapaat = Array.from({ length: LAPPU.riveja * LAPPU.sarakkeita }, (_, i) => i).reverse();
    const lk = document.createElement('canvas'); lk.width = LAPPU.w; lk.height = LAPPU.h;
    const l = lk.getContext('2d');
    return {
      paivitaKyltit() { kyltit(); piirto.kartalle(k, 0, 0); },
      lappu(rivi1, rivi2, kilpi) {
        const nro = vapaat.pop() ?? 0;
        l.clearRect(0, 0, LAPPU.w, LAPPU.h);
        l.fillStyle = '#f7f5ee'; l.beginPath(); l.roundRect(2, 2, 252, 92, 10); l.fill();
        l.textAlign = 'center'; l.textBaseline = 'middle'; l.fillStyle = '#14161a';
        const mahduta = (t, koko, paino, leveys) => { do { l.font = `${paino} ${koko}px "Barlow Condensed", "Arial Narrow", sans-serif`; koko -= 2; } while (l.measureText(t).width > leveys); };
        if (kilpi) {
          l.fillStyle = '#1b4fa0'; l.beginPath(); l.roundRect(2, 2, 34, 92, [10, 0, 0, 10]); l.fill(); l.fillStyle = '#fff'; l.font = '700 26px "Barlow Condensed", sans-serif'; l.fillText('FIN', 19, 74);
          l.fillStyle = '#14161a'; mahduta(rivi1, 78, 700, 205); l.fillText(rivi1, 144, 51);
        } else { mahduta(rivi1, 64, 800, 240); l.fillText(rivi1, 128, 34); mahduta(rivi2, 34, 700, 236); l.fillStyle = '#4a4d52'; l.fillText(rivi2, 128, 76); }
        const x = (nro % LAPPU.sarakkeita) * LAPPU.w, y = LAPPU.alkuY + Math.floor(nro / LAPPU.sarakkeita) * LAPPU.h;
        piirto.kartalle(lk, x, y);
        return { nro, ala: ala(x + 1, y + 1, LAPPU.w - 2, LAPPU.h - 2) };
      },
      vapauta(lappu) { if (lappu) vapaat.push(lappu.nro); },
    };
  }

  // Valaistus iltapäivän viimeisestä auringosta (0) pimeään jouluiltaan (1).
  function ymparisto(ilta) {
    const v = (a, b) => a.map((x, i) => lerp(x, b[i], ilta));
    return {
      aurinko: window.Piirto.yksikko([-0.52, 0.62, 0.42]), aurinkoVari: v([2.55, 1.42, 0.78], [0.16, 0.26, 0.50]),
      taivas: v([0.33, 0.42, 0.68], [0.085, 0.125, 0.27]), maa: v([0.26, 0.21, 0.23], [0.07, 0.07, 0.11]),
      sumu: v([0.92, 0.58, 0.44], [0.075, 0.10, 0.20]), sumuRaja: [15, 46],
      taivasYla: v([0.16, 0.27, 0.52], [0.008, 0.014, 0.05]), taivasAla: v([1.0, 0.56, 0.36], [0.10, 0.10, 0.23]),
      tahdet: raja(ilta * 1.6 - 0.6, 0, 1), lumiVari: v([1, 0.97, 0.95], [0.78, 0.85, 1]),
    };
  }

  function luo(kangas, asetukset = {}) {
    const piirto = window.Piirto.luo(kangas, asetukset);
    if (!piirto) return null;
    const kartta = luoKartta(piirto);
    const kuuntelija = asetukset.tapahtuma || (() => {});

    let peli = null, aika = 0, ilta = 0.35, camX = 0, ikkuna = 0, riveja = 3;
    let vieritys = 0, vieritysNopeus = 0, vieritysMax = 0, tarina = 0, valahdysArvo = 0, valahdysVari = [1, 0, 0], harmaa = 0;
    let esittely = false, kamera = null, laitureita = 1, kiinteaX = null;
    let elementit = new Map(), rekat = new Map(), alustat = new Map(), hiukkaset = [], tehtavat = [];
    const nosturi = { x: 0, z: 1, y: MITAT.koukkuYla, vx: 0, vz: 0, heiluri: 0, heiluriV: 0, kuorma: null, nopeus: 0 };

    // --- Hiukkaset: savu, pöly, lumi ja kipinät ---
    function hiukkanen(o) { if (hiukkaset.length < 160) hiukkaset.push({ ika: 0, max: 1, vx: 0, vy: 0, vz: 0, koko: 0.5, kasvu: 1, a: 0.5, vari: V.lumi, paino: 0, ...o }); }
    function polypilvi(x, y, z, kpl, vari_ = V.lumi, leveys = 1.4) {
      for (let i = 0; i < kpl; i++) { const a = Math.random() * 6.28, r = Math.random(); hiukkanen({ x: x + Math.cos(a) * leveys * r, y: y + 0.1, z: z + Math.sin(a) * leveys * 0.6 * r, vx: Math.cos(a) * 1.8, vy: 0.5 + Math.random(), vz: Math.sin(a) * 1.4, max: 0.5 + Math.random() * 0.5, koko: 0.35, kasvu: 2.2, a: 0.5, vari: vari_, paino: 1.2 }); }
    }
    function kipinat(x, y, z, kpl, varit = [V.ikkuna]) {
      for (let i = 0; i < kpl; i++) { const a = Math.random() * 6.28, n = 2 + Math.random() * 4; hiukkanen({ x, y, z, vx: Math.cos(a) * n, vy: 3 + Math.random() * 4, vz: Math.sin(a) * n, max: 0.6 + Math.random() * 0.6, koko: 0.32, kasvu: 0, a: 1, vari: varit[i % varit.length], paino: 11, hehku: true }); }
    }

    // --- Rekat ja alustat ---
    const jonoX = (i) => camX + (i - (S.jonoMaksimi - 1) / 2) * MITAT.jonoVali;
    const laituriX = (i) => i * MITAT.laituriVali;
    const puoliSuunta = (i) => (laitureita > 1 && i === 0 ? -1 : 1);
    function kaari(a, b, c, t, eteenpain) {
      const u = 1 - t, x = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], z = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
      const dx = u * (b[0] - a[0]) + t * (c[0] - b[0]), dz = u * (b[1] - a[1]) + t * (c[1] - b[1]), e = eteenpain ? -1 : 1;
      return { x, z, ky: Math.atan2(e * dx, e * dz) };
    }
    const laituriKaari = (i, t, eteen) => { const x = laituriX(i), s = puoliSuunta(i) * 15; return kaari([x + s, MITAT.tieZ], [x, MITAT.tieZ], [x, MITAT.laituriZ], t, eteen); };

    function uusiRekka(r) {
      const h = hajautus(r.rekkari);
      return { r, numero: r.kuormakirja.numero, vari: r.musta ? V.musta : REKKAVARIT[h % REKKAVARIT.length], h, kilpi: kartta.lappu(r.rekkari, '', true), vaihe: 'uusi', t: 0, x: camX + 18, z: MITAT.jonoZ, ky: Math.PI, s: MITAT.jonoSkaala, tarina: 0, paikka: -1, akseleita: 2 + S.kalusto.findIndex((k) => k.lyhyt === r.kalusto.lyhyt) };
    }

    // --- Elementit ---
    function vapaaPaikka() {
      const varatut = new Set(); let kpl = 0;
      for (const el of elementit.values()) if (el.rivi != null) { varatut.add(el.rivi + ':' + el.sarake); kpl += 1; }
      const sarakkeita = Math.max(MITAT.sarakkeitaNakyvissa, Math.ceil((kpl + 1) / riveja));
      const vapaat = [];
      for (let s = 0; s < sarakkeita; s++) for (let r = 0; r < riveja; r++) if (!varatut.has(r + ':' + s)) vapaat.push([r, s]);
      return vapaat[Math.floor(Math.random() * vapaat.length)];
    }
    function uusiElementti(e, heti) {
      const h = hajautus(e.tunnus), [rivi, sarake] = vapaaPaikka();
      const el = { e, tila: 'varasto', haluttu: 'varasto', rivi, sarake, siemen: (h % 97) / 9.7, h, ky: 0, venytys: 1, ilmesty: heti ? 1 : -Math.random() * 0.7, vari: (SEINAVARIT[e.alku] || BETONIT)[h % (SEINAVARIT[e.alku] || BETONIT).length] };
      if (e.laji === 'laatta') {
        const L = S.laatta;
        el.pituus = 0.95 + ((e.pituusMm - L.minPituusMm) / (L.maxPituusMm - L.minPituusMm)) * 1.3;
        el.kork = 0.14 + e.korkeusMm / 1000 * 0.85; el.leveys = e.kavennettu ? 1.5 : 2.05;
        el.lappu = kartta.lappu(e.tunnus, `${tonnit(e.painoKg)} · ${metrit(e.pituusMm)}${e.kavennettu ? T(' · KAV.', ' · NARROW') : ''}`);
      } else { el.kork = MITAT.seinaK; el.lappu = kartta.lappu(e.tunnus, `${tonnit(e.painoKg)} · ${peliTeksti(e.tyyppi)}`); }
      elementit.set(e.tunnus, el);
    }
    function poistaElementti(el) { kartta.vapauta(el.lappu); elementit.delete(el.e.tunnus); if (nosturi.kuorma === el) nosturi.kuorma = null; }

    const varastoX = (el) => camX + (el.sarake - (MITAT.sarakkeitaNakyvissa - 1) / 2) * MITAT.sarakeVali - vieritys;
    const varastoZ = (el) => MITAT.riviZ + el.rivi * MITAT.riviVali;
    const varastoY = (el) => (el.e.laji === 'laatta' ? 0.62 : 0.42);
    // Lavan avain: a4102 = vetomestarin alusta, r4102 = rekan oma lava samalle kuormalle.
    const lavanKuva = (avain) => (avain[0] === 'a' ? alustat : rekat).get(Number(avain.slice(1)));
    const lavanMatriisi = (avain) => lavanKuva(avain)?.m;
    function lavapaikka(el) {
      if (el.e.laji === 'seina') { const x = MITAT.paikkaX[el.kohde]; return { x, y: MITAT.kansiY, z: 1.1, ky: Math.PI / 2, kx: x > 0 ? -0.045 : 0.045 }; }
      return { x: MITAT.pinoX[el.kohde], y: MITAT.kansiY + MITAT.pankko + el.alla, z: 1.1, ky: 0, kx: 0 };
    }
    function elementinMatriisi(el) {
      const v = el.venytys, sx = el.e.laji === 'seina' ? v : 1, sz = el.e.laji === 'seina' ? 1 : v;
      if (el.tila === 'lava') {
        const lava = lavanMatriisi(el.lava); if (!lava) return null;
        const p = lavapaikka(el);
        return M.kerro(lava, M.luo(p.x, p.y, p.z, p.ky, p.kx, 0, 1, sx, 1, sz));
      }
      if (el.tila === 'koukku') return M.luo(nosturi.x + Math.sin(nosturi.heiluri) * 1.2, nosturi.y - 0.62 - el.kork, nosturi.z, el.ky, 0, nosturi.heiluri * 0.35, 1, sx, 1, sz);
      const i = pehmea(el.ilmesty);
      return M.luo(varastoX(el), varastoY(el) + (1 - i) * 3.2, varastoZ(el), 0, el.e.laji === 'seina' ? -0.05 : 0, 0, Math.max(0.01, raja(el.ilmesty * 4 + 0.05, 0, 1)), sx, 1, sz);
    }

    // --- Pelin tilan sovitus kuvaan: erot muuttuvat nosturin tehtäviksi ja rekkojen ajoiksi ---
    function sovita(heti = false) {
      if (!peli) return;
      laitureita = peli.laiturit.length;
      const paikat = new Map();
      const lavalta = (tila, numero) => {
        if (tila.tehdas === 'seina') { for (const [k, e] of Object.entries(tila.paikat)) if (e) paikat.set(e.tunnus, { lava: numero, kohde: k, alla: 0 }); return; }
        for (const puoli of ['vasen', 'oikea']) {
          let alla = 0;
          for (const e of tila.pinot[puoli]) { paikat.set(e.tunnus, { lava: numero, kohde: puoli, alla }); alla += 0.14 + e.korkeusMm / 1000 * 0.85 + MITAT.pankko; }
        }
      };
      for (const l of peli.laiturit) if (l.rekka) lavalta(l.tila, 'r' + l.rekka.kuormakirja.numero);
      if (peli.alusta) lavalta(peli.alusta.tila, 'a' + peli.alusta.kuormaNumero);
      for (const a of peli.valmiskuormat) lavalta(a.tila, 'a' + a.kuormaNumero);

      const varastossa = new Set(peli.varasto.map((e) => e.tunnus));
      for (const e of peli.varasto) if (!elementit.has(e.tunnus)) { uusiElementti(e, heti); }
      const otot = [];
      for (const [tunnus, el] of elementit) {
        if (!varastossa.has(tunnus)) {
          if (el.haluttu.startsWith('lava')) continue; // lähtee rekan mukana
          // Rekan mukana poistettu elementti: nosturi unohtaa sen tehtävät, ja koukussa oleva häviää heti.
          tehtavat = tehtavat.filter((x) => x.el !== el);
          if (el.tila === 'koukku') { polypilvi(nosturi.x, nosturi.y - el.kork, nosturi.z, 9, V.lumi, 1.5); poistaElementti(el); }
          else if (el.kuolee == null && el.tila === 'varasto') { el.kuolee = 0; }
          continue;
        }
        const p = paikat.get(tunnus);
        const haluttu = p ? `lava:${p.lava}:${p.kohde}` : peli.koukku?.tunnus === tunnus ? 'koukku' : 'varasto';
        if (haluttu === el.haluttu) continue;
        const vanha = el.haluttu; el.haluttu = haluttu;
        if (haluttu === 'koukku') otot.push(el);
        else if (p && vanha.startsWith('lava')) continue; // valmis alusta siirtyi rekkaan: elementti kulkee alustan mukana
        else if (p) tehtavat.push({ laji: 'lasku', el, ...p });
        else if (vanha === 'koukku') { if (el.rivi == null) [el.rivi, el.sarake] = vapaaPaikka(); tehtavat.push({ laji: 'palautus', el }); }
      }
      for (const el of otot) tehtavat.push({ laji: 'nouto', el });

      // Rekat
      const elossa = new Set();
      peli.jono.forEach((r, i) => {
        elossa.add(r.kuormakirja.numero);
        let v = rekat.get(r.kuormakirja.numero);
        if (!v) { v = uusiRekka(r); rekat.set(v.numero, v); v.vaihe = 'jonoon'; v.t = heti ? 1 : 0; kuuntelija('rekkaSaapuu', { musta: r.musta, kiire: r.kiire, i }); }
        v.paikka = i;
      });
      peli.laiturit.forEach((l, i) => {
        const r = l.rekka; if (!r) return;
        elossa.add(r.kuormakirja.numero);
        let v = rekat.get(r.kuormakirja.numero);
        if (!v) { v = uusiRekka(r); rekat.set(v.numero, v); }
        if (v.laituri == null) { v.laituri = i; v.jonosta = v.vaihe === 'uusi' ? null : { x: v.x, z: v.z }; v.vaihe = v.jonosta ? 'jonosta' : 'laituriin'; v.t = heti && !v.jonosta ? 0.35 : 0; }
        if (r.lahteeS != null) v.valmis = true;
      });
      for (const v of rekat.values()) if (!elossa.has(v.numero) && !v.poistuu) { v.poistuu = true; v.tyhjana = !v.valmis; if (v.laituri == null) { v.jonosta = { x: v.x, z: v.z }; v.vaihe = 'poistoon'; v.t = 0; } }

      // Vetomestarin alustat
      if (peli.alusta && !alustat.has(peli.alusta.kuormaNumero)) {
        alustat.set(peli.alusta.kuormaNumero, { numero: peli.alusta.kuormaNumero, vaihe: 'sisaan', t: 0, laituri: laitureita });
        ikkuna = 99; kuuntelija('vetomestari', {});
      }
      const valmiit = new Set(peli.valmiskuormat.map((a) => a.kuormaNumero));
      for (const a of alustat.values()) {
        const v = rekat.get(a.numero);
        if (peli.alusta?.kuormaNumero === a.numero) { if (a.laituri !== laitureita) a.laituri = laitureita; }
        else if (valmiit.has(a.numero)) { if (a.vaihe === 'paikalla' || a.vaihe === 'sisaan') { a.vaihe = 'pois'; a.t = 0; kuuntelija('vetomestari', {}); } }
        else if (v && v.laituri != null && peli.laiturit.some((l) => l.rekka === v.r && P.onValmis(l.tila, l.rekka.kuormakirja))) { // Rekka saa alustan vasta, kun nosturi on laskenut viimeisen elementin sille.
          v.ilmanLavaa = true;
          if (a.vaihe !== 'kiinni' && !tehtavat.some((x) => x.lava === 'a' + a.numero)) a.vaihe = 'odottaa';
        }
        else if (a.vaihe === 'parkissa' || a.vaihe === 'pois') a.vaihe = 'hukkaan'; // jo viety pois tai matkalla: ei palaa pihalle
        else if (a.vaihe !== 'hukkaan') { a.vaihe = 'hukkaan'; a.t = 0; }
      }
    }

    // --- Nosturi: yksi tehtävä kerrallaan; jono nopeuttaa liikettä, jotta kuva pysyy pelin perässä ---
    function tehtavanPaikka(teht) {
      const el = teht.el;
      if (teht.laji === 'lasku' || el.tila === 'lava') {
        const lava = lavanMatriisi(teht.laji === 'lasku' ? teht.lava : el.lava); if (!lava) return null;
        const p = lavapaikka(teht.laji === 'lasku' ? { e: el.e, kohde: teht.kohde, alla: teht.alla } : el);
        const q = M.piste(lava, p.x, p.y, p.z);
        return { x: q[0], y: q[1] + el.kork + 0.62, z: q[2], ky: p.ky, lava: true };
      }
      return { x: varastoX(el), y: varastoY(el) + el.kork + 0.62, z: varastoZ(el), ky: 0, lava: false };
    }
    // Pois vietävä alusta (t = 0) odottaa nosturia paikallaan, joten sille voi yhä laskea.
    function lavaValmis(avain) { const l = lavanKuva(avain); return !l || l.vaihe === 'laituri' || l.vaihe === 'paikalla' || (['pois', 'hukkaan'].includes(l.vaihe) && l.t === 0); }

    function paivitaNosturi(dt) {
      const vanhaX = nosturi.x, vanhaZ = nosturi.z, vanhaY = nosturi.y;
      const teht = tehtavat[0];
      const kerroin = 1 + Math.max(0, tehtavat.length - 1) * 0.8;
      if (teht) {
        // Jos elementti palautettiin jo ennen tartuntaa, sen vanha paikka on ehtinyt vapautua.
        if (teht.laji === 'palautus' && teht.el.rivi == null && elementit.has(teht.el.e.tunnus)) [teht.el.rivi, teht.el.sarake] = vapaaPaikka();
        const el = teht.el, k = elementit.has(el.e.tunnus) ? tehtavanPaikka(teht) : null;
        if (!k) { tehtavat.shift(); if (el.tila === 'koukku' && nosturi.kuorma === el) nosturi.kuorma = null; return; }
        if (!teht.vaihe) {
          teht.vaihe = 'siirto'; teht.t = 0; teht.x0 = nosturi.x; teht.z0 = nosturi.z; teht.y0 = nosturi.y; teht.ky0 = el.ky; teht.v0 = el.venytys;
          teht.kesto = Math.max(0.16, Math.hypot(k.x - nosturi.x, k.z - nosturi.z) / MITAT.nosturiNopeus);
          if (teht.laji === 'nouto' && el.haluttu === 'koukku') { const s = varastoX(el) - camX; if (el.tila === 'varasto' && Math.abs(s) > 6) vieritys = raja(vieritys + s, 0, vieritysMax); }
        }
        const odota = (teht.laji === 'lasku' && !lavaValmis(teht.lava)) || (teht.laji === 'nouto' && el.tila === 'lava' && !lavaValmis(el.lava));
        teht.t += (dt * kerroin) / teht.kesto;
        if (teht.vaihe === 'siirto') {
          const t = pehmea(teht.t);
          nosturi.x = lerp(teht.x0, k.x, t); nosturi.z = lerp(teht.z0, k.z, t); nosturi.y = lerp(teht.y0, MITAT.koukkuYla, pehmea(teht.t * 2));
          if (teht.laji !== 'nouto') { el.ky = lerp(teht.ky0, k.ky, t); el.venytys = lerp(teht.v0, k.lava ? venytys(el) : 1, t); }
          if (teht.t >= 1) { if (odota) teht.t = 1; else { teht.vaihe = 'lasku'; teht.t = 0; teht.kesto = MITAT.laskuS; } }
        } else if (teht.vaihe === 'lasku') {
          nosturi.x = k.x; nosturi.z = k.z; nosturi.y = lerp(MITAT.koukkuYla, k.y, teht.t < 1 ? 1 - Math.pow(1 - teht.t, 2) : 1);
          if (teht.t >= 1) {
            if (teht.laji === 'nouto') { el.tila = 'koukku'; el.rivi = null; nosturi.kuorma = el; if (el.kuolee != null) el.kuolee = null; kuuntelija('tartunta', { pan: suunta(k.x) }); }
            else {
              nosturi.kuorma = null; el.tila = teht.laji === 'lasku' ? 'lava' : 'varasto'; el.ky = k.ky; el.venytys = k.lava ? venytys(el) : 1;
              if (teht.laji === 'lasku') { el.lava = teht.lava; el.kohde = teht.kohde; el.alla = teht.alla; tarina = Math.max(tarina, 0.16); const l = lavanKuva(teht.lava); if (l) l.tarina = 1; }
              polypilvi(k.x, k.y - el.kork - 0.6, k.z, 9, V.lumi, 1.5);
              kuuntelija(teht.laji === 'lasku' ? 'laskettu' : 'palautettu', { pan: suunta(k.x), paino: el.e.painoKg });
            }
            teht.vaihe = 'nosto'; teht.t = 0; teht.kesto = MITAT.nostoS; teht.y0 = nosturi.y;
          }
        } else {
          nosturi.y = lerp(teht.y0, MITAT.koukkuYla, pehmea(teht.t));
          if (teht.t >= 1) tehtavat.shift();
        }
      } else {
        // Vapaana: kuorma viedään odottamaan laiturien eteen, tyhjä koukku pihan keskelle.
        const kx = camX + (nosturi.kuorma ? 0 : Math.sin(aika * 0.25) * 0.8), kz = nosturi.kuorma ? 0.4 : 1.2;
        nosturi.x = lahesty(nosturi.x, kx, 3.2, dt); nosturi.z = lahesty(nosturi.z, kz, 3.2, dt); nosturi.y = lahesty(nosturi.y, MITAT.koukkuYla, 6, dt);
      }
      const vx = (nosturi.x - vanhaX) / Math.max(dt, 0.001), kiihtyvyys = (vx - nosturi.vx) / Math.max(dt, 0.001);
      nosturi.vx = vx; nosturi.vz = (nosturi.z - vanhaZ) / Math.max(dt, 0.001);
      nosturi.heiluriV += (-raja(kiihtyvyys, -160, 160) * 0.02 - nosturi.heiluri * 42 - nosturi.heiluriV * 4.5) * dt;
      nosturi.heiluri = raja(nosturi.heiluri + nosturi.heiluriV * dt, -0.3, 0.3);
      nosturi.nopeus = Math.hypot(vx, nosturi.vz) + Math.abs(nosturi.y - vanhaY) / Math.max(dt, 0.001) * 0.6;
    }
    const venytys = (el) => (el.e.laji === 'seina' ? MITAT.seinaVenytys : MITAT.laattaVenytys);
    const suunta = (x) => raja((x - camX) / 7, -1, 1);

    function paivitaRekat(dt) {
      const varattu = new Set(tehtavat.filter((t) => t.lava != null || t.el.tila === 'lava').map((t) => t.lava ?? t.el.lava));
      for (const v of rekat.values()) {
        const ajoon = (kesto) => { v.t = Math.min(1, v.t + dt / kesto); return v.t; };
        let liike = false;
        if (v.vaihe === 'jonoon') {
          const t = 1 - Math.pow(1 - ajoon(MITAT.jonoonS), 2), x = jonoX(v.paikka);
          Object.assign(v, kaari([x + 14, MITAT.jonoZ - 5], [x, MITAT.jonoZ - 5], [x, MITAT.jonoZ], t, true)); liike = t < 1; v.s = MITAT.jonoSkaala;
          if (v.t >= 1) v.vaihe = 'jono';
        } else if (v.vaihe === 'jono') { v.x = lahesty(v.x, jonoX(v.paikka), 4, dt); v.z = MITAT.jonoZ; v.ky = Math.PI; }
        else if (v.vaihe === 'jonosta' || v.vaihe === 'poistoon') {
          const s = v.vaihe === 'poistoon' ? (v.x > camX ? 1 : -1) : puoliSuunta(v.laituri), t = ajoon(MITAT.jonostaS) ** 1.5; liike = true;
          Object.assign(v, kaari([v.jonosta.x, v.jonosta.z], [v.jonosta.x, MITAT.tieZ - 0.6], [camX + s * 16, MITAT.tieZ - 0.6], t, true)); v.s = lerp(MITAT.jonoSkaala, 1, t);
          if (v.t >= 1) { if (v.vaihe === 'poistoon') { hyvasti(v); continue; } v.vaihe = 'laituriin'; v.t = 0; }
        } else if (v.vaihe === 'laituriin') {
          const tukossa = [...rekat.values()].some((u) => u !== v && u.laituri === v.laituri && (u.vaihe === 'laituri' || (u.vaihe === 'ulos' && u.t < 0.45)));
          if (!tukossa && v.t === 0) kuuntelija('peruutus', { pan: suunta(laituriX(v.laituri)) });
          const t = pehmea(tukossa ? v.t : ajoon(MITAT.laituriinS)); liike = t > 0 && t < 1; v.s = 1;
          Object.assign(v, laituriKaari(v.laituri, t, false));
          if (v.t >= 1) { v.vaihe = 'laituri'; v.tarina = 0.8; kuuntelija('paikalla', { pan: suunta(v.x), musta: v.r.musta, kiire: v.r.kiire }); }
        } else if (v.vaihe === 'laituri') {
          v.x = laituriX(v.laituri); v.z = MITAT.laituriZ; v.ky = 0;
          if (v.valmis && !v.juhlittu && !varattu.has('r' + v.numero) && !alustat.has(v.numero)) { v.juhlittu = true; kipinat(v.x, 3.6, v.z + 1, 26, JOULUVALOT); kuuntelija('valmis', { numero: v.numero, pan: suunta(v.x), kiire: v.r.kiire, musta: v.r.musta }); }
          if (v.poistuu && !varattu.has('r' + v.numero) && (!alustat.has(v.numero) || v.tyhjana)) { v.vaihe = 'ulos'; v.t = 0; kuuntelija('lahto', { pan: suunta(v.x), poistettu: v.tyhjana }); }
        } else if (v.vaihe === 'ulos') {
          const t = ajoon(MITAT.ulosS) ** 1.7; liike = true;
          Object.assign(v, laituriKaari(v.laituri, 1 - t, false));
          if (v.t >= 1) { hyvasti(v); continue; }
        }
        v.liike = liike; v.tarina = Math.max(0, v.tarina - dt * 2.5);
        const vihainen = !v.poistuu && P.kiroileeko(peli, v.r);
        const tar = Math.sin(aika * 47) * (0.006 + (vihainen ? 0.022 : 0)) + Math.sin(aika * 38) * v.tarina * 0.05;
        v.m = M.luo(v.x, tar, v.z, v.ky, 0, Math.sin(aika * 31) * (vihainen ? 0.008 : 0.001), v.s);
        v.savu = (v.savu || 0) + dt * (liike ? 16 : vihainen ? 7 : 2.4);
        if (v.savu > 1) { v.savu = 0; const p = M.piste(v.m, 1.75, 3.5, -1.95); hiukkanen({ x: p[0], y: p[1], z: p[2], vx: 0.3, vy: 1.3, vz: 0, max: 1.3, koko: 0.28, kasvu: 0.9, a: vihainen || liike ? 0.34 : 0.2, vari: vihainen ? [0.12, 0.11, 0.11] : [0.55, 0.57, 0.62] }); }
        if (liike && Math.random() < dt * 40) { const p = M.piste(v.m, (Math.random() - 0.5) * 4, 0.1, 3.4); hiukkanen({ x: p[0], y: 0.15, z: p[2], vy: 0.8, vx: (Math.random() - 0.5) * 2, max: 0.6, koko: 0.4, kasvu: 1.8, a: 0.4 }); }
      }
      for (const a of alustat.values()) {
        const x = laituriX(a.laituri), kohde = (lx) => (t) => kaari([lx + 15, MITAT.tieZ], [lx, MITAT.tieZ], [lx, MITAT.laituriZ], t, false);
        a.liike = false;
        if (a.vaihe === 'sisaan') { a.t = Math.min(1, a.t + dt / MITAT.alustaS); Object.assign(a, kohde(x)(pehmea(a.t))); a.liike = true; if (a.t >= 1) { a.vaihe = 'paikalla'; kuuntelija('paikalla', { pan: 0.6 }); } }
        else if (a.vaihe === 'paikalla') { a.x = lahesty(a.x, x, 5, dt); a.z = MITAT.laituriZ; a.ky = 0; }
        else if (a.vaihe === 'pois' || a.vaihe === 'hukkaan') { if (!varattu.has('a' + a.numero)) a.t = Math.min(1, a.t + dt / MITAT.alustaS); Object.assign(a, kohde(x)(1 - pehmea(a.t))); a.liike = a.t < 1; if (a.t >= 1) { if (a.vaihe === 'hukkaan') { poistaLavalta('a' + a.numero); alustat.delete(a.numero); } else a.vaihe = 'parkissa'; } }
        else if (a.vaihe === 'odottaa') { const v = rekat.get(a.numero); a.x = 60; a.z = 0; a.ky = 0; if (v?.vaihe === 'laituri') { a.vaihe = 'kiinni'; a.t = 0; kuuntelija('vetomestari', {}); } }
        else if (a.vaihe === 'kiinni') {
          const v = rekat.get(a.numero); a.t = Math.min(1, a.t + dt / 0.9);
          // Valmis alusta liukuu rekan alle takakautta.
          a.x = v ? v.x : 0; a.z = lerp(18, MITAT.laituriZ, 1 - Math.pow(1 - a.t, 2)); a.ky = 0; a.liike = true;
          if (a.t >= 1) { for (const el of elementit.values()) if (el.lava === 'a' + a.numero) el.lava = 'r' + a.numero; alustat.delete(a.numero); if (v) { v.ilmanLavaa = false; v.tarina = 1; } tarina = 0.2; kuuntelija('laskettu', { pan: 0, paino: 9000 }); continue; }
        } else { a.x = 60; a.z = 0; a.ky = 0; }
        a.m = M.luo(a.x ?? 60, 0, a.z ?? 0, a.ky ?? 0);
      }
    }
    function poistaLavalta(avain) { for (const el of [...elementit.values()]) if (el.haluttu.startsWith(`lava:${avain}:`) || (el.tila === 'lava' && el.lava === avain && el.haluttu === 'varasto')) poistaElementti(el); }
    function hyvasti(v) { kartta.vapauta(v.kilpi); poistaLavalta('r' + v.numero); rekat.delete(v.numero); }

    // --- Piirtäjät ---
    const L = (m, x, y, z, a, b, c, v, o) => piirto.laatikko(m, x, y, z, a, b, c, v, o);
    const TARRA_YLOS = M.luo(0, 0, 0, 0, -Math.PI / 2, 0); // tarra makaamaan, luettavissa kameran suunnasta
    function tarraEteen(m, x, y, z, w, h, alue, v, a, o) { piirto.tarra(M.kerro(m, [w, 0, 0, 0, h, 0, 0, 0, 1, x, y, z]), alue, v, a, o); }
    function tarraMaahan(m, x, y, z, w, h, alue, v, a, o) { piirto.tarra(M.kerro(m, [w, 0, 0, 0, 0, -h, 0, 1, 0, x, y, z]), alue, v, a, o); }
    function tarraNokkaan(m, x, y, z, w, h, alue, v, a, o) { piirto.tarra(M.kerro(m, [-w, 0, 0, 0, h, 0, 0, 0, -1, x, y, z]), alue, v, a, o); }
    function hehku(x, y, z, koko, v, a = 1, hohto = 0.6) {
      const o = kamera.oikea, u = kamera.yla, e = kamera.eteen;
      piirto.tarra([o[0] * koko, o[1] * koko, o[2] * koko, u[0] * koko, u[1] * koko, u[2] * koko, e[0], e[1], e[2], x, y, z], ALA.hehku, v, a, { hehku: true, hohto });
    }

    const KYLKI = M.luo(0, 0, 0, 0, 0, Math.PI / 2);
    function pyora(m, x, z, r = 0.47, lev = 0.55) {
      const k = M.kerro(m, [KYLKI[0], KYLKI[1], KYLKI[2], KYLKI[3], KYLKI[4], KYLKI[5], KYLKI[6], KYLKI[7], KYLKI[8], x, r, z]);
      piirto.lierio(k, 0, 0, 0, r, lev, V.kumi, { karheus: 0.9 }); piirto.lierio(k, 0, 0, 0, r * 0.55, lev + 0.04, V.kromi, { karheus: 0.3 });
    }

    function piirraLava(m, tehdas, akseleita, kilpi, seuraava, koukkuTaynna, numerot = true) {
      tarraMaahan(m, 0, 0.03, 0.2, 6, 9.6, ALA.varjo, [0, 0, 0], 0.55, { valaisematon: true });
      L(m, 0, 1.03, 1.1, 4.5, 0.2, 5.7, V.puu, { pinta: 6, r: 0.02 });
      for (const s of [-1, 1]) { L(m, s * 2.25, 1.02, 1.1, 0.1, 0.32, 5.74, V.puna, { r: 0.03, karheus: 0.35 }); L(m, s * 0.75, 0.78, 0.6, 0.22, 0.34, 6.4, V.tumma, { r: 0.03 }); for (let i = 0; i < 4; i++) L(m, s * 2.31, 1.02, -1.2 + i * 1.5, 0.03, 0.08, 0.16, vari('#ffab2e'), { hehku: 1.4, r: 0.01 }); }
      for (let i = 0; i < akseleita; i++) for (const s of [-1, 1]) pyora(m, s * 1.85, 3.1 - i * 1.02);
      L(m, 0, 0.66, 3.93, 4.4, 0.3, 0.1, V.valko, { pinta: 9, siemen: 1.7, r: 0.02 });
      for (const s of [-1, 1]) { L(m, s * 1.85, 0.98, 3.97, 0.5, 0.18, 0.08, vari('#ff2a18'), { hehku: 1.9, r: 0.03 }); }
      if (kilpi) tarraEteen(m, 0, 0.67, 4.0, 1.7, 0.5, kilpi.ala, [0.85, 0.85, 0.85], 1, { valaisematon: true });
      // Etuseinä, jossa yrityksen nimi
      L(m, 0, 2.35, -1.86, 4.5, 2.5, 0.14, V.sini, { r: 0.05, karheus: 0.4, lumi: 0.6 });
      L(m, 0, 3.62, -1.86, 4.6, 0.12, 0.24, V.kromi, { r: 0.04 });
      tarraEteen(m, 0, 3.12, -1.77, 4.2, 0.62, ALA.yritys, [0.95, 0.95, 0.95], 1, { valaisematon: true });
      if (tehdas === 'seina') {
        for (const z of [3.3, 1.1, -1.1]) { L(m, 0, 1.95, z, 0.14, 1.7, 0.14, V.pukki, { r: 0.03, karheus: 0.4 }); L(m, 0, 1.19, z, 4.1, 0.1, 0.16, V.pukki, { r: 0.03 }); }
        L(m, 0, 2.8, 1.1, 0.14, 0.12, 4.6, V.pukki, { r: 0.03, lumi: 1 });
      } else for (const z of [3.1, -0.9]) L(m, 0, MITAT.kansiY + 0.05, z, 4.2, 0.12, 0.18, V.puu, { pinta: 6, r: 0.01 });
      // Kannen numerot ja seuraavan paikan valo
      const kohteet = tehdas === 'seina' ? MITAT.paikkaX : MITAT.pinoX;
      const syke = 0.55 + 0.45 * Math.sin(aika * 5.5);
      if (numerot) for (const [k, x] of Object.entries(kohteet)) {
        const lev = tehdas === 'seina' ? 0.92 : 1.95, on = tehdas === 'seina' ? String(seuraava) === k : koukkuTaynna;
        tarraMaahan(m, x, 1.15, 2.15, 0.95, 1.25, ALA.numerot[k], on ? [1, 0.78, 0.25] : [0.9, 0.88, 0.8], on ? 1 : 0.8, { valaisematon: true });
        if (on) { tarraMaahan(m, x, 1.16, 1.1, lev * 1.5, 7, ALA.hehku, [1, 0.55, 0.08], (koukkuTaynna ? 1 : 0.5) * syke, { hehku: true, hohto: 0.5 }); }
      }
    }

    function piirraOhjaamo(m, v, jonossa) {
      const c = v.vari, musta = v.r.musta, vihainen = !v.poistuu && P.kiroileeko(peli, v.r);
      const kiilto = { karheus: 0.22, r: 0.2, lumi: 0.55 };
      tarraMaahan(m, 0, 0.02, -3, 5.4, 4, ALA.varjo, [0, 0, 0], 0.5, { valaisematon: true });
      L(m, 0, 2.0, -3.02, 3.9, 2.5, 1.7, c, kiilto);
      L(m, 0, 0.72, -3.0, 4.0, 0.5, 1.86, V.tumma, { r: 0.1 });
      L(m, 0, 3.42, -2.8, 3.3, 0.5, 1.1, c, kiilto);
      for (const s of [-1, 1]) { pyora(m, s * 1.65, -3.1, 0.52, 0.6); L(m, s * 1.98, 2.35, -3.2, 0.04, 0.8, 0.9, V.lasi, { pinta: 7, r: 0.04 }); L(m, s * 2.2, 2.45, -3.85, 0.22, 0.75, 0.12, V.musta, { r: 0.05 }); piirto.lierio(m, s * 1.75, 2.6, -1.98, 0.13, 2.9, V.kromi, { karheus: 0.15 }); }
      // Nokka: tuulilasi, kuski tonttulakissa, maski ja valot
      L(m, 0, 2.42, -3.88, 3.45, 0.98, 0.08, V.lasi, { pinta: 7, r: 0.08 });
      const nyokky = vihainen ? Math.sin(aika * 14) * 0.07 : Math.sin(aika * 1.4 + v.h) * 0.02;
      const kx = 0.75, ky = 2.33 + nyokky;
      L(m, kx, ky - 0.32, -3.94, 0.72, 0.34, 0.1, musta ? V.musta : vari('#e07b18'), { r: 0.1 });
      L(m, kx, ky, -3.95, 0.42, 0.42, 0.16, vihainen ? vari('#d8452f') : V.iho, { r: 0.2 });
      if (!musta) { const lakki = M.kerro(m, M.luo(kx, ky + 0.33, -3.95, 0, 0, 0.28)); piirto.lierio(lakki, 0, 0, 0, 0.23, 0.42, V.puna, { kapene: 0.15, sadeZ: 0.1 }); L(m, kx, ky + 0.17, -3.98, 0.5, 0.1, 0.16, V.valko, { r: 0.05 }); }
      L(m, 0, 1.55, -3.9, 2.2, 0.62, 0.1, V.musta, { r: 0.05 });
      for (let i = 0; i < 3; i++) L(m, 0, 1.36 + i * 0.19, -3.97, 2.1, 0.06, 0.04, V.kromi, { r: 0.02, karheus: 0.2 });
      const valo = vihainen && Math.sin(aika * 12) > 0 ? 3.4 : 1.7;
      for (const s of [-1, 1]) {
        L(m, s * 1.5, 1.08, -3.95, 0.56, 0.3, 0.1, musta ? vari('#ff5a3a') : vari('#fff0cf'), { hehku: valo, r: 0.08 });
        if (jonossa || v.liike) { const p = M.piste(m, s * 1.5, 1.08, -4.1); hehku(p[0], p[1], p[2], valo > 2 ? 2.6 : 1.7, musta ? [1, 0.2, 0.1] : [1, 0.86, 0.6], 0.55, 0.5); }
      }
      if (jonossa) piirto.tarra(M.kerro(m, [-5, 0, 0, 0, 0, 4.6, 0, 1, 0, 0, 0.06, -6.3]), ALA.kiila, musta ? [1, 0.25, 0.15] : [1, 0.82, 0.55], 0.42, { hehku: true, hohto: 0.1 });
      // Valokyltti katolla
      L(m, 0, 3.92, -3.3, 3.5, 0.52, 0.3, musta ? V.musta : V.valko, { r: 0.08, hehku: musta ? 0 : 0.35 });
      tarraNokkaan(m, 0, 3.92, -3.47, 3.2, 0.44, ALA.yritys, musta ? [0.9, 0.2, 0.12] : [0.05, 0.13, 0.24], 1, { valaisematon: true });
      if (!musta) for (let i = 0; i < 9; i++) { const k = (i + Math.floor(aika * 2.5)) % 4; L(m, -1.6 + i * 0.4, 1.92 - Math.sin((i / 8) * Math.PI) * 0.16, -3.98, 0.13, 0.13, 0.1, JOULUVALOT[i % 4], { hehku: k < 2 ? 2.6 : 0.3, r: 0.06 }); }
      if (v.r.kiire) {
        const paalla = Math.sin(aika * 9) > 0;
        for (const s of [-1, 1]) { L(m, s * 1.35, 3.95, -2.55, 0.46, 0.4, 0.46, vari('#ff7a00'), { hehku: (s > 0) === paalla ? 4 : 0.4, r: 0.2 }); if ((s > 0) === paalla) { const p = M.piste(m, s * 1.35, 4.05, -2.5); hehku(p[0], p[1], p[2], 3.4, [1, 0.45, 0.05], 0.8, 0.8); } }
        tarraNokkaan(m, 0, 0.72, -3.96, 1.6, 0.5, ALA.kiire, [1, 0.5, 0.05], 1, { valaisematon: true });
      }
    }

    function piirraVetomestari(m) {
      L(m, 0, 0.85, -2.9, 2.9, 0.5, 1.9, V.musta, { pinta: 9, siemen: 1.4, r: 0.08 });
      L(m, -0.5, 1.85, -3.1, 1.7, 1.7, 1.3, V.kelta, { r: 0.16, karheus: 0.3, lumi: 0.5 }); L(m, -0.5, 2.15, -3.1, 1.76, 0.7, 1.05, V.lasi, { pinta: 7, r: 0.06 });
      L(m, 0.85, 1.4, -3.1, 0.8, 0.7, 1.2, V.kelta, { r: 0.1 });
      for (const s of [-1, 1]) for (const z of [-2.4, -3.4]) pyora(m, s * 1.35, z, 0.5, 0.5);
      L(m, -0.5, 2.85, -3.1, 0.3, 0.3, 0.3, vari('#ff9a1f'), { hehku: Math.sin(aika * 10) > 0 ? 4 : 0.5, r: 0.12 });
    }

    function piirraElementti(el, m) {
      const e = el.e, o = { pinta: 1, siemen: el.siemen, karheus: 0.85, r: 0.03, lumi: el.tila === 'varasto' ? 0.75 : 0.35 };
      if (e.laji === 'laatta') {
        const w = el.leveys, h = el.kork, l = el.pituus;
        L(m, 0, h / 2, 0, w, h, l, el.vari, { ...o, lumi: 0.2 });
        tarraEteen(m, 0, h * 0.5, l / 2 + 0.004, w * 0.93, h * 0.72, ALA.ontelot, V.yksi, 1, { valaisematon: true });
        if (e.kavennettu) L(m, w / 2 - 0.05, h / 2, 0, 0.13, h + 0.02, l + 0.02, V.kelta, { pinta: 9, siemen: 2, r: 0.02 });
        const lw = Math.min(w * 0.94, 1.9);
        tarraMaahan(m, 0, h + 0.012, l * 0.5 - Math.min(l, 0.95) * 0.5, lw, Math.min(0.82, l * 0.9) / (el.venytys > 1.2 ? el.venytys * 0.8 : 1), el.lappu.ala, [0.8, 0.8, 0.78], 1, { valaisematon: true });
        return;
      }
      const w = MITAT.seinaL, h = MITAT.seinaK, p = MITAT.seinaP, v = el.vari;
      const q = { ...o, r: 0.012 };
      const ikkuna = e.ikkuna ? [-0.98, -0.18] : null, ovi = e.ovi ? [0.32, 0.92] : null;
      const yla = 1.04;
      // Yksi levy aukkoineen; eristetyssä sisäkuoressa on kaksi: betoni takana ja villa edessä.
      const levy = (z, paksuus, vari_, asu) => {
        if (!ikkuna && !ovi) { L(m, 0, h / 2, z, w, h, paksuus, vari_, asu); return; }
        L(m, 0, (yla + h) / 2, z, w, h - yla, paksuus, vari_, asu);
        let x = -w / 2;
        for (const aukko of [ikkuna, ovi].filter(Boolean)) {
          if (aukko[0] > x) L(m, (x + aukko[0]) / 2, yla / 2, z, aukko[0] - x, yla, paksuus, vari_, asu);
          x = aukko[1];
        }
        L(m, (x + w / 2) / 2, yla / 2, z, w / 2 - x, yla, paksuus, vari_, asu);
        if (ikkuna) L(m, (ikkuna[0] + ikkuna[1]) / 2, 0.16, z, ikkuna[1] - ikkuna[0], 0.32, paksuus, vari_, asu);
      };
      if (e.alku === 'SKE') { levy(-p * 0.2, p * 0.6, BETONIT[1], q); levy(p * 0.3, p * 0.4, v, { ...q, lumi: 0.1, karheus: 1 }); }
      else if (e.alku === 'AS' || e.alku === 'AN') { L(m, 0, (h + 0.95) / 2, 0, w, h - 0.95, p, v, q); L(m, 0, 0.475, 0, w, 0.95, p, V.bitumi, { ...q, lumi: 0.1, karheus: 0.5 }); }
      else levy(0, p, v, ikkuna || ovi ? q : o);
      if (ikkuna || ovi) {
        if (ikkuna) {
          const kx = (ikkuna[0] + ikkuna[1]) / 2, lx = ikkuna[1] - ikkuna[0];
          L(m, kx, 0.68, 0, lx, 0.72, 0.1, V.karmi, { r: 0.02 }); L(m, kx, 0.68, 0.03, lx - 0.14, 0.58, 0.08, V.lasi, { pinta: 7, r: 0.01 }); L(m, kx, 0.68, 0.06, 0.05, 0.6, 0.06, V.karmi, { r: 0.01 });
        }
        if (ovi) { const kx = (ovi[0] + ovi[1]) / 2; for (const s of [ovi[0], ovi[1]]) L(m, s, yla / 2, 0, 0.06, yla, p * 0.8, V.puu, { pinta: 6, r: 0.01 }); L(m, kx, yla - 0.03, 0, ovi[1] - ovi[0], 0.06, p * 0.8, V.puu, { pinta: 6, r: 0.01 }); }
      }
      for (const s of [-0.7, 0.7]) piirto.lierio(m, s, h + 0.06, 0, 0.06, 0.16, V.teras, { karheus: 0.4 });
      tarraEteen(m, 0, 1.47, p / 2 + 0.006, 1.98, 0.74, el.lappu.ala, [0.8, 0.8, 0.78], 1, { valaisematon: true });
    }

    function piirraNosturi() {
      const n = nosturi, y = MITAT.siltaY, I = M.paikka(0, 0, 0);
      for (const s of [-0.3, 0.3]) L(I, camX, y, n.z + s, 17, 0.26, 0.12, V.kelta, { r: 0.03, karheus: 0.35, lumi: 0.5 });
      for (let i = 0; i < 12; i++) L(I, camX - 7.7 + i * 1.4, y - 0.02, n.z, 0.07, 0.08, 0.6, V.tumma, { r: 0.02 });
      for (const s of [-1, 1]) { L(I, camX + s * 7.6, y / 2, n.z, 0.5, y, 0.7, V.kelta, { r: 0.05, karheus: 0.35 }); L(I, camX + s * 7.6, 0.3, n.z, 0.8, 0.5, 2.2, V.musta, { pinta: 9, siemen: 1.4, r: 0.05 }); }
      L(I, n.x, y + 0.24, n.z, 1.2, 0.24, 0.95, V.tumma, { r: 0.06, lumi: 0.4 }); L(I, n.x - 0.2, y + 0.48, n.z, 0.6, 0.28, 0.45, V.puna, { r: 0.08, karheus: 0.3, lumi: 0.6 });
      L(I, n.x, y - 0.2, n.z + 0.42, 0.3, 0.12, 0.16, vari('#fff1d0'), { hehku: 3, r: 0.05 });
      // Köydet ja nostopuomi heiluvat kuorman mukana
      const kx = n.x + Math.sin(n.heiluri) * 1.2, ky = n.y, pit = y - ky;
      for (const s of [-0.16, 0.16]) { const m = M.luo((n.x + kx) / 2 + s, (y + ky) / 2, n.z, 0, 0, -Math.atan2(kx - n.x, pit)); piirto.lierio(m, 0, 0, 0, 0.028, pit, V.musta, { karheus: 0.5 }); }
      const el = n.kuorma, pm = M.luo(kx, ky, n.z, el ? (el.e.laji === 'seina' ? el.ky : 0) : 0, 0, n.heiluri * 0.35);
      L(pm, 0, 0.02, 0, 0.5, 0.42, 0.42, V.kelta, { pinta: 9, siemen: 2.2, r: 0.08 });
      const lev = el ? (el.e.laji === 'seina' ? 1.4 * el.venytys : 1.5) : 1.4;
      L(pm, 0, -0.26, 0, lev + 0.3, 0.16, 0.18, V.kelta, { r: 0.05, karheus: 0.35 });
      for (const s of [-1, 1]) piirto.lierio(pm, (s * lev) / 2, -0.46, 0, 0.03, 0.34, V.kromi, { karheus: 0.3 });
      // Valokeila maahan
      piirto.tarra([5.4, 0, 0, 0, 0, -4.6, 0, 1, 0, n.x, 0.05, n.z], ALA.hehku, [1, 0.85, 0.6], 0.10 + 0.20 * ilta, { hehku: true, hohto: 0 });
    }

    // Liikkumaton ympäristö rakennetaan vain, kun kamera siirtyy laiturilta toiselle.
    function rakennaKiinteat() {
      piirto.aloitaKiinteat();
      const m = M.paikka(camX, 0, 0), k = { kiintea: true }, I = M.paikka(0, 0, 0);
      L(I, camX, -0.5, -8, 70, 1, 64, V.valko, { ...k, pinta: 4, r: 0 });
      // Varaston kiskot ja ratapölkyt
      for (let r = 0; r < riveja; r++) {
        const z = MITAT.riviZ + r * MITAT.riviVali;
        for (const s of [-0.45, 0.45]) L(m, 0, 0.06, z + s, 30, 0.12, 0.09, V.teras, { ...k, r: 0.02, karheus: 0.25 });
        for (let i = -9; i <= 9; i++) L(m, i * 0.8, 0.02, z, 0.24, 0.07, 1.5, V.puu, { ...k, pinta: 6, r: 0.01, lumi: 0.55 });
      }
      // Laiturien merkinnät
      const n = laitureita + (peli?.alusta || [...alustat.values()].some((a) => a.vaihe === 'pois') ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x = laituriX(i);
        for (const s of [-1, 1]) { L(I, x + s * 2.95, 0.012, -3.9, 0.12, 0.02, 8, V.kelta, { ...k, r: 0 }); piirto.lierio(I, x + s * 2.95, 0.5, 0.35, 0.13, 1, V.kelta, { ...k, pinta: 9, siemen: 2.5 }); L(I, x + s * 2.95, 1.05, 0.35, 0.28, 0.16, 0.28, i < laitureita ? vari('#46d46a') : vari('#ffae2e'), { ...k, hehku: 2.2, r: 0.07 }); }
        piirto.tarra([2.2, 0, 0, 0, 0, -0.8, 0, 1, 0, x, 0.03, 0.55], i < laitureita ? ALA.laituri[i] : ALA.alusta, [0.95, 0.75, 0.2], 0.95, { kiintea: true, valaisematon: true });
      }
      for (let i = 0; i < 14; i++) L(m, -15 + i * 2.3, 0.012, MITAT.tieZ, 1.1, 0.02, 0.13, V.valko, { ...k, r: 0 });
      // Halli
      const hz = -22.5;
      L(m, 0, 3.6, hz, 27, 7.2, 5, V.halli, { ...k, pinta: 3, r: 0.02 });
      L(m, 0, 7.35, hz, 27.8, 0.4, 5.8, V.lumi, { ...k, pinta: 2, r: 0.18 });
      L(m, 0, 0.35, hz + 2.55, 27, 0.7, 0.2, V.teras, { ...k, pinta: 1 });
      for (let i = 0; i < 9; i++) { const x = -12 + i * 3; if (Math.abs(x) < 6.2) continue; L(m, x, 3.2, hz + 2.52, 1.7, 1.2, 0.1, V.ikkuna, { ...k, hehku: 1.5, r: 0.02 }); L(m, x, 3.2, hz + 2.6, 0.07, 1.2, 0.06, V.tumma, { ...k, r: 0 }); }
      if (!esittely) {
      L(m, 0, 5.75, hz + 2.6, 11.6, 1.75, 0.25, V.tumma, { ...k, r: 0.08, lumi: 1 });
      piirto.tarra(M.kerro(m, [11, 0, 0, 0, 1.5, 0, 0, 0, 1, 0, 5.75, hz + 2.76]), ALA.yritys, [1, 0.95, 0.85], 1, { kiintea: true, hehku: true, hohto: 0.42 });
      piirto.tarra(M.kerro(m, [5.4, 0, 0, 0, 0.62, 0, 0, 0, 1, 0, 4.45, hz + 2.6]), ALA.hammer, [0.95, 0.8, 0.6], 0.9, { kiintea: true, valaisematon: true });
      }
      // Siilot ja piippu
      for (const [x, h] of [[-9.6, 10.5], [-7.4, 9.4], [9.4, 10]]) { piirto.lierio(m, x, h / 2, hz - 3.4, 1.05, h, vari('#b9c0c6'), { ...k, karheus: 0.4 }); piirto.lierio(m, x, h + 0.45, hz - 3.4, 1.1, 0.9, V.lumi, { ...k, pinta: 2, kapene: 0.15 }); }
      // Metsä
      for (let i = 0; i < 26; i++) { const x = -15 + i * 1.2, z = hz - 7 - ((i * 7) % 5), s = 1.5 + ((i * 13) % 7) * 0.14; kuusi(m, x, z, s, k); }
      kuusi(m, -7.6, -17.2, 1.15, k); kuusi(m, 7.9, -17.4, 1.3, k);
      // Valopylväät
      for (const s of [-1, 1]) { piirto.lierio(m, s * 6.7, 3.4, -11.9, 0.11, 6.8, V.tumma, k); L(m, s * 6.2, 6.8, -11.9, 1.3, 0.14, 0.34, V.tumma, { ...k, lumi: 1 }); L(m, s * 5.9, 6.7, -11.9, 0.7, 0.1, 0.28, vari('#ffd9a0'), { ...k, hehku: 3.4, r: 0.04 }); }
      // Lumipenkat tien varressa
      for (let i = 0; i < 16; i++) L(m, -14 + i * 1.85 + Math.sin(i * 5) * 0.4, 0.05, -12.3 - Math.cos(i * 3) * 0.12, 1.9, 0.5 + 0.16 * Math.sin(i * 9), 0.7, V.lumi, { ...k, pinta: 2, r: 0.3, siemen: i });
      piirto.lataaKiinteat();
    }
    function kuusi(m, x, z, s, k) {
      piirto.lierio(m, x, 0.4 * s, z, 0.2 * s, 0.9 * s, V.runko, k);
      for (let i = 0; i < 4; i++) piirto.lierio(m, x, (1.1 + i * 0.95) * s, z, (1.55 - i * 0.34) * s, 1.45 * s, V.kuusi, { ...k, pinta: 5, kapene: 0.12, lumi: 0.62, siemen: x + i });
    }

    // --- Joka ruudun päivitys ja piirto. alueet: ylä- ja alareunan peittävät paneelit pikseleinä ---
    function ruutu(dt, alueet, piirretaan = true) {
      aika += dt;
      const nakyvia = laitureita + (peli?.alusta || [...alustat.values()].some((a) => ['pois', 'sisaan'].includes(a.vaihe)) ? 1 : 0);
      const maxIkkuna = Math.max(0, nakyvia - 2);
      if (!peli?.alusta && nakyvia <= 2) ikkuna = 0;
      const ik = Math.min(ikkuna, maxIkkuna);
      const kohdeX = peli ? (nakyvia > 1 ? (ik + 0.5) * MITAT.laituriVali : 0) : 0;
      if (Math.abs(camX - kohdeX) > 0.002) { const vanha = camX; camX = Math.abs(camX - kohdeX) < 0.01 ? kohdeX : lahesty(camX, kohdeX, 7, dt); if (!tehtavat.length) nosturi.x += camX - vanha; }

      if (peli) {
        const sarakkeita = Math.max(MITAT.sarakkeitaNakyvissa, ...[...elementit.values()].map((el) => (el.rivi == null ? 0 : el.sarake + 1)));
        vieritysMax = Math.max(0, (sarakkeita - MITAT.sarakkeitaNakyvissa) * MITAT.sarakeVali + (sarakkeita > MITAT.sarakkeitaNakyvissa ? 0.3 : 0));
        vieritys += vieritysNopeus * dt; vieritysNopeus *= Math.exp(-4 * dt);
        if (vieritys < 0 || vieritys > vieritysMax) { vieritys = lahesty(vieritys, raja(vieritys, 0, vieritysMax), 14, dt); vieritysNopeus *= Math.exp(-14 * dt); }
        for (const el of [...elementit.values()]) {
          if (el.ilmesty < 1) { const ennen = el.ilmesty; el.ilmesty = Math.min(1, el.ilmesty + dt / 0.55); if (el.ilmesty === 1 && ennen < 1) polypilvi(varastoX(el), 0.4, varastoZ(el), 5); }
          if (el.kuolee != null) { el.kuolee += dt / 0.45; if (el.rikki == null && el.kuolee >= 1) poistaElementti(el); }
        }
        paivitaRekat(dt); paivitaNosturi(dt);
      } else { nosturi.x = Math.sin(aika * 0.4) * 3; nosturi.z = 1.5 + Math.sin(aika * 0.27) * 2.5; nosturi.y = 5.2 + Math.sin(aika * 0.5) * 0.6; }
      const iltaKohde = esittely ? 0.45 : peli ? raja(peli.aikaS / MITAT.iltaKestoS, 0, 1) : 0.42;
      ilta = lahesty(ilta, iltaKohde, 0.8, dt);

      // Kamera: kallistus loivenee matalalla ruudulla, jotta koko piha mahtuu näkyviin.
      const W = alueet.leveys, H = alueet.korkeus, vapaa = H - alueet.yla - alueet.ala;
      const kallistus = lerp(35, 47, raja((vapaa / W - 0.95) / 0.6, 0, 1)) * Math.PI / 180;
      tarina = Math.max(0, tarina - dt * 0.8);
      const tx = camX + Math.sin(aika * 0.23) * 0.05 + Math.sin(aika * 71) * tarina * 0.5, ty = Math.sin(aika * 83) * tarina * 0.6;
      const kohde = [tx, ty, 4.5], d = MITAT.etaisyys, lev = riveja < 3 && !esittely ? MITAT.leveysMatala : MITAT.leveys;
      const kierto = esittely ? Math.sin(aika * 0.15) * 0.16 : 0;
      const silma = [tx + Math.sin(kierto) * d * Math.cos(kallistus), ty + Math.sin(kallistus) * d, 4.5 + Math.cos(kierto) * Math.cos(kallistus) * d];
      let k0 = piirto.kamera(silma, kohde, lev, 0);
      const etu = MITAT.riviZ + (riveja - 1) * MITAT.riviVali + 1.05;
      const y0 = k0.ruudulle(camX, 0, etu)[1];
      kamera = piirto.kamera(silma, kohde, lev, (y0 - (H - alueet.ala - 4) / H) * 2);

      const y = ymparisto(ilta);
      y.aika = aika; y.horisontti = 1 - kamera.ruudulle(camX, 0, -40)[1];
      if (kiinteaX !== camX + nakyvia * 100 + laitureita * 1000 + riveja * 1e4) { rakennaKiinteat(); kiinteaX = camX + nakyvia * 100 + laitureita * 1000 + riveja * 1e4; }
      piirto.aloita();

      const valoteho = 0.55 + ilta * 0.75;
      y.valot = [
        { p: [nosturi.x, 7.4, nosturi.z + 0.6], r: 12, v: [2.3 * valoteho, 1.9 * valoteho, 1.35 * valoteho] },
        { p: [camX - 5.6, 6.3, -11.2], r: 15, v: [3.4 * valoteho, 2.1 * valoteho, 1.0 * valoteho] }, { p: [camX + 5.6, 6.3, -11.2], r: 15, v: [3.4 * valoteho, 2.1 * valoteho, 1.0 * valoteho] },
        { p: [camX, 5.4, -17.4], r: 11, v: [2.2 * valoteho, 1.7 * valoteho, 1.2 * valoteho] },
      ];
      for (const s of [-1, 1]) hehku(camX + s * 5.9, 6.6, -11.7, 3.2, [1, 0.72, 0.4], 0.35 + 0.3 * ilta, 0.4);

      // Jouluvalot hallin räystäässä ja koristekuusessa
      const I = M.paikka(0, 0, 0);
      for (let i = 0; i < 34; i++) { const x = camX - 9.9 + i * 0.6; L(I, x, 6.95 - Math.abs(Math.sin(i * 0.785)) * 0.28, -19.75, 0.2, 0.24, 0.2, JOULUVALOT[i % 4], { hehku: (i + Math.floor(aika * 2)) % 4 < 2 ? 3 : 0.5, r: 0.1 }); }
      for (const [kx, kz, s] of [[-7.6, -17.2, 1.15], [7.9, -17.4, 1.3]]) {
        for (let i = 0; i < 22; i++) { const t = i / 22, a = t * 19, r = (1.5 - t * 1.25) * s; L(I, camX + kx + Math.cos(a) * r, (0.75 + t * 3.6) * s, kz + Math.sin(a) * r, 0.17, 0.17, 0.17, JOULUVALOT[i % 4], { hehku: Math.sin(aika * 3 + i * 1.7) > -0.3 ? 3 : 0.4, r: 0.08 }); }
        hehku(camX + kx, 5.0 * s, kz, 1.8, [1, 0.8, 0.35], 0.9, 0.7);
      }

      if (peli) {
        for (const v of rekat.values()) {
          if (!v.m) continue;
          const laituri = v.laituri != null ? peli.laiturit[v.laituri] : null, oma = laituri?.rekka?.kuormakirja.numero === v.numero && v.vaihe === 'laituri' && !v.valmis;
          if (!v.ilmanLavaa) piirraLava(v.m, peli.tehdas, v.akseleita, v.kilpi, oma ? P.seuraavaKohde(laituri.tila) : null, oma && !!peli.koukku, v.vaihe === 'laituri');
          piirraOhjaamo(v.m, v, v.vaihe === 'jono' || v.vaihe === 'jonoon' || v.vaihe === 'jonosta');
          if (v.r.kiire && y.valot.length < 6) y.valot.push({ p: [v.x, 4.6, v.z + 1], r: 8, v: Math.sin(aika * 9) > 0 ? [4, 1.4, 0.1] : [1.4, 0.5, 0.1] });
        }
        for (const a of alustat.values()) {
          if (!a.m || a.vaihe === 'parkissa' || a.vaihe === 'odottaa') continue;
          const oma = peli.alusta?.kuormaNumero === a.numero && a.vaihe === 'paikalla';
          const valmis = oma && P.onValmis(peli.alusta.tila, peli.alusta.kuormakirja);
          piirraLava(a.m, peli.tehdas, 2, null, oma && !valmis ? P.seuraavaKohde(peli.alusta.tila) : null, oma && !valmis && !!peli.koukku);
          if (a.vaihe !== 'kiinni') piirraVetomestari(a.m);
        }
        for (const el of elementit.values()) {
          if (el.tila === 'varasto') {
            const x = varastoX(el); if (Math.abs(x - camX) > 9) continue;
            const I2 = M.paikka(x, 0, varastoZ(el));
            // Kiskovaunu elementin alla
            L(I2, 0, 0.3, 0, 2.5, 0.16, 0.95, V.tumma, { r: 0.03, lumi: 0.35 });
            for (const s of [-0.85, 0.85]) for (const q of [-0.45, 0.45]) piirto.lierio(M.luo(x + s, 0.2, varastoZ(el) + q, 0, Math.PI / 2, 0), 0, 0, 0, 0.17, 0.1, V.teras, { karheus: 0.3 });
            if (el.e.laji === 'laatta') for (const s of [-0.36, 0.36]) L(I2, 0, 0.5, s, 2, 0.24, 0.14, V.puu, { pinta: 6, r: 0.01 });
            else for (const s of [-1.12, 1.12]) L(I2, s, 0.72, -0.24, 0.1, 0.9, 0.1, V.kelta, { r: 0.02 });
            tarraMaahan(I2, 0, 0.025, 0, 3.1, 1.8, ALA.varjo, [0, 0, 0], 0.4, { valaisematon: true });
            if (el.kuolee != null) { const m = M.luo(x, varastoY(el) - el.kuolee * 0.4, varastoZ(el), 0, 0, el.kuolee * 0.25, Math.max(0.01, 1 - el.kuolee)); piirraElementti(el, m); continue; }
          }
          const m = elementinMatriisi(el); if (m) piirraElementti(el, m);
        }
      }
      piirraNosturi();

      // Hiukkaset
      hiukkaset = hiukkaset.filter((h) => (h.ika += dt) < h.max);
      for (const h of hiukkaset) {
        h.vy -= h.paino * dt; h.x += h.vx * dt; h.y = Math.max(0.05, h.y + h.vy * dt); h.z += h.vz * dt;
        const t = h.ika / h.max, s = h.koko * (1 + h.kasvu * t) * (h.lohkare ? 1 : 1);
        if (h.lohkare) { L(M.luo(h.x, h.y, h.z, h.ika * 7, h.ika * 9, 0, 1 - t * 0.5), 0, 0, 0, h.koko, h.koko * 0.7, h.koko * 0.8, h.vari, { pinta: 1, siemen: h.koko * 9, r: 0.02 }); continue; }
        const o = kamera.oikea, u = kamera.yla, e = kamera.eteen;
        piirto.tarra([o[0] * s, o[1] * s, o[2] * s, u[0] * s, u[1] * s, u[2] * s, e[0], e[1], e[2], h.x, h.y, h.z], h.hehku ? ALA.hehku : ALA.savu, h.vari, h.a * (1 - t), h.hehku ? { hehku: true, hohto: 0.9 } : { valaisematon: true });
      }
      valahdysArvo = Math.max(0, valahdysArvo - dt * 2.4); harmaa = lahesty(harmaa, peli?.ohi ? 0.75 : 0, 2, dt);
      y.valahdys = valahdysVari.map((x) => x * valahdysArvo * 0.55); y.harmaa = harmaa;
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
        peli = uusi; riveja = rivimaara; elementit = new Map(); rekat = new Map(); alustat = new Map(); hiukkaset = []; tehtavat = [];
        vieritys = 0; vieritysNopeus = 0; ikkuna = 0; laitureita = 1; ilta = esittely ? 0.45 : 0; nosturi.kuorma = null; harmaa = 0; kiinteaX = null;
        sovita(true);
      },
      sovita, ruutu,
      koko: piirto.koko,
      // Napautuksen osuma varaston elementtiin: palauttaa tunnuksen tai null. Koordinaatit 0…1.
      osuma(px, py) {
        if (!kamera) return null;
        let paras = null, parasZ = -99;
        for (const el of elementit.values()) {
          if (el.haluttu !== 'varasto' || el.rivi == null || el.kuolee != null) continue;
          const r = this.elementinRuutu(el.e.tunnus);
          if (px >= r.x0 && px <= r.x1 && py >= r.y0 && py <= r.y1 && varastoZ(el) > parasZ) { paras = el.e.tunnus; parasZ = varastoZ(el); }
        }
        return paras;
      },
      elementinRuutu(tunnus) {
        const el = elementit.get(tunnus); if (!el || el.rivi == null || !kamera) return null;
        const x = varastoX(el), z = varastoZ(el), seina = el.e.laji === 'seina', w = MITAT.sarakeVali / 2;
        const yla = seina ? kamera.ruudulle(x, varastoY(el) + el.kork, z) : kamera.ruudulle(x, varastoY(el) + el.kork, z - el.pituus / 2);
        const ala_ = kamera.ruudulle(x, seina ? 0.1 : 0.4, z + (seina ? 0.3 : el.pituus / 2));
        return { x0: kamera.ruudulle(x - w, 1, z)[0], x1: kamera.ruudulle(x + w, 1, z)[0], y0: yla[1], y1: ala_[1] };
      },
      paivitaKyltit: kartta.paivitaKyltit,
      vierita(dxPx, leveysPx) { vieritys -= (dxPx / leveysPx) * MITAT.leveys; vieritysNopeus = 0; if (vieritys < -1) vieritys = -1; if (vieritys > vieritysMax + 1) vieritys = vieritysMax + 1; },
      heita(nopeusPx, leveysPx) { vieritysNopeus = raja((-nopeusPx / leveysPx) * MITAT.leveys, -26, 26); },
      vieritykseen(tunnus) { const el = elementit.get(tunnus); if (el && el.rivi != null) { vieritys = raja((el.sarake - 1.5) * MITAT.sarakeVali, 0, vieritysMax); vieritysNopeus = 0; } },
      get vieritys() { return { nyt: vieritys, max: vieritysMax }; },
      // Lastauspaikkojen kosketusalueet: { avain, x, y, w, h } suhteessa ruutuun.
      lavaAlueet() {
        if (!peli || !kamera) return [];
        const tulos = [];
        const lisaa = (x, tiedot) => {
          const n = peli.tehdas === 'seina' ? [3, 1, 2, 4] : ['vasen', 'oikea'], puolikas = 2.75;
          const a = kamera.ruudulle(x - puolikas, 1.2, -1.2), b = kamera.ruudulle(x + puolikas, 1.2, -1.2);
          const y0 = kamera.ruudulle(x, 3.2, -5.2)[1], y1 = kamera.ruudulle(x, 0.6, 0.1)[1], w = (b[0] - a[0]) / n.length;
          n.forEach((kohde, i) => tulos.push({ ...tiedot, kohde: String(kohde), x: a[0] + i * w, y: y0, w, h: y1 - y0 }));
        };
        peli.laiturit.forEach((l, i) => { if (l.rekka && l.rekka.lahteeS == null) lisaa(laituriX(i), { alue: 'rekka', laituri: i }); });
        if (peli.alusta) lisaa(laituriX(laitureita), { alue: 'alusta', laituri: 0 });
        return tulos;
      },
      rekanPaikka(numero) {
        const v = rekat.get(numero); if (!v?.m || !kamera) return null;
        const p = M.piste(v.m, 0, 4.4, -3.5), q = M.piste(v.m, 0, 0, -4.4);
        return { vaihe: v.vaihe, yla: kamera.ruudulle(...p), ala: kamera.ruudulle(...q) };
      },
      laituriPaikka(i) { return kamera ? kamera.ruudulle(laituriX(i), 2, -3) : [0.5, 0.5]; },
      get ikkunat() { const n = laitureita + (peli?.alusta ? 1 : 0); return { nyt: Math.min(ikkuna, Math.max(0, n - 2)), max: Math.max(0, n - 2) }; },
      asetaIkkuna(i) { ikkuna = i; },
      valahda(vari_ = [1, 0.05, 0.02]) { valahdysArvo = 1; valahdysVari = vari_; },
      tarise(maara) { tarina = maara; },
      // Nosturi rikkoi elementin: sirpaleet lentävät siitä kohdasta, jossa elementti oli.
      riko(tunnus) {
        const el = elementit.get(tunnus); if (!el) return;
        const x = varastoX(el), z = varastoZ(el);
        for (let i = 0; i < 26; i++) hiukkanen({ x: x + (Math.random() - 0.5) * 2.2, y: 0.5 + Math.random() * 1.6, z, vx: (Math.random() - 0.5) * 6, vy: 2 + Math.random() * 5, vz: Math.random() * 5 - 1.5, max: 0.9 + Math.random() * 0.6, koko: 0.16 + Math.random() * 0.34, kasvu: 0, vari: el.vari, paino: 16, lohkare: true });
        polypilvi(x, 0.8, z, 18, [0.55, 0.53, 0.5], 1.6);
        poistaElementti(el); tarina = 0.35;
        return suunta(x);
      },
      get nosturi() { return { nopeus: nosturi.nopeus, pan: suunta(nosturi.x), kuormassa: !!nosturi.kuorma }; },
      get kiireinen() { return tehtavat.length > 0; },
      get alustoja() { return alustat.size; },
      get tehtavia() { return tehtavat.length; },
    };
  }

  window.Nakyma = { luo, MITAT };
})();
