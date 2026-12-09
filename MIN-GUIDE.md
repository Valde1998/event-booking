# Event Booking i små bidder

Opdateret 9. december 2026. Dette er dine personlige læsenoter, lavet med AI-hjælp. Tag én bid ad gangen og forklar den med dine egne ord.

## Hvad er projektet?

Event Booking er en hjemmeside, hvor man kan oprette en konto, finde arrangementer, booke en plads og afmelde sig. Databaser 2 handler især om, hvordan oplysningerne gemmes korrekt og sikkert.

[Åbn den kørende app](https://event.35.214.235.227.sslip.io). Du kan oprette en konto dér. Login med `emma@example.com` fra README er til den lokale kopi.

Appen og MySQL kører på Google-serveren med de fem tabeller. Udvidelsen er kontrolleret lokalt og på serveren. Se resultater og afgrænsninger i [verification.md](docs/verification.md).

## Sådan bruger du bidderne

Sæt cirka 15–25 minutter af til én bid. Begynd med eksemplet. Se derefter kun det nævnte sted i koden, og afslut med den lille øvelse. Brug mere tid, når det er nødvendigt.

### 1. Hvad gemmer vi?

En tabel kan sammenlignes med et ark med rækker og kolonner. En række beskriver én ting.

- `users`: brugerne.
- `user_profiles`: brugerens valgfrie hjemby og korte beskrivelse.
- `venues`: stederne og deres byer.
- `events`: arrangementerne.
- `bookings`: hvem der har booket hvilket arrangement.

Hvis Emma booker en koncert, forbinder én booking Emma med koncerten. Koncerten peger på ét sted. Læs de fem `CREATE TABLE`-linjer i [schema.sql](database/schema.sql).

Øvelse: tegn fem kasser med tabelnavnene. Find fremmednøglerne, og tegn forbindelserne.

### 2. Hvordan hænger tabellerne sammen?

Et ID er et unikt nummer. Bookingen gemmer brugerens ID og arrangementets ID. Brugerens navn behøver derfor ikke stå i hver booking. Det hjælper med at holde oplysningerne samlet ét sted.

I [schema.sql](database/schema.sql) kræver `FOREIGN KEY`, at de tilknyttede rækker findes. `UNIQUE` forhindrer samme bruger i at booke samme arrangement to gange. `CHECK` sætter grænser for pladstallene.

De tre slags forbindelser er:

- **1:1, valgfri:** en bruger har nul eller én profil. `user_profiles.user_id` er både primærnøgle og fremmednøgle. Derfor kan samme bruger ikke få to profiler. En nyregistreret bruger kan godt mangle en profil.
- **1:N:** ét sted kan bruges af flere arrangementer. Hvert arrangement har ét `venue_id`. Stedets navn og by skal kun gemmes i `venues`.
- **M:N:** Emma kan booke flere arrangementer, og hvert arrangement kan have flere brugere. `bookings` løser det med to 1:N-forbindelser. Denne relation fandtes også i den gamle model.

Øvelse: forklar, hvorfor profilens fælles nøgle giver højst én profil, mens `events.venue_id` må gentages.

### 3. Hvordan finder appen oplysninger?

`SELECT` henter oplysninger. `WHERE` vælger bestemte rækker. `JOIN` forbinder oplysninger fra flere tabeller.

Se forsiden og brugerens bookingliste i [app.js](src/app.js). Følg først byfilteret gennem `events JOIN venues`, derefter brugerens egne bookinger. Brugeren læses med `LEFT JOIN user_profiles`, så login stadig virker uden en profil. På My bookings vises profilen, når den findes.

Øvelse: forklar, hvorfor en liste over bookinger også har brug for oplysninger fra arrangementstabellen.

### 4. Hvad sker der med den sidste plads?

Når en plads bookes, skal to ændringer lykkes: der bliver én ledig plads mindre, og der oprettes en booking. En transaktion samler ændringerne. `commit` afslutter dem; `rollback` fortryder dem ved fejl.

Følg `bookEvent` i [bookings.js](src/bookings.js). `FOR UPDATE` låser arrangementets række, mens bookingen behandles.

Øvelse: forklar, hvad der skal ske, når to personer samtidig prøver at tage den sidste plads.

### 5. Hvordan beskytter vi data?

Tag disse tre ting hver for sig: bcrypt gemmer et hash af adgangskoden; SQL-parametre holder input adskilt fra SQL-koden; appens databasekonto har begrænsede rettigheder.

Se login og SQL-kald i [app.js](src/app.js) og `GRANT` nederst i [schema.sql](database/schema.sql).

Øvelse: forklar forskellen på en brugers login på hjemmesiden og appens adgang til MySQL.

### 6. Hvordan hjælper et indeks?

Et indeks hjælper databasen med at finde relevante rækker. `idx_venues_city` hjælper med at finde steder i en by. `idx_events_venue_date` bruger derefter stedets id og arrangementets starttidspunkt. En query med flere steder kan stadig behøve en særskilt sortering.

Find de to indeks i schemaet og den aktuelle EXPLAIN-kontrol i [verification.md](docs/verification.md). De ældre målinger af `(city, starts_at)` gælder den gamle model og er ikke et måleresultat for de nye JOINs.

Øvelse: forklar, hvordan databasen først kan finde stederne i byen og derefter deres kommende arrangementer.

### 7. Hvorfor MySQL, og hvad er alternativerne?

MySQL er den database, appen faktisk bruger. MongoDB og Neo4j er alternative designs med forespørgselseksempler. De er ikke implementeret i appen.

Læs [database.md](docs/database.md). Sammenlign tabeller, dokumenter og en graf. Læs derefter migrationsplanen: hvordan data kunne flyttes og kontrolleres før et skift.

Øvelse: giv én grund til at beholde MySQL i dette projekt.

### 8. Hvad er forskellen på volume og backup?

Et Docker-volume holder data, når en container erstattes. En separat backup gør det muligt at gendanne data, hvis selve serveren eller dens lager går tabt.

Læs cloudafsnittet i [verification.md](docs/verification.md). Backupkopien fra serveren blev gendannet i en separat database, og alle gemte felter matchede. Det var en prøve, ikke en automatisk backupordning.

Øvelse: forklar, hvorfor et volume på den samme server ikke er nok som backup.

## Hvad afleverer du?

- Projekt: [event-booking på GitHub](https://github.com/Valde1998/event-booking/tree/codex/exam-delivery).
- Hovedfil i WISEflow: `Event-Booking-Synopsis.pdf`, en synopsis på 3–5 normalsider med projekt- og kørelinks.
- Frist: 10. december 2026 kl. 12.00, kontrolleret i WISEflow 3. december.
- Kildekode-ZIP er en valgfri ekstra kopi. Lærer og censor skal have adgang til det private repository.

Efter bidderne læser du synopsen og øver en kort demonstration: find et arrangement, book, vis bookingen og afmeld den igen. Forklar undervejs, hvad databasen gør. Beskriv AI-hjælpen ærligt og ret formuleringer, du ikke kan stå inde for.
