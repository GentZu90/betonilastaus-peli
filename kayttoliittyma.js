// Pelin näkymä ja kosketusohjaus. Säännöt ovat tiedostossa peli.js.
(function () {
  'use strict';
  const P = window.Peli;
  const S = P.SAANNOT;
  const juuri = document.getElementById('sovellus');
  let peli = null;
  let edellinenAika = 0;
  let valitsemassaAlustaa = false;
  let musiikkiHaluttu = true;

  const t = (kg) => (kg / 1000).toFixed(1).replace('.', ',') + ' t';
  const m = (mm) => (mm / 1000).toFixed(1).replace('.', ',') + ' m';
  const aika = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // --- Rekka SVG:nä: yrityksen nimi perävaunun kyljessä, rekisterinumero ohjaamossa ---
  function rekkaSvg(rekka, iso) {
    const lev = iso ? 360 : 150;
    const kork = iso ? 92 : 46;
    const fs = iso ? 17 : 9;
    return `<svg class="rekka-svg" viewBox="0 0 ${lev} ${kork}" role="img" aria-label="${esc(S.yritys)} rekka ${esc(rekka.rekkari)}">
      <rect x="2" y="${kork * 0.08}" width="${lev * 0.72}" height="${kork * 0.62}" rx="4" class="peravaunu"/>
      <text x="${lev * 0.38}" y="${kork * 0.47}" text-anchor="middle" font-size="${fs}" class="yritysteksti">${esc(S.yritys)}</text>
      <rect x="${lev * 0.75}" y="${kork * 0.2}" width="${lev * 0.23}" height="${kork * 0.5}" rx="5" class="ohjaamo"/>
      <rect x="${lev * 0.82}" y="${kork * 0.26}" width="${lev * 0.13}" height="${kork * 0.18}" rx="2" class="ikkuna"/>
      <rect x="${lev * 0.77}" y="${kork * 0.52}" width="${lev * 0.19}" height="${kork * 0.14}" rx="1" class="rekkari-tausta"/>
      <text x="${lev * 0.865}" y="${kork * 0.635}" text-anchor="middle" font-size="${fs * 0.62}" class="rekkari">${esc(rekka.rekkari)}</text>
      ${[0.1, 0.22, 0.58, 0.85, 0.94].map((x) => `<circle cx="${lev * x}" cy="${kork * 0.8}" r="${kork * 0.1}" class="pyora"/>`).join('')}
    </svg>`;
  }

  function kiroilu(rekka) {
    if (!P.kiroileeko(peli, rekka)) return '';
    const merkit = ['#!@%', '&%$#!', '@#*!'][Math.floor(peli.aikaS / 2) % 3];
    const pommi = P.odotusS(peli, rekka) > S.kiroiluRajaS * 1.5 ? '💣' : '🧨';
    return `<div class="kupla">${merkit} ${pommi}</div>`;
  }

  // --- Näkymät ---
  function alkuvalikko() {
    juuri.innerHTML = `
      <section class="alku">
        <div class="alku-yritys">${esc(S.yritys)}</div>
        <h1>Betonilastaus</h1>
        <p>Lastaa kuormakirjan elementit rekkaan oikeassa järjestyksessä ennen kuin kuskit menettävät hermonsa.</p>
        ${rekkaSvg({ rekkari: 'PAR-100' }, true)}
        <button class="iso" data-toiminto="aloita" data-tehdas="seina">Seinätehdas</button>
        <button class="iso" data-toiminto="aloita" data-tehdas="laatta">Ontelolaattatehdas</button>
        <details class="ohje"><summary>Näin pelaat</summary>
          <ul>
            <li>Napauta varastosta elementti nosturin koukkuun.</li>
            <li>Napauta rekan paikkaa tai pinoa, johon elementti lasketaan.</li>
            <li>Seinätehdas: lastaa paikat järjestyksessä 2, 1, 4, 3.</li>
            <li>Ontelolaatat: pisin ja raskain alimmaiseksi, kavennettu päällimmäiseksi, enintään 4 pinossa.</li>
            <li>Valmiin kuorman puolten painoero saa olla enintään 2,0 t.</li>
            <li>Vetomestarilla voit lastata alustan valmiiksi tulevaa rekkaa varten.</li>
            <li>Peli loppuu, kun jonossa odottaa ${S.jonoMaksimi} rekkaa.</li>
            <li>🔊-napista saat joulumusiikin päälle tai pois.</li>
          </ul>
        </details>
      </section>`;
  }

  // Lastausohje: elementit lastausjärjestyksessä ja kunkin paikka (seinät) tai pino (laatat).
  function lastausohje(kirja, kyydissa) {
    const kohde = (tun) => {
      const s = kirja.sijainnit?.[tun];
      return s === 'vasen' ? 'V' : s === 'oikea' ? 'O' : s;
    };
    return `<div class="kk-elementit">${kirja.elementit.map((tun) => `<span data-kk="${esc(tun)}" class="${kyydissa.has(tun) ? 'kyydissa' : ''}"><i>${esc(kohde(tun) ?? '')}</i> ${esc(tun)}</span>`).join('')}</div>
      <div class="kk-selite">${peli.tehdas === 'seina' ? 'Lastaa listan järjestyksessä vasemmalta oikealle; numero on alustan paikka.' : 'Lastaa listan järjestyksessä; V = vasen pino, O = oikea pino.'}</div>`;
  }

  function kuormakirjaHtml() {
    const r = peli.laituri;
    if (!r) {
      const seuraava = Math.max(0, peli.seuraavaSaapuminenS - peli.aikaS);
      return `<div class="kuormakirja tyhja">Laituri vapaana · seuraava rekka ${Math.ceil(seuraava)} s</div>`;
    }
    const kyydissa = new Set(P.kuormatilanElementit(peli.kuormatila).map((e) => e.tunnus));
    return `<div class="kuormakirja">
      <div class="kk-rivi"><b>Kuorma ${r.kuormakirja.numero}</b><span>${esc(r.rekkari)}</span><span>${esc(r.kalusto.lyhyt)}</span><span>raja ${t(r.kuormakirja.lastirajaKg)}</span></div>
      ${lastausohje(r.kuormakirja, kyydissa)}
    </div>`;
  }

  function jonoHtml() {
    const rekat = peli.jono.map((r) => `
      <div class="jonorekka">${kiroilu(r)}${rekkaSvg(r, false)}
        <div class="jono-tiedot">${esc(r.rekkari)} · ${Math.floor(P.odotusS(peli, r))} s</div></div>`).join('');
    const seuraava = Math.max(0, Math.ceil(peli.seuraavaSaapuminenS - peli.aikaS));
    return `<section class="jono"><h2>Jono ${peli.jono.length}/${S.jonoMaksimi} <small>seuraava ${seuraava} s</small></h2>
      <div class="jonorivi">${rekat || '<span class="hiljainen">Ei odottavia rekkoja</span>'}</div></section>`;
  }

  function painomittari(tila, kirja) {
    const pp = P.puoltenPainot(tila);
    // Painoero tarkistetaan vasta valmiista kuormasta, joten punainen vain täydessä kuormassa.
    const taysi = P.kuormatilanElementit(tila).length === kirja.elementit.length;
    const yli = taysi && pp.ero > S.painoeroMaxKg;
    return `<div class="painot ${yli ? 'yli' : ''}">V ${t(pp.vasen)} · O ${t(pp.oikea)} · ero ${t(pp.ero)} · yht. ${t(pp.yhteensa)}</div>`;
  }

  function seinapaikat(tila, alue) {
    const seuraava = P.seuraavaSeinapaikka(tila);
    // Järjestys vasemmalta oikealle: laita 3, keski 1, keski 2, laita 4.
    return `<div class="seinaalusta">${[3, 1, 2, 4].map((p) => {
      const e = tila.paikat[p];
      return `<button class="paikka ${p === seuraava ? 'seuraava' : ''} ${e ? 'taysi' : ''}" data-toiminto="laske" data-alue="${alue}" data-kohde="${p}">
        <span class="paikkanro">${p}</span>${e ? `<b>${esc(e.tunnus)}</b><small>${t(e.painoKg)}</small>` : '<small>tyhjä</small>'}</button>`;
    }).join('')}</div>
    <button class="pieni" data-toiminto="nosta-takaisin" data-alue="${alue}">Nosta viimeisin takaisin</button>`;
  }

  function laattapinot(tila, alue) {
    const pino = (puoli, nimi) => {
      const laatat = tila.pinot[puoli];
      return `<div class="pino-sarake">
        <button class="pino" data-toiminto="laske" data-alue="${alue}" data-kohde="${puoli}">
          ${[...laatat].reverse().map((e) => `<div class="laatta ${e.kavennettu ? 'kavennettu' : ''}" style="width:${Math.round((e.pituusMm / S.laatta.maxPituusMm) * 100)}%">
            <span class="pankko v"></span><span class="pankko o"></span>${esc(e.tunnus)} ${m(e.pituusMm)}</div>`).join('')}
          <small>${nimi} ${laatat.length}/${S.laatta.pinoMaxKpl}</small>
        </button>
        <button class="pieni" data-toiminto="nosta-takaisin" data-alue="${alue}" data-puoli="${puoli}">Nosta päällimmäinen</button>
      </div>`;
    };
    return `<div class="laattalava">${pino('vasen', 'Vasen')}${pino('oikea', 'Oikea')}</div>`;
  }

  function kuormatilaHtml(tila, alue, kirja) {
    return (tila.tehdas === 'seina' ? seinapaikat(tila, alue) : laattapinot(tila, alue)) + painomittari(tila, kirja);
  }

  function laituriHtml() {
    const r = peli.laituri;
    if (!r) return '<section class="laituri"><h2>Laituri</h2><p class="hiljainen">Odotetaan rekkaa…</p></section>';
    const lahtee = r.lahteeS != null;
    return `<section class="laituri ${lahtee ? 'lahtee' : ''}"><h2>Laituri ${lahtee ? '· valmis, lähtee!' : ''}</h2>
      <div class="laiturirekka">${kiroilu(r)}${rekkaSvg(r, true)}</div>
      ${kuormatilaHtml(peli.kuormatila, 'rekka', r.kuormakirja)}</section>`;
  }

  function koukkuHtml() {
    const e = peli.koukku;
    return `<section class="koukku ${e ? 'taynna' : ''}">🏗️ Koukussa: ${e ? `<b>${esc(e.tunnus)}</b> ${t(e.painoKg)}
      <button class="pieni" data-toiminto="palauta">Palauta varastoon</button>` : '<span class="hiljainen">tyhjä – napauta varastosta</span>'}</section>`;
  }

  function vetomestariHtml() {
    const valmiit = peli.valmiskuormat.map((a) => `<span class="valmis">✅ ${a.kuormaNumero}</span>`).join(' ');
    let sisalto;
    if (peli.alusta) {
      const a = peli.alusta;
      const valmis = P.onValmis(a.tila, a.kuormakirja);
      const kyydissa = new Set(P.kuormatilanElementit(a.tila).map((e) => e.tunnus));
      sisalto = `<div class="kk-rivi"><b>Alusta kuormalle ${a.kuormaNumero}</b><span>raja ${t(a.kuormakirja.lastirajaKg)}</span></div>
        ${lastausohje(a.kuormakirja, kyydissa)}
        ${kuormatilaHtml(a.tila, 'alusta', a.kuormakirja)}
        <button class="iso" data-toiminto="vie-alusta" ${valmis ? '' : 'disabled'}>🚜 Vie valmiskuormien alueelle</button>`;
    } else if (valitsemassaAlustaa) {
      const vaihtoehdot = [...peli.jono, ...peli.tulevat]
        .filter((r) => !peli.valmiskuormat.some((a) => a.kuormaNumero === r.kuormakirja.numero));
      sisalto = `<p>Mille kuormalle alusta lastataan?</p>${vaihtoehdot.map((r) => `
        <button class="valinta" data-toiminto="valitse-alusta" data-kuorma="${r.kuormakirja.numero}">
          Kuorma ${r.kuormakirja.numero} · ${esc(r.rekkari)} · ${r.kuormakirja.elementit.length} kpl</button>`).join('')}
        <button class="pieni" data-toiminto="peru-alusta">Peru</button>`;
    } else {
      sisalto = `<button class="iso" data-toiminto="hae-alusta">🚜 Hae tyhjä alusta vetomestarilla</button>`;
    }
    return `<section class="vetomestari"><h2>Vetomestari ${valmiit ? `<small>Valmiskuormat: ${valmiit}</small>` : ''}</h2>${sisalto}</section>`;
  }

  function varastoHtml() {
    const kuormassa = (tun) => [peli.kuormatila, peli.alusta?.tila, ...peli.valmiskuormat.map((a) => a.tila)]
      .filter(Boolean).some((tl) => P.kuormatilanElementit(tl).some((e) => e.tunnus === tun));
    const ruudut = peli.varasto.filter((e) => !kuormassa(e.tunnus) && peli.koukku?.tunnus !== e.tunnus).map((e) => {
      const lisa = e.laji === 'seina'
        ? `${e.tyyppi}${e.ovi ? ' · 🚪' : ''}${e.ikkuna ? ' · 🪟' : ''}`
        : `${m(e.pituusMm)}${e.kavennettu ? ' · kavennettu' : ''}`;
      return `<button class="elementti laji-${e.laji}" data-toiminto="nosta" data-tunnus="${esc(e.tunnus)}">
        <b>${esc(e.tunnus)}</b><span>${t(e.painoKg)}</span><small>${lisa}</small></button>`;
    }).join('');
    return `<section class="varasto"><h2>Varasto</h2><div class="ruudukko">${ruudut}</div></section>`;
  }

  function viestiHtml() {
    const v = peli.viesti;
    if (!v || peli.aikaS - v.aikaS > 3) return '<div class="viesti"></div>';
    return `<div class="viesti ${v.laji}">${esc(v.teksti)}</div>`;
  }

  function loppuHtml() {
    if (!peli.ohi) return '';
    return `<div class="loppu"><div class="loppu-kortti">
      <h2>Peli päättyi</h2><p>Jonossa odotti ${S.jonoMaksimi} rekkaa. Kuskit 💣💣💣</p>
      <p class="isot-pisteet">${peli.pisteet} p</p><p>Valmiita kuormia ${peli.valmiitKuormia} · aika ${aika(peli.aikaS)}</p>
      <button class="iso" data-toiminto="valikko">Uusi peli</button></div></div>`;
  }

  function piirra() {
    if (!peli) return;
    juuri.innerHTML = `
      <header class="ylapalkki"><span class="logo-teksti">${esc(S.yritys)}</span>
        <span>${peli.tehdas === 'seina' ? 'Seinätehdas' : 'Ontelolaattatehdas'}</span>
        <span>⏱ ${aika(peli.aikaS)}</span><b>${peli.pisteet} p</b>
        <button class="aani" data-toiminto="musiikki" aria-label="Musiikki päälle tai pois">${musiikkiHaluttu ? '🔊' : '🔇'}</button></header>
      ${kuormakirjaHtml()}${viestiHtml()}${jonoHtml()}${laituriHtml()}${koukkuHtml()}${varastoHtml()}${vetomestariHtml()}${loppuHtml()}`;
  }

  function virheValahdys() {
    document.body.classList.remove('valahdys');
    void document.body.offsetWidth;
    document.body.classList.add('valahdys');
  }

  // --- Kosketus: yksi kuuntelija koko sovellukselle ---
  juuri.addEventListener('click', (tapahtuma) => {
    const nappi = tapahtuma.target.closest('[data-toiminto]');
    if (!nappi) return;
    const d = nappi.dataset;
    switch (d.toiminto) {
      case 'aloita':
        peli = P.uusiPeli(d.tehdas);
        P.paivita(peli, 0);
        valitsemassaAlustaa = false;
        edellinenAika = performance.now();
        if (musiikkiHaluttu && window.Musiikki) window.Musiikki.kaynnista();
        break;
      case 'musiikki':
        musiikkiHaluttu = !musiikkiHaluttu;
        if (window.Musiikki) { if (musiikkiHaluttu) window.Musiikki.kaynnista(); else window.Musiikki.pysayta(); }
        break;
      case 'valikko': peli = null; alkuvalikko(); return;
      case 'nosta': P.nosta(peli, d.tunnus); break;
      case 'palauta': P.palautaKoukusta(peli); break;
      case 'laske': {
        const tulos = P.laskeKoukusta(peli, d.alue, d.kohde);
        if (!tulos.ok) virheValahdys();
        break;
      }
      case 'nosta-takaisin': P.nostaTakaisin(peli, d.alue, d.puoli); break;
      case 'hae-alusta': valitsemassaAlustaa = true; break;
      case 'peru-alusta': valitsemassaAlustaa = false; break;
      case 'valitse-alusta': P.haeAlusta(peli, Number(d.kuorma)); valitsemassaAlustaa = false; break;
      case 'vie-alusta': P.vieAlustaValmiskuormiin(peli); break;
      default: return;
    }
    piirra();
  });

  function silmukka() {
    if (peli && !peli.ohi) {
      const nyt = performance.now();
      P.paivita(peli, (nyt - edellinenAika) / 1000);
      edellinenAika = nyt;
      piirra();
    }
  }

  // Musiikki soi oletuksena: se käynnistyy ensimmäisestä napautuksesta missä tahansa, koska selain ei salli ääntä ennen sitä.
  function ensimmainenNapautus() {
    if (musiikkiHaluttu && window.Musiikki) window.Musiikki.kaynnista();
    document.removeEventListener('touchend', ensimmainenNapautus);
    document.removeEventListener('click', ensimmainenNapautus);
  }
  document.addEventListener('touchend', ensimmainenNapautus);
  document.addEventListener('click', ensimmainenNapautus);

  alkuvalikko();
  setInterval(silmukka, 1000);
})();
