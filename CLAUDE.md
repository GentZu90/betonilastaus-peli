# CLAUDE.md — Betonilastaus-peli

## Tarkoitus
Selaimessa puhelimella pelattava peli, jossa pelaaja lastaa betonielementtitehtaan varastosta rekkoihin kuormakirjan mukaiset elementit oikeassa järjestyksessä ennen kuin jonossa odottavat kuljettajat menettävät hermonsa.

## Pino ja työkalut
- Kieli/alusta: HTML, CSS ja JavaScript selaimessa, ilman käännösvaihetta.
- Ensisijainen laite: puhelin pystyasennossa, ohjaus kosketuksella; testikoko 390 × 844 px.
- Pelin ajonaikaiset kirjastot: ei yhtään; peli kirjoitetaan pelkällä HTML:llä, CSS:llä ja JavaScriptillä.
- Kehitysriippuvuutena saa käyttää vain Playwrightia: `npm init -y && npm i -D playwright && npx playwright install chromium`.
- Aja projekti: avaa `index.html` selaimessa tai aja `python3 -m http.server 8000` ja avaa `http://localhost:8000`.
- Aja sääntötestit: `node --test "testit/*.test.js"` (Noden oma testiajuri).
- Aja selaintarkistus: `node testit/selain-tarkistus.mjs` (Playwright + Chromium headless-tilassa).
- Tiedostot: `index.html` (sivu), `peli.js` (pelilogiikka ja `SAANNOT`, ei DOM-viittauksia), `kayttoliittyma.js` (näkymä ja kosketus), `musiikki.js` (joulumusiikki ja äänitehosteet Web Audiolla), `tyyli.css` ja kansio `testit/`.
- Versio 2.0 on kansiossa `v2/` ja käyttää samaa `peli.js`-tiedostoa: `kielet.js` (FI/EN-käännökset), `aani.js` (musiikki ja tehosteet), `pistetaulu.js` (yhteinen pistetaulu) ja `fontit/` (Barlow Condensed, OFL-lisenssi).
- Version 2.0 sivu: `ohjaus.js` (kosketus, pelisilmukka ja sivun päivitys), `sivut.js` (paneelien HTML), `ohje.js` (peliohje), `raportti.js` (vuororaportti ja pistetaulut) ja `apurit.js` (muotoilu).
- Version 2.0 kuva: `piirto.js` (oma WebGL2-moottori), `mitat.js` (mitat, kestot ja värit), `kartta.js` (kyltit ja laput), `kappaleet.js` (rekan, elementtien ja pihan piirto) ja `nakyma.js` (pihan tila ja animaatiot).
- Aja 2.0:n selaintarkistus: `node testit/selain-tarkistus-v2.mjs`; `KUVAT=kansio` tallentaa kuvat ja `AANET=1` tulostaa äänitasot.

## Kovat säännöt (ei poikkeuksia)
1. Kaikki pelaajalle näkyvä teksti, koodikommentit ja commit-viestit kirjoitetaan suomeksi; versiossa 2.0 pelaajalle näkyvällä tekstillä on lisäksi englanninkielinen käännös, ja kieli valitaan alkuvalikosta (FI/EN).
2. Älä pushaa suoraan `main`-haaraan, vaan työhaaraan, ja pull requestin yhdistää aina käyttäjä.
3. Pelin säännöt ja numerot otetaan tämän tiedoston osiosta "Pelin säännöt"; älä muuta niitä kysymättä.
4. Kuljettajien kiroilu näytetään vain sensuroituina merkkeinä (esim. `#!@%`, dynamiitti, pommi), ei koskaan oikeina kirosanoina.

## Pelin säännöt

### Peruskulku
- Pelin alussa pelaaja valitsee tehtaan: seinätehdas, ontelolaattatehdas, Nurmijärvi (seinät) tai Hyrylä (ontelot).
- Nurmijärvellä ja Hyrylässä varastossa on kaksinkertainen määrä elementtivaihtoehtoja (16 kuormaan kuulumatonta 8:n sijaan).
- Peliä pelataan aina Realistisella tasolla; erillistä vaikeustason valintaa ei ole.
- Rekkoja saapuu jonoon odottamaan; kullakin rekalla on rekisterinumero ja kalustotyyppi.
- Ruudun yläreunassa näkyy lastattavan rekan kuormakirja: kuorman numero, rekan rekisterinumero ja lastattavien elementtien tunnukset.
- Varastossa on paljon elementtejä, ja pelaaja hakee kuormakirjan elementit nosturilla.
- Peli arpoo kuormakirjan aina niin, että se mahtuu rekan lastirajaan ja painoeroraja 2,0 t on saavutettavissa.
- Kuormakirja on myös lastausohje: se listaa elementit lastausjärjestyksessä ja kertoo kunkin paikan (seinät) tai pinon (laatat), joten lastarin ei tarvitse laskea painojakaumaa.
- Lastausohjeesta poikkeava paikka tai pino on virhe.
- Seinätehtaalla rekkaan mahtuu yksi alusta (paikat 1–4).
- Ontelolaattatehtaalla rekassa on kaksi pinoa rinnakkain, vasen ja oikea.
- Pelaaja valitsee yläreunasta 1 tai 2 lastauspaikkaa; kahdella paikalla kaksi rekkaa lastataan yhtä aikaa.
- Lastauspaikkoja voi vähentää vain, kun poistuva paikka on tyhjä.
- Kahdella lastauspaikalla rekkojen saapumisväli on 15 s lyhyempi (alaraja 40 s pysyy).
- Kuorma on valmis, kun jokainen kuormakirjan elementti on kyydissä eikä kyydissä ole muita elementtejä.

### Kalusto ja painorajat (Suomen lainsäädäntö)
| Kalustotyyppi | Suurin kokonaismassa | Lastin enimmäispaino pelissä |
|---|---|---|
| Puoliperävaunuyhdistelmä (5–6 akselia, yleisin) | 44–56 t | 26–36 t |
| Täysperävaunuyhdistelmä (7–8 akselia) | 64–68 t | 42–46 t |
| Raskas yhdistelmä (9+ akselia) | 76 t | 50–53 t |
- Kuorman paino ei saa ylittää rekan lastin enimmäispainoa.
- Jokaisen rekan lastiraja arvotaan sen kalustotyypin välistä täysinä tonneina ja näytetään kuormakirjassa.
- Valmiin kuorman vasemman ja oikean puolen painoero saa olla enintään 2,0 t; välivaiheissa sitä ei tarkisteta.
- Elementin kuljetuskorkeus on enintään 3,3 m.

### Seinätehdas
- Elementit ovat betonisia väliseiniä, sisäkuoria ja sokkeleita, paino 5–11 t.
- Seinäelementin tunnus alkaa V-, SK-, SKE-, AS- tai AN- ja jatkuu nelinumeroisella numerolla (esim. SKE-1023).
- Tunnuksen alku määrää tyypin ja ulkonäön: V = väliseinä, SK = sisäkuori, SKE = eristetty sisäkuori, AS = kantava sokkeli, AN = ei-kantava sokkeli (lähde elementtisuunnittelu.fi; SKE:n merkitys on käyttäjän vahvistama).
- Väliseinissä voi olla oviaukkoja, sisäkuorissa ovi- ja ikkuna-aukkoja, ja sokkeleissa ei ole aukkoja.
- Elementit seisovat pystyssä alustalla, jossa on paikat 1–4, ja kuhunkin paikkaan mahtuu yksi elementti.
- Paikat 1 ja 3 ovat vasemmalla ja paikat 2 ja 4 oikealla; 1 ja 2 ovat keskellä, 3 ja 4 laidoilla.
- Lastausjärjestys on keskeltä laidoille: paikat 2, 1, 4, 3 (työmaalla puretaan päinvastoin 3, 4, 1, 2).
- Väärä lastausjärjestys on virhe.

### Ontelolaattatehdas
- Laatat lastataan makuulleen pinoihin, paino 2–8 t laatan pituuden mukaan.
- Laatan tunnus alkaa laattatyypillä P20-, P27-, P32-, P37-, P40- tai P50- ja jatkuu nelinumeroisella numerolla; tyyppi kertoo paksuuden senttimetreinä.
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
- Keskeneräinen alusta vapautuu, kun saman kuorman rekka lähtee täytenä.

### Jono, pisteet ja häviö
- Kuljettaja alkaa kiroilla puhekuplassa, kun hän on odottanut 60 s, ja hänestä kuuluu mutinaa kiroilun alkaessa ja 20 s välein.
- Valmis rekka tööttää kahdesti lähtiessään.
- Musiikin tempo on alussa 160 iskua minuutissa ja kasvaa 2 iskua jokaista sekuntia kohden, jonka saapumisväli on lyhentynyt (enintään 220; 60 s:n alkuvälillä käytännössä 200).
- Peli loppuu, kun jonossa odottaa 4 rekkaa yhtä aikaa.
- Ensimmäinen saapumisväli on 60 s ja se lyhenee 5 s jokaisen valmiin kuorman jälkeen, kuitenkin vähintään 40 s:iin.
- Kalustotyypit arvotaan osuuksin: puoliperävaunu 60 %, täysperävaunu 30 %, raskas yhdistelmä 10 %.
- Valmis rekka lähtee automaattisesti 2 s viimeisen elementin jälkeen, ja jonon seuraava rekka ajaa lastauspaikalle.
- Virheellisesti laskettu tai kuormakirjaan kuulumaton elementti palaa nosturin koukkuun, ruutu välähtää punaisena ja pelaaja menettää 10 pistettä.
- Valmiista kuormasta saa 100 pistettä ja lisäksi 1 pisteen jokaisesta sekunnista, jonka rekan odotusaika jäi alle 60 s:n.

### Realistinen taso
- Realistisella tasolla rekan kuormakirjan yksi elementti puuttuu varastosta todennäköisyydellä 10 %.
- Nosturi rikkoo nostetun elementin todennäköisyydellä 5 %, ja ruudulle tulee ilmoitus rikkoutuneesta elementistä.
- Punainen nappi "Elementti puuttuu / tilaa uusi" tilaa puuttuvat ja rikkoutuneet elementit, jotka saapuvat varastoon 15 s kuluttua; turha tilaus maksaa 10 pistettä.
- Rekan saapuessa ruudulle voi tulla ilmoitus "KIIRETOIMITUS" ja jonoon lisärekka todennäköisyydellä 15 %.
- Saapuva rekka voi olla musta rekka todennäköisyydellä 15 %; se tulee hakemaan kuormaa ennakkoon, ja sen voi lastata tai poistaa.
- Sininen nappi "Poista rekka varastoalueelta" näyttää rekkojen rekisterinumerot vaihtoehtoina.
- Rekan poisto poistaa myös sen valmiin alustan ja koukussa olevan kuorman elementin.
- Mustan rekan poisto on ilmainen eikä kuluta poistokertoja.
- Oikealla lastausajallaan olevan rekan voi poistaa enintään 3 kertaa pelissä, ja jokainen poisto vähentää 200 pistettä.
- Valmiista kiiretoimituksesta saa 300 pistettä 100 peruspisteen sijaan, ja odotusajan lisäpisteet lasketaan kuten muissakin kuormissa.
- Mustan rekan täyttämisestä saa 50 lisäpistettä tavallisten kuormapisteiden lisäksi.

### Aloitussivu
- Molempien versioiden aloitussivulla näkyy aina vastuuvapaus: peli ei ole Parma Consoliksen virallinen, ja sen on tehnyt yksityishenkilö @Eetu Lahtinen.
- Version 2.0 ohje kerrotaan yhden työvuoron tarinana, jossa mainitaan jokainen Realistisen tason vaikeus.

### Loppuraportti ja pistetaulu
- Pelin loputtua näytetään raportti pisteistä sekä varastolla sattuneista tapahtumista aikajärjestyksessä.
- Pelaaja voi tallentaa pisteet nimimerkillä laitteen omaan pistetauluun.
- Versiossa 2.0 tallennetut pisteet voi lähettää ilman tunnusta yhteiseen pistetauluun, joka on käyttäjän Google-taulukko (`pistetaulu/pistetaulu.gs`, asennus `pistetaulu/asennus.md`).
- Versiossa 1.0 tallennetut pisteet voi lähettää GitHubin pistetauluun, joka on pelin repon issue, jonka otsikko alkaa "Pisteet: "; lähettäminen vaatii GitHub-tunnuksen.
- Pistetaulut näyttävät 10 parasta tulosta.

## Näin täällä tehdään
- Jokaisessa julkaisussa kasvatetaan versionumeroa samaksi kolmessa paikassa: `versio.json`, `index.html`:n `VERSIO`-muuttuja ja `?v=`-liitteet, jotta puhelin ei näytä vanhaa välimuistiversiota.
- Versiolla 2.0 on oma versionumeronsa samoissa paikoissa kansiossa `v2/`; kun `peli.js` muuttuu, kasvatetaan molempien numeroa.
- Version 2.0 kestot ja mitat ovat `mitat.js`:n `MITAT`-oliossa, koska ne ovat kuvan asetuksia eivätkä pelisääntöjä.
- Version 2.0 käyttöliittymätekstit kirjoitetaan pareina `T('suomeksi', 'englanniksi')`, ja `peli.js`:n uusi teksti lisätään `kielet.js`:n taulukkoon.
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
- Älä kopioi oikeita logoja pelin grafiikkaan, vaan kirjoita yrityksen nimi PARMA CONSOLIS tekstinä rekkojen kylkiin ja yläpalkkiin.

## Työtapa
- Tee yksinkertaisin ratkaisu, joka täyttää vaatimuksen — ei enempää.
- Pysähdy kysymään vain kovan säännön 3 tilanteissa sekä ennen tiedostojen poistoa ja pelin julkaisua verkkoon.
- Jos ohje on ristiriidassa todellisuuden kanssa, kerro se — älä arvaa hiljaa.
- Epäselvässä teknisessä toteutusvalinnassa tee paras arvaus, merkitse se koodiin kommentilla `// ARVAUS:` ja mainitse se raportissa.

## Valmiin määritelmä
Työ on valmis vasta kun:
1. `node testit/selain-tarkistus.mjs` avaa `index.html`:n 390 × 844 px -koossa ja tulostaa: konsolivirheitä 0 ja `scrollWidth` enintään 390; jos `v2/` tai `peli.js` muuttui, myös `node testit/selain-tarkistus-v2.mjs` tulostaa samat.
2. Jokaisella uudella tai muutetulla pelisäännöllä on testi kansiossa `testit/`, ja `node --test "testit/*.test.js"` menee läpi.
3. Lopputulos vastaa pyyntöä kohta kohdalta.
4. Muutokset on commitoitu ja pushattu työhaaraan.
Raportoi vain työ, jonka voit osoittaa todisteella. Kerro lopputulos ensin, sitten miten se syntyi.

## Ääni ja tyyli
- Kieli on suomi ja sävy asiallinen mutta rento.
- Keskusteluvastaus on enintään 10 riviä; pidempi vain pyydettäessä.
