# Yhteisen pistetaulun asennus

Tee tämä kerran, mieluiten tietokoneella. Valikoiden nimet ovat suluissa myös englanniksi.

1. Avaa <https://sheets.new> ja anna taulukolle nimi, esimerkiksi "Betonilastaus pisteet".
2. Valitse Laajennukset > Apps Script (Extensions > Apps Script).
3. Poista valmis koodi ja liitä tilalle koko tiedosto [pistetaulu.gs](pistetaulu.gs). Tallenna.
4. Valitse Ota käyttöön > Uusi käyttöönotto (Deploy > New deployment) ja rattaasta tyypiksi Verkkosovellus (Web app).
5. Aseta Suorita käyttäjänä: Minä (Execute as: Me) ja Käyttöoikeus: Kaikki (Who has access: Anyone). Älä valitse kohtaa, jossa vaaditaan Google-tili.
6. Paina Ota käyttöön ja hyväksy lupa. Lupa koskee vain tätä taulukkoa.
7. Kopioi verkkosovelluksen osoite, joka päättyy `/exec`, ja laita se tiedoston `v2/pistetaulu.js` kohtaan `osoite`.

Asiattoman tuloksen voi poistaa poistamalla sen rivin taulukosta. Itse taulukkoa ei tarvitse jakaa kenellekään.
