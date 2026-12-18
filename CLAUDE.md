# CLAUDE.md — Betonilastaus-peli

## Tarkoitus
Selaimessa puhelimella pelattava peli, jossa pelaaja lastaa betonielementtitehtaan varastosta rekkoihin kuormakirjan mukaiset elementit oikeassa järjestyksessä ennen kuin jonossa odottavat kuljettajat menettävät hermonsa.

## Pino ja työkalut
- Kieli/alusta: HTML, CSS ja JavaScript selaimessa, ilman käännösvaihetta.
- Ensisijainen laite: puhelin pystyasennossa, ohjaus kosketuksella; testikoko 390 × 844 px.
- Pelin ajonaikaiset kirjastot: [KYSYTTÄVÄ: saako käyttää pelikirjastoa (esim. Phaser), vai pelkkä HTML/JS ilman kirjastoja?]
- Kehitysriippuvuutena saa käyttää vain Playwrightia: `npm init -y && npm i -D playwright && npx playwright install chromium`.
- Aja projekti: avaa `index.html` selaimessa tai aja `python3 -m http.server 8000` ja avaa `http://localhost:8000`.
- Aja sääntötestit: `node --test testit/` (Noden oma testiajuri).
- Aja selaintarkistus: `node testit/selain-tarkistus.mjs` (Playwright + Chromium headless-tilassa).
- Tiedostot `index.html`, `peli.js` (pelilogiikka ja `SAANNOT`), `testit/selain-tarkistus.mjs` ja kansio `testit/` ovat repon juuressa ja luodaan ensimmäisessä toteutustyössä.

## Kovat säännöt (ei poikkeuksia)
1. Kaikki pelaajalle näkyvä teksti, koodikommentit ja commit-viestit kirjoitetaan suomeksi.
2. Älä pushaa suoraan `main`-haaraan, vaan työhaaraan, ja pull requestin yhdistää aina käyttäjä.
3. Pelin säännöt ja numerot otetaan tämän tiedoston osiosta "Pelin säännöt"; älä muuta niitä kysymättä.
4. Kuljettajien kiroilu näytetään vain sensuroituina merkkeinä (esim. `#!@%`, dynamiitti, pommi), ei koskaan oikeina kirosanoina.

## Pelin säännöt

### Peruskulku
- Pelin alussa pelaaja valitsee tehtaan: seinätehdas tai ontelolaattatehdas.
- Rekkoja saapuu jonoon odottamaan; kullakin rekalla on rekisterinumero ja kalustotyyppi.
- Ruudun yläreunassa näkyy lastattavan rekan kuormakirja: kuorman numero, rekan rekisterinumero ja lastattavien elementtien tunnukset.
- Varastossa on paljon elementtejä, ja pelaaja hakee kuormakirjan elementit nosturilla.
- Peli arpoo kuormakirjan aina niin, että se mahtuu rekan lastirajaan ja painoeroraja 2,0 t on saavutettavissa.
- Rekan lavan paikkamäärä: [KYSYTTÄVÄ: montako seinäalustaa tai ontelolaattapinoa rekkaan mahtuu, ja miten pinot jakautuvat vasemmalle ja oikealle?]
- Kuorma on valmis, kun jokainen kuormakirjan elementti on kyydissä eikä kyydissä ole muita elementtejä.

### Kalusto ja painorajat (Suomen lainsäädäntö)
| Kalustotyyppi | Suurin kokonaismassa | Lastin enimmäispaino pelissä |
|---|---|---|
| Puoliperävaunuyhdistelmä (5–6 akselia, yleisin) | 44–56 t | 26–36 t |
| Täysperävaunuyhdistelmä (7–8 akselia) | 64–68 t | 42–46 t |
| Raskas yhdistelmä (9+ akselia) | 76 t | 50–53 t |
- Kuorman paino ei saa ylittää rekan lastin enimmäispainoa.
- Yksittäisen rekan lastiraja: [KYSYTTÄVÄ: arvotaanko kalustotyypin välistä vai käytetäänkö välin alarajaa?]
- Valmiin kuorman vasemman ja oikean puolen painoero saa olla enintään 2,0 t; välivaiheissa sitä ei tarkisteta.
- Elementin kuljetuskorkeus on enintään 3,3 m.

### Seinätehdas
- Elementit ovat betonisia väliseiniä ja julkisivuelementtejä, paino 5–11 t.
- Elementeissä voi olla oviaukkoja, ja julkisivuelementeissä myös ikkuna-aukkoja.
- Elementit seisovat pystyssä alustalla, jossa on paikat 1–4, ja kuhunkin paikkaan mahtuu yksi elementti.
- Paikat 1 ja 3 ovat vasemmalla ja paikat 2 ja 4 oikealla; 1 ja 2 ovat keskellä, 3 ja 4 laidoilla.
- Lastausjärjestys on keskeltä laidoille: paikat 2, 1, 4, 3 (työmaalla puretaan päinvastoin 3, 4, 1, 2).
- Väärä lastausjärjestys on virhe.

### Ontelolaattatehdas
- Laatat lastataan makuulleen pinoihin, paino 2–8 t laatan pituuden mukaan.
- Pinon alimmaiseksi tulee pisin ja raskain laatta, ja lyhyemmät sen päälle.
- Kavennetut ja suurilla aukoilla varustetut laatat lastataan pinon päällimmäisiksi.
- Pinossa on enintään 4 laattaa ja pinon korkeus on enintään 3 m.
- Laattojen väliin tulevat pankot (välipuut) samaan pystylinjaan, enintään 300 mm laatan päästä.
- Sääntöjen rikkominen on virhe.

### Vetomestari ja alusta
- Molemmissa tehtaissa pelaaja voi hakea vetomestarilla tyhjän alustan (kärryn).
- Alustalle lastataan ennakkoon jonkin tulevan kuormakirjan elementit samoilla säännöillä kuin rekkaan.
- Valmis alusta ajetaan valmiskuormien alueelle odottamaan.
- Kun alustan kuorman rekka saapuu, valmis alusta siirtyy rekkaan ilman nosturivaihetta.
- Lastattavana voi olla yksi alusta kerrallaan.

### Jono, pisteet ja häviö
- Kuljettaja alkaa kiroilla puhekuplassa, kun hän on odottanut 60 s.
- Peli loppuu, kun jonossa odottaa 4 rekkaa yhtä aikaa.
- Rekkojen saapumisväli ja kalustotyyppien osuudet: [KYSYTTÄVÄ: montako sekuntia rekkojen välillä, ja nopeutuuko tahti pelin edetessä?]
- Valmis rekka lähtee: [KYSYTTÄVÄ: heti automaattisesti vai pelaajan kuittauksesta?]
- Virheen seuraus: [KYSYTTÄVÄ: pistemenetys, elementti palautetaan varastoon vai jokin muu?]
- Jokaisesta valmiista kuormasta saa pisteitä, ja nopeasta lastauksesta lisäpisteitä.
- Pisteiden määrät: [KYSYTTÄVÄ: montako pistettä kuormasta ja miten nopeusbonus lasketaan?]

## Näin täällä tehdään
- Kaikki pelin numerot (painot, ajat, rajat) ovat yhdessä `SAANNOT`-vakio-oliossa tiedoston `peli.js` alussa, eivät hajallaan koodissa.
- Muuttujien ja funktioiden nimet kirjoitetaan suomeksi ilman ääkkösiä (ä → a, ö → o).
- Painot tallennetaan kilogrammoina kokonaislukuina ja näytetään pelaajalle tonneina yhdellä desimaalilla.
- Kosketettavan painikkeen koko on vähintään 44 × 44 px.
- Tiedostojen nimet kirjoitetaan suomeksi pienillä kirjaimilla ja yhdysmerkeillä, paitsi `index.html`, `CLAUDE.md` ja `README.md`.
- Hyvä esimerkki: `const SAANNOT = { kiroiluRajaS: 60, jonoMaksimi: 4 };`
- Huono esimerkki (älä tee näin): `if (odotus > 60)` keskellä koodia, koska numeroa ei löydä eikä muuta yhdestä paikasta.

## Älä tee näin
- Älä suunnittele käyttöliittymää hiirelle tai näppäimistölle, vaan kosketukselle puhelimen pystynäytöllä.
- Älä keksi uusia pelisääntöjä tai numeroita, vaan merkitse puuttuva kohta `[KYSYTTÄVÄ: ...]` ja jatka työtä.
- Älä käytä oikeiden yritysten logoja tai tuotemerkkejä pelin grafiikassa, vaan omia yleisiä kuvia.

## Työtapa
- Tee yksinkertaisin ratkaisu, joka täyttää vaatimuksen — ei enempää.
- Pysähdy kysymään vain kovan säännön 3 tilanteissa sekä ennen tiedostojen poistoa ja pelin julkaisua verkkoon.
- Jos ohje on ristiriidassa todellisuuden kanssa, kerro se — älä arvaa hiljaa.
- Epäselvässä teknisessä toteutusvalinnassa tee paras arvaus, merkitse se koodiin kommentilla `// ARVAUS:` ja mainitse se raportissa.

## Valmiin määritelmä
Työ on valmis vasta kun:
1. `node testit/selain-tarkistus.mjs` avaa `index.html`:n 390 × 844 px -koossa ja tulostaa: konsolivirheitä 0 ja `scrollWidth` enintään 390.
2. Jokaisella uudella tai muutetulla pelisäännöllä on testi kansiossa `testit/`, ja `node --test testit/` menee läpi.
3. Lopputulos vastaa pyyntöä kohta kohdalta.
4. Muutokset on commitoitu ja pushattu työhaaraan.
Raportoi vain työ, jonka voit osoittaa todisteella. Kerro lopputulos ensin, sitten miten se syntyi.

## Ääni ja tyyli
- Kieli on suomi ja sävy asiallinen mutta rento.
- Keskusteluvastaus on enintään 10 riviä; pidempi vain pyydettäessä.
