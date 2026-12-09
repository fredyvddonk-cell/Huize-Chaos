# Outlook agenda-abonnement (109)
Eenmalige installatie door de beheerder van Firebase. GitHub Pages alleen kan geen beveiligde agenda aanbieden. Firebase Cloud Functions vereist doorgaans het Blaze-betaalplan; gebruik kan kosten veroorzaken. Stel budgetmeldingen in (geen harde limiet).

1. Installeer Node.js 22 en Firebase CLI (`npm install -g firebase-tools`).
2. Open een terminal in de uitgepakte HC-map. `firebase login`.
3. `cd functions` en `npm install`, daarna `cd ..`.
4. `firebase deploy --only functions:hcCalendarSetup,functions:hcCalendarFeed --project huize-chaos`.
5. Publiceer de HC-bestanden op GitHub Pages. Open Importeren, exporteren en koppelingen en meld je aan als eigenaar. Maak de link en voeg deze in Outlook toe via Abonneren via internet.

De link bevat een geheim token; deel hem niet. Alleen de hash wordt opgeslagen. Een nieuwe link trekt de vorige in. De feed leest rechtstreeks de online planner, ook wanneer HC gesloten is. Outlook bepaalt de verversing. Verwijder een ingetrokken agenda ook in Outlook. De bestaande Firestore-regels blokkeren directe clienttoegang tot de nieuwe collectie; verruim deze regels niet. De functies zijn niet live geïnstalleerd of getest. De feed bevat uitsluitend eigen toekomstige werkafspraken met tijden; geen notities. Eenmalige import van een .ics-bestand is geen abonnement.
