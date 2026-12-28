// Betonilastaus 2.0: aloitusruudun peliohje suomeksi ja englanniksi.
// Ohje kerrotaan yhden työvuoron tarinana; luvut tulevat pelin säännöistä.
(function () {
  'use strict';
  const S = window.Peli.SAANNOT;

  function luku(otsikko, johdanto, kohdat) {
    const lista = kohdat.map((kohta) => `<li>${kohta}</li>`).join('');
    return `<h3>${otsikko}</h3><p>${johdanto}</p>${lista ? `<ul>${lista}</ul>` : ''}`;
  }

  function html() {
    const R = S.realistinen;
    const pros = (x) => Math.round(x * 100);
    const virhe = -S.virhePisteet;
    const turha = -R.turhaTilausPisteet;
    const poisto = -R.poistoPisteet;
    return window.Kieli.nyt === 'en'
      ? [
          luku(
            'The last shift before Christmas',
            'Snow is falling and Christmas songs are playing on the radio. The others have already gone for mulled wine, and you are alone at the crane controls. The building sites want their elements before the holidays.',
            [],
          ),
          luku(
            'The first truck backs in',
            'The driver hands you the load sheet. It tells you what to load, where and in which order.',
            [
              '<b>Pick up:</b> tap an element in the yard that is on the load sheet. Swipe the yard sideways to see more.',
              '<b>Load:</b> tap the spot on the truck shown on the load sheet. Follow the order of the list.',
              `<b>Mistakes:</b> a wrong spot costs ${virhe} points. To lift a loaded element back up, tap it while the hook is empty.`,
            ],
          ),
          luku('Then things go wrong', 'The phone rings, something cracks and headlights appear at the gate.', [
            `<b>Missing element:</b> one element is missing from ${pros(R.puuttuvaTodennakoisyys)}% of loads. Order it with the red button. It arrives in ${R.korvaavaToimitusS} seconds, but a needless order costs ${turha} points.`,
            `<b>Broken element:</b> the crane breaks ${pros(R.rikkoutumisTodennakoisyys)}% of the elements it lifts. The red button helps here too.`,
            `<b>Rush delivery:</b> an extra truck may join the queue without warning. A finished rush load gives ${R.kiireKuormaPisteet} base points instead of ${S.kuormaPisteet}.`,
            `<b>Black truck:</b> it comes too early. Load it for ${R.mustaLisapisteet} extra points, or send it away for free with the blue button.`,
            `<b>Removing other trucks:</b> you can do it ${R.poistoMaksimi} times, and each one costs ${poisto} points.`,
          ]),
          luku(
            'The queue grows',
            `Every finished load brings the next truck sooner, and the music speeds up too. After ${S.kiroiluRajaS} seconds of waiting, the drivers start to swear.`,
            [
              '<b>Yard tractor:</b> load a trailer in advance for a coming truck. The truck then takes it straight away.',
              '<b>Two docks:</b> choose 2 trucks at the top to load two at once. Trucks then arrive more often.',
              `<b>Game over:</b> when there are ${S.jonoMaksimi} trucks in the queue, the gate closes and you get your shift report.`,
            ],
          ),
        ].join('')
      : [
          luku(
            'Viimeinen vuoro ennen joulua',
            'Lunta sataa ja radiossa soivat joululaulut. Muut ovat jo lähteneet glögille, ja sinä olet yksin nosturin ohjaimissa. Työmaat haluavat elementtinsä ennen pyhiä.',
            [],
          ),
          luku(
            'Ensimmäinen rekka peruuttaa laituriin',
            'Kuljettaja ojentaa kuormakirjan. Siinä lukee, mitä lastataan, mihin ja missä järjestyksessä.',
            [
              '<b>Nosta:</b> napauta varastosta elementti, joka lukee kuormakirjassa. Pyyhkäise varastoa sivulle, niin näet lisää.',
              '<b>Lastaa:</b> napauta rekan paikkaa, jonka kuormakirja kertoo. Etene listan järjestyksessä.',
              `<b>Virheet:</b> väärä paikka maksaa ${virhe} pistettä. Lastattu elementti nousee takaisin koukkuun, kun napautat sitä tyhjällä koukulla.`,
            ],
          ),
          luku('Sitten kaikki menee pieleen', 'Puhelin soi, jossain rasahtaa ja portille ilmestyy ajovalot.', [
            `<b>Puuttuva elementti:</b> ${pros(R.puuttuvaTodennakoisyys)} %:sta kuormia puuttuu yksi elementti. Tilaa se punaisella napilla. Se tulee ${R.korvaavaToimitusS} sekunnissa, mutta turha tilaus maksaa ${turha} pistettä.`,
            `<b>Rikkoutunut elementti:</b> nosturi rikkoo ${pros(R.rikkoutumisTodennakoisyys)} % nostetuista elementeistä. Punainen nappi auttaa tässäkin.`,
            `<b>Kiiretoimitus:</b> jonoon voi tulla lisärekka varoittamatta. Valmiista kiirekuormasta saa ${R.kiireKuormaPisteet} peruspistettä ${S.kuormaPisteet} pisteen sijaan.`,
            `<b>Musta rekka:</b> se tulee liian aikaisin. Lastaa se ja saat ${R.mustaLisapisteet} lisäpistettä, tai poista se ilmaiseksi sinisellä napilla.`,
            `<b>Muiden rekkojen poisto:</b> voit tehdä sen ${R.poistoMaksimi} kertaa, ja jokainen maksaa ${poisto} pistettä.`,
          ]),
          luku(
            'Jono kasvaa',
            `Jokainen valmis kuorma tuo seuraavan rekan nopeammin, ja musiikkikin kiihtyy. Kun kuljettaja on odottanut ${S.kiroiluRajaS} sekuntia, hän alkaa kiroilla.`,
            [
              '<b>Vetomestari:</b> lastaa alusta valmiiksi tulevalle rekalle. Rekka saa sen heti kyytiin.',
              '<b>Kaksi laituria:</b> valitse yläreunasta 2 rekkaa, niin lastaat kahta yhtä aikaa. Silloin rekkoja tulee tiheämmin.',
              `<b>Peli loppuu:</b> kun jonossa on ${S.jonoMaksimi} rekkaa, portti menee kiinni ja saat vuororaportin.`,
            ],
          ),
        ].join('');
  }

  window.Ohje = { html };
})();
