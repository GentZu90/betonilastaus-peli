// Betonilastaus 2.0: aloitusruudun, yläpalkin, kuormakirjojen, nappien ja valintojen HTML.
// Funktiot saavat pelin tilan ja palauttavat tekstiä. Ne eivät muuta tilaa eivätkä koske sivuun.
(function () {
  'use strict';
  const P = window.Peli;
  const S = P.SAANNOT;
  const { T, peliTeksti, KIELET } = window.Kieli;
  const { tonnit, kello, esc, otsikkoJaSelite, tehtaanNimi } = window.Apurit;

  // --- Aloitusruutu ---
  function kielinappi(kieli) {
    const nimi = kieli === 'fi' ? 'Suomi' : 'English';
    const valittu = window.Kieli.nyt === kieli;
    const tiedot = `data-toiminto="kieli" data-kieli="${kieli}" lang="${kieli}"`;
    return `<button ${tiedot} aria-label="${nimi}" aria-pressed="${valittu}">${kieli.toUpperCase()}</button>`;
  }

  function tehdasnappi(nimi, selite, tehdas, hyryla) {
    const tiedot = `data-toiminto="aloita" data-tehdas="${tehdas}" data-hyryla="${hyryla}"`;
    return `<button ${tiedot}>${otsikkoJaSelite(nimi, selite)}</button>`;
  }

  function alku(ohjeAuki) {
    const tehtaat = [
      tehdasnappi(
        T('Seinätehdas', 'Wall plant'),
        T('Väliseinät, kuoret, sokkelit', 'Partitions, shells, plinths'),
        'seina',
        0,
      ),
      tehdasnappi(
        T('Ontelotehdas', 'Hollow core plant'),
        T('Laatat kahteen pinoon', 'Slabs in two stacks'),
        'laatta',
        0,
      ),
      tehdasnappi('Nurmijärvi', T('Seinät, varasto tuplana', 'Walls, double stock'), 'seina', 1),
      tehdasnappi('Hyrylä', T('Ontelot, varasto tuplana', 'Hollow core, double stock'), 'laatta', 1),
    ];
    const vastuuvapaus = T(
      'Tämä ei ole Parma Consoliksen virallinen peli. Pelin on tehnyt yksityishenkilö @Eetu Lahtinen.',
      'This is not an official Parma Consolis game. It was made by a private individual, @Eetu Lahtinen.',
    );
    return `
      <div class="kieli" role="group" aria-label="Kieli / Language">${KIELET.map(kielinappi).join('')}</div>
      <div class="otsikko">
        <p>Parma Consolis · ${T('versio', 'version')} 2.0</p>
        <h1>${T('Betoni&shy;lastaus', 'Concrete Loader')}</h1>
      </div>
      <div class="tehtaat">${tehtaat.join('')}</div>
      <details ${ohjeAuki ? 'open' : ''}>
        <summary>${T('Näin pelaat', 'How to play')}</summary>
        <div class="ohje">${window.Ohje.html()}</div>
      </details>
      <aside class="vastuu"><b>${T('Vastuuvapaus', 'Disclaimer')}</b> ${vastuuvapaus}</aside>`;
  }

  function eiKaynnisty(virhe) {
    const syy = T(
      'Tämä selain ei tue pelin grafiikkaa (WebGL2). Kokeile uudempaa selainta tai pelaa versiota 1.0.',
      'This browser doesn’t support the game’s graphics (WebGL2). Try a newer browser, or play version 1.0 in Finnish.',
    );
    return `
      <div class="otsikko">
        <h1>${T('3D ei käynnisty', '3D won’t start')}</h1>
        <p>${syy}</p>
        <a class="linkki" href="../">${T('Avaa 1.0', 'Open 1.0')}</a>
        <p>${esc(virhe.slice(0, 120))}</p>
      </div>`;
  }

  // --- Yläpalkki ---
  const tehdas = (peli) => otsikkoJaSelite(esc(S.yritys), `${peliTeksti(tehtaanNimi(peli))} · ${kello(peli.aikaS)}`);

  function lastauspaikat(peli) {
    const nappi = (n) => {
      const valittu = peli.laiturit.length === n;
      const sisalto = otsikkoJaSelite(n, n > 1 ? T('rekkaa', 'trucks') : T('rekka', 'truck'));
      return `<button data-toiminto="laiturit" data-lkm="${n}" aria-pressed="${valittu}">${sisalto}</button>`;
    };
    return S.laituriVaihtoehdot.map(nappi).join('');
  }

  const sekunteinaSeuraavaan = (peli) => Math.max(0, Math.ceil(peli.seuraavaSaapuminenS - peli.aikaS));

  function jono(peli) {
    const pallo = (_, i) => `<i class="${i < peli.jono.length ? 'on' : ''}"></i>`;
    const pallot = Array.from({ length: S.jonoMaksimi }, pallo).join('');
    const vaara = peli.jono.length >= S.jonoMaksimi - 1;
    const valmiit = peli.valmiskuormat.map((alusta) => alusta.kuormaNumero).join(', ');
    return [
      `<span class="${vaara ? 'vaara' : ''}">${T('Jono', 'Queue')} ${pallot}</span>`,
      `<span>${T('Seuraava', 'Next')} ${sekunteinaSeuraavaan(peli)} s</span>`,
      valmiit ? `<span class="valmiina">${T('Valmiina', 'Ready')} ${valmiit}</span>` : '',
    ].join('');
  }

  // --- Kuormakirjat: painettu lähete, johon tulee leima valmiista kuormasta ---
  function kirjanRivi(tunnus, sijainti, luokka) {
    const merkit = { vasen: T('V', 'L'), oikea: T('O', 'R') };
    const paikka = merkit[sijainti] ?? sijainti;
    return `<li data-kk="${esc(tunnus)}" class="${luokka}"><i>${paikka}</i>${esc(tunnus)}</li>`;
  }

  function kirja({ kirja, tila, otsikko, rekka, leima }) {
    const kyydissa = new Set(P.kuormatilanElementit(tila).map((e) => e.tunnus));
    const seuraava = kirja.elementit.find((tunnus) => !kyydissa.has(tunnus));
    const rivit = (tunnukset) =>
      tunnukset
        .map((tunnus) => {
          const luokka = kyydissa.has(tunnus) ? 'kyydissa' : tunnus === seuraava ? 'seuraava' : '';
          return kirjanRivi(tunnus, kirja.sijainnit[tunnus], luokka);
        })
        .join('');
    const pino = (puoli) => kirja.elementit.filter((tunnus) => kirja.sijainnit[tunnus] === puoli);
    const lista =
      tila.tehdas === 'seina'
        ? `<ol class="seinat">${rivit(kirja.elementit)}</ol>`
        : `<div class="pinot"><ol>${rivit(pino('vasen'))}</ol><ol>${rivit(pino('oikea'))}</ol></div>`;

    const painot = P.puoltenPainot(tila);
    const painorivi = [
      `${T('V', 'L')} ${tonnit(painot.vasen)}`,
      `${T('O', 'R')} ${tonnit(painot.oikea)}`,
      `${T('yht.', 'total')} ${tonnit(painot.yhteensa)} / ${tonnit(kirja.lastirajaKg)} t`,
    ].join(' · ');
    const rekkari = rekka ? `<em>${esc(rekka.rekkari)}</em>` : '';
    return `<article class="kirja ${rekka?.musta ? 'musta' : ''} ${rekka?.kiire ? 'kiire' : ''}">
      <h2><span>${otsikko}</span><b>${kirja.numero}</b>${rekkari}</h2>
      ${lista}
      <p>${painorivi}</p>
      ${leima ? `<strong class="leima">${T('Valmis', 'Done')}</strong>` : ''}</article>`;
  }

  function laiturinKirja(peli, laituri, i) {
    const { rekka, tila } = laituri;
    const laiturinNimi = `${T('Laituri', 'Dock')} ${i + 1}`;
    if (!rekka) {
      const vapaana = `${T('Vapaana. Seuraava rekka', 'Free. Next truck in')} ${sekunteinaSeuraavaan(peli)} s`;
      return `<article class="kirja tyhja"><h2><span>${laiturinNimi}</span></h2><p>${vapaana}</p></article>`;
    }
    let otsikko = `${peliTeksti(rekka.kalusto.lyhyt)}, ${T('kuorma', 'load')}`;
    if (peli.alusta) otsikko = T('Kuorma', 'Load');
    if (peli.laiturit.length > 1) otsikko = laiturinNimi;
    return kirja({ kirja: rekka.kuormakirja, tila, otsikko, rekka, leima: rekka.lahteeS != null });
  }

  const alustaValmis = (peli) => !!peli.alusta && P.onValmis(peli.alusta.tila, peli.alusta.kuormakirja);

  // Yksi kortti laituria kohti ja viimeisenä vetomestarin alusta.
  function kirjat(peli) {
    const kortit = peli.laiturit.map((laituri, i) => laiturinKirja(peli, laituri, i));
    if (peli.alusta) {
      const { kuormakirja, tila } = peli.alusta;
      const otsikko = T('Alusta', 'Trailer');
      kortit.push(kirja({ kirja: kuormakirja, tila, otsikko, rekka: null, leima: alustaValmis(peli) }));
    }
    return kortit;
  }

  // --- Alareunan ohjain ---
  function koukku(peli) {
    const e = peli.koukku;
    if (e) {
      return [
        `<span>${T('Koukussa', 'On hook')}</span><b>${esc(e.tunnus)}</b><span>${tonnit(e.painoKg)} t</span>`,
        `<button data-toiminto="palauta">${T('Palauta', 'Put back')}</button>`,
      ].join('');
    }
    const tilaus = ({ elementti, saapuuS }) => {
      const sekunteja = Math.max(0, Math.ceil(saapuuS - peli.aikaS));
      return `${esc(elementti.tunnus)} ${T('saapuu', 'in')} ${sekunteja} s`;
    };
    const vihje = peli.tilatut.length
      ? peli.tilatut.map(tilaus).join(' · ')
      : T('Napauta elementtiä varastosta', 'Tap an element in the yard');
    return `<span>${T('Koukku tyhjä', 'Hook empty')}</span><em>${vihje}</em>`;
  }

  function napit(peli) {
    const valmis = alustaValmis(peli);
    let alustanTila = T('Hae tyhjä alusta', 'Get empty trailer');
    if (peli.alusta) alustanTila = T('Alusta kesken', 'Trailer in progress');
    if (valmis) alustanTila = T('Vie valmiskuormiin', 'Park ready trailer');
    const { poistoMaksimi } = S.realistinen;
    const poistoja = `${poistoMaksimi - peli.poistoja}/${poistoMaksimi} ${T('jäljellä', 'left')}`;
    const nappi = (luokka, toiminto, otsikko, selite) =>
      `<button class="${luokka}" data-toiminto="${toiminto}">${otsikkoJaSelite(otsikko, selite)}</button>`;
    return `
      ${nappi('punainen', 'tilaa-uusi', T('Elementti puuttuu', 'Missing element'), T('Tilaa uusi', 'Order a new one'))}
      ${nappi(
        `keltainen ${valmis ? 'hehkuu' : ''}`,
        peli.alusta ? 'vie-alusta' : 'hae-alusta',
        T('Vetomestari', 'Yard tractor'),
        alustanTila,
      )}
      ${nappi('sininen', 'poisto-valinta', T('Poista rekka', 'Remove truck'), poistoja)}`;
  }

  // --- 3D-kuvan päällä olevat kosketusalueet ---
  function lava(peli, { alue, laituri, kohde }) {
    const paikka = alue === 'alusta' ? T('Alusta', 'Trailer') : `${T('Laituri', 'Dock')} ${laituri + 1}`;
    const kohta =
      peli.tehdas === 'seina'
        ? `${T('paikka', 'slot')} ${kohde}`
        : T(`${kohde} pino`, kohde === 'vasen' ? 'left stack' : 'right stack');
    const tiedot = `data-toiminto="laske" data-alue="${alue}" data-laituri="${laituri}" data-kohde="${kohde}"`;
    return `<button ${tiedot} aria-label="${paikka}, ${kohta}"></button>`;
  }

  // Nuoli, jolla vaihdetaan näkyvää lastauspaikkaa, kun kaikki eivät mahdu ruudulle.
  function ikkunanVaihto(ikkunat) {
    if (!ikkunat.max) return '';
    return ikkunat.nyt < ikkunat.max
      ? `<button class="oikealle" data-toiminto="ikkuna" data-i="1">${T('Alusta', 'Trailer')}</button>`
      : `<button class="vasemmalle" data-toiminto="ikkuna" data-i="0">${T('Laituri', 'Dock')} 1</button>`;
  }

  // --- Alareunan valinnat ---
  const peruNappi = () => `<button class="sulje" data-toiminto="sulje">${T('Peru', 'Cancel')}</button>`;

  function poistonValinta(peli) {
    const laitureilla = peli.laiturit.map((l) => l.rekka).filter((r) => r && r.lahteeS == null);
    const { poistoPisteet } = S.realistinen;
    const nappi = (r) => {
      const selite = r.musta
        ? T('Musta rekka, 0 p', 'Black truck, 0 pts')
        : `${T('Kuorma', 'Load')} ${r.kuormakirja.numero}, ${poistoPisteet} ${T('p', 'pts')}`;
      const tiedot = `data-toiminto="poista-rekka" data-rekkari="${esc(r.rekkari)}"`;
      return `<button ${tiedot} class="${r.musta ? 'musta' : ''}">${otsikkoJaSelite(esc(r.rekkari), selite)}</button>`;
    };
    const eiRekkoja = `<p>${T('Pihalla ei ole rekkoja.', 'There are no trucks in the yard.')}</p>`;
    const hinta = T(
      `Musta rekka lähtee ilmaiseksi. Muista menee ${-poistoPisteet} pistettä.`,
      `A black truck leaves for free. Others cost ${-poistoPisteet} points.`,
    );
    return `
      <h2>${T('Mikä rekka poistetaan?', 'Which truck goes?')}</h2>
      <p>${hinta}</p>
      <div class="kilvet">${[...laitureilla, ...peli.jono].map(nappi).join('') || eiRekkoja}</div>
      ${peruNappi()}`;
  }

  function alustanValinta(peli) {
    const onValmiina = (r) => peli.valmiskuormat.some((a) => a.kuormaNumero === r.kuormakirja.numero);
    const nappi = (r) => {
      const { numero, elementit } = r.kuormakirja;
      const missa = peli.jono.includes(r) ? T('odottaa jonossa', 'in the queue') : T('tulossa', 'on its way');
      const selite = `${esc(r.rekkari)} · ${missa} · ${elementit.length} ${T('kpl', 'pcs')}`;
      const sisalto = otsikkoJaSelite(`${T('Kuorma', 'Load')} ${numero}`, selite);
      return `<button data-toiminto="valitse-alusta" data-kuorma="${numero}">${sisalto}</button>`;
    };
    const selitys = T(
      'Kun rekka ajaa laiturille, valmis alusta siirtyy siihen suoraan.',
      'When the truck reaches the dock, it takes the finished trailer straight away.',
    );
    const rekat = [...peli.jono, ...peli.tulevat].filter((r) => !onValmiina(r));
    return `
      <h2>${T('Mille kuormalle alusta lastataan?', 'Which load is the trailer for?')}</h2>
      <p>${selitys}</p>
      <div class="kuormat">${rekat.map(nappi).join('')}</div>
      ${peruNappi()}`;
  }

  window.Sivut = {
    alku,
    eiKaynnisty,
    tehdas,
    lastauspaikat,
    jono,
    kirjat,
    koukku,
    napit,
    lava,
    ikkunanVaihto,
    poistonValinta,
    alustanValinta,
  };
})();
