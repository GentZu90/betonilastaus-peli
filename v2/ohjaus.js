// Betonilastaus 2.0: käyttöliittymä ja kosketusohjaus. Säännöt: ../peli.js, kuva: nakyma.js, äänet: aani.js.
(function () {
  'use strict';
  const P = window.Peli, S = P.SAANNOT, A = window.Aani, K = window.Kieli, Y = window.Pistetaulu, { T, peliTeksti } = K;
  const $ = (id) => document.getElementById(id);
  const nayttamo = $('nayttamo'), kangas = $('piha');
  const MUTINA_VALI_S = 20; // sama väli kuin 1.0:ssa (CLAUDE.md, Jono, pisteet ja häviö)
  const SANOMAT = ['#!@%', '&%$#!', '@#*!'];

  let nakyma = null, peli = null, esittely = null, esittelyS = 0, edellinen = 0, lokiI = 0, viesti = null, naytetytPisteet = 0, seuraavaTeksti = 0, viimeAsetukset = null;
  let tallennettu = null, yhteinen = uusiYhteinen(), tarkkuus = 1, ruutuAjat = [], arkkiAuki = null;
  const saadut = new Map(), ankkurit = new Map();
  const mitat = { yla: 150, ala: 112, leveys: 390, korkeus: 844 };

  const t = (kg) => K.desimaali(kg / 1000);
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
  const AANITILAT = { paalla: 'tehosteet', tehosteet: 'pois', pois: 'paalla' };
  const aanenSelite = () => ({ paalla: T('Musiikki ja tehosteet päällä', 'Music and effects on'), tehosteet: T('Vain tehosteet päällä', 'Effects only'), pois: T('Äänet pois', 'Sound off') }[A.tila]);

  // Tunnisteen ansiosta sama peli tallentuu yhteiseen pistetauluun vain kerran.
  function uusiYhteinen() { return { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`, lista: null, lahetys: null }; }
  function tehtaanNimi(p) { return p.hyryla ? (p.tehdas === 'seina' ? 'Nurmijärvi' : 'Hyrylä') : p.tehdas === 'seina' ? 'Seinätehdas' : 'Ontelotehdas'; }

  // --- Aloitusruutu ---
  function alkuruutu() {
    const nappi = (nimi, selite, tehdas, hyryla) => `<button data-toiminto="aloita" data-tehdas="${tehdas}" data-hyryla="${hyryla}"><b>${nimi}</b><span>${selite}</span></button>`;
    const auki = $('alku').querySelector('details')?.open ? 'open' : '';
    $('alku').innerHTML = `
      <div class="kieli" role="group" aria-label="Kieli / Language">${K.KIELET.map((k) => `<button data-toiminto="kieli" data-kieli="${k}" lang="${k}" aria-label="${k === 'fi' ? 'Suomi' : 'English'}" aria-pressed="${K.nyt === k}">${k.toUpperCase()}</button>`).join('')}</div>
      <div class="otsikko"><p>Parma Consolis · ${T('versio', 'version')} 2.0</p><h1>${T('Betoni&shy;lastaus', 'Concrete Loader')}</h1></div>
      <div class="tehtaat">
        ${nappi(T('Seinätehdas', 'Wall plant'), T('Väliseinät, kuoret, sokkelit', 'Partitions, shells, plinths'), 'seina', 0)}${nappi(T('Ontelotehdas', 'Hollow core plant'), T('Laatat kahteen pinoon', 'Slabs in two stacks'), 'laatta', 0)}
        ${nappi('Nurmijärvi', T('Seinät, varasto tuplana', 'Walls, double stock'), 'seina', 1)}${nappi('Hyrylä', T('Ontelot, varasto tuplana', 'Hollow core, double stock'), 'laatta', 1)}
      </div>
      <details ${auki}><summary>${T('Näin pelaat', 'How to play')}</summary><div class="ohje">${ohje()}</div></details>
      <aside class="vastuu"><b>${T('Vastuuvapaus', 'Disclaimer')}</b> ${T('Tämä ei ole Parma Consoliksen virallinen peli. Pelin on tehnyt yksityishenkilö @Eetu Lahtinen.', 'This is not an official Parma Consolis game. It was made by a private individual, @Eetu Lahtinen.')}</aside>`;
  }
  // Ohje kerrotaan yhden työvuoron tarinana; luvut tulevat pelin säännöistä.
  function ohje() {
    const R = S.realistinen, pros = (x) => Math.round(x * 100), virhe = -S.virhePisteet, turha = -R.turhaTilausPisteet, poisto = -R.poistoPisteet;
    const luku = (otsikko, johdanto, kohdat) => `<h3>${otsikko}</h3><p>${johdanto}</p>${kohdat.length ? `<ul>${kohdat.map((k) => `<li>${k}</li>`).join('')}</ul>` : ''}`;
    return K.nyt === 'en' ? [
      luku('The last shift before Christmas', 'Snow is falling and Christmas songs are playing on the radio. The others have already gone for mulled wine, and you are alone at the crane controls. The building sites want their elements before the holidays.', []),
      luku('The first truck backs in', 'The driver hands you the load sheet. It tells you what to load, where and in which order.', [
        '<b>Pick up:</b> tap an element in the yard that is on the load sheet. Swipe the yard sideways to see more.',
        '<b>Load:</b> tap the spot on the truck shown on the load sheet. Follow the order of the list.',
        `<b>Mistakes:</b> a wrong spot costs ${virhe} points. To lift a loaded element back up, tap it while the hook is empty.`,
      ]),
      luku('Then things go wrong', 'The phone rings, something cracks and headlights appear at the gate.', [
        `<b>Missing element:</b> one element is missing from ${pros(R.puuttuvaTodennakoisyys)}% of loads. Order it with the red button. It arrives in ${R.korvaavaToimitusS} seconds, but a needless order costs ${turha} points.`,
        `<b>Broken element:</b> the crane breaks ${pros(R.rikkoutumisTodennakoisyys)}% of the elements it lifts. The red button helps here too.`,
        `<b>Rush delivery:</b> an extra truck may join the queue without warning. A finished rush load gives ${R.kiireKuormaPisteet} base points instead of ${S.kuormaPisteet}.`,
        `<b>Black truck:</b> it comes too early. Load it for ${R.mustaLisapisteet} extra points, or send it away for free with the blue button.`,
        `<b>Removing other trucks:</b> you can do it ${R.poistoMaksimi} times, and each one costs ${poisto} points.`,
      ]),
      luku('The queue grows', `Every finished load brings the next truck sooner, and the music speeds up too. After ${S.kiroiluRajaS} seconds of waiting, the drivers start to swear.`, [
        '<b>Yard tractor:</b> load a trailer in advance for a coming truck. The truck then takes it straight away.',
        '<b>Two docks:</b> choose 2 trucks at the top to load two at once. Trucks then arrive more often.',
        `<b>Game over:</b> when there are ${S.jonoMaksimi} trucks in the queue, the gate closes and you get your shift report.`,
      ]),
    ].join('') : [
      luku('Viimeinen vuoro ennen joulua', 'Lunta sataa ja radiossa soivat joululaulut. Muut ovat jo lähteneet glögille, ja sinä olet yksin nosturin ohjaimissa. Työmaat haluavat elementtinsä ennen pyhiä.', []),
      luku('Ensimmäinen rekka peruuttaa laituriin', 'Kuljettaja ojentaa kuormakirjan. Siinä lukee, mitä lastataan, mihin ja missä järjestyksessä.', [
        '<b>Nosta:</b> napauta varastosta elementti, joka lukee kuormakirjassa. Pyyhkäise varastoa sivulle, niin näet lisää.',
        '<b>Lastaa:</b> napauta rekan paikkaa, jonka kuormakirja kertoo. Etene listan järjestyksessä.',
        `<b>Virheet:</b> väärä paikka maksaa ${virhe} pistettä. Lastattu elementti nousee takaisin koukkuun, kun napautat sitä tyhjällä koukulla.`,
      ]),
      luku('Sitten kaikki menee pieleen', 'Puhelin soi, jossain rasahtaa ja portille ilmestyy ajovalot.', [
        `<b>Puuttuva elementti:</b> ${pros(R.puuttuvaTodennakoisyys)} %:sta kuormia puuttuu yksi elementti. Tilaa se punaisella napilla. Se tulee ${R.korvaavaToimitusS} sekunnissa, mutta turha tilaus maksaa ${turha} pistettä.`,
        `<b>Rikkoutunut elementti:</b> nosturi rikkoo ${pros(R.rikkoutumisTodennakoisyys)} % nostetuista elementeistä. Punainen nappi auttaa tässäkin.`,
        `<b>Kiiretoimitus:</b> jonoon voi tulla lisärekka varoittamatta. Valmiista kiirekuormasta saa ${R.kiireKuormaPisteet} peruspistettä ${S.kuormaPisteet} pisteen sijaan.`,
        `<b>Musta rekka:</b> se tulee liian aikaisin. Lastaa se ja saat ${R.mustaLisapisteet} lisäpistettä, tai poista se ilmaiseksi sinisellä napilla.`,
        `<b>Muiden rekkojen poisto:</b> voit tehdä sen ${R.poistoMaksimi} kertaa, ja jokainen maksaa ${poisto} pistettä.`,
      ]),
      luku('Jono kasvaa', `Jokainen valmis kuorma tuo seuraavan rekan nopeammin, ja musiikkikin kiihtyy. Kun kuljettaja on odottanut ${S.kiroiluRajaS} sekuntia, hän alkaa kiroilla.`, [
        '<b>Vetomestari:</b> lastaa alusta valmiiksi tulevalle rekalle. Rekka saa sen heti kyytiin.',
        '<b>Kaksi laituria:</b> valitse yläreunasta 2 rekkaa, niin lastaat kahta yhtä aikaa. Silloin rekkoja tulee tiheämmin.',
        `<b>Peli loppuu:</b> kun jonossa on ${S.jonoMaksimi} rekkaa, portti menee kiinni ja saat vuororaportin.`,
      ]),
    ].join('');
  }
  // Kieli vaihtuu heti koko aloitusruutuun, taustan 3D-pihaan ja sivun tietoihin.
  function paivitaKieli() {
    document.documentElement.lang = K.nyt; document.title = T('Betonilastaus 2.0 – Parma Consolis', 'Concrete Loader 2.0 – Parma Consolis');
    kangas.setAttribute('aria-label', T('Lastauspiha: varasto edessä, rekat takana', 'Loading yard: elements in front, trucks behind'));
    $('paikat').setAttribute('aria-label', T('Lastauspaikat', 'Loading docks')); $('aani').setAttribute('aria-label', T('Äänet', 'Sound'));
    alkuruutu(); nakyma?.paivitaKyltit();
  }

  function aloita(tehdas, hyryla) {
    viimeAsetukset = { tehdas, hyryla };
    esittely = null;
    peli = P.uusiPeli(tehdas, Date.now(), 1, { hyryla });
    P.paivita(peli, 0);
    lokiI = 0; viesti = peli.viesti; naytetytPisteet = 0; tallennettu = null; yhteinen = uusiYhteinen(); saadut.clear();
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
    const kohta = (tun) => { const s = kirja.sijainnit[tun], k = s === 'vasen' ? T('V', 'L') : s === 'oikea' ? T('O', 'R') : s; return `<li data-kk="${esc(tun)}" class="${kyydissa.has(tun) ? 'kyydissa' : tun === seuraava ? 'seuraava' : ''}"><i>${k}</i>${esc(tun)}</li>`; };
    const lista = peli.tehdas === 'seina' ? `<ol class="seinat">${kirja.elementit.map(kohta).join('')}</ol>`
      : `<div class="pinot">${['vasen', 'oikea'].map((p) => `<ol>${kirja.elementit.filter((x) => kirja.sijainnit[x] === p).map(kohta).join('')}</ol>`).join('')}</div>`;
    const pp = P.puoltenPainot(tila);
    return `<article class="kirja ${rekka?.musta ? 'musta' : ''} ${rekka?.kiire ? 'kiire' : ''}">
      <h2><span>${otsikko}</span><b>${kirja.numero}</b>${rekka ? `<em>${esc(rekka.rekkari)}</em>` : ''}</h2>${lista}
      <p>${T('V', 'L')} ${t(pp.vasen)} · ${T('O', 'R')} ${t(pp.oikea)} · ${T('yht.', 'total')} ${t(pp.yhteensa)} / ${t(kirja.lastirajaKg)} t</p>${leima ? `<strong class="leima">${T('Valmis', 'Done')}</strong>` : ''}</article>`;
  }

  function paivitaTekstit() {
    const p = peli; if (!p) return;
    aseta($('tehdas'), `<b>${esc(S.yritys)}</b><span>${peliTeksti(tehtaanNimi(p))} · ${kello(p.aikaS)}</span>`);
    aseta($('paikat'), S.laituriVaihtoehdot.map((n) => `<button data-toiminto="laiturit" data-lkm="${n}" aria-pressed="${p.laiturit.length === n}"><b>${n}</b><span>${n > 1 ? T('rekkaa', 'trucks') : T('rekka', 'truck')}</span></button>`).join(''));
    aseta($('aani'), KUVAKE[A.tila]); $('aani').title = aanenSelite();

    const seuraavaS = Math.max(0, Math.ceil(p.seuraavaSaapuminenS - p.aikaS));
    const kortit = p.laiturit.map((l, i) => l.rekka
      ? kirjaHtml(l.rekka.kuormakirja, l.tila, p.laiturit.length > 1 ? `${T('Laituri', 'Dock')} ${i + 1}` : p.alusta ? T('Kuorma', 'Load') : `${peliTeksti(l.rekka.kalusto.lyhyt)}, ${T('kuorma', 'load')}`, l.rekka, l.rekka.lahteeS != null)
      : `<article class="kirja tyhja"><h2><span>${T('Laituri', 'Dock')} ${i + 1}</span></h2><p>${T('Vapaana. Seuraava rekka', 'Free. Next truck in')} ${seuraavaS} s</p></article>`);
    if (p.alusta) kortit.push(kirjaHtml(p.alusta.kuormakirja, p.alusta.tila, T('Alusta', 'Trailer'), null, P.onValmis(p.alusta.tila, p.alusta.kuormakirja)));
    const ik = nakyma ? nakyma.ikkunat : { nyt: 0, max: 0 };
    aseta($('kirjat'), kortit.slice(ik.nyt, ik.nyt + 2).join(''));
    const pallot = Array.from({ length: S.jonoMaksimi }, (_, i) => `<i class="${i < p.jono.length ? 'on' : ''}"></i>`).join('');
    const valmiit = p.valmiskuormat.map((a) => a.kuormaNumero).join(', ');
    aseta($('jono'), `<span class="${p.jono.length >= S.jonoMaksimi - 1 ? 'vaara' : ''}">${T('Jono', 'Queue')} ${pallot}</span><span>${T('Seuraava', 'Next')} ${seuraavaS} s</span>${valmiit ? `<span class="valmiina">${T('Valmiina', 'Ready')} ${valmiit}</span>` : ''}`);

    const e = p.koukku;
    aseta($('koukku'), e ? `<span>${T('Koukussa', 'On hook')}</span><b>${esc(e.tunnus)}</b><span>${t(e.painoKg)} t</span><button data-toiminto="palauta">${T('Palauta', 'Put back')}</button>`
      : `<span>${T('Koukku tyhjä', 'Hook empty')}</span><em>${p.tilatut.length ? p.tilatut.map((x) => `${esc(x.elementti.tunnus)} ${T('saapuu', 'in')} ${Math.max(0, Math.ceil(x.saapuuS - p.aikaS))} s`).join(' · ') : T('Napauta elementtiä varastosta', 'Tap an element in the yard')}</em>`);
    const alustaValmis = p.alusta && P.onValmis(p.alusta.tila, p.alusta.kuormakirja), R = S.realistinen;
    aseta($('napit'), `
      <button class="punainen" data-toiminto="tilaa-uusi"><b>${T('Elementti puuttuu', 'Missing element')}</b><span>${T('Tilaa uusi', 'Order a new one')}</span></button>
      <button class="keltainen ${alustaValmis ? 'hehkuu' : ''}" data-toiminto="${p.alusta ? 'vie-alusta' : 'hae-alusta'}"><b>${T('Vetomestari', 'Yard tractor')}</b><span>${alustaValmis ? T('Vie valmiskuormiin', 'Park ready trailer') : p.alusta ? T('Alusta kesken', 'Trailer in progress') : T('Hae tyhjä alusta', 'Get empty trailer')}</span></button>
      <button class="sininen" data-toiminto="poisto-valinta"><b>${T('Poista rekka', 'Remove truck')}</b><span>${R.poistoMaksimi - p.poistoja}/${R.poistoMaksimi} ${T('jäljellä', 'left')}</span></button>`);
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
    aseta($('lavat'), alueet.map((a) => `<button data-toiminto="laske" data-alue="${a.alue}" data-laituri="${a.laituri}" data-kohde="${a.kohde}" aria-label="${a.alue === 'alusta' ? T('Alusta', 'Trailer') : `${T('Laituri', 'Dock')} ${a.laituri + 1}`}, ${peli.tehdas === 'seina' ? `${T('paikka', 'slot')} ${a.kohde}` : T(`${a.kohde} pino`, a.kohde === 'vasen' ? 'left stack' : 'right stack')}"></button>`).join(''));
    alueet.forEach((a, i) => { const s = $('lavat').children[i].style; const uusi = `left:${(a.x * W).toFixed(1)}px;top:${(a.y * H).toFixed(1)}px;width:${(a.w * W).toFixed(1)}px;height:${(a.h * H).toFixed(1)}px`; if (s.cssText.replace(/[\s;]/g, '') !== uusi.replace(/[\s;]/g, '')) s.cssText = uusi; });
    const ik = nakyma.ikkunat;
    let vaihto = $('vaihto'); if (!vaihto) { vaihto = document.createElement('div'); vaihto.id = 'vaihto'; $('hud').append(vaihto); }
    aseta(vaihto, ik.max ? (ik.nyt < ik.max ? `<button class="oikealle" data-toiminto="ikkuna" data-i="1">${T('Alusta', 'Trailer')}</button>` : `<button class="vasemmalle" data-toiminto="ikkuna" data-i="0">${T('Laituri', 'Dock')} 1</button>`) : '');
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
      const r = peli.loki[lokiI], teksti = peliTeksti(r.teksti);
      if (r.laji === 'kiire') { A.tehoste('kiire'); nakyma.valahda([1, 0.4, 0]); ilmoita(`<b>${T('Kiire toimitus!', 'Rush delivery!')}</b><span>${esc(teksti.replace(/^[A-Z ]+: (.)/, (_, k) => k.toUpperCase()))}</span>`, 'suuri kiire', 3400); }
      else if (r.laji === 'musta') { A.tehoste('musta'); ilmoita(`<b>${T('Musta rekka', 'Black truck')}</b><span>${esc(teksti.replace(/^(Musta rekka|Black truck) /, ''))} ${T('Lastaa tai poista sinisellä napilla.', 'Load it or send it away with the blue button.')}</span>`, 'suuri musta', 4200); }
      else if (r.laji === 'toimitus') { A.tehoste('toimitus'); ilmoita(esc(teksti), 'ok'); }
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
    avaaArkki('poisto', `<h2>${T('Mikä rekka poistetaan?', 'Which truck goes?')}</h2><p>${T(`Musta rekka lähtee ilmaiseksi. Muista menee ${-S.realistinen.poistoPisteet} pistettä.`, `A black truck leaves for free. Others cost ${-S.realistinen.poistoPisteet} points.`)}</p>
      <div class="kilvet">${rekat.map((r) => `<button data-toiminto="poista-rekka" data-rekkari="${esc(r.rekkari)}" class="${r.musta ? 'musta' : ''}"><b>${esc(r.rekkari)}</b><span>${r.musta ? T('Musta rekka, 0 p', 'Black truck, 0 pts') : `${T('Kuorma', 'Load')} ${r.kuormakirja.numero}, ${S.realistinen.poistoPisteet} ${T('p', 'pts')}`}</span></button>`).join('') || `<p>${T('Pihalla ei ole rekkoja.', 'There are no trucks in the yard.')}</p>`}</div>
      <button class="sulje" data-toiminto="sulje">${T('Peru', 'Cancel')}</button>`);
  }
  function avaaAlusta() {
    const rekat = [...peli.jono, ...peli.tulevat].filter((r) => !peli.valmiskuormat.some((a) => a.kuormaNumero === r.kuormakirja.numero));
    avaaArkki('alustat', `<h2>${T('Mille kuormalle alusta lastataan?', 'Which load is the trailer for?')}</h2><p>${T('Kun rekka ajaa laiturille, valmis alusta siirtyy siihen suoraan.', 'When the truck reaches the dock, it takes the finished trailer straight away.')}</p>
      <div class="kuormat">${rekat.map((r) => `<button data-toiminto="valitse-alusta" data-kuorma="${r.kuormakirja.numero}"><b>${T('Kuorma', 'Load')} ${r.kuormakirja.numero}</b><span>${esc(r.rekkari)} · ${peli.jono.includes(r) ? T('odottaa jonossa', 'in the queue') : T('tulossa', 'on its way')} · ${r.kuormakirja.elementit.length} ${T('kpl', 'pcs')}</span></button>`).join('')}</div>
      <button class="sulje" data-toiminto="sulje">${T('Peru', 'Cancel')}</button>`);
  }

  const AVAIN = 'betonilastaus-pisteet';
  const paikalliset = () => { try { return JSON.parse(muisti.lue(AVAIN) || '[]'); } catch (e) { return []; } };
  const taulu = (lista) => (Array.isArray(lista) && lista.length ? `<ol class="taulu">${lista.slice(0, 10).map((x) => `<li><b>${esc(x.nimi)}</b><span>${esc(peliTeksti(String(x.tehdas)))}</span><em>${Number(x.pisteet) || 0}</em></li>`).join('')}</ol>` : `<p>${T('Ei vielä tuloksia.', 'No scores yet.')}</p>`);
  // Yhteinen pistetaulu: lista on taulukko, 'ladataan' tai 'virhe'; lahetys on null, 'kesken', 'ok' tai 'virhe'.
  function yhteinenHtml() {
    if (yhteinen.lista === 'ladataan') return `<p>${T('Ladataan…', 'Loading…')}</p>`;
    if (yhteinen.lista === 'virhe') return `<p>${T('Pistetaulu ei vastaa juuri nyt.', 'The leaderboard is not responding right now.')}</p>`;
    return taulu(yhteinen.lista);
  }
  function lahetysHtml() {
    if (!Y.osoite) return '';
    if (yhteinen.lahetys === 'ok') return `<p class="tallessa">${T('Tulos on yhteisessä pistetaulussa.', 'Your score is on the shared leaderboard.')}</p>`;
    const kesken = yhteinen.lahetys === 'kesken';
    return `${yhteinen.lahetys === 'virhe' ? `<p class="lahetysvirhe">${T('Lähetys ei onnistunut. Yritä uudelleen.', 'Sending failed. Please try again.')}</p>` : ''}
      <button class="linkki" data-toiminto="laheta-pisteet" ${kesken ? 'disabled' : ''}>${kesken ? T('Lähetetään…', 'Sending…') : T('Lähetä yhteiseen pistetauluun', 'Send to the shared leaderboard')}</button>
      <p>${T('Nimimerkki ja pisteet näkyvät kaikille pelaajille.', 'Your nickname and score will be visible to all players.')}</p>`;
  }
  function paivitaYhteinen() {
    if ($('lahetys')) $('lahetys').innerHTML = tallennettu ? lahetysHtml() : '';
    if ($('yhteinen-taulu')) $('yhteinen-taulu').innerHTML = yhteinenHtml();
  }
  function haeYhteinen() {
    if (!Y.osoite || yhteinen.lista) return;
    const oma = yhteinen; oma.lista = 'ladataan'; paivitaYhteinen();
    Y.hae().catch(() => 'virhe').then((l) => { if (oma.lista === 'ladataan') oma.lista = l; if (oma === yhteinen) paivitaYhteinen(); });
  }
  function lahetaPisteet() {
    const oma = yhteinen; if (oma.lahetys === 'kesken' || oma.lahetys === 'ok') return;
    const { nimi, pisteet, tehdas, kuormia } = peli.tulos;
    oma.lahetys = 'kesken'; paivitaYhteinen();
    Y.laheta({ id: oma.id, nimi, pisteet, tehdas, kuormia, aikaS: Math.floor(peli.aikaS) })
      .then((l) => { oma.lahetys = 'ok'; oma.lista = l; }).catch(() => { oma.lahetys = 'virhe'; })
      .then(() => { if (oma === yhteinen) paivitaYhteinen(); });
  }
  function avaaLoppu() {
    const n = (laji) => peli.loki.filter((l) => l.laji === laji).length;
    const rivit = [[T('Valmiit kuormat', 'Loads completed'), peli.valmiitKuormia], [T('Virheet', 'Mistakes'), peli.virheita], [T('Rikkoutuneet elementit', 'Broken elements'), n('rikki')], [T('Tilatut elementit', 'Ordered elements'), n('tilaus')], [T('Kiiretoimitukset', 'Rush deliveries'), n('kiire')], [T('Mustat rekat', 'Black trucks'), n('musta')], [T('Poistetut rekat', 'Removed trucks'), n('poisto')]];
    avaaArkki('loppu', `<h2>${T('Vuororaportti', 'Shift report')}</h2><p>${peliTeksti(tehtaanNimi(peli))}, ${kello(peli.aikaS)}. ${T(`Jonossa odotti ${S.jonoMaksimi} rekkaa, joten portti meni kiinni.`, `There were ${S.jonoMaksimi} trucks in the queue, so the gate closed.`)}</p>
      <div class="tulos">${peli.pisteet}<span>${T('pistettä', 'points')}</span></div>
      <dl>${rivit.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>
      <details><summary>${T('Varaston tapahtumat', 'Yard events')} (${peli.loki.length})</summary><ol class="loki">${peli.loki.map((l) => `<li><time>${kello(l.aikaS)}</time>${esc(peliTeksti(l.teksti))}</li>`).join('')}</ol></details>
      ${tallennettu ? `<p class="tallessa">${T('Tallennettu tälle laitteelle nimellä', 'Saved on this device as')} ${esc(tallennettu)}.</p><div id="lahetys">${lahetysHtml()}</div>`
        : `<div class="nimi"><label for="nimimerkki">${T('Nimimerkki', 'Nickname')}</label><input id="nimimerkki" maxlength="20" autocomplete="nickname" value="${esc(muisti.lue('betonilastaus-nimi') || '')}"><button data-toiminto="tallenna-pisteet">${T('Tallenna', 'Save')}</button></div>`}
      ${Y.osoite ? `<h3>${T('Yhteinen pistetaulu', 'Shared leaderboard')}</h3><div id="yhteinen-taulu">${yhteinenHtml()}</div>` : ''}
      <h3>${T('Tämän laitteen parhaat', 'Best on this device')}</h3>${taulu(paikalliset())}
      <div class="lopuksi"><button data-toiminto="uudestaan">${T('Uusi vuoro', 'New shift')}</button><button data-toiminto="valikko">${T('Vaihda tehdas', 'Change plant')}</button></div>`);
    haeYhteinen();
  }

  // --- Toiminnot ---
  function nostaElementti(tunnus) {
    if (peli.ohi) return;
    if (peli.koukku) { if (peli.koukku.tunnus === tunnus) return; P.palautaKoukusta(peli); nakyma.sovita(); }
    const tulos = P.nosta(peli, tunnus);
    if (tulos === 'rikki') { const pan = nakyma.riko(tunnus) || 0; A.tehoste('rikki', { pan }); ilmoita(`<b>${T('Elementti rikkoutui', 'Element broken')}</b><span>${esc(tunnus)} ${T('hajosi nosturiin. Tilaa uusi punaisesta napista.', 'broke in the crane. Order a new one with the red button.')}</span>`, 'suuri rikki', 3600); viesti = peli.viesti; }
    else if (tulos) A.tehoste('napautus');
  }
  const TOIMINNOT = {
    kieli: (d) => { if (d.kieli !== K.nyt) { K.aseta(d.kieli); paivitaKieli(); if (nakyma) { aloitaEsittely(); mittaa(); } } },
    aloita: (d) => aloita(d.tehdas, d.hyryla === '1'),
    aani: () => { A.aseta(AANITILAT[A.tila]); if (peli) ilmoita(aanenSelite(), 'tieto', 1300); },
    laiturit: (d) => { const r = P.asetaLaiturit(peli, Number(d.lkm)); if (!r.ok) ilmoita(esc(peliTeksti(r.syy)), 'virhe'); else P.paivita(peli, 0); },
    palauta: () => P.palautaKoukusta(peli),
    laske: (d) => {
      const nro = Number(d.laituri);
      if (peli.koukku) { const ennen = peli.pisteet, r = P.laskeKoukusta(peli, d.alue, d.kohde, nro); if (!r.ok) { viesti = peli.viesti; virhe(peliTeksti(r.syy), peli.pisteet - ennen); } else A.tehoste('napautus'); }
      else if (P.nostaTakaisin(peli, d.alue, d.kohde, nro)) A.tehoste('napautus');
      else ilmoita(T('Napauta ensin elementtiä varastosta', 'Tap an element in the yard first'), 'tieto', 1600);
    },
    'tilaa-uusi': () => { const ennen = peli.pisteet, r = P.tilaaUusi(peli); viesti = peli.viesti; if (!r.ok) virhe(peliTeksti(viesti.teksti), peli.pisteet - ennen); else { A.tehoste('tilaus'); ilmoita(esc(peliTeksti(viesti.teksti)), 'ok'); } },
    'hae-alusta': avaaAlusta, 'poisto-valinta': avaaPoisto, sulje: suljeArkki,
    'valitse-alusta': (d) => { const r = P.haeAlusta(peli, Number(d.kuorma)); suljeArkki(); if (!r.ok) ilmoita(esc(peliTeksti(r.syy)), 'virhe'); },
    'vie-alusta': () => { const r = P.vieAlustaValmiskuormiin(peli); if (!r.ok) ilmoita(T('Lastaa alusta ensin täyteen kuormakirjan mukaan', 'Load the trailer fully first, following the load sheet'), 'tieto'); else ilmoita(T('Vetomestari vie alustan valmiskuormiin', 'The yard tractor parks the finished trailer'), 'ok'); },
    'poista-rekka': (d) => { const ennen = peli.pisteet, r = P.poistaRekka(peli, d.rekkari); suljeArkki(); viesti = peli.viesti; if (!r.ok) ilmoita(esc(peliTeksti(r.syy)), 'virhe'); else { ilmoita(esc(peliTeksti(viesti.teksti)), viesti.laji); if (peli.pisteet < ennen) pistelappu(String(peli.pisteet - ennen), 0.5, 0.4, true); } },
    ikkuna: (d) => nakyma.asetaIkkuna(Number(d.i)),
    'laheta-pisteet': lahetaPisteet,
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
    if (peli?.ohi && !['aani', 'tallenna-pisteet', 'laheta-pisteet', 'uudestaan', 'valikko'].includes(n.dataset.toiminto)) return;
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
  paivitaKieli();
  Promise.race([fontit, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    let virheTeksti = '';
    try { luoNakyma(); } catch (e) { virheTeksti = e.message; console.error(e); }
    if (!nakyma) { $('alku').innerHTML = `<div class="otsikko"><h1>${T('3D ei käynnisty', '3D won’t start')}</h1><p>${T('Tämä selain ei tue pelin grafiikkaa (WebGL2). Kokeile uudempaa selainta tai pelaa versiota 1.0.', 'This browser doesn’t support the game’s graphics (WebGL2). Try a newer browser, or play version 1.0 in Finnish.')}</p><a class="linkki" href="../">${T('Avaa 1.0', 'Open 1.0')}</a><p>${esc(virheTeksti.slice(0, 120))}</p></div>`; return; }
    aloitaEsittely(); mittaa(); edellinen = performance.now(); requestAnimationFrame(ruutu);
    // Selaintestejä varten.
    window.Testi = { get peli() { return peli; }, get nakyma() { return nakyma; }, askel, nostaElementti: (x) => { nostaElementti(x); nakyma.sovita(); paivitaTekstit(); }, mitat };
  });
})();
