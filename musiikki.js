// Joulumusiikki: Jingle Bells (James Lord Pierpont 1857, tekijänoikeusvapaa), soitetaan Web Audiolla ilman äänitiedostoja.
(function () {
  'use strict';

  const TEMPO_BPM = 160;
  const VOIMAKKUUS = 0.08;
  const TAAJUUS = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, C3: 130.81, F3: 174.61, G3: 196.0 };

  // Melodia: [sävel, kesto iskuina]. Kertosäe kahdesti eri lopuilla.
  const ALKU = [['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2],
    ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4],
    ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5]];
  const MELODIA = [...ALKU, ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
    ...ALKU, ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4]];
  // Basso tahdin alkuun (4 iskua per tahti), 16 tahtia.
  const BASSO = ['C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'C3'];

  let konteksti = null;
  let paalla = false;
  let ajastin = null;
  let seuraavaAika = 0;
  let indeksi = 0;
  let iskuKierroksessa = 0;

  function savel(taajuus, alku, kesto, tyyppi, voimakkuus) {
    const osc = konteksti.createOscillator();
    const vahvistus = konteksti.createGain();
    osc.type = tyyppi;
    osc.frequency.value = taajuus;
    vahvistus.gain.setValueAtTime(0, alku);
    vahvistus.gain.linearRampToValueAtTime(voimakkuus, alku + 0.02);
    vahvistus.gain.exponentialRampToValueAtTime(0.0001, alku + kesto * 0.95);
    osc.connect(vahvistus).connect(konteksti.destination);
    osc.start(alku);
    osc.stop(alku + kesto);
  }

  function aikatauluta() {
    const isku = 60 / TEMPO_BPM;
    while (seuraavaAika < konteksti.currentTime + 0.3) {
      const [nimi, kesto] = MELODIA[indeksi];
      savel(TAAJUUS[nimi], seuraavaAika, kesto * isku, 'triangle', VOIMAKKUUS);
      if (iskuKierroksessa % 4 === 0) {
        savel(TAAJUUS[BASSO[(iskuKierroksessa / 4) % BASSO.length]], seuraavaAika, 4 * isku, 'sine', VOIMAKKUUS * 0.8);
      }
      seuraavaAika += kesto * isku;
      iskuKierroksessa += kesto;
      indeksi += 1;
      if (indeksi >= MELODIA.length) { indeksi = 0; iskuKierroksessa = 0; seuraavaAika += 2 * isku; }
    }
  }

  // iPhonen äänetön-kytkin mykistää Web Audion, ellei sivulla soi samaan aikaan <audio>-elementti.
  // Siksi soitetaan hiljaista silmukkaa, joka vaihtaa äänen toistotilaan.
  let hiljainen = null;
  function hiljainenWav() {
    const naytteita = 4410;
    const puskuri = new ArrayBuffer(44 + naytteita * 2);
    const v = new DataView(puskuri);
    const kirjoita = (kohta, teksti) => { for (let i = 0; i < teksti.length; i++) v.setUint8(kohta + i, teksti.charCodeAt(i)); };
    kirjoita(0, 'RIFF'); v.setUint32(4, 36 + naytteita * 2, true); kirjoita(8, 'WAVE');
    kirjoita(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    kirjoita(36, 'data'); v.setUint32(40, naytteita * 2, true);
    return URL.createObjectURL(new Blob([puskuri], { type: 'audio/wav' }));
  }

  // Puhelimessa ääni saa alkaa vasta käyttäjän napautuksesta, joten käynnistys kutsutaan napautuksen käsittelijästä.
  function kaynnista() {
    const Konteksti = window.AudioContext || window.webkitAudioContext;
    if (!Konteksti) return;
    if (!hiljainen) {
      hiljainen = new Audio(hiljainenWav());
      hiljainen.loop = true;
      hiljainen.setAttribute('playsinline', '');
    }
    hiljainen.play().catch(() => {});
    if (!konteksti) konteksti = new Konteksti();
    konteksti.resume();
    // Lyhyt hiljainen puskuri avaa iOS:n äänen heti napautuksen aikana.
    const avaus = konteksti.createBufferSource();
    avaus.buffer = konteksti.createBuffer(1, 1, 22050);
    avaus.connect(konteksti.destination);
    avaus.start(0);
    if (paalla) return;
    paalla = true;
    indeksi = 0;
    iskuKierroksessa = 0;
    seuraavaAika = konteksti.currentTime + 0.1;
    aikatauluta();
    ajastin = setInterval(aikatauluta, 100);
  }

  function pysayta() {
    paalla = false;
    clearInterval(ajastin);
    if (hiljainen) hiljainen.pause();
    if (konteksti) konteksti.suspend();
  }

  window.Musiikki = { kaynnista, pysayta, soiko: () => paalla };
})();
