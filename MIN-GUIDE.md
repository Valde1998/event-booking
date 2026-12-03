# Event Booking i små bidder

Opdateret 4. december 2026. Dette er dine personlige læsenoter, lavet med AI-hjælp. Tag én bid ad gangen og forklar den med dine egne ord.

## Hvad er projektet?

Event Booking er en hjemmeside, hvor man kan oprette en konto, finde arrangementer, booke en plads og afmelde sig. Databaser 2 handler især om, hvordan oplysningerne gemmes korrekt og sikkert.

[Åbn den kørende app](https://event.35.214.235.227.sslip.io). Du kan oprette en konto dér. Login med `emma@example.com` fra README er til den lokale kopi.

Appen og MySQL kører allerede på Google-serveren. Offentligt login, booking, afmelding, bevarede data og gendannelse fra en backup blev kontrolleret 2. december. De daterede resultater står i [verification.md](docs/verification.md). Du skal nu lære at forklare løsningen.

## Sådan bruger du bidderne

Sæt cirka 15–25 minutter af til én bid. Begynd med eksemplet. Se derefter kun det nævnte sted i koden, og afslut med den lille øvelse. Brug mere tid, når det er nødvendigt.

### 1. Hvad gemmer vi?

En tabel kan sammenlignes med et ark med rækker og kolonner. En række beskriver én ting.

- `users`: brugerne.
- `events`: arrangementerne.
- `bookings`: hvem der har booket hvilket arrangement.

Hvis Emma booker en koncert, forbinder én booking Emma med koncerten. Læs de tre `CREATE TABLE`-linjer i [schema.sql](database/schema.sql).

Øvelse: tegn tre kasser med tabelnavnene. Forklar, hvorfor en booking behøver både en bruger og et arrangement.

### 2. Hvordan hænger tabellerne sammen?

Et ID er et unikt nummer. Bookingen gemmer brugerens ID og arrangementets ID. Brugerens navn behøver derfor ikke stå i hver booking. Det hjælper med at holde oplysningerne samlet ét sted.

I [schema.sql](database/schema.sql) kræver `FOREIGN KEY`, at de tilknyttede rækker findes. `UNIQUE` forhindrer samme bruger i at booke samme arrangement to gange. `CHECK` sætter grænser for pladstallene.

Øvelse: forklar, hvad der ville være besværligt ved at kopiere brugerens navn ind i alle bookinger.

### 3. Hvordan finder appen oplysninger?

`SELECT` henter oplysninger. `WHERE` vælger bestemte rækker. `JOIN` forbinder oplysninger fra flere tabeller.

Se forsiden og brugerens bookingliste i [app.js](src/app.js). Følg først byfilteret, derefter brugerens egne bookinger.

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

Et indeks hjælper databasen med at finde relevante rækker. Vores indeks bruger by og tidspunkt. Det passer til søgning efter kommende arrangementer i en by.

Find `idx_events_city_date` i schemaet og den lokale EXPLAIN-måling i [verification.md](docs/verification.md).

Øvelse: forklar forskellen på at gennemgå 20.000 rækker og at læse 200 relevante rækker. Tallene er fra den konkrete lokale prøve.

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
