# Min guide til Event Booking

Den lokale løsning er færdig og testet. Hele opgaven er endnu ikke afleveringsklar: clouddeployment og dine personlige refleksioner mangler. Efter dit ønske følger arbejdet den nyere konkrete projektbeskrivelse: MySQL implementeres, MongoDB og Neo4j beskrives som designs, og migration forklares. Det er en begrundet arbejdsbeslutning, ikke en særskilt lærergodkendelse.

Projektet er en lille hjemmeside, hvor en bruger kan oprette en konto, logge ind, finde arrangementer efter by, booke én plads og afmelde sig. Det vigtigste i faget er at kunne forklare, hvordan databasen gemmer data korrekt og sikkert.

**De vigtigste ting at forstå**

1. **Tre tabeller hænger sammen.** `users` gemmer brugerne, `events` gemmer arrangementerne, og `bookings` forbinder en bruger med et arrangement. En bruger kan booke flere arrangementer, og et arrangement kan have flere deltagere. Fremmednøgler kræver, at brugeren og arrangementet findes. En unik kombination af bruger og arrangement forhindrer dobbeltbooking.
2. **En transaktion samler ændringer.** Når du booker, skal der både trækkes en ledig plads fra og oprettes en booking. Begge dele skal lykkes. Ved en fejl rulles begge ændringer tilbage. En lås på arrangementet sørger for, at to personer ikke får den samme sidste plads.
3. **Et index hjælper søgningen.** Indekset på by og tidspunkt hjælper MySQL med at finde relevante arrangementer. I målingen med 20.000 midlertidige rækker blev antallet af læste rækker reduceret til 200. Det er en lokal måling, ikke en garanti for en bestemt hastighed.
4. **Sikkerheden har flere dele.** Adgangskoder gemmes som bcrypt-hashes. Brugerinput sendes som parametre til SQL. Backend kontrollerer, at du kun afmelder dine egne bookinger. Databasens administratorkonto har flere rettigheder end appens konto; de er noget andet end brugernes login på hjemmesiden.
5. **Docker starter systemet samlet.** Compose starter appen og MySQL i hver sin container. Data ligger i et volume, så de bevares, når containerne erstattes. MongoDB og Neo4j er beskrevet som alternative designs med queries og en migrationsplan; de er ikke implementeret i appen.

Læs først [tabellerne](database/schema.sql), derefter [booking-transaktionen](src/bookings.js) og til sidst [webappens routes](src/app.js). De otte testscenarier og deres resultater står i [verification.md](docs/verification.md).

[Kravoversigten](docs/requirements.md) viser, hvor hvert krav er løst, og hvad der stadig mangler. Før en præsentation skal du tjekke, at der er kommende arrangementer: deres datoer sættes 7–45 dage efter første indlæsning. En ny seed-kørsel flytter ikke datoerne og sletter ikke eksisterende data. Brug et separat demomiljø med nye eksempeldata, hvis de gamle arrangementer er udløbet.

**Øv en demo på cirka fem minutter**

Dette er en øvelse, ikke den officielle eksamensvarighed. Start appen på forhånd, og vælg et kommende arrangement med ledige pladser.

1. **Vis appen.** Log ind, vælg en by, book en plads, og annullér den igen. Forklar, at en bruger kun kan booke én plads pr. arrangement.
2. **Vis tabellerne.** Åbn `database/schema.sql`. Forklar, hvordan `bookings` forbinder brugere og arrangementer, og hvad fremmednøgler og den unikke bruger/arrangement-kombination sikrer.
3. **Forklar sidste plads.** Åbn `src/bookings.js`. Peg på transaktionen, `FOR UPDATE`, pladsændringen og bookingens INSERT. Begge ændringer skal lykkes; ellers kaldes rollback. Testen med to samtidige bookinger viser, at kun én får sidste plads.
4. **Vis index og sikkerhed.** Vis den daterede EXPLAIN-måling i `docs/verification.md`. Forklar de færre læste rækker, bcrypt, SQL-parametre og forskellen på root og appens begrænsede databasekonto.
5. **Forklar alternativer og status.** MongoDB samler bookinger i arrangementets dokument; Neo4j bruger relationer mellem brugere og arrangementer. Ved migration bevares IDs og hashes, og data kontrolleres før skift. Fortæl, hvilke tests der er udført, og at rigtig clouddeployment stadig mangler.

Du kan også nævne den lokale gendannelsestest fra 18. november: en backup blev indlæst i en anden, tom database, og alle 20 brugere, 20 arrangementer og 30 bookinger havde præcis samme indhold, også efter genstart. Et volume bevarer data ved udskiftning af containere; en separat backup hjælper, hvis selve serveren går tabt.

**Hvorfor skal projektet i cloud?**

Den nyere opgavebeskrivelse kræver både et lokalt udviklingsmiljø og et cloudmiljø med hele systemet. `localhost` er på din egen computer. Cloud betyder her, at appen og databasen kører på en server hos en udbyder, så hjemmesiden kan åbnes via et link, også når din computer er slukket. Databasen skal stadig være privat; besøgende bruger den gennem appen.

Du skal derfor have adgang til en cloudkonto eller en server fra skolen. En konto giver adgang til at oprette serveren; kontoen alene lægger ikke projektet online. Vi har forberedt en løsning med én Linux-server, Docker Compose og HTTPS.

Azure-login er på plads. Supportsagen stod den 22. november stadig åben med kun automatisk kvittering og uden konkret afklaring af VM eller pris. Der er endnu ingen gennemført clouddeployment. Server og forbrug skal afklares før oprettelse.

**Det gør du nu**

1. Start appen efter [README](README.md). Prøv login, filtrering, booking og afmelding. Demo-login er `emma@example.com` / `DemoBooking2026!`.
2. Øv dig i at forklare de fem punkter ovenfor med dine egne ord.
3. Læs den danske [synopsis](C:/Users/valde/Documents/ChatGPT/Skole/Eksamen/Databaser-2/SYNOPSIS.md), og gennemgå refleksionsforslaget og den centrale kode, så du kan forklare dem med dine egne ord. Kode og teknisk dokumentation forbliver på engelsk.
4. Når cloudadgangen og prisen er afklaret, skal app og database deployes. HTTPS, bookinger, persistens og backup skal verificeres på serveren, og det fungerende link skal ind i dokumentationen.
5. Klargør synopsen på 3–5 normalsider og Git-adgang til eksamen. WISEflow-fristen er **10. december 2026 kl. 12.00**. Den gamle introduktion bruges som supplerende materiale; der skal ikke tilføjes tre databaseimplementeringer eller en migrator-app på det grundlag.
