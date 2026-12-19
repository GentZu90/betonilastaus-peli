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
  let valittuTaso = 0;
  let valitsemassaPoistoa = false;

  const t = (kg) => (kg / 1000).toFixed(1).replace('.', ',') + ' t';
  const m = (mm) => (mm / 1000).toFixed(1).replace('.', ',') + ' m';
  const aika = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // --- Rekka SVG:nä: yrityksen nimi perävaunun kyljessä, rekisterinumero ohjaamossa ---
  function rekkaSvg(rekka, iso) {
    const lev = iso ? 360 : 150;
    const kork = iso ? 92 : 46;
    const fs = iso ? 17 : 9;
    return `<svg class="rekka-svg ${rekka.musta ? 'musta' : ''}" viewBox="0 0 ${lev} ${kork}" role="img" aria-label="${esc(S.yritys)} rekka ${esc(rekka.rekkari)}">
      <rect x="2" y="${kork * 0.08}" width="${lev * 0.72}" height="${kork * 0.62}" rx="4" class="peravaunu"/>
      <text x="${lev * 0.38}" y="${kork * 0.47}" text-anchor="middle" font-size="${fs}" class="yritysteksti">${esc(S.yritys)}</text>
      <rect x="${lev * 0.75}" y="${kork * 0.2}" width="${lev * 0.23}" height="${kork * 0.5}" rx="5" class="ohjaamo"/>
      <polygon points="${lev * 0.79},${kork * 0.21} ${lev * 0.95},${kork * 0.21} ${lev * 0.9},${kork * 0.02}" class="tonttulakki"/>
      <rect x="${lev * 0.78}" y="${kork * 0.17}" width="${lev * 0.18}" height="${kork * 0.06}" rx="2" class="lakin-reuna"/>
      <circle cx="${lev * 0.9}" cy="${kork * 0.03}" r="${kork * 0.04}" class="lakin-tupsu"/>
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
        <h1>🎄 Betonilastaus 🎄</h1>
        <p class="joulutoivotus">Hyvää joulua lastaamolta!</p>
        <p>Lastaa kuormakirjan elementit rekkaan oikeassa järjestyksessä ennen kuin kuskit menettävät hermonsa.</p>
        ${rekkaSvg({ rekkari: 'PAR-100' }, true)}
        <div class="tasovalinta">${S.tasot.map((tv, i) => `<button class="${valittuTaso === i ? 'valittu' : ''}" data-toiminto="taso" data-taso="${i}">${esc(tv.nimi)}${tv.alkuvaliVahennysS ? `<small>−${tv.alkuvaliVahennysS} s</small>` : '<small>perus</small>'}</button>`).join('')}</div>
        <button class="iso" data-toiminto="aloita" data-tehdas="seina">Seinätehdas</button>
        <button class="iso" data-toiminto="aloita" data-tehdas="laatta">Ontelolaattatehdas</button>
        <div class="hyryla">
          <button class="iso hyryla-nappi" data-toiminto="aloita" data-tehdas="seina" data-hyryla="1">Nurmijärvi · seinät</button>
          <button class="iso hyryla-nappi" data-toiminto="aloita" data-tehdas="laatta" data-hyryla="1">Hyrylä · ontelot</button>
        </div>
        <p class="hiljainen pienet">Nurmijärvellä ja Hyrylässä varastossa on tuplasti elementtivaihtoehtoja.</p>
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

  function laituriValinta() {
    return `<div class="laituriValinta">Lastauspaikat:
      ${S.laituriVaihtoehdot.map((n) => `<button class="${peli.laiturit.length === n ? 'valittu' : ''}" data-toiminto="laiturit" data-lkm="${n}">${n} rekka${n > 1 ? 'a' : ''}</button>`).join('')}</div>`;
  }

  function kuormakirjaHtml() {
    return peli.laiturit.map((l, nro) => yksiKuormakirja(l, nro)).join('');
  }

  function yksiKuormakirja(l, nro) {
    const r = l.rekka;
    const otsikko = peli.laiturit.length > 1 ? `<span class="laiturinro">Laituri ${nro + 1}</span>` : '';
    if (!r) {
      const seuraava = Math.max(0, peli.seuraavaSaapuminenS - peli.aikaS);
      return `<div class="kuormakirja tyhja">${otsikko} Laituri vapaana · seuraava rekka ${Math.ceil(seuraava)} s</div>`;
    }
    const kyydissa = new Set(P.kuormatilanElementit(l.tila).map((e) => e.tunnus));
    return `<div class="kuormakirja">
      <div class="kk-rivi">${otsikko}<b>🎄 Kuorma ${r.kuormakirja.numero}</b><span>${esc(r.rekkari)}</span><span>${esc(r.kalusto.lyhyt)}</span><span>raja ${t(r.kuormakirja.lastirajaKg)}</span></div>
      ${lastausohje(r.kuormakirja, kyydissa)}
    </div>`;
  }

  function jonoHtml() {
    const rekat = peli.jono.map((r) => `
      <div class="jonorekka">${kiroilu(r)}${r.kiire ? '<span class="kiire-merkki">KIIRE</span>' : ''}${rekkaSvg(r, false)}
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

  function seinapaikat(tila, alue, nro) {
    const seuraava = P.seuraavaSeinapaikka(tila);
    // Järjestys vasemmalta oikealle: laita 3, keski 1, keski 2, laita 4.
    return `<div class="seinaalusta">${[3, 1, 2, 4].map((p) => {
      const e = tila.paikat[p];
      return `<button class="paikka ${p === seuraava ? 'seuraava' : ''} ${e ? 'taysi' : ''}" data-toiminto="laske" data-alue="${alue}" data-laituri="${nro}" data-kohde="${p}">
        <span class="paikkanro">${p}</span>${e ? `<b>${esc(e.tunnus)}</b><small>${t(e.painoKg)}</small>` : '<small>tyhjä</small>'}</button>`;
    }).join('')}</div>
    <button class="pieni" data-toiminto="nosta-takaisin" data-alue="${alue}" data-laituri="${nro}">Nosta viimeisin takaisin</button>`;
  }

  function laattapinot(tila, alue, nro) {
    const pino = (puoli, nimi) => {
      const laatat = tila.pinot[puoli];
      return `<div class="pino-sarake">
        <button class="pino" data-toiminto="laske" data-alue="${alue}" data-laituri="${nro}" data-kohde="${puoli}">
          ${[...laatat].reverse().map((e) => `<div class="laatta ${e.kavennettu ? 'kavennettu' : ''}" style="width:${Math.round((e.pituusMm / S.laatta.maxPituusMm) * 100)}%">
            <span class="pankko v"></span><span class="pankko o"></span>${esc(e.tunnus)} ${m(e.pituusMm)}</div>`).join('')}
          <small>${nimi} ${laatat.length}/${S.laatta.pinoMaxKpl}</small>
        </button>
        <button class="pieni" data-toiminto="nosta-takaisin" data-alue="${alue}" data-laituri="${nro}" data-puoli="${puoli}">Nosta päällimmäinen</button>
      </div>`;
    };
    return `<div class="laattalava">${pino('vasen', 'Vasen')}${pino('oikea', 'Oikea')}</div>`;
  }

  function kuormatilaHtml(tila, alue, kirja, nro = 0) {
    return (tila.tehdas === 'seina' ? seinapaikat(tila, alue, nro) : laattapinot(tila, alue, nro)) + painomittari(tila, kirja);
  }

  function laituriHtml() {
    return peli.laiturit.map((l, nro) => {
      const nimi = peli.laiturit.length > 1 ? `Laituri ${nro + 1}` : 'Laituri';
      const r = l.rekka;
      if (!r) return `<section class="laituri"><h2>${nimi}</h2><p class="hiljainen">Odotetaan rekkaa…</p></section>`;
      const lahtee = r.lahteeS != null;
      return `<section class="laituri ${lahtee ? 'lahtee' : ''}"><h2>${nimi} · ${esc(r.rekkari)} ${r.kiire ? '<span class="kiire-merkki">KIIRE</span>' : ''}${r.musta ? ' · musta rekka' : ''} ${lahtee ? '· valmis, lähtee! 🎁' : ''}</h2>
        <div class="laiturirekka">${kiroilu(r)}${rekkaSvg(r, true)}</div>
        ${kuormatilaHtml(l.tila, 'rekka', r.kuormakirja, nro)}</section>`;
    }).join('');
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
    const kuormassa = (tun) => [...peli.laiturit.map((l) => l.tila), peli.alusta?.tila, ...peli.valmiskuormat.map((a) => a.tila)]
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

  // Realistisen tason häiriönapit: punainen tilaa puuttuvan elementin, sininen poistaa rekan.
  function hairiotHtml() {
    if (!peli.taso.realistinen) return '';
    const R = S.realistinen;
    const tilatut = peli.tilatut.map((t) => `<li>${esc(t.elementti.tunnus)} saapuu ${Math.ceil(t.saapuuS - peli.aikaS)} s</li>`).join('');
    const rekat = [...peli.laiturit.map((l) => l.rekka).filter((r) => r && r.lahteeS == null), ...peli.jono];
    const poistolista = valitsemassaPoistoa ? `<div class="poistolista"><p>Mikä rekka poistetaan varastoalueelta?</p>
      ${rekat.map((r) => `<button class="valinta" data-toiminto="poista-rekka" data-rekkari="${esc(r.rekkari)}">${esc(r.rekkari)} · kuorma ${r.kuormakirja.numero}</button>`).join('') || '<p class="hiljainen">Ei rekkoja.</p>'}
      <button class="pieni" data-toiminto="peru-poisto">Peru</button></div>` : '';
    return `<section class="hairiot"><h2>Häiriöt</h2>
      <button class="iso punainen" data-toiminto="tilaa-uusi">⚠️ Elementti puuttuu / tilaa uusi elementti</button>
      ${tilatut ? `<ul class="tilatut">${tilatut}</ul>` : ''}
      <button class="iso sininen" data-toiminto="poisto-valinta">🚛 Poista rekka varastoalueelta <small>(${R.poistoMaksimi - peli.poistoja}/${R.poistoMaksimi} jäljellä, ${R.poistoPisteet} p)</small></button>
      ${poistolista}</section>`;
  }

  const LOKIKUVAKE = { valmis: '✅', virhe: '❌', rikki: '💥', kiire: '🚨', musta: '🖤', poisto: '🚛', tilaus: '📦', toimitus: '🚚', loppu: '🏁', tieto: '•' };

  function raporttiHtml() {
    const maara = (laji) => peli.loki.filter((l) => l.laji === laji).length;
    const rivit = [
      ['Valmiit kuormat', peli.valmiitKuormia], ['Virheet', peli.virheita], ['Rikkoutuneet elementit', maara('rikki')],
      ['Tilatut elementit', maara('tilaus')], ['Kiiretoimitukset', maara('kiire')], ['Mustat rekat', maara('musta')],
      ['Poistetut rekat', maara('poisto')],
    ];
    return `<table class="raportti">${rivit.map(([n, v]) => `<tr><td>${n}</td><td>${v}</td></tr>`).join('')}</table>
      <details class="loki"><summary>Varaston tapahtumat (${peli.loki.length})</summary><ol>
      ${peli.loki.map((l) => `<li>${aika(l.aikaS)} ${LOKIKUVAKE[l.laji] || '•'} ${esc(l.teksti)}</li>`).join('')}</ol></details>`;
  }

  function loppuHtml() {
    if (!peli.ohi) return '';
    const tallennus = tallennettu
      ? `<p class="ok-teksti">Tallennettu tälle laitteelle nimellä ${esc(tallennettu)}.</p>
         <button class="iso sininen" data-toiminto="laheta-github">Lähetä GitHubin pistetauluun</button>
         <p class="hiljainen pienet">Lähetys avaa GitHubin, jossa painat "Create". Vaatii GitHub-tunnuksen.</p>`
      : `<label class="nimimerkki">Nimimerkki <input id="nimimerkki" maxlength="20" autocomplete="nickname" value="${esc(viimeNimi)}"></label>
         <button class="iso" data-toiminto="tallenna-pisteet">Tallenna pisteet</button>`;
    return `<div class="loppu"><div class="loppu-kortti">
      <h2>Peli päättyi</h2><p>Jonossa odotti ${S.jonoMaksimi} rekkaa. Kuskit 💣💣💣</p>
      <p class="isot-pisteet">${peli.pisteet} p</p><p>${esc(tehtaanNimi())} · ${esc(peli.taso.nimi)} · aika ${aika(peli.aikaS)}</p>
      ${raporttiHtml()}${tallennus}${pistetauluHtml()}
      <button class="iso" data-toiminto="valikko">Uusi peli</button></div></div>`;
  }

  // --- Pistetaulu: tälle laitteelle (localStorage) ja GitHubiin (issue-ilmoitukset) ---
  const PISTETAULU_REPO = 'GentZu90/betonilastaus-peli';
  const PAIKALLINEN_AVAIN = 'betonilastaus-pisteet';
  let tallennettu = null;
  let viimeNimi = '';
  try { viimeNimi = localStorage.getItem('betonilastaus-nimi') || ''; } catch (e) { /* ei tallennusta */ }
  let githubTaulu = null;

  function tehtaanNimi() {
    return peli.hyryla ? (peli.tehdas === 'seina' ? 'Nurmijärvi' : 'Hyrylä') : peli.tehdas === 'seina' ? 'Seinätehdas' : 'Ontelotehdas';
  }

  function paikallisetPisteet() {
    try { return JSON.parse(localStorage.getItem(PAIKALLINEN_AVAIN) || '[]'); } catch (e) { return []; }
  }

  function tallennaPisteet(nimi) {
    const tulos = { nimi, pisteet: peli.pisteet, tehdas: tehtaanNimi(), taso: peli.taso.nimi, kuormia: peli.valmiitKuormia, pvm: new Date().toISOString().slice(0, 10) };
    const lista = [...paikallisetPisteet(), tulos].sort((a, b) => b.pisteet - a.pisteet).slice(0, 20);
    try { localStorage.setItem(PAIKALLINEN_AVAIN, JSON.stringify(lista)); localStorage.setItem('betonilastaus-nimi', nimi); } catch (e) { /* ei tallennusta */ }
    viimeNimi = nimi;
    tallennettu = nimi;
    peli.tulos = tulos;
  }

  function lahetaGithubiin() {
    const t = peli.tulos;
    const otsikko = `Pisteet: ${t.nimi} – ${t.pisteet} p`;
    const runko = `nimimerkki: ${t.nimi}\npisteet: ${t.pisteet}\ntehdas: ${t.tehdas}\ntaso: ${t.taso}\nkuormia: ${t.kuormia}\npvm: ${t.pvm}`;
    window.open(`https://github.com/${PISTETAULU_REPO}/issues/new?title=${encodeURIComponent(otsikko)}&body=${encodeURIComponent(runko)}`, '_blank');
  }

  function haeGithubTaulu() {
    if (location.protocol === 'file:' || githubTaulu) return;
    githubTaulu = 'ladataan';
    fetch(`https://api.github.com/repos/${PISTETAULU_REPO}/issues?state=all&per_page=100`)
      .then((v) => v.json())
      .then((ilmoitukset) => {
        githubTaulu = ilmoitukset.filter((i) => /^Pisteet: /.test(i.title || '')).map((i) => {
          const kentta = (nimi) => ((i.body || '').match(new RegExp(`^${nimi}: (.*)$`, 'm')) || [])[1] || '';
          return { nimi: kentta('nimimerkki').slice(0, 20), pisteet: Number(kentta('pisteet')) || 0, tehdas: kentta('tehdas'), taso: kentta('taso') };
        }).sort((a, b) => b.pisteet - a.pisteet).slice(0, 10);
        piirra();
      })
      .catch(() => { githubTaulu = []; });
  }

  function taulukko(lista) {
    if (!Array.isArray(lista) || lista.length === 0) return '<p class="hiljainen pienet">Ei vielä tuloksia.</p>';
    return `<ol class="pistetaulu">${lista.slice(0, 10).map((t) => `<li><b>${esc(t.nimi)}</b> ${t.pisteet} p <small>${esc(t.tehdas)} · ${esc(t.taso)}</small></li>`).join('')}</ol>`;
  }

  function pistetauluHtml() {
    haeGithubTaulu();
    return `<div class="pistetaulut"><h3>🏆 GitHubin pistetaulu</h3>${githubTaulu === 'ladataan' ? '<p class="hiljainen pienet">Ladataan…</p>' : taulukko(githubTaulu)}
      <h3>📱 Tämän laitteen parhaat</h3>${taulukko(paikallisetPisteet())}</div>`;
  }

  function piirra() {
    if (!peli) return;
    juuri.innerHTML = `
      <header class="ylapalkki"><span class="logo-teksti">${esc(S.yritys)}</span>
        <span>${peli.hyryla ? (peli.tehdas === 'seina' ? 'Nurmijärvi' : 'Hyrylä') : peli.tehdas === 'seina' ? 'Seinätehdas' : 'Ontelotehdas'} · ${esc(peli.taso.nimi)}</span>
        <span>⏱ ${aika(peli.aikaS)}</span><b>${peli.pisteet} p</b>
        <button class="aani" data-toiminto="musiikki" aria-label="Äänet päälle tai pois">${musiikkiHaluttu ? '🔊' : '🔇'}</button></header>
      <div class="jouluvalot" aria-hidden="true">${'<i></i>'.repeat(18)}</div>
      ${laituriValinta()}${kuormakirjaHtml()}${viestiHtml()}${jonoHtml()}${laituriHtml()}${koukkuHtml()}${hairiotHtml()}${varastoHtml()}${vetomestariHtml()}${loppuHtml()}`;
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
        peli = P.uusiPeli(d.tehdas, Date.now(), 1, { taso: valittuTaso, hyryla: d.hyryla === '1' });
        P.paivita(peli, 0);
        valitsemassaAlustaa = false;
        valitsemassaPoistoa = false;
        tallennettu = null;
        githubTaulu = null;
        edellinenAika = performance.now();
        if (musiikkiHaluttu && window.Musiikki) window.Musiikki.kaynnista();
        break;
      case 'musiikki':
        musiikkiHaluttu = !musiikkiHaluttu;
        if (window.Musiikki) { if (musiikkiHaluttu) window.Musiikki.kaynnista(); else window.Musiikki.pysayta(); }
        break;
      case 'valikko': peli = null; alkuvalikko(); return;
      case 'taso': valittuTaso = Number(d.taso); alkuvalikko(); return;
      case 'nosta': if (P.nosta(peli, d.tunnus) === 'rikki') virheValahdys(); break;
      case 'tilaa-uusi': if (!P.tilaaUusi(peli).ok) virheValahdys(); break;
      case 'poisto-valinta': valitsemassaPoistoa = !valitsemassaPoistoa; break;
      case 'peru-poisto': valitsemassaPoistoa = false; break;
      case 'poista-rekka': {
        const tulos = P.poistaRekka(peli, d.rekkari);
        if (!tulos.ok) peli.viesti = { teksti: tulos.syy, laji: 'virhe', aikaS: peli.aikaS };
        valitsemassaPoistoa = false;
        break;
      }
      case 'tallenna-pisteet': {
        const nimi = (document.getElementById('nimimerkki')?.value || '').trim().slice(0, 20);
        if (!nimi) { document.getElementById('nimimerkki')?.focus(); return; }
        tallennaPisteet(nimi);
        break;
      }
      case 'laheta-github': lahetaGithubiin(); return;
      case 'palauta': P.palautaKoukusta(peli); break;
      case 'laske': {
        const tulos = P.laskeKoukusta(peli, d.alue, d.kohde, Number(d.laituri || 0));
        if (!tulos.ok) virheValahdys();
        break;
      }
      case 'nosta-takaisin': P.nostaTakaisin(peli, d.alue, d.puoli, Number(d.laituri || 0)); break;
      case 'laiturit': {
        const tulos = P.asetaLaiturit(peli, Number(d.lkm));
        if (!tulos.ok) peli.viesti = { teksti: tulos.syy, laji: 'virhe', aikaS: peli.aikaS };
        else P.paivita(peli, 0);
        break;
      }
      case 'hae-alusta': valitsemassaAlustaa = true; break;
      case 'peru-alusta': valitsemassaAlustaa = false; break;
      case 'valitse-alusta': P.haeAlusta(peli, Number(d.kuorma)); valitsemassaAlustaa = false; break;
      case 'vie-alusta': P.vieAlustaValmiskuormiin(peli); break;
      default: return;
    }
    aanitapahtumat();
    piirra();
  });

  // Kuskin mutina kiroilun alkaessa (ja 20 s välein) sekä tööttäys, kun valmis rekka lähtee.
  function aanitapahtumat() {
    if (!peli || !musiikkiHaluttu || !window.Musiikki) return;
    window.Musiikki.asetaTempo(P.musiikinTempo(peli));
    for (const l of peli.laiturit) {
      const r = l.rekka;
      if (r && r.lahteeS != null && !r.toottasi) { r.toottasi = true; window.Musiikki.tootti(); }
    }
    const rekat = [...peli.jono, ...peli.laiturit.map((l) => l.rekka).filter(Boolean)];
    for (const r of rekat) {
      if (r.lahteeS == null && P.kiroileeko(peli, r) && (r.mutisiS == null || peli.aikaS - r.mutisiS >= 20)) {
        r.mutisiS = peli.aikaS;
        window.Musiikki.mutina();
        break;
      }
    }
  }

  function silmukka() {
    if (peli && !peli.ohi) {
      const nyt = performance.now();
      P.paivita(peli, (nyt - edellinenAika) / 1000);
      edellinenAika = nyt;
      aanitapahtumat();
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

  // Lumisade koko sivun päälle; ei estä napautuksia.
  const lumi = document.createElement('div');
  lumi.className = 'lumisade';
  lumi.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 24; i++) {
    const hiutale = document.createElement('span');
    hiutale.textContent = '❄';
    hiutale.style.left = `${(i * 37) % 100}%`;
    hiutale.style.animationDuration = `${6 + (i % 5) * 2}s`;
    hiutale.style.animationDelay = `${-(i * 0.7)}s`;
    hiutale.style.fontSize = `${10 + (i % 4) * 4}px`;
    lumi.appendChild(hiutale);
  }
  document.body.appendChild(lumi);

  alkuvalikko();
  setInterval(silmukka, 1000);
})();
