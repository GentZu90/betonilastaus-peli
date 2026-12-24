// Betonilastaus 2.0: musiikki ja äänet. Kaikki soittimet ja tehosteet lasketaan itse Web Audiolla, ilman äänitiedostoja.
// Sävelmät ovat tekijänoikeusvapaita: Jingle Bells (Pierpont 1857), Deck the Halls ja Good King Wenceslas (perinteisiä).
(function () {
  'use strict';

  const VOIMA = { musiikki: 0.55, tehoste: 1.4, taustat: 0.5 };
  const PERUS = { bpm: 160, swing: 0.62 };
  let ctx = null,
    tila = 'paalla',
    soi = false,
    ajastin = null,
    tempo = PERUS.bpm;
  let vayla = {},
    naytteet = null,
    moottorit = null;
  let seuraava = 0,
    isku = 0,
    kappale = 0,
    melodiaI = 0,
    melodiaIsku = 0,
    taukoaMusiikki = false;

  // --- Sävelmät: [MIDI-sävel (0 = tauko), kesto iskuina]. Kaikki 4/4. Soinnut: yksi tai kaksi tahtia kohden. ---
  const JB_ALKU = [
    [64, 1],
    [64, 1],
    [64, 2],
    [64, 1],
    [64, 1],
    [64, 2],
    [64, 1],
    [67, 1],
    [60, 1.5],
    [62, 0.5],
    [64, 4],
    [65, 1],
    [65, 1],
    [65, 1.5],
    [65, 0.5],
    [65, 1],
    [64, 1],
    [64, 1],
    [64, 0.5],
    [64, 0.5],
  ];
  const JB_KERTO = [
    ...JB_ALKU,
    [64, 1],
    [62, 1],
    [62, 1],
    [64, 1],
    [62, 2],
    [67, 2],
    ...JB_ALKU,
    [67, 1],
    [67, 1],
    [65, 1],
    [62, 1],
    [60, 4],
  ];
  const JB_SAE = [
    [55, 1],
    [64, 1],
    [62, 1],
    [60, 1],
    [55, 3],
    [55, 0.5],
    [55, 0.5],
    [55, 1],
    [64, 1],
    [62, 1],
    [60, 1],
    [57, 4],
    [57, 1],
    [65, 1],
    [64, 1],
    [62, 1],
    [59, 4],
    [67, 1],
    [67, 1],
    [65, 1],
    [62, 1],
    [64, 4],
    [55, 1],
    [64, 1],
    [62, 1],
    [60, 1],
    [55, 4],
    [55, 1],
    [64, 1],
    [62, 1],
    [60, 1],
    [57, 3],
    [57, 1],
    [57, 1],
    [65, 1],
    [64, 1],
    [62, 1],
    [67, 1],
    [67, 1],
    [67, 1],
    [67, 1],
    [69, 1],
    [67, 1],
    [65, 1],
    [62, 1],
    [60, 2],
    [67, 2],
  ];
  const DH_SAE = [
    [67, 1.5],
    [65, 0.5],
    [64, 1],
    [62, 1],
    [60, 1],
    [62, 1],
    [64, 1],
    [60, 1],
    [62, 0.5],
    [64, 0.5],
    [65, 0.5],
    [62, 0.5],
    [64, 1.5],
    [62, 0.5],
    [60, 1],
    [59, 1],
    [60, 2],
  ];
  const DH = [
    ...DH_SAE,
    ...DH_SAE,
    [62, 1.5],
    [64, 0.5],
    [65, 1],
    [62, 1],
    [64, 1.5],
    [65, 0.5],
    [67, 1],
    [62, 1],
    [64, 0.5],
    [66, 0.5],
    [67, 1],
    [69, 0.5],
    [71, 0.5],
    [72, 1],
    [71, 1],
    [69, 1],
    [67, 2],
    [67, 1.5],
    [65, 0.5],
    [64, 1],
    [62, 1],
    [60, 1],
    [62, 1],
    [64, 1],
    [60, 1],
    [69, 0.5],
    [69, 0.5],
    [69, 0.5],
    [69, 0.5],
    [67, 1.5],
    [65, 0.5],
    [64, 1],
    [62, 1],
    [60, 2],
  ];
  const GK_A = [
    [60, 1],
    [60, 1],
    [60, 1],
    [62, 1],
    [60, 1],
    [60, 1],
    [55, 2],
    [57, 1],
    [55, 1],
    [57, 1],
    [59, 1],
    [60, 2],
    [60, 2],
  ];
  const GK = [
    ...GK_A,
    ...GK_A,
    [67, 1],
    [65, 1],
    [64, 1],
    [62, 1],
    [64, 1],
    [62, 1],
    [60, 2],
    [57, 1],
    [55, 1],
    [57, 1],
    [59, 1],
    [60, 2],
    [60, 2],
    [55, 1],
    [55, 1],
    [57, 1],
    [59, 1],
    [60, 1],
    [60, 1],
    [62, 2],
    [67, 1],
    [65, 1],
    [64, 1],
    [62, 1],
    [60, 2],
    [65, 2],
    [60, 4],
  ];
  const KAPPALEET = [
    { savel: JB_SAE, soinnut: 'C|C|C|F|Dm|G|G7|C|C|C|C|F|Dm|G7|G7|C G7', siirto: 5, soitin: 'klarinetti' },
    { savel: JB_KERTO, soinnut: 'C|C|C|C7|F|C|D7|G7|C|C|C|C7|F|C|G7|C', siirto: 5, soitin: 'kellot' },
    { savel: DH, soinnut: 'C|C|G7 C|G7 C|C|C|G7 C|G7 C|G7|C|C G|D7 G|C|C|F C|G7 C', siirto: 3, soitin: 'kellot' },
    {
      savel: GK,
      soinnut: 'C|C Em|F G7|C|C|C Em|F G7|C|C G7|C|F G7|C|Em F|C G|C G7|C F|C',
      siirto: 7,
      soitin: 'klarinetti',
    },
    { savel: JB_KERTO, soinnut: 'C|C|C|C7|F|C|D7|G7|C|C|C|C7|F|C|G7|C', siirto: 7, soitin: 'molemmat' },
  ].map((k) => ({ ...k, tahdit: k.soinnut.split('|').map((t) => t.split(' ')) }));
  const JUURET = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function sointu(nimi) {
    const juuri = JUURET[nimi[0]],
      molli = nimi.includes('m'),
      sept = nimi.includes('7');
    return { juuri, savelet: [0, molli ? 3 : 4, 7, sept ? 10 : 9].map((x) => juuri + x) };
  }
  const taajuus = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  // --- Näytteiden laskenta ---
  function puskuri(sekunteja, laske, kanavia = 1) {
    const n = Math.floor(sekunteja * ctx.sampleRate),
      b = ctx.createBuffer(kanavia, n, ctx.sampleRate);
    for (let k = 0; k < kanavia; k++) laske(b.getChannelData(k), ctx.sampleRate, k);
    let huippu = 0;
    for (let k = 0; k < kanavia; k++) for (const x of b.getChannelData(k)) huippu = Math.max(huippu, Math.abs(x));
    if (huippu > 0)
      for (let k = 0; k < kanavia; k++) {
        const d = b.getChannelData(k);
        for (let i = 0; i < d.length; i++) d[i] *= 0.9 / huippu;
      }
    return b;
  }
  const kohina = () => Math.random() * 2 - 1;
  // Kielisoitin (Karplus–Strong): näpäys viivelinjassa, joka vaimenee kuten oikea kieli.
  function kieli(midi, kesto, vaimennus, kirkkaus) {
    return puskuri(kesto, (d, sr) => {
      const jakso = sr / taajuus(midi),
        n = Math.floor(jakso),
        linja = new Float32Array(n + 1);
      let ed = 0;
      for (let i = 0; i <= n; i++) {
        ed += (kohina() - ed) * kirkkaus;
        linja[i] = ed;
      }
      let p = 0;
      const osa = jakso - n;
      for (let i = 0; i < d.length; i++) {
        const a = linja[p],
          b = linja[(p + 1) % (n + 1)];
        d[i] = a;
        linja[p] = (a * (1 - osa * 0.5) + b * osa * 0.5) * 0.5 * vaimennus + (a + b) * 0.25 * vaimennus;
        p = (p + 1) % (n + 1);
      }
      const loppu = Math.floor(sr * 0.05);
      for (let i = 0; i < loppu; i++) d[d.length - 1 - i] *= i / loppu;
    });
  }
  // Metalliset ja kiviset iskut: joukko vaimenevia ominaisvärähtelyjä.
  function isku_(sekunteja, osat, kohinaMaara = 0, kohinaVaimennus = 60) {
    return puskuri(sekunteja, (d, sr) => {
      const v = osat.map(() => Math.random() * 6.28);
      let lp = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        let s = 0;
        osat.forEach(([f, a, k], j) => {
          s += Math.sin(6.2832 * f * t + v[j]) * a * Math.exp(-k * t);
        });
        lp += (kohina() - lp) * 0.5;
        d[i] = (s + lp * kohinaMaara * Math.exp(-kohinaVaimennus * t)) * Math.min(1, t * 900);
      }
    });
  }

  function laskeNaytteet() {
    return {
      kello: puskuri(2.4, (d, sr) => {
        const f = taajuus(72);
        for (let i = 0; i < d.length; i++) {
          const t = i / sr;
          d[i] =
            (Math.sin(6.2832 * f * t) * Math.exp(-2.3 * t) +
              0.32 * Math.sin(6.2832 * f * 4.0 * t) * Math.exp(-7 * t) +
              0.14 * Math.sin(6.2832 * f * 9.9 * t) * Math.exp(-18 * t) +
              0.1 * Math.sin(6.2832 * f * 2.002 * t) * Math.exp(-4 * t)) *
            Math.min(1, t * 700);
        }
      }),
      kitara: kieli(55, 1.2, 0.988, 0.5),
      basso: kieli(36, 1.6, 0.994, 0.18),
      kulkuset: puskuri(0.32, (d, sr) => {
        const osat = Array.from({ length: 16 }, () => [
          3900 + Math.random() * 6200,
          Math.random() * 6.28,
          Math.random() * 0.035,
          24 + Math.random() * 26,
        ]);
        for (let i = 0; i < d.length; i++) {
          const t = i / sr;
          let s = 0;
          for (const [f, v, alku, k] of osat)
            if (t > alku) s += Math.sin(6.2832 * f * t + v) * Math.exp(-k * (t - alku));
          d[i] = s;
        }
      }),
      harja: puskuri(0.26, (d, sr) => {
        let a = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / sr,
            n = kohina();
          a += (n - a) * 0.35;
          d[i] = (n - a) * Math.min(1, t * 60) * Math.exp(-15 * t);
        }
      }),
      symbaali: puskuri(0.5, (d, sr) => {
        const f = [5123, 6411, 7687, 8933, 10211];
        let a = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / sr,
            n = kohina();
          a += (n - a) * 0.6;
          d[i] =
            ((n - a) * 0.5 + f.reduce((s, x, j) => s + Math.sin(6.2832 * x * t + j), 0) * 0.07) *
            Math.exp(-9 * t) *
            Math.min(1, t * 900);
        }
      }),
      kalahdus: isku_(
        0.8,
        [
          [412, 0.7, 9],
          [987, 1, 11],
          [1621, 0.7, 14],
          [2743, 0.55, 20],
          [4180, 0.3, 30],
        ],
        0.7,
        90,
      ),
      koukku: isku_(
        0.4,
        [
          [1240, 0.8, 22],
          [2210, 0.7, 26],
          [3570, 0.4, 34],
        ],
        0.5,
        120,
      ),
      tomahdys: puskuri(0.9, (d, sr) => {
        let lp = 0,
          lp2 = 0,
          vaihe = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / sr;
          vaihe += (6.2832 * (44 + 70 * Math.exp(-28 * t))) / sr;
          lp += (kohina() - lp) * 0.09;
          lp2 += (kohina() - lp2) * 0.35;
          d[i] = Math.sin(vaihe) * Math.exp(-8 * t) + lp * 2.4 * Math.exp(-13 * t) + lp2 * 0.5 * Math.exp(-38 * t);
        }
      }),
      murtuma: puskuri(1.9, (d, sr) => {
        let lp = 0,
          bp = 0;
        const rakeet = Array.from({ length: 46 }, () => [
          Math.pow(Math.random(), 1.8) * 1.4,
          500 + Math.random() * 2600,
          0.15 + Math.random() * 0.5,
          30 + Math.random() * 60,
        ]);
        for (let i = 0; i < d.length; i++) {
          const t = i / sr;
          const n = kohina();
          lp += (n - lp) * 0.12;
          bp += (n - bp) * 0.5;
          let s =
            Math.sin(6.2832 * 52 * t) * Math.exp(-9 * t) * 0.9 +
            lp * 2.6 * Math.exp(-5 * t) +
            (n - bp) * 0.9 * Math.exp(-24 * t);
          for (const [alku, f, a, k] of rakeet)
            if (t > alku) {
              const u = t - alku;
              if (u < 0.2) s += Math.sin(6.2832 * f * u) * a * Math.exp(-k * u) * (0.6 + 0.4 * kohina());
            }
          d[i] = s;
        }
      }),
      kohina: puskuri(3, (d) => {
        let a = 0;
        for (let i = 0; i < d.length; i++) {
          a = a * 0.97 + kohina() * 0.03;
          d[i] = a * 2 + kohina() * 0.12;
        }
      }),
      kaiku: puskuri(
        2.3,
        (d, sr) => {
          let lp = 0;
          for (let i = 0; i < d.length; i++) {
            const t = i / sr;
            lp += (kohina() - lp) * (0.75 * Math.exp(-1.5 * t) + 0.06);
            d[i] = (t < 0.012 ? 0 : lp) * Math.exp(-3.1 * t);
          }
        },
        2,
      ),
    };
  }

  function rakenna(konteksti) {
    ctx = konteksti;
    naytteet = laskeNaytteet();
    const g = (arvo, kohde) => {
      const x = ctx.createGain();
      x.gain.value = arvo;
      if (kohde) x.connect(kohde);
      return x;
    };
    const rajoitin = ctx.createDynamicsCompressor();
    rajoitin.threshold.value = -4;
    rajoitin.ratio.value = 18;
    rajoitin.attack.value = 0.002;
    rajoitin.release.value = 0.12;
    rajoitin.knee.value = 3;
    rajoitin.connect(ctx.destination);
    vayla.paa = g(0.82, rajoitin);
    const liima = ctx.createDynamicsCompressor();
    liima.threshold.value = -20;
    liima.ratio.value = 2.6;
    liima.attack.value = 0.02;
    liima.release.value = 0.22;
    liima.connect(vayla.paa);
    vayla.vaimennus = g(1, liima);
    vayla.musiikki = g(VOIMA.musiikki, vayla.vaimennus);
    vayla.tehoste = g(VOIMA.tehoste, vayla.paa);
    vayla.taustat = g(VOIMA.taustat, vayla.paa);
    const kaiku = ctx.createConvolver();
    kaiku.normalize = true;
    kaiku.buffer = naytteet.kaiku;
    kaiku.connect(g(0.55, vayla.paa));
    vayla.kaiku = g(1, kaiku);
    vayla.musiikki.connect(g(0.22, vayla.kaiku));
    vayla.tehoste.connect(g(0.26, vayla.kaiku));
  }

  const paanaus = (pan, kohde) => {
    if (!ctx.createStereoPanner) return kohde;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.85, Math.min(0.85, pan || 0));
    p.connect(kohde);
    return p;
  };
  function soita(
    nayte,
    aika,
    { voima = 1, nopeus = 1, pan = 0, kohde = vayla.tehoste, suodin = null, kesto = null } = {},
  ) {
    const s = ctx.createBufferSource(),
      v = ctx.createGain();
    s.buffer = naytteet[nayte];
    s.playbackRate.value = nopeus;
    v.gain.setValueAtTime(voima, aika);
    if (kesto) {
      v.gain.setValueAtTime(voima, aika + kesto * 0.7);
      v.gain.linearRampToValueAtTime(0.0001, aika + kesto);
    }
    let ulos = s;
    if (suodin) {
      const f = ctx.createBiquadFilter();
      f.type = suodin[0];
      f.frequency.value = suodin[1];
      f.Q.value = suodin[2] || 0.7;
      s.connect(f);
      ulos = f;
    }
    ulos.connect(v);
    v.connect(paanaus(pan, kohde));
    s.start(aika);
    if (kesto) s.stop(aika + kesto + 0.02);
  }
  function aani({
    f,
    aika,
    kesto,
    voima = 0.2,
    tyyppi = 'sine',
    alku = 0.01,
    suodin = null,
    pan = 0,
    kohde = vayla.tehoste,
    f2 = null,
    viritys = 0,
  }) {
    const o = ctx.createOscillator(),
      v = ctx.createGain();
    o.type = tyyppi;
    o.detune.value = viritys;
    o.frequency.setValueAtTime(f, aika);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, aika + kesto);
    v.gain.setValueAtTime(0.0001, aika);
    v.gain.linearRampToValueAtTime(voima, aika + alku);
    v.gain.setValueAtTime(voima, aika + Math.max(alku, kesto * 0.7));
    v.gain.linearRampToValueAtTime(0.0001, aika + kesto);
    let ulos = o;
    if (suodin) {
      const s = ctx.createBiquadFilter();
      s.type = suodin[0];
      s.frequency.value = suodin[1];
      s.Q.value = suodin[2] || 0.7;
      o.connect(s);
      ulos = s;
    }
    ulos.connect(v);
    v.connect(paanaus(pan, kohde));
    o.start(aika);
    o.stop(aika + kesto + 0.03);
  }

  // --- Orkesteri ---
  const nyt = () => ctx.currentTime;
  function swing(iskuna) {
    const k = Math.floor(iskuna),
      o = iskuna - k;
    return k + (Math.abs(o - 0.5) < 0.01 ? PERUS.swing : o);
  }
  function soitaMelodia(midi, aika, kesto, soitin) {
    const m = midi + 12;
    if (soitin !== 'klarinetti') {
      soita('kello', aika, { nopeus: taajuus(m) / taajuus(72), voima: 0.34, pan: 0.12, kohde: vayla.musiikki });
      soita('kello', aika + 0.008, {
        nopeus: taajuus(m + 12) / taajuus(72),
        voima: 0.07,
        pan: 0.3,
        kohde: vayla.musiikki,
      });
    }
    if (soitin !== 'kellot') {
      const o = ctx.createOscillator(),
        o2 = ctx.createOscillator(),
        s = ctx.createBiquadFilter(),
        v = ctx.createGain(),
        lfo = ctx.createOscillator(),
        lv = ctx.createGain();
      const f = taajuus(midi + (soitin === 'molemmat' ? 0 : 12)),
        k = Math.max(0.12, kesto * 0.9);
      o.type = 'square';
      o2.type = 'triangle';
      o.frequency.setValueAtTime(f * 0.985, aika);
      o.frequency.exponentialRampToValueAtTime(f, aika + 0.05);
      o2.frequency.value = f;
      s.type = 'lowpass';
      s.Q.value = 0.8;
      s.frequency.setValueAtTime(700, aika);
      s.frequency.linearRampToValueAtTime(1700, aika + 0.06);
      s.frequency.linearRampToValueAtTime(1100, aika + k);
      lfo.frequency.value = 5.3;
      lv.gain.setValueAtTime(0, aika);
      lv.gain.linearRampToValueAtTime(f * 0.006, aika + Math.min(0.4, k));
      lfo.connect(lv);
      lv.connect(o.frequency);
      lv.connect(o2.frequency);
      v.gain.setValueAtTime(0.0001, aika);
      v.gain.linearRampToValueAtTime(0.1, aika + 0.03);
      v.gain.setValueAtTime(0.085, aika + k * 0.75);
      v.gain.linearRampToValueAtTime(0.0001, aika + k);
      o.connect(s);
      o2.connect(s);
      s.connect(v);
      v.connect(paanaus(-0.12, vayla.musiikki));
      [o, o2, lfo].forEach((x) => {
        x.start(aika);
        x.stop(aika + k + 0.02);
      });
    }
  }
  function soitaTausta(k, i, aika, pituus) {
    const tahti = Math.floor(i / 4) % k.tahdit.length,
      b = i % 4,
      soinnut = k.tahdit[tahti],
      s = sointu(soinnut[soinnut.length > 1 && b >= 2 ? 1 : 0]);
    const seur = sointu(k.tahdit[(tahti + 1) % k.tahdit.length][0]),
      M_ = vayla.musiikki;
    // Kävelevä basso: perussävel, terssi tai kvintti ja johdatus seuraavaan sointuun
    const vaihto = soinnut.length > 1 ? [0, 2, 0, null][b] : [0, 1, 2, null][b];
    let bm =
      vaihto == null ? seur.juuri + (tahti % 2 ? -1 : 1) + (seur.juuri < s.juuri - 6 ? 12 : 0) : s.savelet[vaihto];
    bm = 36 + ((bm + k.siirto) % 12) + 0;
    if (bm < 40) bm += 12;
    if (bm > 51) bm -= 12;
    soita('basso', aika, {
      nopeus: taajuus(bm) / taajuus(36),
      voima: b % 2 ? 0.5 : 0.6,
      kohde: M_,
      kesto: pituus * 0.95,
      suodin: ['lowpass', 900],
    });
    aani({ f: taajuus(bm), aika, kesto: pituus * 0.85, voima: 0.13, kohde: M_, alku: 0.012 });
    // Kitara: komppi kakkosella ja nelosella, kevyt ykkösellä ja kolmosella
    s.savelet.forEach((x, j) => {
      let m = 55 + ((x + k.siirto - 7 + 24) % 12);
      soita('kitara', aika + j * 0.006, {
        nopeus: taajuus(m) / taajuus(55),
        voima: b % 2 ? 0.17 : 0.075,
        pan: -0.38,
        kohde: M_,
        kesto: b % 2 ? 0.16 : 0.24,
        suodin: ['highpass', 180],
      });
    });
    // Rummut: harjat, symbaali ja kulkuset
    if (b % 2) soita('harja', aika, { voima: 0.17, pan: 0.18, kohde: M_ });
    soita('symbaali', aika, { voima: b % 2 ? 0.05 : 0.075, pan: 0.42, kohde: M_ });
    if (b % 2) soita('symbaali', aika + pituus * PERUS.swing, { voima: 0.045, pan: 0.42, kohde: M_ });
    soita('kulkuset', aika, { voima: b % 2 ? 0.08 : 0.13, nopeus: 0.96 + Math.random() * 0.08, pan: -0.5, kohde: M_ });
    soita('kulkuset', aika + pituus * PERUS.swing, { voima: 0.045, nopeus: 1.06, pan: -0.5, kohde: M_ });
    // Jouset pitkinä sointuina
    if (b === 0 || (soinnut.length > 1 && b === 2)) {
      const kesto = pituus * (soinnut.length > 1 ? 2 : 4) * 1.04,
        suodin = ctx.createBiquadFilter(),
        v = ctx.createGain();
      suodin.type = 'lowpass';
      suodin.frequency.value = 1250;
      suodin.connect(v);
      v.connect(paanaus(0.25, M_));
      v.gain.setValueAtTime(0.0001, aika);
      v.gain.linearRampToValueAtTime(0.026, aika + Math.min(0.25, kesto * 0.4));
      v.gain.setValueAtTime(0.026, aika + kesto * 0.8);
      v.gain.linearRampToValueAtTime(0.0001, aika + kesto);
      for (const x of s.savelet.slice(0, 3))
        for (const vir of [-7, 6]) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = taajuus(60 + ((x + k.siirto) % 12));
          o.detune.value = vir;
          o.connect(suodin);
          o.start(aika);
          o.stop(aika + kesto + 0.02);
        }
    }
  }
  // Soittaa yhden iskun verran: taustan ja kaikki iskulle osuvat melodian sävelet.
  function soitaIsku(aika, pituus) {
    const k = KAPPALEET[kappale];
    soitaTausta(k, isku, aika, pituus);
    while (melodiaI < k.savel.length && melodiaIsku < isku + 1 - 1e-6) {
      const [m, kesto] = k.savel[melodiaI];
      if (m) soitaMelodia(m + k.siirto, aika + (swing(melodiaIsku) - isku) * pituus, kesto * pituus, k.soitin);
      melodiaIsku += kesto;
      melodiaI += 1;
    }
    isku += 1;
    if (isku >= k.tahdit.length * 4) {
      isku = 0;
      melodiaI = 0;
      melodiaIsku = 0;
      kappale = (kappale + 1) % KAPPALEET.length;
    }
  }
  function aikatauluta() {
    if (!soi || taukoaMusiikki) return;
    if (seuraava < nyt() - 0.2) seuraava = nyt() + 0.05;
    while (seuraava < nyt() + 0.35) {
      const p = 60 / tempo;
      soitaIsku(seuraava, p);
      seuraava += p;
    }
  }

  // --- iPhone: äänetön-kytkin mykistää Web Audion, ellei sivulla soi samaan aikaan <audio>. Siksi hiljainen silmukka. ---
  let hiljainen = null;
  function hiljainenWav() {
    const n = 4410,
      b = new ArrayBuffer(44 + n * 2),
      v = new DataView(b),
      t = (k, s) => {
        for (let i = 0; i < s.length; i++) v.setUint8(k + i, s.charCodeAt(i));
      };
    t(0, 'RIFF');
    v.setUint32(4, 36 + n * 2, true);
    t(8, 'WAVE');
    t(12, 'fmt ');
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, 44100, true);
    v.setUint32(28, 88200, true);
    v.setUint16(32, 2, true);
    v.setUint16(34, 16, true);
    t(36, 'data');
    v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }

  // Jatkuvat äänet: nosturin sähkömoottori, tyhjäkäyvät dieselit ja tuuli.
  function kaynnistaTaustat() {
    const g = (a, k) => {
      const x = ctx.createGain();
      x.gain.value = a;
      x.connect(k);
      return x;
    };
    const silmukka = () => {
      const s = ctx.createBufferSource();
      s.buffer = naytteet.kohina;
      s.loop = true;
      s.start();
      return s;
    };
    const nosturiPan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    nosturiPan.connect(vayla.taustat);
    const nv = g(0, nosturiPan),
      nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 520;
    nf.Q.value = 1.1;
    nf.connect(nv);
    const no = [1, 2.01, 3.98].map((k, i) => {
      const o = ctx.createOscillator();
      o.type = i ? 'triangle' : 'sawtooth';
      o.frequency.value = 95 * k;
      o.connect(g([0.5, 0.35, 0.16][i], nf));
      o.start();
      return [o, k];
    });
    const dv = g(0, vayla.taustat),
      df = ctx.createBiquadFilter();
    df.type = 'lowpass';
    df.frequency.value = 170;
    df.connect(dv);
    const d1 = ctx.createOscillator(),
      d2 = ctx.createOscillator();
    d1.type = 'sawtooth';
    d2.type = 'square';
    d1.frequency.value = 27;
    d2.frequency.value = 40.7;
    d1.connect(g(0.6, df));
    d2.connect(g(0.25, df));
    d1.start();
    d2.start();
    const tf = ctx.createBiquadFilter();
    tf.type = 'bandpass';
    tf.frequency.value = 420;
    tf.Q.value = 0.6;
    const tv = g(0.05, vayla.taustat);
    silmukka().connect(tf);
    tf.connect(tv);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lg = ctx.createGain();
    lg.gain.value = 190;
    lfo.connect(lg);
    lg.connect(tf.frequency);
    lfo.start();
    moottorit = { nv, no, nosturiPan, dv };
  }

  function kaynnista() {
    const Konteksti = window.AudioContext || window.webkitAudioContext;
    if (!Konteksti || tila === 'pois') return;
    try {
      if (!hiljainen) {
        hiljainen = new Audio(hiljainenWav());
        hiljainen.loop = true;
        hiljainen.setAttribute('playsinline', '');
      }
      hiljainen.play().catch(() => {});
    } catch (e) {
      /* ei haittaa */
    }
    if (!ctx) {
      rakenna(new Konteksti());
      kaynnistaTaustat();
    }
    ctx.resume();
    const avaus = ctx.createBufferSource();
    avaus.buffer = ctx.createBuffer(1, 1, 22050);
    avaus.connect(ctx.destination);
    avaus.start(0);
    if (soi) return;
    soi = true;
    seuraava = nyt() + 0.12;
    aikatauluta();
    ajastin = setInterval(aikatauluta, 100);
  }
  function pysayta() {
    soi = false;
    clearInterval(ajastin);
    if (hiljainen) hiljainen.pause();
    if (ctx) ctx.suspend();
  }

  // --- Tehosteet ---
  const vaisto = (kesto = 0.9, taso = 0.45) => {
    const p = vayla.vaimennus.gain,
      t = nyt();
    p.cancelScheduledValues(t);
    p.setTargetAtTime(taso, t, 0.03);
    p.setTargetAtTime(1, t + kesto, 0.25);
  };
  const T = {
    napautus: () => {
      soita('koukku', nyt(), { voima: 0.4, nopeus: 1.7 });
    },
    tartunta: ({ pan }) => {
      soita('koukku', nyt(), { voima: 0.5, nopeus: 0.8 + Math.random() * 0.1, pan });
      soita('kalahdus', nyt() + 0.03, { voima: 0.3, nopeus: 0.72, pan });
    },
    laskettu: ({ pan, paino = 6000 }) => {
      const n = 1.25 - Math.min(0.45, paino / 24000);
      soita('tomahdys', nyt(), { voima: 1.7, nopeus: n, pan });
      soita('kalahdus', nyt() + 0.015, { voima: 0.4, nopeus: 0.55, pan });
      soita('koukku', nyt() + 0.16, { voima: 0.25, nopeus: 0.9, pan });
    },
    palautettu: ({ pan }) => {
      soita('tomahdys', nyt(), { voima: 0.6, nopeus: 1.2, pan });
    },
    rikki: ({ pan }) => {
      vaisto(1.3, 0.3);
      soita('murtuma', nyt(), { voima: 1, pan });
      soita('tomahdys', nyt() + 0.04, { voima: 0.9, nopeus: 0.8, pan });
    },
    virhe: () => {
      const t = nyt();
      vaisto(0.5, 0.5);
      for (const [i, k] of [0, 0.17].entries())
        for (const f of [116, 123])
          aani({
            f: f * (i ? 0.89 : 1),
            aika: t + k,
            kesto: 0.15,
            voima: 0.2,
            tyyppi: 'sawtooth',
            suodin: ['lowpass', 900],
          });
    },
    tilaus: () => {
      const t = nyt();
      [79, 84].forEach((m, i) =>
        aani({
          f: taajuus(m),
          aika: t + i * 0.09,
          kesto: 0.14,
          voima: 0.13,
          tyyppi: 'square',
          suodin: ['lowpass', 2600],
        }),
      );
      soita('kohina', t + 0.22, { voima: 0.25, kesto: 0.18, suodin: ['bandpass', 1900, 1.5] });
    },
    toimitus: () => {
      const t = nyt();
      [72, 76, 79].forEach((m, i) => soita('kello', t + i * 0.08, { nopeus: taajuus(m) / taajuus(72), voima: 0.3 }));
    },
    valmis: ({ pan, kiire }) => {
      const t = nyt();
      vaisto(0.8, 0.55);
      [72, 76, 79, 84, ...(kiire ? [88, 91] : [])].forEach((m, i) => {
        soita('kello', t + i * 0.075, { nopeus: taajuus(m) / taajuus(72), voima: 0.42, pan });
      });
      for (let i = 0; i < 5; i++) soita('kulkuset', t + 0.05 + i * 0.09, { voima: 0.2, pan: pan - 0.3 + i * 0.15 });
    },
    tootti: ({ pan = 0 } = {}) => {
      const t = nyt() + 0.02;
      vaisto(1.0, 0.45);
      // Ilmatorvi: kaksi ääntä, joiden sävel nousee paineen mukana
      for (const [k, kesto] of [
        [0, 0.24],
        [0.36, 0.52],
      ])
        for (const f of [233, 294, 349])
          for (const vir of [-6, 5])
            aani({
              f: f * 0.94,
              f2: f,
              aika: t + k,
              kesto,
              voima: 0.17,
              alku: 0.035,
              tyyppi: 'sawtooth',
              viritys: vir,
              pan,
              suodin: ['bandpass', 760, 0.6],
            });
    },
    peruutus: ({ pan }) => {
      const t = nyt();
      for (let i = 0; i < 3; i++)
        aani({
          f: 1180,
          aika: t + 0.15 + i * 0.36,
          kesto: 0.17,
          voima: 0.035,
          tyyppi: 'square',
          pan,
          suodin: ['lowpass', 2400],
        });
      T.moottori({ pan, kesto: 1.4 });
    },
    moottori: ({ pan = 0, kesto = 1.6 }) => {
      const t = nyt();
      for (const [f, tyyppi, a] of [
        [38, 'sawtooth', 0.2],
        [57, 'square', 0.07],
      ])
        aani({ f, f2: f * 2.1, aika: t, kesto, voima: a, alku: 0.2, tyyppi, pan, suodin: ['lowpass', 260, 2] });
      soita('kohina', t, { voima: 0.18, kesto, pan, suodin: ['bandpass', 240, 0.8] });
    },
    paikalla: ({ pan }) => {
      const t = nyt();
      soita('kohina', t, { voima: 0.9, kesto: 0.42, pan, suodin: ['highpass', 2300] });
      soita('tomahdys', t, { voima: 0.35, nopeus: 1.5, pan });
    },
    lahto: ({ pan }) => {
      T.tootti({ pan });
      setTimeout(() => ctx && soi && T.moottori({ pan, kesto: 1.9 }), 500);
    },
    vetomestari: () => {
      T.moottori({ pan: 0.5, kesto: 1.2 });
      const t = nyt();
      for (let i = 0; i < 2; i++)
        aani({
          f: 880,
          aika: t + i * 0.16,
          kesto: 0.09,
          voima: 0.05,
          tyyppi: 'square',
          pan: 0.5,
          suodin: ['lowpass', 1800],
        });
    },
    kiire: () => {
      const t = nyt();
      vaisto(1.6, 0.25);
      for (let i = 0; i < 3; i++) {
        aani({
          f: 620,
          f2: 940,
          aika: t + i * 0.5,
          kesto: 0.26,
          voima: 0.15,
          tyyppi: 'sawtooth',
          suodin: ['bandpass', 1300, 0.8],
          alku: 0.03,
        });
        aani({
          f: 940,
          f2: 620,
          aika: t + 0.25 + i * 0.5,
          kesto: 0.26,
          voima: 0.15,
          tyyppi: 'sawtooth',
          suodin: ['bandpass', 1300, 0.8],
          alku: 0.03,
        });
      }
    },
    musta: () => {
      const t = nyt();
      vaisto(1.8, 0.35);
      for (const m of [36, 42, 43])
        aani({
          f: taajuus(m),
          aika: t,
          kesto: 1.9,
          voima: 0.15,
          alku: 0.35,
          tyyppi: 'sawtooth',
          suodin: ['lowpass', 420, 3],
        });
      soita('tomahdys', t, { voima: 0.8, nopeus: 0.6 });
    },
    // Kuskin mutina: äänihuulten sahalaita kahden liikkuvan formantin läpi. Vokaaleja, ei sanoja.
    mutina: ({ pan = 0 } = {}) => {
      const t = nyt() + 0.03,
        n = 6 + Math.floor(Math.random() * 4),
        perus = 82 + Math.random() * 40;
      const vokaalit = [
        [640, 1080],
        [480, 900],
        [360, 720],
        [430, 1500],
        [560, 1300],
        [320, 800],
      ];
      const o = ctx.createOscillator(),
        f1 = ctx.createBiquadFilter(),
        f2 = ctx.createBiquadFilter(),
        v = ctx.createGain(),
        v2 = ctx.createGain();
      o.type = 'sawtooth';
      f1.type = f2.type = 'bandpass';
      f1.Q.value = 7;
      f2.Q.value = 9;
      v2.gain.value = 0.55;
      o.connect(f1);
      o.connect(f2);
      f1.connect(v);
      f2.connect(v2);
      v2.connect(v);
      v.connect(paanaus(pan, vayla.tehoste));
      let k = t;
      v.gain.setValueAtTime(0.0001, t);
      for (let i = 0; i < n; i++) {
        const kesto = 0.08 + Math.random() * 0.12,
          [a, b] = vokaalit[Math.floor(Math.random() * vokaalit.length)],
          savel = perus * (1.18 - (i / n) * 0.35 + (Math.random() - 0.5) * 0.2);
        o.frequency.setTargetAtTime(savel, k, 0.02);
        f1.frequency.setTargetAtTime(a, k, 0.015);
        f2.frequency.setTargetAtTime(b, k, 0.015);
        v.gain.linearRampToValueAtTime(1.5 * (i % 3 ? 0.75 : 1), k + 0.025);
        v.gain.linearRampToValueAtTime(0.06, k + kesto);
        k += kesto + (Math.random() < 0.25 ? 0.07 : 0.015);
      }
      v.gain.linearRampToValueAtTime(0.0001, k + 0.08);
      o.start(t);
      o.stop(k + 0.1);
    },
    loppu: () => {
      const t = nyt();
      taukoaMusiikki = true;
      vayla.vaimennus.gain.cancelScheduledValues(t);
      vayla.vaimennus.gain.setTargetAtTime(0.0001, t, 0.25);
      for (let i = 0; i < 4; i++) setTimeout(() => ctx && soi && T.tootti({ pan: -0.6 + i * 0.4 }), i * 210);
      [64, 63, 62, 57].forEach((m, i) =>
        aani({
          f: taajuus(m - 12),
          aika: t + 1.3 + i * 0.42,
          kesto: i === 3 ? 1.5 : 0.38,
          voima: 0.16,
          tyyppi: 'sawtooth',
          alku: 0.04,
          suodin: ['lowpass', 1100],
        }),
      );
    },
  };

  window.Aani = {
    kaynnista,
    pysayta,
    soiko: () => soi,
    get tila() {
      return tila;
    },
    aseta(uusi) {
      tila = uusi;
      if (uusi === 'pois') pysayta();
      else {
        kaynnista();
        if (vayla.musiikki) vayla.musiikki.gain.setTargetAtTime(uusi === 'tehosteet' ? 0 : VOIMA.musiikki, nyt(), 0.08);
      }
    },
    asetaTempo(bpm) {
      tempo = bpm;
    },
    // Uusi peli: musiikki alkaa alusta täydellä voimalla.
    alusta() {
      taukoaMusiikki = false;
      isku = 0;
      melodiaI = 0;
      melodiaIsku = 0;
      kappale = 1;
      if (ctx) {
        seuraava = nyt() + 0.15;
        const g = vayla.vaimennus.gain;
        g.cancelScheduledValues(nyt());
        g.setTargetAtTime(1, nyt(), 0.05);
      }
    },
    tehoste(nimi, tiedot = {}) {
      if (ctx && soi && T[nimi]) T[nimi](tiedot);
    },
    // Joka ruudulla: nosturin moottori seuraa liikettä ja dieselien määrä jonoa.
    taustat({ nosturi, pan, rekkoja }) {
      if (!moottorit || !soi) return;
      const t = nyt(),
        n = Math.min(1, nosturi / 16);
      moottorit.nv.gain.setTargetAtTime(n > 0.04 ? 0.1 + n * 0.22 : 0, t, 0.05);
      if (moottorit.nosturiPan.pan) moottorit.nosturiPan.pan.setTargetAtTime(pan * 0.7, t, 0.05);
      for (const [o, k] of moottorit.no) o.frequency.setTargetAtTime((80 + n * 150) * k, t, 0.06);
      moottorit.dv.gain.setTargetAtTime(Math.min(0.42, rekkoja * 0.1), t, 0.4);
    },
    // Testausta varten: laskee äänet nopeutetusti ilman kaiuttimia ja palauttaa näytteet.
    async koelasku(nimi, sekunteja = 4) {
      const vanha = { ctx, vayla, naytteet, soi, tempo, isku, melodiaI, melodiaIsku, kappale };
      const off = new OfflineAudioContext(2, 44100 * sekunteja, 44100);
      vayla = {};
      rakenna(off);
      soi = true;
      if (nimi === 'musiikki') {
        isku = 0;
        melodiaI = 0;
        melodiaIsku = 0;
        for (let t = 0.05; t < sekunteja - 0.5; t += 60 / tempo) soitaIsku(t, 60 / tempo);
      } else T[nimi]({ pan: 0 });
      const b = await off.startRendering();
      ({ ctx, vayla, naytteet, soi, tempo, isku, melodiaI, melodiaIsku, kappale } = vanha);
      return b;
    },
    tehosteet: Object.keys(T),
    kappaleet: KAPPALEET,
  };
})();
