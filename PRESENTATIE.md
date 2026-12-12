# Minor Digi Casus 3 — overzicht voor de presentatie

*Samenvatting van de hele repository, 9 december 2026.*

---

## 1. Wat we maken, en wat níet

Het project bestaat uit twee stromingen die samenkomen: **de website** en **de verbinding**
(`plan.md`).

**De website** is een keuzehulp voor bewoners. Zij vullen hun gevelopbouw, de staat van de gevel en
de gewenste oplossing in; zij krijgen terug welk maximaal toe te voegen gewicht per m² veilig is,
welke bevestigingsmiddelen en materialen passen, welke montagemethode hoort, onderhoudstips, of er
een vergunning nodig is, en de disclaimers (`website/website.md`).

**De verbinding** is het modulaire systeem waarmee verschillende gevelelementen aan een bestaande
gevel hangen (`verbinding/verbinding.md`).

### Scope-wijziging: van twee verbindingen naar één

Het marktonderzoek beschrijft een productarchitectuur met vier lagen (`verbinding/gevelbevestiging_marktonderzoek_nederland.md`, §6.3):

| laag | inhoud | nu in scope? |
|---|---|---|
| **A** | ondergrond-specifieke basisbevestiging in de bestaande muur | **nee** |
| **B** | gestandaardiseerde montage-interface (rail/profiel) | ja, als drager |
| **C** | verwisselbare adapters naar het buitenste gevelelement | **ja — dit is de kern** |
| **D** | bewonersgerichte keuzehulp | ja, dat is de website |

**We doen alleen de buitenverbinding: de koppeling tussen de rail en het verwisselbare element.**
De verankering in de bestaande muur is buiten scope. Dat is een bewuste keuze, niet een gat:

- de ondergrond varieert te sterk (metselwerk, kalkzandsteen, beton, houtskelet, ETICS) om één
  antwoord te geven;
- de constructieve verantwoordelijkheid voor ankers in een bestaande woning is groot, en de
  marktanalyse concludeert zelf dat een universeel anker niet realistisch is;
- ons onderscheidend vermogen zit in de koppeling en de keuzehulp, niet in het anker.

**Gevolg voor het Rhino-model:** de muur en de muurankers in het model zijn *context*, niet het
ontwerp. Wat wij ontwerpen is de rail, de koppeling en het verwisselbare element.

> `verbinding/verbinding.md` beschrijft nog de bredere opgave. Dat document moet nog worden
> bijgewerkt naar deze scope.

---

## 2. Ontwerpcriteria

Uit `verbinding/verbinding.md`:

| criterium | wat we onderzoeken |
|---|---|
| Constructieve sterkte | trek, druk, afschuiving en buiging |
| Stijfheid | slip en vervorming |
| Demonteerbaarheid | hoe eenvoudig is een onderdeel te vervangen? |
| Montagegemak | kan één bewoner de verbinding zelfstandig monteren? |
| Borging | kan de verbinding onbedoeld loskomen? |
| Toleranties | hoe gevoelig is het voor maatverschillen? |
| Duurzaamheid | corrosie, slijtage, herhaald gebruik |
| Maakbaarheid | kan de geometrie met de beschikbare CNC-machine? |

Onderscheidend ten opzichte van de markt: één gestandaardiseerde koppeling voor meerdere
toepassingen, verwisselbare adapters, montage zonder ingewikkelde handelingen, onderdelen
individueel vervangbaar, en een digitale keuzehulp die naar een passende configuratie leidt.

---

## 3. Maakbaarheid is een ontwerpregel, geen beperking

De CNC bij RDM is **1-assig (van boven)** en werkt alleen in **hout of kunststof**; aanleveren als
`.stl`, of anders 2D als `.dxf` (`cnc/cnc-machine-eisen-RDM.md`).

Daaruit volgt één harde regel voor het hele ontwerp: **elk onderdeel is een plat profiel uit plaat,
geëxtrudeerd in één richting.** Geen dubbelgekromde panelen, geen ondersnijdingen. Dat is precies
waarom de drie modelvarianten allemaal zijn opgebouwd uit vlakke profielen — en waarom de "buik" in
variant 3 uit een gebogen *planprofiel* komt en niet uit een gebogen vlak.

Praktisch: afspraak maken met Walter (`rdmhout@hr.nl`) om langs te komen. Alternatief voor metaal:
de vader van Juriën werkt bij een metaalfabriek.

---

## 4. Markt in het kort

Onderzocht op 3 december 2026, Nederland.

- **Gevelgroen:** Mobilane, Sempergreen, UrbanClimbers — veelal projectmatig/professioneel.
- **Gevelbekleding:** Cedral, Rockpanel en diverse klik-/clipsystemen — gekoppeld aan het eigen
  product en een voorgeschreven achterconstructie.
- **Bevestiging:** fischer e.a. — technisch sterk, maar per last, ondergrond en configuratie; geen
  bewonerssysteem.

**Belangrijkste conclusie:** niet één universeel plugje, maar een **universele montage-interface
met verwisselbare, ondergrond-specifieke bevestigingssets**. De buitenkant kan gestandaardiseerd
worden; de verankering moet op de werkelijke constructie worden afgestemd.

Nog niet gevalideerd: prijzen, verkoopvolumes, en de werkelijke bereidheid van bewoners om zelf te
monteren. Noem dit expliciet als beperking van het onderzoek.

Regelgeving die terugkomt: vergunningcheck bij gevelwijziging, bouwkundige eisen blijven gelden,
VvE-toestemming bij appartementen, brandveiligheid.

---

## 5. Drie modelvarianten in Rhino

Alle drie staan in `files/verbinding-1.3dm`, naast elkaar, met eigen lagen en eigen kleuren.

### Variant 1 — orthogonaal modulair (X 15 000–18 600)

83 onderdelen op 3600 × 2700 mm: 15 muurankers, 5 verticale rails, 3 horizontale liggers, 8
plantenbakken, 16 haken en 36 trellisonderdelen (samen 4 panelen). Alles naam-gegeven en op laag
gezet.

![Variant 1](files/captures/greenery-01.jpg)

### Variant 2 — vrije curve-exploratie (X 22 000–25 600)

Poging om het systeem een vloeiende vorm te geven met golvende banden, leunende ribben en
lensvormige pods. **Afgekeurd op vorm.** De les: een curve in het *grondvlak* is onzichtbaar in
vooraanzicht — de vorm moet in het *vooraanzicht* zitten. Nog 9 onderdelen aanwezig; opruimen.

![Variant 2](files/captures/v2-final.jpg)

### Variant 3 — de buik (X 29 000–32 600)

De logica van variant 1, maar op een bolle gevel: een cirkelboog door een koorde van 3600 mm met
een pijl van 600 mm, dus R = 3000 mm met het middelpunt 2400 mm achter het gevelvlak. 40
onderdelen: 5 gebogen verticale rails, 3 meelopende liggers, 8 plantenbakken haaks op de
raaklijn, en 24 schermlatten in de bovenste rij.

![Variant 3](files/captures/v3-final.jpg)

| | onderdelen | omvang (mm) | pijl |
|---|---|---|---|
| Variant 1 | 83 | 3600 × 2700, vlak | — |
| Variant 2 | 9 (rest) | 3600 × 2700, vlak | — |
| Variant 3 | 40 | 3600 × 2700, gebogen | 600 |

---

## 6. Hoe we het model controleren

Niet "het script liep dus het klopt", maar meten. Per variant is gerapporteerd:

- **Omvang:** alle zes grenzen tegen de bedoelde waarden. De bolle gevel van variant 3:
  29000/32600, −600/80, 0/2700 — zes van zes goed. De hele assemblage is ruimer en ook gemeten:
  X 29000–32600, Y tot −964 mm (de plantenbakken steken 364 mm verder naar voren dan het
  gevelvlak), Z 0–2700.
- **Plaatsing:** positieve speling tot bestaande geometrie, niet alleen de juiste maat.
- **Volume:** analytisch voorspeld en teruggemeten. Plantenbak variant 1: 48 000 000 mm³ exact;
  de ellipsvormige pod van variant 2 kwam uit op de analytische 48-hoek met fout 0 (gemeten vóór
  het opruimen van die variant).
- **Constructieve integriteit:** 41/41 massieven van variant 3 zijn gesloten lichamen; de
  Y-banden van de lagen zijn disjunct, wat bij prisma's bewijst dat er geen onderlinge
  doordringing is zonder ook maar één boolean.
- **Beeld:** viewport-captures worden naar schijf geschreven en teruggelezen, dus het model wordt
  ook echt *bekeken* en niet alleen doorgerekend.

Wat een meting niet zegt: of het mooi is, of het bouwbaar is, en of het constructief veilig is.
Dat blijft een oordeel van mensen.

---

## 7. Werkwijze: het model leert van zijn fouten

In `.rhino-evolving-harness/` staat een groeiend, doorzoekbaar verslag van hoe er met Rhino wordt
gewerkt: 21 entries, tien invarianten, een routetabel en recepten met geteste code.

- `INDEX.md` lees je eerst (~2 kB): tien regels plus een tabel "taak → welk bestand".
- `recipes/` is code die echt gedraaid heeft; `workflows/` zijn checklisten voor een hele taak.
- `entries/` is het bewijs: één bevinding per bestand, met de ruwe tool-output erin.
- `manifest.yaml` legt dezelfde routes vast als data, en de validatiecontrole is echt uitgevoerd.

De sterkste les uit deze periode is niet een truc maar een **correctie**: er stond vastgelegd dat
het model geen viewport-beelden kon zien. Dat bleek onjuist — de bytes waren er altijd, de route
naar schijf was nooit getest. Die fout had twee sessies lang elk visueel oordeel geblokkeerd. Zie
`entries/rh-0019`.

Drie API-vallen die ons tijd kostten, staan er nu in zodat ze dat niet nog eens doen:
`Transform.Scale` doet niet wat de naam zegt (rh-0018), een transform op een object in het document
beklijft niet (rh-0020), en de extrudeerrichting volgt de winding van het profiel (rh-0021).

---

## 8. Wat er nog moet

1. **Scope doorvoeren in de documenten** — `verbinding/verbinding.md` en `plan.md` beschrijven nog
   de oude, bredere opgave.
2. **Constructieve onderbouwing van de buitenverbinding** — belastingen, trek/druk/afschuiving,
   borging tegen losraken, toleranties. Nu is het een vormmodel, geen berekening.
3. **Water en bouwfysica** — drainage, ventilatie achter de elementen, vorst.
4. **Variant 2 opruimen** of expliciet als afgekeurd concept bewaren.
5. **Website-logica** — de keuzehulp belooft een maximaal gewicht per m² en een vergunningcheck;
   er is nog geen regel of berekening die dat oplevert.
6. **Validatie** — prijzen, montagebereidheid en de aannames uit het marktonderzoek zijn nog niet
   getoetst.

---

## 9. Waar staat wat

| pad | inhoud |
|---|---|
| `plan.md` | de twee stromingen, in tien regels |
| `verbinding/verbinding.md` | ontwerpcriteria en praktijk |
| `verbinding/gevelbevestiging_marktonderzoek_nederland.md` | marktonderzoek, 44 kB |
| `website/website.md` | wat de keuzehulp vraagt en teruggeeft, hosting |
| `cnc/cnc-machine-eisen-RDM.md` | machine-eisen, contact, bestandsformaten |
| `files/verbinding-1.3dm` | het Rhino-model (niet in git, zie Releases) |
| `files/captures/` | viewport-captures van de varianten |
| `.rhino-evolving-harness/` | de werkwijze en de lessen |
| `afbeeldingen/` | referentiefoto Willem Buytewechstraat |

---

## 10. Spreektekst — vijf minuten

1. **Kader (30 s).** Twee stromingen: een keuzehulp voor bewoners en een verbinding om elementen
   aan een bestaande gevel te hangen. Wij hebben de scope teruggebracht naar **één** verbinding:
   de buitenkoppeling. Het anker in de muur is een ander vakgebied en te ondergrond-afhankelijk.
2. **Probleem (30 s).** Bewoners willen verduurzamen, maar elke oplossing heeft zijn eigen
   bevestiging en zijn eigen achterconstructie. Onze claim: één montage-interface, verwisselbare
   modules.
3. **Maakbaarheid (30 s).** RDM is 1-assig en doet hout of kunststof. Dus alles wat je ziet is
   een plat profiel uit plaat. Dat is geen beperking maar de ontwerpregel.
4. **Model (2 min).** Laat de drie varianten zien. Vertel bij variant 2 eerlijk wat er misging:
   een curve in het grondvlak zie je niet in vooraanzicht. Variant 3 is dezelfde logica als
   variant 1, maar op een cirkelboog met 600 mm pijl.
5. **Controle (45 s).** Laat één getal zien dat klopt en één dat je zelf hebt gecontroleerd —
   bijvoorbeeld 41/41 gesloten lichamen en de disjuncte Y-banden als bewijs dat niets door elkaar
   heen zit.
6. **Eerlijkheid (45 s).** Het is een vormmodel. Geen belastingen, geen berekening, geen
   drainage. En de website-logica die gewicht en vergunning belooft, moet nog worden gebouwd.
   Noem ook dat de marktanalyse nog niet gevalideerd is op prijs en montagebereidheid.

Als je één ding wilt laten zien: variant 3 naast variant 1. Zelfde systeem, andere vorm — dat is
precies het verhaal.
