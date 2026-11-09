# Min guide til Event Booking

Den lokale løsning er færdig og testet. Hele opgaven er endnu ikke afleveringsklar: appen og databasen skal også køre i cloud, og det gældende opgaveomfang skal bekræftes hos underviseren.

Projektet er en lille hjemmeside, hvor en bruger kan oprette en konto, logge ind, finde arrangementer efter by, booke én plads og afmelde sig. Det vigtigste i faget er at kunne forklare, hvordan databasen gemmer data korrekt og sikkert.

**De vigtigste ting at forstå**

1. **Tre tabeller hænger sammen.** `users` gemmer brugerne, `events` gemmer arrangementerne, og `bookings` forbinder en bruger med et arrangement. En bruger kan booke flere arrangementer, og et arrangement kan have flere deltagere. Fremmednøgler kræver, at brugeren og arrangementet findes. En unik kombination af bruger og arrangement forhindrer dobbeltbooking.
2. **En transaktion samler ændringer.** Når du booker, skal der både trækkes en ledig plads fra og oprettes en booking. Begge dele skal lykkes. Ved en fejl rulles begge ændringer tilbage. En lås på arrangementet sørger for, at to personer ikke får den samme sidste plads.
3. **Et index hjælper søgningen.** Indekset på by og tidspunkt hjælper MySQL med at finde relevante arrangementer. I målingen med 20.000 midlertidige rækker blev antallet af læste rækker reduceret til 200. Det er en lokal måling, ikke en garanti for en bestemt hastighed.
4. **Sikkerheden har flere dele.** Adgangskoder gemmes som bcrypt-hashes. Brugerinput sendes som parametre til SQL. Backend kontrollerer, at du kun afmelder dine egne bookinger. Databasens administratorkonto har flere rettigheder end appens konto; de er noget andet end brugernes login på hjemmesiden.
5. **Docker starter systemet samlet.** Compose starter appen og MySQL i hver sin container. Data ligger i et volume, så de bevares, når containerne erstattes. MongoDB og Neo4j er beskrevet som alternative designs med queries og en migrationsplan; de er ikke implementeret i appen.

Læs først [tabellerne](database/schema.sql), derefter [booking-transaktionen](src/bookings.js) og til sidst [webappens routes](src/app.js). De otte testscenarier og deres resultater står i [verification.md](docs/verification.md).

[Kravoversigten](docs/requirements.md) viser, hvor hvert krav er løst, og hvad der stadig mangler. Før en præsentation skal du tjekke, at der er kommende arrangementer: deres datoer sættes 7–45 dage efter første indlæsning. En ny seed-kørsel flytter ikke datoerne og sletter ikke eksisterende data. Brug et separat demomiljø med nye eksempeldata, hvis de gamle arrangementer er udløbet.

**Hvorfor skal projektet i cloud?**

Den nyere opgavebeskrivelse kræver både et lokalt udviklingsmiljø og et cloudmiljø med hele systemet. `localhost` er på din egen computer. Cloud betyder her, at appen og databasen kører på en server hos en udbyder, så hjemmesiden kan åbnes via et link, også når din computer er slukket. Databasen skal stadig være privat; besøgende bruger den gennem appen.

Du skal derfor have adgang til en cloudkonto eller en server fra skolen. En konto giver adgang til at oprette serveren; kontoen alene lægger ikke projektet online. Vi har forberedt en løsning med én Linux-server, Docker Compose og HTTPS.

Hvis skolen ikke stiller en server til rådighed, kan du undersøge [Azure for Students](https://azure.microsoft.com/en-us/free/students). Microsoft tilbyder berettigede studerende 100 USD i kredit i 12 måneder uden kreditkort ved oprettelse. Studiestatus skal verificeres med skolens mail. Din berettigelse er ikke kontrolleret. Serverforbrug kan bruge kreditten, så pris og forbrug skal gennemgås før opstart. [Microsofts betingelser og adgangskrav](https://learn.microsoft.com/azure/education-hub/about-azure-for-students).

**Det gør du nu**

1. Start appen efter [README](README.md). Prøv login, filtrering, booking og afmelding. Demo-login er `emma@example.com` / `DemoBooking2026!`.
2. Øv dig i at forklare de fem punkter ovenfor med dine egne ord.
3. Få Steffen til at bekræfte, at den nyere DOCX gælder: én implementeret database og to alternative designs. Den ældre introduktion beskriver et større projekt. Få også bekræftet deadline og afleveringsformat.
4. Hvis skolen ikke giver cloudadgang, så opret en Azure for Students-konto, hvis du er berettiget. Opret kun kontoen i første omgang; vælg server og pris bagefter.
5. Når kontoen er klar, skal app og database deployes, HTTPS og bookinger testes, og det fungerende link gemmes. Først derefter er cloudkravet opfyldt.
