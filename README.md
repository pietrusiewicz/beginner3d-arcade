# Beginner3D Arcade

Katalog autorskich gier HTML/CSS/JavaScript powiązany marką z Beginner3D. Kod źródłowy jest publiczny. Katalog działa także lokalnie; [Zagraj w Goal Atlas](https://pietrusiewicz.github.io/arcade/goal-atlas/).

## Gry
- **Goal Atlas**: [katalog gry](games/goal-atlas/). Następca Virsliga Maze 3D, bazujący na [oryginalnym projekcie](https://github.com/pietrusiewicz/virsliga-maze-3d) w wersji `83ca90200e35304b17ad71dd91f2a483de6741f9`. Grywalne rozgrywki to łotewska 3. līga (West), Virslīga i polska Ekstraklasa.
- **Road Racer**: [katalog gry](games/road-racer/) — wirtualna próba czasu na trasie 1,43 km o geometrii OSM z Giżycka. Sterowanie klawiaturą, myszą i dotykiem; teren i grafika są autorską stylizacją. Zob. [źródła i licencje](games/road-racer/README.md).
- **Kocie osiedle**: [samodzielna gra](games/cat-estate/) — swobodny spacer kotem po stylizowanym fragmencie Węgorzewa 190 × 190 m, bez wyścigu i XP; współdzieli zweryfikowany silnik sceny i postać z poprzednim trybem Road Racer.
- Tech 2048 pozostaje w portfolio. Cloud Simulator pozostaje w swoim osobnym repozytorium.

## Uruchomienie lokalne
```bash
python -m http.server 8000
```
Otwórz http://localhost:8000. Nie publikuj plików `.git`, testów ani dokumentacji technicznej jako części hostowanej gry.

## Pochodzenie
Goal Atlas rozwijaj tutaj; oryginalny projekt Erasmus+ i jego publiczne wydanie zachowują własną historię. Oznaczenia i źródła danych opisano w [dokumentacji gry](games/goal-atlas/README.md).

Projekt nie uruchamia reklam ani kont użytkowników. Przed komercjalizacją sprawdź prawa do nazwy, materiałów i oznaczeń.

### Goal Atlas club catalogue

Goal Atlas uses an offline SQLite catalogue (`games/goal-atlas/catalog/football.sqlite`) for verified club membership data, with reproducible schema and seed SQL. Rebuild the static JSON/JS runtime using `python games/goal-atlas/catalog/build.py`; verify committed data using `python games/goal-atlas/catalog/build.py --check`. The game runs on static hosting: SQLite is a build-time catalogue, not a server-side database. Career progress remains separate browser saves per competition. Fixtures/results and kit colors are illustrative, not official records.
