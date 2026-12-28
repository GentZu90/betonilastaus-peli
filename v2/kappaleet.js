// Betonilastaus 2.0: rekan, alustan, elementin, nosturin ja pihan piirto perusmuodoista.
// `piha` on nakyma.js:n tila. Täällä sitä vain luetaan, eikä mitään muuteta.
(function () {
  'use strict';
  const P = window.Peli;
  const { M, vari } = window.Piirto;
  const { ALA } = window.Kartta;
  const { MITAT, V, JOULUVALOT, BETONIT } = window.Mitat;

  function luo(piirto, piha) {
    const L = (m, x, y, z, a, b, c, v, o) => piirto.laatikko(m, x, y, z, a, b, c, v, o);
    function tarraEteen(m, x, y, z, w, h, alue, v, a, o) {
      piirto.tarra(M.kerro(m, [w, 0, 0, 0, h, 0, 0, 0, 1, x, y, z]), alue, v, a, o);
    }
    function tarraMaahan(m, x, y, z, w, h, alue, v, a, o) {
      piirto.tarra(M.kerro(m, [w, 0, 0, 0, 0, -h, 0, 1, 0, x, y, z]), alue, v, a, o);
    }
    function tarraNokkaan(m, x, y, z, w, h, alue, v, a, o) {
      piirto.tarra(M.kerro(m, [-w, 0, 0, 0, h, 0, 0, 0, -1, x, y, z]), alue, v, a, o);
    }
    function hehku(x, y, z, koko, v, a = 1, hohto = 0.6) {
      const { kamera } = piha;
      const o = kamera.oikea,
        u = kamera.yla,
        e = kamera.eteen;
      piirto.tarra(
        [o[0] * koko, o[1] * koko, o[2] * koko, u[0] * koko, u[1] * koko, u[2] * koko, e[0], e[1], e[2], x, y, z],
        ALA.hehku,
        v,
        a,
        { hehku: true, hohto },
      );
    }

    const KYLKI = M.luo(0, 0, 0, 0, 0, Math.PI / 2);
    function pyora(m, x, z, r = 0.47, lev = 0.55) {
      const k = M.kerro(m, [
        KYLKI[0],
        KYLKI[1],
        KYLKI[2],
        KYLKI[3],
        KYLKI[4],
        KYLKI[5],
        KYLKI[6],
        KYLKI[7],
        KYLKI[8],
        x,
        r,
        z,
      ]);
      piirto.lierio(k, 0, 0, 0, r, lev, V.kumi, { karheus: 0.9 });
      piirto.lierio(k, 0, 0, 0, r * 0.55, lev + 0.04, V.kromi, { karheus: 0.3 });
    }

    function piirraLava(m, tehdas, akseleita, kilpi, seuraava, koukkuTaynna, numerot = true) {
      const { aika } = piha;
      tarraMaahan(m, 0, 0.03, 0.2, 6, 9.6, ALA.varjo, [0, 0, 0], 0.55, { valaisematon: true });
      L(m, 0, 1.03, 1.1, 4.5, 0.2, 5.7, V.puu, { pinta: 6, r: 0.02 });
      for (const s of [-1, 1]) {
        L(m, s * 2.25, 1.02, 1.1, 0.1, 0.32, 5.74, V.puna, { r: 0.03, karheus: 0.35 });
        L(m, s * 0.75, 0.78, 0.6, 0.22, 0.34, 6.4, V.tumma, { r: 0.03 });
        for (let i = 0; i < 4; i++)
          L(m, s * 2.31, 1.02, -1.2 + i * 1.5, 0.03, 0.08, 0.16, vari('#ffab2e'), { hehku: 1.4, r: 0.01 });
      }
      for (let i = 0; i < akseleita; i++) for (const s of [-1, 1]) pyora(m, s * 1.85, 3.1 - i * 1.02);
      L(m, 0, 0.66, 3.93, 4.4, 0.3, 0.1, V.valko, { pinta: 9, siemen: 1.7, r: 0.02 });
      for (const s of [-1, 1]) {
        L(m, s * 1.85, 0.98, 3.97, 0.5, 0.18, 0.08, vari('#ff2a18'), { hehku: 1.9, r: 0.03 });
      }
      if (kilpi) tarraEteen(m, 0, 0.67, 4.0, 1.7, 0.5, kilpi.ala, [0.85, 0.85, 0.85], 1, { valaisematon: true });
      // Etuseinä, jossa yrityksen nimi
      L(m, 0, 2.35, -1.86, 4.5, 2.5, 0.14, V.sini, { r: 0.05, karheus: 0.4, lumi: 0.6 });
      L(m, 0, 3.62, -1.86, 4.6, 0.12, 0.24, V.kromi, { r: 0.04 });
      tarraEteen(m, 0, 3.12, -1.77, 4.2, 0.62, ALA.yritys, [0.95, 0.95, 0.95], 1, { valaisematon: true });
      if (tehdas === 'seina') {
        for (const z of [3.3, 1.1, -1.1]) {
          L(m, 0, 1.95, z, 0.14, 1.7, 0.14, V.pukki, { r: 0.03, karheus: 0.4 });
          L(m, 0, 1.19, z, 4.1, 0.1, 0.16, V.pukki, { r: 0.03 });
        }
        L(m, 0, 2.8, 1.1, 0.14, 0.12, 4.6, V.pukki, { r: 0.03, lumi: 1 });
      } else
        for (const z of [3.1, -0.9]) L(m, 0, MITAT.kansiY + 0.05, z, 4.2, 0.12, 0.18, V.puu, { pinta: 6, r: 0.01 });
      // Kannen numerot ja seuraavan paikan valo
      const kohteet = tehdas === 'seina' ? MITAT.paikkaX : MITAT.pinoX;
      const syke = 0.55 + 0.45 * Math.sin(aika * 5.5);
      if (numerot)
        for (const [k, x] of Object.entries(kohteet)) {
          const lev = tehdas === 'seina' ? 0.92 : 1.95,
            on = tehdas === 'seina' ? String(seuraava) === k : koukkuTaynna;
          tarraMaahan(
            m,
            x,
            1.15,
            2.15,
            0.95,
            1.25,
            ALA.numerot[k],
            on ? [1, 0.78, 0.25] : [0.9, 0.88, 0.8],
            on ? 1 : 0.8,
            { valaisematon: true },
          );
          if (on) {
            tarraMaahan(m, x, 1.16, 1.1, lev * 1.5, 7, ALA.hehku, [1, 0.55, 0.08], (koukkuTaynna ? 1 : 0.5) * syke, {
              hehku: true,
              hohto: 0.5,
            });
          }
        }
    }

    function piirraOhjaamo(m, v, jonossa) {
      const { peli, aika } = piha;
      const c = v.vari,
        musta = v.r.musta,
        vihainen = !v.poistuu && P.kiroileeko(peli, v.r);
      const kiilto = { karheus: 0.22, r: 0.2, lumi: 0.55 };
      tarraMaahan(m, 0, 0.02, -3, 5.4, 4, ALA.varjo, [0, 0, 0], 0.5, { valaisematon: true });
      L(m, 0, 2.0, -3.02, 3.9, 2.5, 1.7, c, kiilto);
      L(m, 0, 0.72, -3.0, 4.0, 0.5, 1.86, V.tumma, { r: 0.1 });
      L(m, 0, 3.42, -2.8, 3.3, 0.5, 1.1, c, kiilto);
      for (const s of [-1, 1]) {
        pyora(m, s * 1.65, -3.1, 0.52, 0.6);
        L(m, s * 1.98, 2.35, -3.2, 0.04, 0.8, 0.9, V.lasi, { pinta: 7, r: 0.04 });
        L(m, s * 2.2, 2.45, -3.85, 0.22, 0.75, 0.12, V.musta, { r: 0.05 });
        piirto.lierio(m, s * 1.75, 2.6, -1.98, 0.13, 2.9, V.kromi, { karheus: 0.15 });
      }
      // Nokka: tuulilasi, kuski tonttulakissa, maski ja valot
      L(m, 0, 2.42, -3.88, 3.45, 0.98, 0.08, V.lasi, { pinta: 7, r: 0.08 });
      const nyokky = vihainen ? Math.sin(aika * 14) * 0.07 : Math.sin(aika * 1.4 + v.h) * 0.02;
      const kx = 0.75,
        ky = 2.33 + nyokky;
      L(m, kx, ky - 0.32, -3.94, 0.72, 0.34, 0.1, musta ? V.musta : vari('#e07b18'), { r: 0.1 });
      L(m, kx, ky, -3.95, 0.42, 0.42, 0.16, vihainen ? vari('#d8452f') : V.iho, { r: 0.2 });
      if (!musta) {
        const lakki = M.kerro(m, M.luo(kx, ky + 0.33, -3.95, 0, 0, 0.28));
        piirto.lierio(lakki, 0, 0, 0, 0.23, 0.42, V.puna, { kapene: 0.15, sadeZ: 0.1 });
        L(m, kx, ky + 0.17, -3.98, 0.5, 0.1, 0.16, V.valko, { r: 0.05 });
      }
      L(m, 0, 1.55, -3.9, 2.2, 0.62, 0.1, V.musta, { r: 0.05 });
      for (let i = 0; i < 3; i++) L(m, 0, 1.36 + i * 0.19, -3.97, 2.1, 0.06, 0.04, V.kromi, { r: 0.02, karheus: 0.2 });
      const valo = vihainen && Math.sin(aika * 12) > 0 ? 3.4 : 1.7;
      for (const s of [-1, 1]) {
        L(m, s * 1.5, 1.08, -3.95, 0.56, 0.3, 0.1, musta ? vari('#ff5a3a') : vari('#fff0cf'), { hehku: valo, r: 0.08 });
        if (jonossa || v.liike) {
          const p = M.piste(m, s * 1.5, 1.08, -4.1);
          hehku(p[0], p[1], p[2], valo > 2 ? 2.6 : 1.7, musta ? [1, 0.2, 0.1] : [1, 0.86, 0.6], 0.55, 0.5);
        }
      }
      if (jonossa)
        piirto.tarra(
          M.kerro(m, [-5, 0, 0, 0, 0, 4.6, 0, 1, 0, 0, 0.06, -6.3]),
          ALA.kiila,
          musta ? [1, 0.25, 0.15] : [1, 0.82, 0.55],
          0.42,
          { hehku: true, hohto: 0.1 },
        );
      // Valokyltti katolla
      L(m, 0, 3.92, -3.3, 3.5, 0.52, 0.3, musta ? V.musta : V.valko, { r: 0.08, hehku: musta ? 0 : 0.35 });
      tarraNokkaan(m, 0, 3.92, -3.47, 3.2, 0.44, ALA.yritys, musta ? [0.9, 0.2, 0.12] : [0.05, 0.13, 0.24], 1, {
        valaisematon: true,
      });
      if (!musta)
        for (let i = 0; i < 9; i++) {
          const k = (i + Math.floor(aika * 2.5)) % 4;
          L(m, -1.6 + i * 0.4, 1.92 - Math.sin((i / 8) * Math.PI) * 0.16, -3.98, 0.13, 0.13, 0.1, JOULUVALOT[i % 4], {
            hehku: k < 2 ? 2.6 : 0.3,
            r: 0.06,
          });
        }
      if (v.r.kiire) {
        const paalla = Math.sin(aika * 9) > 0;
        for (const s of [-1, 1]) {
          L(m, s * 1.35, 3.95, -2.55, 0.46, 0.4, 0.46, vari('#ff7a00'), { hehku: s > 0 === paalla ? 4 : 0.4, r: 0.2 });
          if (s > 0 === paalla) {
            const p = M.piste(m, s * 1.35, 4.05, -2.5);
            hehku(p[0], p[1], p[2], 3.4, [1, 0.45, 0.05], 0.8, 0.8);
          }
        }
        tarraNokkaan(m, 0, 0.72, -3.96, 1.6, 0.5, ALA.kiire, [1, 0.5, 0.05], 1, { valaisematon: true });
      }
    }

    function piirraVetomestari(m) {
      const { aika } = piha;
      L(m, 0, 0.85, -2.9, 2.9, 0.5, 1.9, V.musta, { pinta: 9, siemen: 1.4, r: 0.08 });
      L(m, -0.5, 1.85, -3.1, 1.7, 1.7, 1.3, V.kelta, { r: 0.16, karheus: 0.3, lumi: 0.5 });
      L(m, -0.5, 2.15, -3.1, 1.76, 0.7, 1.05, V.lasi, { pinta: 7, r: 0.06 });
      L(m, 0.85, 1.4, -3.1, 0.8, 0.7, 1.2, V.kelta, { r: 0.1 });
      for (const s of [-1, 1]) for (const z of [-2.4, -3.4]) pyora(m, s * 1.35, z, 0.5, 0.5);
      L(m, -0.5, 2.85, -3.1, 0.3, 0.3, 0.3, vari('#ff9a1f'), { hehku: Math.sin(aika * 10) > 0 ? 4 : 0.5, r: 0.12 });
    }

    function piirraElementti(el, m) {
      const e = el.e,
        o = { pinta: 1, siemen: el.siemen, karheus: 0.85, r: 0.03, lumi: el.tila === 'varasto' ? 0.75 : 0.35 };
      if (e.laji === 'laatta') {
        const w = el.leveys,
          h = el.kork,
          l = el.pituus;
        L(m, 0, h / 2, 0, w, h, l, el.vari, { ...o, lumi: 0.2 });
        tarraEteen(m, 0, h * 0.5, l / 2 + 0.004, w * 0.93, h * 0.72, ALA.ontelot, V.yksi, 1, { valaisematon: true });
        if (e.kavennettu)
          L(m, w / 2 - 0.05, h / 2, 0, 0.13, h + 0.02, l + 0.02, V.kelta, { pinta: 9, siemen: 2, r: 0.02 });
        const lw = Math.min(w * 0.94, 1.9);
        tarraMaahan(
          m,
          0,
          h + 0.012,
          l * 0.5 - Math.min(l, 0.95) * 0.5,
          lw,
          Math.min(0.82, l * 0.9) / (el.venytys > 1.2 ? el.venytys * 0.8 : 1),
          el.lappu.ala,
          [0.8, 0.8, 0.78],
          1,
          { valaisematon: true },
        );
        return;
      }
      const w = MITAT.seinaL,
        h = MITAT.seinaK,
        p = MITAT.seinaP,
        v = el.vari;
      const q = { ...o, r: 0.012 };
      const ikkuna = e.ikkuna ? [-0.98, -0.18] : null,
        ovi = e.ovi ? [0.32, 0.92] : null;
      const yla = 1.04;
      // Yksi levy aukkoineen; eristetyssä sisäkuoressa on kaksi: betoni takana ja villa edessä.
      const levy = (z, paksuus, vari_, asu) => {
        if (!ikkuna && !ovi) {
          L(m, 0, h / 2, z, w, h, paksuus, vari_, asu);
          return;
        }
        L(m, 0, (yla + h) / 2, z, w, h - yla, paksuus, vari_, asu);
        let x = -w / 2;
        for (const aukko of [ikkuna, ovi].filter(Boolean)) {
          if (aukko[0] > x) L(m, (x + aukko[0]) / 2, yla / 2, z, aukko[0] - x, yla, paksuus, vari_, asu);
          x = aukko[1];
        }
        L(m, (x + w / 2) / 2, yla / 2, z, w / 2 - x, yla, paksuus, vari_, asu);
        if (ikkuna) L(m, (ikkuna[0] + ikkuna[1]) / 2, 0.16, z, ikkuna[1] - ikkuna[0], 0.32, paksuus, vari_, asu);
      };
      if (e.alku === 'SKE') {
        levy(-p * 0.2, p * 0.6, BETONIT[1], q);
        levy(p * 0.3, p * 0.4, v, { ...q, lumi: 0.1, karheus: 1 });
      } else if (e.alku === 'AS' || e.alku === 'AN') {
        L(m, 0, (h + 0.95) / 2, 0, w, h - 0.95, p, v, q);
        L(m, 0, 0.475, 0, w, 0.95, p, V.bitumi, { ...q, lumi: 0.1, karheus: 0.5 });
      } else levy(0, p, v, ikkuna || ovi ? q : o);
      if (ikkuna || ovi) {
        if (ikkuna) {
          const kx = (ikkuna[0] + ikkuna[1]) / 2,
            lx = ikkuna[1] - ikkuna[0];
          L(m, kx, 0.68, 0, lx, 0.72, 0.1, V.karmi, { r: 0.02 });
          L(m, kx, 0.68, 0.03, lx - 0.14, 0.58, 0.08, V.lasi, { pinta: 7, r: 0.01 });
          L(m, kx, 0.68, 0.06, 0.05, 0.6, 0.06, V.karmi, { r: 0.01 });
        }
        if (ovi) {
          const kx = (ovi[0] + ovi[1]) / 2;
          for (const s of [ovi[0], ovi[1]]) L(m, s, yla / 2, 0, 0.06, yla, p * 0.8, V.puu, { pinta: 6, r: 0.01 });
          L(m, kx, yla - 0.03, 0, ovi[1] - ovi[0], 0.06, p * 0.8, V.puu, { pinta: 6, r: 0.01 });
        }
      }
      for (const s of [-0.7, 0.7]) piirto.lierio(m, s, h + 0.06, 0, 0.06, 0.16, V.teras, { karheus: 0.4 });
      tarraEteen(m, 0, 1.47, p / 2 + 0.006, 1.98, 0.74, el.lappu.ala, [0.8, 0.8, 0.78], 1, { valaisematon: true });
    }

    function piirraNosturi() {
      const { nosturi, camX, ilta } = piha;
      const n = nosturi,
        y = MITAT.siltaY,
        I = M.paikka(0, 0, 0);
      for (const s of [-0.3, 0.3])
        L(I, camX, y, n.z + s, 17, 0.26, 0.12, V.kelta, { r: 0.03, karheus: 0.35, lumi: 0.5 });
      for (let i = 0; i < 12; i++) L(I, camX - 7.7 + i * 1.4, y - 0.02, n.z, 0.07, 0.08, 0.6, V.tumma, { r: 0.02 });
      for (const s of [-1, 1]) {
        L(I, camX + s * 7.6, y / 2, n.z, 0.5, y, 0.7, V.kelta, { r: 0.05, karheus: 0.35 });
        L(I, camX + s * 7.6, 0.3, n.z, 0.8, 0.5, 2.2, V.musta, { pinta: 9, siemen: 1.4, r: 0.05 });
      }
      L(I, n.x, y + 0.24, n.z, 1.2, 0.24, 0.95, V.tumma, { r: 0.06, lumi: 0.4 });
      L(I, n.x - 0.2, y + 0.48, n.z, 0.6, 0.28, 0.45, V.puna, { r: 0.08, karheus: 0.3, lumi: 0.6 });
      L(I, n.x, y - 0.2, n.z + 0.42, 0.3, 0.12, 0.16, vari('#fff1d0'), { hehku: 3, r: 0.05 });
      // Köydet ja nostopuomi heiluvat kuorman mukana
      const kx = n.x + Math.sin(n.heiluri) * 1.2,
        ky = n.y,
        pit = y - ky;
      for (const s of [-0.16, 0.16]) {
        const m = M.luo((n.x + kx) / 2 + s, (y + ky) / 2, n.z, 0, 0, -Math.atan2(kx - n.x, pit));
        piirto.lierio(m, 0, 0, 0, 0.028, pit, V.musta, { karheus: 0.5 });
      }
      const el = n.kuorma,
        pm = M.luo(kx, ky, n.z, el ? (el.e.laji === 'seina' ? el.ky : 0) : 0, 0, n.heiluri * 0.35);
      L(pm, 0, 0.02, 0, 0.5, 0.42, 0.42, V.kelta, { pinta: 9, siemen: 2.2, r: 0.08 });
      const lev = el ? (el.e.laji === 'seina' ? 1.4 * el.venytys : 1.5) : 1.4;
      L(pm, 0, -0.26, 0, lev + 0.3, 0.16, 0.18, V.kelta, { r: 0.05, karheus: 0.35 });
      for (const s of [-1, 1]) piirto.lierio(pm, (s * lev) / 2, -0.46, 0, 0.03, 0.34, V.kromi, { karheus: 0.3 });
      // Valokeila maahan
      piirto.tarra([5.4, 0, 0, 0, 0, -4.6, 0, 1, 0, n.x, 0.05, n.z], ALA.hehku, [1, 0.85, 0.6], 0.1 + 0.2 * ilta, {
        hehku: true,
        hohto: 0,
      });
    }

    // Liikkumaton ympäristö rakennetaan vain, kun kamera siirtyy laiturilta toiselle.
    function rakennaKiinteat() {
      const { peli, alustat, camX, riveja, laitureita, esittely } = piha;
      piirto.aloitaKiinteat();
      const m = M.paikka(camX, 0, 0),
        k = { kiintea: true },
        I = M.paikka(0, 0, 0);
      L(I, camX, -0.5, -8, 70, 1, 64, V.valko, { ...k, pinta: 4, r: 0 });
      // Varaston kiskot ja ratapölkyt
      for (let r = 0; r < riveja; r++) {
        const z = MITAT.riviZ + r * MITAT.riviVali;
        for (const s of [-0.45, 0.45]) L(m, 0, 0.06, z + s, 30, 0.12, 0.09, V.teras, { ...k, r: 0.02, karheus: 0.25 });
        for (let i = -9; i <= 9; i++)
          L(m, i * 0.8, 0.02, z, 0.24, 0.07, 1.5, V.puu, { ...k, pinta: 6, r: 0.01, lumi: 0.55 });
      }
      // Laiturien merkinnät
      const n = laitureita + (peli?.alusta || [...alustat.values()].some((a) => a.vaihe === 'pois') ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const x = piha.laituriX(i);
        for (const s of [-1, 1]) {
          L(I, x + s * 2.95, 0.012, -3.9, 0.12, 0.02, 8, V.kelta, { ...k, r: 0 });
          piirto.lierio(I, x + s * 2.95, 0.5, 0.35, 0.13, 1, V.kelta, { ...k, pinta: 9, siemen: 2.5 });
          L(I, x + s * 2.95, 1.05, 0.35, 0.28, 0.16, 0.28, i < laitureita ? vari('#46d46a') : vari('#ffae2e'), {
            ...k,
            hehku: 2.2,
            r: 0.07,
          });
        }
        piirto.tarra(
          [2.2, 0, 0, 0, 0, -0.8, 0, 1, 0, x, 0.03, 0.55],
          i < laitureita ? ALA.laituri[i] : ALA.alusta,
          [0.95, 0.75, 0.2],
          0.95,
          { kiintea: true, valaisematon: true },
        );
      }
      for (let i = 0; i < 14; i++) L(m, -15 + i * 2.3, 0.012, MITAT.tieZ, 1.1, 0.02, 0.13, V.valko, { ...k, r: 0 });
      // Halli
      const hz = -22.5;
      L(m, 0, 3.6, hz, 27, 7.2, 5, V.halli, { ...k, pinta: 3, r: 0.02 });
      L(m, 0, 7.35, hz, 27.8, 0.4, 5.8, V.lumi, { ...k, pinta: 2, r: 0.18 });
      L(m, 0, 0.35, hz + 2.55, 27, 0.7, 0.2, V.teras, { ...k, pinta: 1 });
      for (let i = 0; i < 9; i++) {
        const x = -12 + i * 3;
        if (Math.abs(x) < 6.2) continue;
        L(m, x, 3.2, hz + 2.52, 1.7, 1.2, 0.1, V.ikkuna, { ...k, hehku: 1.5, r: 0.02 });
        L(m, x, 3.2, hz + 2.6, 0.07, 1.2, 0.06, V.tumma, { ...k, r: 0 });
      }
      if (!esittely) {
        L(m, 0, 5.75, hz + 2.6, 11.6, 1.75, 0.25, V.tumma, { ...k, r: 0.08, lumi: 1 });
        piirto.tarra(M.kerro(m, [11, 0, 0, 0, 1.5, 0, 0, 0, 1, 0, 5.75, hz + 2.76]), ALA.yritys, [1, 0.95, 0.85], 1, {
          kiintea: true,
          hehku: true,
          hohto: 0.42,
        });
        piirto.tarra(
          M.kerro(m, [5.4, 0, 0, 0, 0.62, 0, 0, 0, 1, 0, 4.45, hz + 2.6]),
          ALA.hammer,
          [0.95, 0.8, 0.6],
          0.9,
          { kiintea: true, valaisematon: true },
        );
      }
      // Siilot ja piippu
      for (const [x, h] of [
        [-9.6, 10.5],
        [-7.4, 9.4],
        [9.4, 10],
      ]) {
        piirto.lierio(m, x, h / 2, hz - 3.4, 1.05, h, vari('#b9c0c6'), { ...k, karheus: 0.4 });
        piirto.lierio(m, x, h + 0.45, hz - 3.4, 1.1, 0.9, V.lumi, { ...k, pinta: 2, kapene: 0.15 });
      }
      // Metsä
      for (let i = 0; i < 26; i++) {
        const x = -15 + i * 1.2,
          z = hz - 7 - ((i * 7) % 5),
          s = 1.5 + ((i * 13) % 7) * 0.14;
        kuusi(m, x, z, s, k);
      }
      kuusi(m, -7.6, -17.2, 1.15, k);
      kuusi(m, 7.9, -17.4, 1.3, k);
      // Valopylväät
      for (const s of [-1, 1]) {
        piirto.lierio(m, s * 6.7, 3.4, -11.9, 0.11, 6.8, V.tumma, k);
        L(m, s * 6.2, 6.8, -11.9, 1.3, 0.14, 0.34, V.tumma, { ...k, lumi: 1 });
        L(m, s * 5.9, 6.7, -11.9, 0.7, 0.1, 0.28, vari('#ffd9a0'), { ...k, hehku: 3.4, r: 0.04 });
      }
      // Lumipenkat tien varressa
      for (let i = 0; i < 16; i++)
        L(
          m,
          -14 + i * 1.85 + Math.sin(i * 5) * 0.4,
          0.05,
          -12.3 - Math.cos(i * 3) * 0.12,
          1.9,
          0.5 + 0.16 * Math.sin(i * 9),
          0.7,
          V.lumi,
          { ...k, pinta: 2, r: 0.3, siemen: i },
        );
      piirto.lataaKiinteat();
    }
    function kuusi(m, x, z, s, k) {
      piirto.lierio(m, x, 0.4 * s, z, 0.2 * s, 0.9 * s, V.runko, k);
      for (let i = 0; i < 4; i++)
        piirto.lierio(m, x, (1.1 + i * 0.95) * s, z, (1.55 - i * 0.34) * s, 1.45 * s, V.kuusi, {
          ...k,
          pinta: 5,
          kapene: 0.12,
          lumi: 0.62,
          siemen: x + i,
        });
    }

    return {
      L,
      tarraMaahan,
      hehku,
      piirraLava,
      piirraOhjaamo,
      piirraVetomestari,
      piirraElementti,
      piirraNosturi,
      rakennaKiinteat,
    };
  }

  window.Kappaleet = { luo };
})();
