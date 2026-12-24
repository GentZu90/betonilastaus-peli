// Betonilastaus 2.0: 3D-pihan mitat, kestot, värit ja laskuapurit. Pelin säännöt ovat tiedostossa ../peli.js.
(function () {
  'use strict';
  const { vari } = window.Piirto;

  // Näkymän mitat ja kestot (eivät pelisääntöjä). Mitat ovat maailman yksiköitä, ajat sekunteja.
  const MITAT = {
    leveys: 11.6,
    leveysMatala: 12.5,
    etaisyys: 60,
    laituriVali: 6.4,
    laituriZ: -4.1,
    tieZ: -10.2,
    jonoZ: -16.2,
    jonoVali: 3.55,
    jonoSkaala: 0.8,
    riviZ: 2.9,
    riviVali: 2.5,
    sarakeVali: 2.72,
    sarakkeitaNakyvissa: 4,
    seinaL: 2.4,
    seinaK: 1.9,
    seinaP: 0.3,
    seinaVenytys: 1.95,
    laattaVenytys: 2.3,
    kansiY: 1.15,
    paikkaX: { 3: -1.62, 1: -0.56, 2: 0.56, 4: 1.62 },
    pinoX: { vasen: -1.1, oikea: 1.1 },
    pankko: 0.13,
    koukkuYla: 6.1,
    siltaY: 8.2,
    nosturiNopeus: 17,
    laskuS: 0.27,
    nostoS: 0.22,
    jonoonS: 1.6,
    laituriinS: 1.25,
    jonostaS: 0.65,
    ulosS: 1.8,
    alustaS: 1.3,
    iltaKestoS: 300,
  };

  const V = {
    kelta: vari('#d99a16'),
    musta: vari('#15171b'),
    teras: vari('#59616b'),
    tumma: vari('#262b33'),
    kumi: vari('#121316'),
    kromi: vari('#c9d2da'),
    puu: vari('#5f5247'),
    puna: vari('#a83226'),
    valko: vari('#f1f0ea'),
    halli: vari('#6e2a22'),
    lumi: vari('#d5e0f0'),
    kuusi: vari('#1f4a33'),
    runko: vari('#4a3323'),
    ikkuna: vari('#ffc477'),
    iho: vari('#d99b76'),
    lasi: vari('#1a2735'),
    pukki: vari('#3d6353'),
    karmi: vari('#efeee8'),
    sini: vari('#1d3f58'),
    yksi: [1, 1, 1],
    bitumi: vari('#1d1f23'),
  };
  const REKKAVARIT = ['#2a5b6b', '#cfcabd', '#96342a', '#3c5a46', '#b98434', '#40536f'].map(vari);
  const JOULUVALOT = ['#ff4b38', '#ffc53d', '#4fd46b', '#4fa8ff'].map(vari);
  const BETONIT = ['#9a9a96', '#a6a5a0', '#8d8f8f', '#a19d94'].map(vari);
  // Seinäelementin ulkonäkö määräytyy tunnuksen alusta: jokainen tyyppi erottuu yhdellä silmäyksellä.
  const SEINAVARIT = {
    V: ['#868d95', '#7e858d'].map(vari),
    SK: ['#d3cec2', '#dad6cc'].map(vari),
    SKE: ['#b39a62', '#a8905a'].map(vari),
    AS: ['#66696c', '#707375'].map(vari),
    AN: ['#66696c', '#707375'].map(vari),
  };

  // Laskuapurit: välimuoto, rajaus, pehmeä alku ja loppu sekä tasainen lähestyminen ajan mukaan.
  const lerp = (a, b, t) => a + (b - a) * t;
  const raja = (x, a, b) => Math.max(a, Math.min(b, x));
  const pehmea = (t) => {
    t = raja(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const lahesty = (a, b, nopeus, dt) => lerp(b, a, Math.exp(-nopeus * dt));

  window.Mitat = { MITAT, V, REKKAVARIT, JOULUVALOT, BETONIT, SEINAVARIT, lerp, raja, pehmea, lahesty };
})();
