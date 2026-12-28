// Betonilastaus 2.0: kuvakartta eli kyltit, hehkut, varjot, elementtien laput ja rekisterikilvet yhdessä kuvassa.
(function () {
  'use strict';
  const S = window.Peli.SAANNOT;
  const { T } = window.Kieli;
  const { pehmea } = window.Mitat;

  // Kuvakartan alueet (pikseleinä 2048 × 2048 -kartassa).
  const K = 2048;
  const ala = (x, y, w, h) => [x / K, y / K, w / K, h / K];
  const ALA = {
    yritys: ala(4, 4, 1016, 120),
    numerot: {
      1: ala(0, 128, 128, 128),
      2: ala(128, 128, 128, 128),
      3: ala(256, 128, 128, 128),
      4: ala(384, 128, 128, 128),
      vasen: ala(512, 128, 128, 128),
      oikea: ala(640, 128, 128, 128),
    },
    kiire: ala(770, 130, 380, 124),
    laituri: [ala(1154, 130, 380, 124), ala(1538, 130, 380, 124)],
    alusta: ala(1026, 386, 380, 124),
    hehku: ala(1, 257, 254, 254),
    savu: ala(257, 257, 254, 254),
    kiila: ala(513, 257, 254, 254),
    tahti: ala(769, 257, 254, 254),
    ontelot: ala(1026, 258, 508, 124),
    varjo: ala(1537, 257, 254, 254),
    hammer: ala(1026, 4, 1018, 120),
  };
  const LAPPU = { w: 256, h: 96, alkuY: 512, riveja: 16, sarakkeita: 8 };

  function luo(piirto) {
    const k = document.createElement('canvas');
    k.width = K;
    k.height = LAPPU.alkuY;
    const c = k.getContext('2d');
    const teksti = (t, x, y, koko, paino = 800, vali = 0) => {
      c.font = `${paino} ${koko}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if ('letterSpacing' in c) c.letterSpacing = vali + 'px';
      c.fillText(t, x + vali / 2, y);
    };
    // Pihan kyltit valitulla kielellä; kielen vaihtuessa ne maalataan uudelleen samoihin kohtiin.
    const kyltit = () => {
      c.clearRect(0, 0, K, 255);
      c.clearRect(1024, 390, 512, 122);
      c.fillStyle = '#fff';
      teksti(S.yritys, 512, 68, 118, 800, 14);
      teksti(T('BETONIELEMENTIT', 'PRECAST CONCRETE'), 1535, 68, 104, 700, T(10, 5));
      ['1', '2', '3', '4', T('V', 'L'), T('O', 'R')].forEach((t, i) => teksti(t, i * 128 + 64, 200, 124));
      teksti(T('KIIRE', 'RUSH'), 960, 198, 124);
      teksti(T('LAITURI 1', 'DOCK 1'), 1344, 198, 92);
      teksti(T('LAITURI 2', 'DOCK 2'), 1728, 198, 92);
      teksti(T('ALUSTA', 'TRAILER'), 1216, 454, 100);
    };
    kyltit();
    const pallo = (x, y, r, vaiheet) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      vaiheet.forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`));
      c.fillStyle = g;
      c.fillRect(x - 128, y - 128, 256, 256);
    };
    pallo(128, 384, 126, [
      [0, 1],
      [0.12, 0.55],
      [0.35, 0.18],
      [0.7, 0.04],
      [1, 0],
    ]);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 26) * 62;
      const g = c.createRadialGradient(
        384 + Math.cos(a) * r,
        384 + Math.sin(a) * r,
        0,
        384 + Math.cos(a) * r,
        384 + Math.sin(a) * r,
        52,
      );
      g.addColorStop(0, 'rgba(255,255,255,.2)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(256, 256, 256, 256);
    }
    // Valokiila: kapea ylhäältä, levenee ja himmenee alas.
    const kiila = c.createImageData(254, 254);
    for (let y = 0; y < 254; y++)
      for (let x = 0; x < 254; x++) {
        const t = y / 253,
          l = 0.05 + t * 0.44,
          d = Math.abs(x / 253 - 0.5) / l;
        const i = (y * 254 + x) * 4;
        kiila.data[i] = kiila.data[i + 1] = kiila.data[i + 2] = 255;
        kiila.data[i + 3] = d < 1 ? 255 * Math.pow(1 - d, 1.4) * Math.pow(1 - t, 1.5) * 0.9 : 0;
      }
    c.putImageData(kiila, 513, 257);
    c.save();
    c.translate(896, 384);
    c.fillStyle = '#fff';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 46 : 112,
        a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.fill();
    c.restore();
    // Ontelolaatan pään ontelot: tummat soikiot, joiden yläreunassa on varjo.
    for (let i = 0; i < 5; i++) {
      const x = 1026 + 508 * ((i + 0.5) / 5),
        g = c.createLinearGradient(0, 270, 0, 370);
      g.addColorStop(0, '#050506');
      g.addColorStop(1, '#3b3a38');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(x, 320, 35, 43, 0, 0, 7);
      c.fill();
    }
    const vk = c.createImageData(254, 254);
    for (let y = 0; y < 254; y++)
      for (let x = 0; x < 254; x++) {
        const r = (v) => {
          const d = Math.min(v, 253 - v) / 253;
          return pehmea(d / 0.26);
        };
        vk.data[(y * 254 + x) * 4 + 3] = 255 * r(x) * r(y);
      }
    c.putImageData(vk, 1537, 257);
    piirto.kartalle(k, 0, 0);

    // Laput ja rekisterikilvet: pieni varasto kartan paikkoja.
    const vapaat = Array.from({ length: LAPPU.riveja * LAPPU.sarakkeita }, (_, i) => i).reverse();
    const lk = document.createElement('canvas');
    lk.width = LAPPU.w;
    lk.height = LAPPU.h;
    const l = lk.getContext('2d');
    return {
      paivitaKyltit() {
        kyltit();
        piirto.kartalle(k, 0, 0);
      },
      lappu(rivi1, rivi2, kilpi) {
        const nro = vapaat.pop() ?? 0;
        l.clearRect(0, 0, LAPPU.w, LAPPU.h);
        l.fillStyle = '#f7f5ee';
        l.beginPath();
        l.roundRect(2, 2, 252, 92, 10);
        l.fill();
        l.textAlign = 'center';
        l.textBaseline = 'middle';
        l.fillStyle = '#14161a';
        const mahduta = (t, koko, paino, leveys) => {
          do {
            l.font = `${paino} ${koko}px "Barlow Condensed", "Arial Narrow", sans-serif`;
            koko -= 2;
          } while (l.measureText(t).width > leveys);
        };
        if (kilpi) {
          l.fillStyle = '#1b4fa0';
          l.beginPath();
          l.roundRect(2, 2, 34, 92, [10, 0, 0, 10]);
          l.fill();
          l.fillStyle = '#fff';
          l.font = '700 26px "Barlow Condensed", sans-serif';
          l.fillText('FIN', 19, 74);
          l.fillStyle = '#14161a';
          mahduta(rivi1, 78, 700, 205);
          l.fillText(rivi1, 144, 51);
        } else {
          mahduta(rivi1, 64, 800, 240);
          l.fillText(rivi1, 128, 34);
          mahduta(rivi2, 34, 700, 236);
          l.fillStyle = '#4a4d52';
          l.fillText(rivi2, 128, 76);
        }
        const x = (nro % LAPPU.sarakkeita) * LAPPU.w,
          y = LAPPU.alkuY + Math.floor(nro / LAPPU.sarakkeita) * LAPPU.h;
        piirto.kartalle(lk, x, y);
        return { nro, ala: ala(x + 1, y + 1, LAPPU.w - 2, LAPPU.h - 2) };
      },
      vapauta(lappu) {
        if (lappu) vapaat.push(lappu.nro);
      },
    };
  }

  window.Kartta = { ALA, luo };
})();
