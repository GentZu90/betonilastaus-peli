// Betonilastaus 2.0: käyttöliittymä ja kosketusohjaus. Säännöt: ../peli.js, kuva: nakyma.js, äänet: aani.js.
(function () {
  'use strict';
  const P = window.Peli, S = P.SAANNOT, A = window.Aani;
  const $ = (id) => document.getElementById(id);
  const nayttamo = $('nayttamo'), kangas = $('piha');
  const MUTINA_VALI_S = 20; // sama väli kuin 1.0:ssa (CLAUDE.md, Jono, pisteet ja häviö)
  const SANOMAT = ['#!@%', '&%$#!', '@#*!'];

  let nakyma = null, peli = null, esittely = null, esittelyS = 0, edellinen = 0, lokiI = 0, viesti = null, naytetytPisteet = 0, seuraavaTeksti = 0, viimeAsetukset = null;
  let tallennettu = null, githubTaulu = null, tarkkuus = 1, ruutuAjat = [], arkkiAuki = null;
  const saadut = new Map(), ankkurit = new Map();
  const mitat = { yla: 150, ala: 112, leveys: 390, korkeus: 844 };

  const t = (kg) => (kg / 1000).toFixed(1).replace('.', ',');
  const kello = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Päivittää sisällön vain muuttuessa, jotta napit eivät vaihdu kesken kosketuksen.
  const aseta = (el, html) => { if (el.dataset.nyt !== html) { el.dataset.nyt = html; el.innerHTML = html; } };
  const muisti = { lue: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, kirjoita: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ei tallennusta */ } } };

  const KUVAKE = {
    paalla: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
    tehosteet: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    pois: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 9.5l5 5M21.5 9.5l-5 5"/></svg>',
  };
  const AANITILAT = { paalla: ['tehosteet', 'Musiikki ja tehosteet päällä'], tehosteet: ['pois', 'Vain tehosteet päällä'], pois: ['paalla', 'Äänet pois'] };

  function tehtaanNimi(p) { return p.hyryla ? (p.tehdas === 'seina' ? 'Nurmijärvi' : 'Hyrylä') : p.tehdas === 'seina' ? 'Seinätehdas' : 'Ontelotehdas'; }

  // --- Aloitusruutu ---
  function alkuruutu() {
    const nappi = (nimi, selite, tehdas, hyryla) => `<button data-toiminto="aloita" data-tehdas="${tehdas}" data-hyryla="${hyryla}"><b>${nimi}</b><span>${selite}</span></button>`;
    $('alku').innerHTML = `
      <div class="otsikko"><p>Parma Consolis · versio 2.0</p><h1>Betoni&shy;lastaus</h1></div>
      <div class="tehtaat">
        ${nappi('Seinätehdas', 'Väliseinät ja julkisivut', 'seina', 0)}${nappi('Ontelotehdas', 'Laatat kahteen pinoon', 'laatta', 0)}
        ${nappi('Nurmijärvi', 'Seinät, varasto tuplana', 'seina', 1)}${nappi('Hyrylä', 'Ontelot, varasto tuplana', 'laatta', 1)}
      </div>
      <details><summary>Näin pelaat</summary><ol>
        <li>Napauta varastosta elementti, joka lukee kuormakirjassa. Nosturi hakee sen.</li>
        <li>Napauta rekan paikkaa, jonka kuormakirja kertoo. Lastaa listan järjestyksessä.</li>
        <li>Pyyhkäise varastoa sivulle, jos elementtiä ei näy. Jos sitä ei löydy, paina punaista nappia.</li>
        <li>Lastattu elementti nousee takaisin koukkuun, kun napautat sitä tyhjällä koukulla.</li>
        <li>Vetomestarilla lastaat alustan valmiiksi tulevalle rekalle.</li>
        <li>Mustan rekan saat pois sinisellä napilla ilmaiseksi. Muista rekoista menee ${-S.realistinen.poistoPisteet} pistettä.</li>
        <li>Peli loppuu, kun jonossa on ${S.jonoMaksimi} rekkaa.</li></ol></details>`;
  }

  function aloita(tehdas, hyryla) {
    viimeAsetukset = { tehdas, hyryla };
    esittely = null;
    peli = P.uusiPeli(tehdas, Date.now(), 1, { hyryla });
    P.paivita(peli, 0);
    lokiI = 0; viesti = peli.viesti; naytetytPisteet = 0; tallennettu = null; githubTaulu = null; saadut.clear();
    $('ankkurit').innerHTML = ''; ankkurit.clear(); $('ilmoitukset').innerHTML = ''; suljeArkki();
    nayttamo.classList.remove('valikossa'); $('alku').hidden = true; $('hud').hidden = false; $('saadin').hidden = false;
    A.alusta(); A.asetaTempo(P.musiikinTempo(peli));
    paivitaTekstit(); mittaa();
    nakyma?.aseta(peli, mitat.korkeus >= 760 ? 3 : 2);
  }
  // Aloitusruudun taustalla nosturi lastaa itsekseen häiriötöntä esittelypeliä.
  function aloitaEsittely() {
    esittely = P.uusiPeli('seina', Date.now(), 2, {}); esittely.taso = { ...esittely.taso, realistinen: false };
    P.paivita(esittely, 0); P.paivita(esittely, S.saapumisvaliAlkuS); esittelyS = 1.5;
    nakyma?.aseta(esittely, 2, true);
  }
  function jatkaEsittelya(dt) {
    P.paivita(esittely, dt * 0.6); if (esittely.ohi) { aloitaEsittely(); return; }
    esittelyS -= dt; if (esittelyS > 0 || nakyma.kiireinen) return; esittelyS = 0.7;
    const l = esittely.laiturit.findIndex((x) => x.rekka && x.rekka.lahteeS == null); if (l < 0) return;
    const { kuormakirja } = esittely.laiturit[l].rekka;
    if (esittely.koukku) P.laskeKoukusta(esittely, 'rekka', kuormakirja.sijainnit[esittely.koukku.tunnus], l);
    else { const kyydissa = P.kuormatilanElementit(esittely.laiturit[l].tila).map((e) => e.tunnus); P.nosta(esittely, kuormakirja.elementit.find((x) => !kyydissa.includes(x))); }
  }
  function valikkoon() {
    peli = null; aloitaEsittely(); suljeArkki(); $('ankkurit').innerHTML = ''; ankkurit.clear(); $('lavat').innerHTML = ''; $('lavat').dataset.nyt = ''; $('ilmoitukset').innerHTML = '';
    nayttamo.classList.add('valikossa'); $('alku').hidden = false; $('hud').hidden = true; $('saadin').hidden = true; A.alusta();
  }

  // --- Kuormakirjat: painettu lähete, johon tulee leima valmiista kuormasta ---
  function kirjaHtml(kirja, tila, otsikko, rekka, leima) {
    const kyydissa = new Set(P.kuormatilanElementit(tila).map((e) => e.tunnus)), seuraava = kirja.elementit.find((x) => !kyydissa.has(x));
    const kohta = (tun) => { const s = kirja.sijainnit[tun], k = s === 'vasen' ? 'V' : s === 'oikea' ? 'O' : s; return `<li data-kk="${esc(tun)}" class="${kyydissa.has(tun) ? 'kyydissa' : tun === seuraava ? 'seuraava' : ''}"><i>${k}</i>${esc(tun)}</li>`; };
    const lista = peli.tehdas === 'seina' ? `<ol class="seinat">${kirja.elementit.map(kohta).join('')}</ol>`
      : `<div class="pinot">${['vasen', 'oikea'].map((p) => `<ol>${kirja.elementit.filter((x) => kirja.sijainnit[x] === p).map(kohta).join('')}</ol>`).join('')}</div>`;
    const pp = P.puoltenPainot(tila);
    return `<article class="kirja ${rekka?.musta ? 'musta' : ''} ${rekka?.kiire ? 'kiire' : ''}">
      <h2><span>${otsikko}</span><b>${kirja.numero}</b>${rekka ? `<em>${esc(rekka.rekkari)}</em>` : ''}</h2>${lista}
      <p>V ${t(pp.vasen)} · O ${t(pp.oikea)} · yht. ${t(pp.yhteensa)} / ${t(kirja.lastirajaKg)} t</p>${leima ? '<strong class="leima">Valmis</strong>' : ''}</article>`;
  }

  function paivitaTekstit() {
    const p = peli; if (!p) return;
    aseta($('tehdas'), `<b>${esc(S.yritys)}</b><span>${tehtaanNimi(p)} · ${kello(p.aikaS)}</span>`);
    aseta($('paikat'), S.laituriVaihtoehdot.map((n) => `<button data-toiminto="laiturit" data-lkm="${n}" aria-pressed="${p.laiturit.length === n}"><b>${n}</b><span>${n > 1 ? 'rekkaa' : 'rekka'}</span></button>`).join(''));
    aseta($('aani'), KUVAKE[A.tila]); $('aani').title = AANITILAT[A.tila][1];

    const seuraavaS = Math.max(0, Math.ceil(p.seuraavaSaapuminenS - p.aikaS));
    const kortit = p.laiturit.map((l, i) => l.rekka
      ? kirjaHtml(l.rekka.kuormakirja, l.tila, p.laiturit.length > 1 ? `Laituri ${i + 1}` : p.alusta ? 'Kuorma' : `${l.rekka.kalusto.lyhyt}, kuorma`, l.rekka, l.rekka.lahteeS != null)
      : `<article class="kirja tyhja"><h2><span>Laituri ${i + 1}</span></h2><p>Vapaana. Seuraava rekka ${seuraavaS} s</p></article>`);
    if (p.alusta) kortit.push(kirjaHtml(p.alusta.kuormakirja, p.alusta.tila, 'Alusta', null, P.onValmis(p.alusta.tila, p.alusta.kuormakirja)));
    const ik = nakyma ? nakyma.ikkunat : { nyt: 0, max: 0 };
    aseta($('kirjat'), kortit.slice(ik.nyt, ik.nyt + 2).join(''));
    const pallot = Array.from({ length: S.jonoMaksimi }, (_, i) => `<i class="${i < p.jono.length ? 'on' : ''}"></i>`).join('');
    const valmiit = p.valmiskuormat.map((a) => a.kuormaNumero).join(', ');
    aseta($('jono'), `<span class="${p.jono.length >= S.jonoMaksimi - 1 ? 'vaara' : ''}">Jono ${pallot}</span><span>Seuraava ${seuraavaS} s</span>${valmiit ? `<span class="valmiina">Valmiina ${valmiit}</span>` : ''}`);

    const e = p.koukku;
    aseta($('koukku'), e ? `<span>Koukussa</span><b>${esc(e.tunnus)}</b><span>${t(e.painoKg)} t</span><button data-toiminto="palauta">Palauta</button>`
      : `<span>Koukku tyhjä</span><em>${p.tilatut.length ? p.tilatut.map((x) => `${esc(x.elementti.tunnus)} saapuu ${Math.max(0, Math.ceil(x.saapuuS - p.aikaS))} s`).join(' · ') : 'Napauta elementtiä varastosta'}</em>`);
    const alustaValmis = p.alusta && P.onValmis(p.alusta.tila, p.alusta.kuormakirja), R = S.realistinen;
    aseta($('napit'), `
      <button class="punainen" data-toiminto="tilaa-uusi"><b>Elementti puuttuu</b><span>Tilaa uusi</span></button>
      <button class="keltainen ${alustaValmis ? 'hehkuu' : ''}" data-toiminto="${p.alusta ? 'vie-alusta' : 'hae-alusta'}"><b>Vetomestari</b><span>${alustaValmis ? 'Vie valmiskuormiin' : p.alusta ? 'Alusta kesken' : 'Hae tyhjä alusta'}</span></button>
      <button class="sininen" data-toiminto="poisto-valinta"><b>Poista rekka</b><span>${R.poistoMaksimi - p.poistoja}/${R.poistoMaksimi} jäljellä</span></button>`);
  }

  // --- Rekkojen kyltit, kiroilukuplat ja lastauspaikkojen kosketusalueet pysyvät 3D-kuvan päällä ---
  function sijoita() {
    const W = mitat.leveys, H = mitat.korkeus, nahty = new Set();
    const rekat = [...peli.jono.map((r) => [r, true]), ...peli.laiturit.map((l) => [l.rekka, false])].filter(([r]) => r);
    for (const [r, jonossa] of rekat) {
      const n = r.kuormakirja.numero, paikka = nakyma.rekanPaikka(n); if (!paikka) continue;
      nahty.add(n);
      let a = ankkurit.get(n);
      if (!a) { a = { kyltti: document.createElement('div'), kupla: document.createElement('div') }; a.kyltti.className = 'kyltti'; a.kupla.className = 'kupla'; $('ankkurit').append(a.kyltti, a.kupla); ankkurit.set(n, a); }
      const odotus = P.odotusS(peli, r), paikallaan = jonossa ? paikka.vaihe === 'jono' : paikka.vaihe === 'laituri', kiroilee = P.kiroileeko(peli, r) && r.lahteeS == null && paikallaan;
      a.kyltti.hidden = !(jonossa && paikallaan); a.kupla.hidden = !kiroilee;
      if (!a.kyltti.hidden) {
        a.kyltti.style.transform = `translate(${paikka.ala[0] * W}px, ${paikka.ala[1] * H}px) translate(-50%, 0)`;
        aseta(a.kyltti, `<b>${esc(r.rekkari)}</b><span class="${kiroilee ? 'vaara' : ''}">${Math.floor(odotus)} s</span>`);
        a.kyltti.style.setProperty('--o', Math.min(1, odotus / S.kiroiluRajaS));
      }
      if (kiroilee) {
        a.kupla.style.transform = `translate(${Math.max(56, Math.min(W - 56, paikka.yla[0] * W))}px, ${Math.max(mitat.yla + 34, paikka.yla[1] * H)}px) translate(-50%, -100%)`;
        aseta(a.kupla, `<span>${SANOMAT[Math.floor(peli.aikaS / 2 + n) % 3]} ${odotus > S.kiroiluRajaS * 1.5 ? '💣' : '🧨'}</span>`);
        if (r.mutisiS == null || peli.aikaS - r.mutisiS >= MUTINA_VALI_S) { r.mutisiS = peli.aikaS; A.tehoste('mutina', { pan: paikka.yla[0] * 1.4 - 0.7 }); }
      }
    }
    for (const [n, a] of ankkurit) if (!nahty.has(n)) { a.kyltti.remove(); a.kupla.remove(); ankkurit.delete(n); }

    const alueet = nakyma.lavaAlueet().filter((a) => a.x + a.w > 0 && a.x < 1);
    aseta($('lavat'), alueet.map((a) => `<button data-toiminto="laske" data-alue="${a.alue}" data-laituri="${a.laituri}" data-kohde="${a.kohde}" aria-label="${a.alue === 'alusta' ? 'Alusta' : `Laituri ${a.laituri + 1}`}, ${peli.tehdas === 'seina' ? `paikka ${a.kohde}` : `${a.kohde} pino`}"></button>`).join(''));
    alueet.forEach((a, i) => { const s = $('lavat').children[i].style; const uusi = `left:${(a.x * W).toFixed(1)}px;top:${(a.y * H).toFixed(1)}px;width:${(a.w * W).toFixed(1)}px;height:${(a.h * H).toFixed(1)}px`; if (s.cssText.replace(/[\s;]/g, '') !== uusi.replace(/[\s;]/g, '')) s.cssText = uusi; });
    const ik = nakyma.ikkunat;
    let vaihto = $('vaihto'); if (!vaihto) { vaihto = document.createElement('div'); vaihto.id = 'vaihto'; $('hud').append(vaihto); }
    aseta(vaihto, ik.max ? (ik.nyt < ik.max ? '<button class="oikealle" data-toiminto="ikkuna" data-i="1">Alusta</button>' : '<button class="vasemmalle" data-toiminto="ikkuna" data-i="0">Laituri 1</button>') : '');
    const v = nakyma.vieritys, pituus = 4 / (4 + v.max / 2.72);
    $('vieritin').classList.toggle('on', v.max > 0.1);
    $('vieritin').firstElementChild.style.cssText = `width:${pituus * 100}%;left:${v.max ? Math.max(0, Math.min(1, v.nyt / v.max)) * (1 - pituus) * 100 : 0}%`;
  }

  // --- Ilmoitukset ---
  function ilmoita(teksti, laji = 'tieto', kesto = 2600) {
    const el = document.createElement('div'); el.className = `ilmoitus ${laji}`; el.innerHTML = teksti;
    if (laji !== 'suuri') $('ilmoitukset').querySelectorAll('.ilmoitus:not(.suuri)').forEach((x) => x.remove());
    $('ilmoitukset').append(el); setTimeout(() => { el.classList.add('pois'); setTimeout(() => el.remove(), 300); }, kesto);
  }
  function pistelappu(teksti, x, y, huono) {
    const el = document.createElement('div'); el.className = `pistelappu ${huono ? 'huono' : ''}`; el.textContent = teksti; el.style.left = `${x * mitat.leveys}px`; el.style.top = `${y * mitat.korkeus}px`;
    $('ankkurit').append(el); setTimeout(() => el.remove(), 1500);
  }
  function virhe(teksti, menetys) { nakyma.valahda(); nakyma.tarise(0.12); A.tehoste('virhe'); if (teksti) ilmoita(esc(teksti), 'virhe'); if (menetys) pistelappu(String(menetys), 0.5, 0.52, true); }

  // Pelin loki toimii tapahtumajonona: jokainen uusi rivi näytetään ja kuullaan kerran.
  function kasitteleLoki() {
    for (; lokiI < peli.loki.length; lokiI++) {
      const r = peli.loki[lokiI];
      if (r.laji === 'kiire') { A.tehoste('kiire'); nakyma.valahda([1, 0.4, 0]); ilmoita(`<b>Kiire toimitus!</b><span>${esc(r.teksti.replace(/^KIIRE TOIMITUS: l/, 'L'))}</span>`, 'suuri kiire', 3400); }
      else if (r.laji === 'musta') { A.tehoste('musta'); ilmoita(`<b>Musta rekka</b><span>${esc(r.teksti.replace('Musta rekka ', ''))} Lastaa tai poista sinisellä napilla.</span>`, 'suuri musta', 4200); }
      else if (r.laji === 'toimitus') { A.tehoste('toimitus'); ilmoita(esc(r.teksti), 'ok'); }
      else if (r.laji === 'valmis') { const m = r.teksti.match(/Kuorma (\d+).*\+(-?\d+) p/); if (m) saadut.set(Number(m[1]), Number(m[2])); }
      else if (r.laji === 'loppu') { A.tehoste('loppu'); nakyma.valahda([0.6, 0, 0]); setTimeout(() => peli?.ohi && avaaLoppu(), 1500); }
    }
  }
  function nakymanTapahtuma(nimi, d) {
    if (!peli) return;
    if (nimi === 'valmis') { const p = saadut.get(d.numero); if (p != null) pistelappu(`+${p}`, d.pan * 0.5 + 0.5, 0.42); A.tehoste('valmis', d); return; }
    if (nimi === 'lahto') { A.tehoste(d.poistettu ? 'moottori' : 'lahto', d); return; }
    if (nimi === 'rekkaSaapuu') { A.tehoste('moottori', { pan: 0.4, kesto: 1.5 }); return; }
    A.tehoste(nimi, d);
  }

  // --- Alareunan arkit: valinnat ja loppuraportti ---
  function avaaArkki(nimi, html) { arkkiAuki = nimi; const a = $('arkki'); a.className = nimi; a.innerHTML = `<div class="paperi">${html}</div>`; a.hidden = false; }
  function suljeArkki() { arkkiAuki = null; $('arkki').hidden = true; $('arkki').innerHTML = ''; }
  function avaaPoisto() {
    const rekat = [...peli.laiturit.map((l) => l.rekka).filter((r) => r && r.lahteeS == null), ...peli.jono];
    avaaArkki('poisto', `<h2>Mikä rekka poistetaan?</h2><p>Musta rekka lähtee ilmaiseksi. Muista menee ${-S.realistinen.poistoPisteet} pistettä.</p>
      <div class="kilvet">${rekat.map((r) => `<button data-toiminto="poista-rekka" data-rekkari="${esc(r.rekkari)}" class="${r.musta ? 'musta' : ''}"><b>${esc(r.rekkari)}</b><span>${r.musta ? 'Musta rekka, 0 p' : `Kuorma ${r.kuormakirja.numero}, ${S.realistinen.poistoPisteet} p`}</span></button>`).join('') || '<p>Pihalla ei ole rekkoja.</p>'}</div>
      <button class="sulje" data-toiminto="sulje">Peru</button>`);
  }
  function avaaAlusta() {
    const rekat = [...peli.jono, ...peli.tulevat].filter((r) => !peli.valmiskuormat.some((a) => a.kuormaNumero === r.kuormakirja.numero));
    avaaArkki('alustat', `<h2>Mille kuormalle alusta lastataan?</h2><p>Kun rekka ajaa laiturille, valmis alusta siirtyy siihen suoraan.</p>
      <div class="kuormat">${rekat.map((r) => `<button data-toiminto="valitse-alusta" data-kuorma="${r.kuormakirja.numero}"><b>Kuorma ${r.kuormakirja.numero}</b><span>${esc(r.rekkari)} · ${peli.jono.includes(r) ? 'odottaa jonossa' : 'tulossa'} · ${r.kuormakirja.elementit.length} kpl</span></button>`).join('')}</div>
      <button class="sulje" data-toiminto="sulje">Peru</button>`);
  }

  const REPO = 'GentZu90/betonilastaus-peli', AVAIN = 'betonilastaus-pisteet';
  const paikalliset = () => { try { return JSON.parse(muisti.lue(AVAIN) || '[]'); } catch (e) { return []; } };
  const taulu = (lista) => (Array.isArray(lista) && lista.length ? `<ol class="taulu">${lista.slice(0, 10).map((x) => `<li><b>${esc(x.nimi)}</b><span>${esc(x.tehdas)}</span><em>${Number(x.pisteet) || 0}</em></li>`).join('')}</ol>` : '<p>Ei vielä tuloksia.</p>');
  function githubLinkki() {
    const x = peli.tulos;
    return `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(`Pisteet: ${x.nimi} – ${x.pisteet} p`)}&body=${encodeURIComponent(`nimimerkki: ${x.nimi}\npisteet: ${x.pisteet}\ntehdas: ${x.tehdas}\ntaso: ${x.taso}\nkuormia: ${x.kuormia}\npvm: ${x.pvm}`)}`;
  }
  function haeGithub() {
    if (githubTaulu || location.protocol === 'file:') return; githubTaulu = 'ladataan';
    fetch(`https://api.github.com/repos/${REPO}/issues?state=all&per_page=100`).then((v) => v.json()).then((l) => {
      githubTaulu = l.filter((i) => /^Pisteet: /.test(i.title || '')).map((i) => { const k = (n) => ((i.body || '').match(new RegExp(`^${n}: (.*)$`, 'm')) || [])[1] || ''; return { nimi: k('nimimerkki').slice(0, 20), pisteet: Number(k('pisteet')) || 0, tehdas: k('tehdas') }; }).sort((a, b) => b.pisteet - a.pisteet);
    }).catch(() => { githubTaulu = []; }).finally(() => { const el = $('github-taulu'); if (el) el.innerHTML = taulu(githubTaulu); });
  }
  function avaaLoppu() {
    const n = (laji) => peli.loki.filter((l) => l.laji === laji).length;
    const rivit = [['Valmiit kuormat', peli.valmiitKuormia], ['Virheet', peli.virheita], ['Rikkoutuneet elementit', n('rikki')], ['Tilatut elementit', n('tilaus')], ['Kiiretoimitukset', n('kiire')], ['Mustat rekat', n('musta')], ['Poistetut rekat', n('poisto')]];
    avaaArkki('loppu', `<h2>Vuororaportti</h2><p>${tehtaanNimi(peli)}, ${kello(peli.aikaS)}. Jonossa odotti ${S.jonoMaksimi} rekkaa, joten portti meni kiinni.</p>
      <div class="tulos">${peli.pisteet}<span>pistettä</span></div>
      <dl>${rivit.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <details><summary>Varaston tapahtumat (${peli.loki.length})</summary><ol class="loki">${peli.loki.map((l) => `<li><time>${kello(l.aikaS)}</time>${esc(l.teksti)}</li>`).join('')}</ol></details>
      ${tallennettu ? `<p class="tallessa">Tallennettu tälle laitteelle nimellä ${esc(tallennettu)}.</p><a class="linkki" href="${esc(githubLinkki())}" target="_blank" rel="noopener">Lähetä GitHubin pistetauluun</a><p>Paina GitHubissa Create. Lähetys vaatii GitHub-tunnuksen, ja tulos näkyy julkisesti.</p>`
        : `<div class="nimi"><label for="nimimerkki">Nimimerkki</label><input id="nimimerkki" maxlength="20" autocomplete="nickname" value="${esc(muisti.lue('betonilastaus-nimi') || '')}"><button data-toiminto="tallenna-pisteet">Tallenna</button></div>`}
      <h3>GitHubin pistetaulu</h3><div id="github-taulu">${githubTaulu === 'ladataan' ? '<p>Ladataan…</p>' : taulu(githubTaulu)}</div>
      <h3>Tämän laitteen parhaat</h3>${taulu(paikalliset())}
      <div class="lopuksi"><button data-toiminto="uudestaan">Uusi vuoro</button><button data-toiminto="valikko">Vaihda tehdas</button></div>`);
    haeGithub();
  }

  // --- Toiminnot ---
  function nostaElementti(tunnus) {
    if (peli.ohi) return;
    if (peli.koukku) { if (peli.koukku.tunnus === tunnus) return; P.palautaKoukusta(peli); nakyma.sovita(); }
    const tulos = P.nosta(peli, tunnus);
    if (tulos === 'rikki') { const pan = nakyma.riko(tunnus) || 0; A.tehoste('rikki', { pan }); ilmoita(`<b>Elementti rikkoutui</b><span>${esc(tunnus)} hajosi nosturiin. Tilaa uusi punaisesta napista.</span>`, 'suuri rikki', 3600); viesti = peli.viesti; }
    else if (tulos) A.tehoste('napautus');
  }
  const TOIMINNOT = {
    aloita: (d) => aloita(d.tehdas, d.hyryla === '1'),
    aani: () => { A.aseta(AANITILAT[A.tila][0]); if (peli) ilmoita(AANITILAT[A.tila][1], 'tieto', 1300); },
    laiturit: (d) => { const r = P.asetaLaiturit(peli, Number(d.lkm)); if (!r.ok) ilmoita(esc(r.syy), 'virhe'); else P.paivita(peli, 0); },
    palauta: () => P.palautaKoukusta(peli),
    laske: (d) => {
      const nro = Number(d.laituri);
      if (peli.koukku) { const ennen = peli.pisteet, r = P.laskeKoukusta(peli, d.alue, d.kohde, nro); if (!r.ok) { viesti = peli.viesti; virhe(r.syy, peli.pisteet - ennen); } else A.tehoste('napautus'); }
      else if (P.nostaTakaisin(peli, d.alue, d.kohde, nro)) A.tehoste('napautus');
      else ilmoita('Napauta ensin elementtiä varastosta', 'tieto', 1600);
    },
    'tilaa-uusi': () => { const ennen = peli.pisteet, r = P.tilaaUusi(peli); viesti = peli.viesti; if (!r.ok) virhe(viesti.teksti, peli.pisteet - ennen); else { A.tehoste('tilaus'); ilmoita(esc(viesti.teksti), 'ok'); } },
    'hae-alusta': avaaAlusta, 'poisto-valinta': avaaPoisto, sulje: suljeArkki,
    'valitse-alusta': (d) => { const r = P.haeAlusta(peli, Number(d.kuorma)); suljeArkki(); if (!r.ok) ilmoita(esc(r.syy), 'virhe'); },
    'vie-alusta': () => { const r = P.vieAlustaValmiskuormiin(peli); if (!r.ok) ilmoita('Lastaa alusta ensin täyteen kuormakirjan mukaan', 'tieto'); else ilmoita('Vetomestari vie alustan valmiskuormiin', 'ok'); },
    'poista-rekka': (d) => { const ennen = peli.pisteet, r = P.poistaRekka(peli, d.rekkari); suljeArkki(); viesti = peli.viesti; if (!r.ok) ilmoita(esc(r.syy), 'virhe'); else { ilmoita(esc(viesti.teksti), viesti.laji); if (peli.pisteet < ennen) pistelappu(String(peli.pisteet - ennen), 0.5, 0.4, true); } },
    ikkuna: (d) => nakyma.asetaIkkuna(Number(d.i)),
    'tallenna-pisteet': () => {
      const nimi = ($('nimimerkki').value || '').trim().slice(0, 20); if (!nimi) { $('nimimerkki').focus(); return; }
      const nyt = new Date(), pvm = `${nyt.getFullYear()}-${String(nyt.getMonth() + 1).padStart(2, '0')}-${String(nyt.getDate()).padStart(2, '0')}`;
      peli.tulos = { nimi, pisteet: peli.pisteet, tehdas: tehtaanNimi(peli), taso: peli.taso.nimi, kuormia: peli.valmiitKuormia, pvm };
      muisti.kirjoita(AVAIN, JSON.stringify([...paikalliset(), peli.tulos].sort((a, b) => b.pisteet - a.pisteet).slice(0, 20))); muisti.kirjoita('betonilastaus-nimi', nimi); tallennettu = nimi; avaaLoppu();
    },
    uudestaan: () => aloita(viimeAsetukset.tehdas, viimeAsetukset.hyryla), valikko: valikkoon,
  };
  nayttamo.addEventListener('click', (e) => {
    const n = e.target.closest('[data-toiminto]');
    if (!n) { if (e.target === $('arkki') && arkkiAuki !== 'loppu') suljeArkki(); return; }
    if (peli?.ohi && !['aani', 'tallenna-pisteet', 'uudestaan', 'valikko'].includes(n.dataset.toiminto)) return;
    TOIMINNOT[n.dataset.toiminto](n.dataset);
    if (peli && nakyma) { nakyma.sovita(); paivitaTekstit(); }
  });

  // Varasto: napautus nostaa elementin, pyyhkäisy vierittää kiskovaunuja.
  let veto = null;
  kangas.addEventListener('pointerdown', (e) => { veto = { x: e.clientX, y: e.clientY, ed: e.clientX, aika: performance.now(), nopeus: 0, liikkui: false }; try { kangas.setPointerCapture(e.pointerId); } catch (x) { /* ei haittaa */ } });
  kangas.addEventListener('pointermove', (e) => {
    if (!veto || !peli) return;
    if (!veto.liikkui && Math.abs(e.clientX - veto.x) > 9) { veto.liikkui = true; veto.ed = e.clientX; }
    if (veto.liikkui) { const dx = e.clientX - veto.ed, nyt = performance.now(); veto.nopeus = veto.nopeus * 0.6 + (dx / Math.max(1, nyt - veto.aika)) * 1000 * 0.4; veto.aika = nyt; veto.ed = e.clientX; nakyma.vierita(dx, mitat.leveys); }
  });
  kangas.addEventListener('pointerup', (e) => {
    const v = veto; veto = null; if (!v || !peli || !nakyma) return;
    if (v.liikkui) { if (performance.now() - v.aika < 80) nakyma.heita(v.nopeus, mitat.leveys); return; }
    const r = kangas.getBoundingClientRect(), tunnus = nakyma.osuma((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    if (tunnus) { nostaElementti(tunnus); nakyma.sovita(); paivitaTekstit(); }
  });
  kangas.addEventListener('pointercancel', () => { veto = null; });
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // --- Koko, tarkkuus ja pelisilmukka ---
  function mittaa() {
    const r = nayttamo.getBoundingClientRect(); mitat.leveys = r.width; mitat.korkeus = r.height;
    mitat.ala = $('saadin').hidden ? r.bottom - ($('alku').querySelector('.tehtaat')?.getBoundingClientRect().top ?? r.bottom) - 6 : r.bottom - $('saadin').getBoundingClientRect().top; mitat.yla = $('hud').hidden ? 0 : $('kirjat').getBoundingClientRect().bottom - r.top;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.25) * tarkkuus;
    nakyma?.koko(Math.round(r.width * dpr), Math.round(r.height * dpr));
  }
  window.addEventListener('resize', mittaa);

  // Jos puhelin ei pysy perässä, piirtotarkkuus laskee portaittain.
  function saadaTarkkuus(ms) {
    ruutuAjat.push(ms); if (ruutuAjat.length < 50) return;
    const keski = ruutuAjat.sort((a, b) => a - b)[30]; ruutuAjat = [];
    if (keski > 24 && tarkkuus > 0.5) { tarkkuus *= 0.82; mittaa(); }
  }

  function ruutu(nyt) {
    requestAnimationFrame(ruutu);
    const ms = nyt - edellinen; edellinen = nyt; if (!nakyma) return;
    if (ms > 0 && ms < 500) saadaTarkkuus(ms);
    askel(Math.min(0.25, Math.max(0, ms / 1000))); // taustalla ollut sivu ei hyppää ajassa eteenpäin
  }
  function askel(dt, piirretaan = true) {
    if (peli) {
      if (!peli.ohi) P.paivita(peli, dt);
      nakyma.sovita(); kasitteleLoki();
      if (peli.viesti !== viesti) { viesti = peli.viesti; }
      naytetytPisteet += (peli.pisteet - naytetytPisteet) * Math.min(1, dt * 9); if (Math.abs(peli.pisteet - naytetytPisteet) < 0.6) naytetytPisteet = peli.pisteet;
      aseta($('pisteet'), String(Math.round(naytetytPisteet)));
      A.asetaTempo(P.musiikinTempo(peli));
      seuraavaTeksti -= dt; if (seuraavaTeksti <= 0) { seuraavaTeksti = 0.15; paivitaTekstit(); const ala = $('kirjat').getBoundingClientRect().bottom - nayttamo.getBoundingClientRect().top; mitat.yla = ala; $('ilmoitukset').style.top = `${ala + 6}px`; }
    }
    else if (esittely) { jatkaEsittelya(dt); nakyma.sovita(); }
    nakyma.ruutu(dt, mitat, piirretaan);
    if (peli) sijoita();
    const n = nakyma.nosturi; A.taustat({ nosturi: n.nopeus, pan: n.pan, rekkoja: peli ? peli.jono.length + peli.laiturit.filter((l) => l.rekka).length : 0 });
  }

  function luoNakyma() {
    const kevyt = /laatu=kevyt/.test(location.search);
    nakyma = window.Nakyma.luo(kangas, { tapahtuma: nakymanTapahtuma, varjoKoko: kevyt ? 512 : 2048, naytteita: kevyt ? 1 : 4 });
    if (kevyt) tarkkuus = 0.35;
    return nakyma;
  }
  kangas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); nakyma = null; });
  kangas.addEventListener('webglcontextrestored', () => { luoNakyma(); mittaa(); if (peli) nakyma.aseta(peli); else aloitaEsittely(); });

  // Musiikki soi oletuksena: se alkaa ensimmäisestä kosketuksesta, koska selain ei salli ääntä ennen sitä.
  for (const tapahtuma of ['touchend', 'click']) document.addEventListener(tapahtuma, () => { if (A.tila !== 'pois') A.kaynnista(); }, { capture: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (A.soiko()) A.pysayta(); } else if (A.tila !== 'pois' && peli) A.kaynnista(); });

  const fontit = document.fonts ? Promise.all([500, 700, 800].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`, 'PARMA 123'))).catch(() => {}) : Promise.resolve();
  alkuruutu();
  Promise.race([fontit, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    let virheTeksti = '';
    try { luoNakyma(); } catch (e) { virheTeksti = e.message; console.error(e); }
    if (!nakyma) { $('alku').innerHTML = `<div class="otsikko"><h1>3D ei käynnisty</h1><p>Tämä selain ei tue pelin grafiikkaa (WebGL2). Kokeile uudempaa selainta tai pelaa versiota 1.0.</p><a class="linkki" href="../">Avaa 1.0</a><p>${esc(virheTeksti.slice(0, 120))}</p></div>`; return; }
    aloitaEsittely(); mittaa(); edellinen = performance.now(); requestAnimationFrame(ruutu);
    // Selaintestejä varten.
    window.Testi = { get peli() { return peli; }, get nakyma() { return nakyma; }, askel, nostaElementti: (x) => { nostaElementti(x); nakyma.sovita(); paivitaTekstit(); }, mitat };
  });
})();
