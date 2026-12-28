// Betonilastaus 2.0: kielet (FI/EN). Käyttöliittymän tekstit annetaan pareina T('suomeksi', 'englanniksi').
// Pelin logiikka (../peli.js) tuottaa tekstinsä suomeksi, ja peliTeksti() kääntää ne tämän taulukon mukaan.
(function (juuri) {
  'use strict';
  const AVAIN = 'betonilastaus-kieli',
    KIELET = ['fi', 'en'];
  let nyt = 'fi';
  try {
    if (KIELET.includes(localStorage.getItem(AVAIN))) nyt = localStorage.getItem(AVAIN);
  } catch (e) {
    /* ei tallennusta */
  }

  const PUOLI = { vasempaan: 'left', oikeaan: 'right' };
  // [suomenkielinen muoto, englanninkielinen teksti]. Muodon on katettava koko teksti.
  const PELITEKSTIT = [
    // Lastausvirheet
    [/^(\S+) ei kuulu tähän kuormaan\.$/, '$1 is not on this load sheet.'],
    [/^Lastausohjeen mukaan (\S+) kuuluu paikkaan (\d)\.$/, 'The load sheet puts $1 in slot $2.'],
    [
      /^Lastausohjeen mukaan (\S+) kuuluu (\S+) pinoon\.$/,
      (_, tunnus, puoli) => `The load sheet puts ${tunnus} in the ${PUOLI[puoli]} stack.`,
    ],
    [/^(\S+) on jo kyydissä\.$/, '$1 is already loaded.'],
    [/^Elementti on liian korkea kuljetukseen\.$/, 'The element is too tall for transport.'],
    [/^Lastiraja ylittyy\.$/, 'That exceeds the load limit.'],
    [/^Väärä järjestys: seuraavaksi lastataan paikka (\S+)\.$/, 'Wrong order: load slot $1 next.'],
    [/^Valitse vasen tai oikea pino\.$/, 'Choose the left or right stack.'],
    [/^Pinossa on jo (\d+) laattaa\.$/, 'The stack already has $1 hollow core slabs.'],
    [/^Pino nousee yli 3 m\.$/, 'The stack would be over 3 m high.'],
    [/^Kavennetun laatan päälle ei saa lastata\.$/, 'Nothing goes on top of a narrowed hollow core slab.'],
    [/^Pidempi ja raskaampi laatta kuuluu alemmaksi\.$/, 'Longer and heavier hollow core slabs go lower.'],
    [/^Puolten painoero ylittää 2,0 t\.$/, 'The sides differ by more than 2.0 t.'],
    // Laiturit, rekat ja alusta
    [/^Laitureita voi olla 1 tai 2\.$/, 'You can use 1 or 2 docks.'],
    [/^Toisella laiturilla on vielä rekka\.$/, 'There is still a truck at the other dock.'],
    [/^Rekkaa ei löydy\.$/, 'Truck not found.'],
    [/^Rekka on jo lähdössä\.$/, 'The truck is already leaving.'],
    [/^Olet jo poistanut (\d+) rekkaa\.$/, 'You have already removed $1 trucks.'],
    [/^Koukussa ei ole elementtiä\.$/, 'There is nothing on the hook.'],
    [/^Laiturilla ei ole rekkaa\.$/, 'There is no truck at the dock.'],
    [/^Hae ensin alusta vetomestarilla\.$/, 'Fetch a trailer with the yard tractor first.'],
    [/^Lastattavana on jo alusta\.$/, 'You are already loading a trailer.'],
    [/^Kuormaa ei löydy\.$/, 'Load not found.'],
    [/^Kuorma on jo valmiina\.$/, 'That load is already prepared.'],
    [/^Ei alustaa\.$/, 'No trailer.'],
    [/^Alustan kuorma on kesken\.$/, 'The trailer is not fully loaded yet.'],
    // Ilmoitukset ja tapahtumaloki
    [/^Kuorma (\d+) valmis! \+(-?\d+)$/, 'Load $1 complete! +$2'],
    [
      /^Kuorma (\d+) \(([^,)]+)(, musta rekka)?(, kiire)?\) valmis, \+(-?\d+) p\.$/,
      (_, n, kilpi, musta, kiire, p) =>
        `Load ${n} (${kilpi}${musta ? ', black truck' : ''}${kiire ? ', rush' : ''}) complete, +${p} pts.`,
    ],
    [/^Musta rekka (\S+) tuli hakemaan kuormaa (\d+) ennakkoon\.$/, 'Black truck $1 came early for load $2.'],
    [/^KIIRE TOIMITUS! Lisärekka (\S+)$/, 'RUSH DELIVERY! Extra truck $1'],
    [/^KIIRE TOIMITUS: lisärekka (\S+) \(kuorma (\d+)\)\.$/, 'RUSH DELIVERY: extra truck $1 (load $2).'],
    [/^Uusi elementti (\S+) saapui varastoon\.$/, 'New element $1 arrived in the yard.'],
    [/^Peli päättyi: jonossa (\d+) rekkaa\.$/, 'Game over: $1 trucks in the queue.'],
    [
      /^Nosturi rikkoi elementin (\S+)! Tilaa uusi punaisesta napista\.$/,
      'The crane broke $1! Order a new one with the red button.',
    ],
    [/^Nosturi rikkoi elementin (\S+)\.$/, 'The crane broke element $1.'],
    [
      /^Kaikki elementit ovat varastossa – turha tilaus (-?\d+) p$/,
      'Every element is in the yard. Needless order, $1 pts',
    ],
    [/^Turha tilaus: mitään ei puuttunut\.$/, 'Needless order: nothing was missing.'],
    [/^Tilattiin uusi elementti (\S+)\.$/, 'Ordered a new element $1.'],
    [/^Tilattu: (.+) – saapuu (\d+) s kuluttua$/, 'Ordered: $1. Arrives in $2 s'],
    [/^Musta rekka (\S+) poistettiin varastoalueelta\.$/, 'Black truck $1 was sent away.'],
    [/^Rekka (\S+) poistettiin varastoalueelta (-?\d+) p\.$/, 'Truck $1 was sent away, $2 pts.'],
    // Elementtien ja kaluston nimet
    [/^Väliseinä$/, 'Partition'],
    [/^Sisäkuori$/, 'Inner shell'],
    [/^Eristetty sisäkuori$/, 'Insulated shell'],
    [/^Kantava sokkeli$/, 'Bearing plinth'],
    [/^Sokkeli$/, 'Plinth'],
    [/^Puoliperävaunu$/, 'Semi-trailer'],
    [/^Täysperävaunu$/, 'Full trailer'],
    [/^Raskas yhdistelmä$/, 'Heavy combination'],
    // Pistetaulun tehtaat; taulu on yhteinen version 1.0 kanssa, joten nimet tallennetaan aina suomeksi
    [/^Seinätehdas$/, 'Wall plant'],
    [/^Ontelo(?:laatta)?tehdas$/, 'Hollow core plant'],
  ];

  // Palauttaa käännöksen tai null, jos tekstille ei ole sitä.
  function kaanna(teksti) {
    const virhe = teksti.match(/^Virhe: (.*)$/),
      miinus = teksti.match(/^(.*\.) (-\d+) p$/);
    if (virhe || miinus) {
      const k = kaanna((virhe || miinus)[1]);
      return k && (virhe ? `Mistake: ${k}` : `${k} ${miinus[2]} pts`);
    }
    for (const [muoto, en] of PELITEKSTIT) if (muoto.test(teksti)) return teksti.replace(muoto, en);
    return null;
  }

  const Kieli = {
    KIELET,
    kaanna,
    get nyt() {
      return nyt;
    },
    aseta(k) {
      if (!KIELET.includes(k)) return;
      nyt = k;
      try {
        localStorage.setItem(AVAIN, k);
      } catch (e) {
        /* ei tallennusta */
      }
    },
    T: (fi, en) => (nyt === 'en' ? en : fi),
    peliTeksti: (teksti) => (nyt === 'en' ? (kaanna(teksti) ?? teksti) : teksti),
    desimaali: (luku) => (nyt === 'en' ? luku.toFixed(1) : luku.toFixed(1).replace('.', ',')),
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Kieli;
  else juuri.Kieli = Kieli;
})(typeof globalThis !== 'undefined' ? globalThis : this);
