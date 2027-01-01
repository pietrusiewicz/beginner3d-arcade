# Free Drive 3D • wycinki kierunkowe

Otwórz games/road-racer/index.html na localhost lub HTTPS. W Ustawieniach otwórz pobrane mapy, ustaw Typ mapy na Korytarz S/A, wybierz wycinek, następnie Pobierz → Wybierz start → Jedź 3D. Po zakończeniu pobierania można odłączyć sieć. Usuń usuwa wybrany wycinek 3D. Menu diagnostyki 2D ma niezależny magazyn.

W/S sterują gazem i hamulcem, A/D zmieniają pozycję w poprzek jezdni. Domyślnie skręt zmienia kurs samochodu. Na końcu odcinka wybierana jest dozwolona odnoga najbliższa kierunkowi jazdy z uwzględnieniem pozycji bocznej. Opcjonalna Asysta toru jazdy prowadzi po jezdni. Tylko z asystą U lub ↔ przełącza odnogę w zasięgu 600 m. Nie ma cofania ani zawracania w tym wariancie. Przy końcu danych auto staje. Dotyk korzysta z istniejących pedałów i strzałek.

Wycinki i sposób ich budowy opisuje motorway/README.md. Po zmianie plików zaktualizuj ich rozmiar i SHA-256 w catalog.json repozytorium map, skopiuj katalog do offline-regions.json oraz uruchom node tests/build-offline-shell.cjs z katalogu repozytorium. Katalog wskazuje wycinki, graf i fizyka nie rozpoznają numerów dróg. OSM © OpenStreetMap contributors, ODbL, Geofabrik 31.12.2026.

Jedna sprawdzona paczka w pamięci, do 24000 łuków, jeden aktywny zestaw geometrii dróg z pól 3 × 3 po 500 m. Geometria poprzedniego okna jest zwalniana przy przekroczeniu granicy pola. To nie jest strumieniowanie między regionami. Płaski grunt, schematyczna wysokość 6,5 m na poziom, modelowane dojazdy. Brak DEM, pomiarów prześwitu i obsługi wszystkich ograniczeń warunkowych, barier i pasów. Proste tunele są modelowane bez wycinania terenu. Dla złożonych via-way importer konserwatywnie wyłącza drogę źródłową. Wycinki nie służą do nawigacji.

## Testy

Ustaw RR_MAPS na bezwzględną ścieżkę do repozytorium map. Opcjonalne RR_PUBLIC pozwala testować kopię publiczną. Z games/road-racer uruchom node tests/manual-3d.cjs, node tests/rectangles.cjs, node tests/directed-topology.cjs, node tests/directed-storage.cjs, node tests/directed.cjs i node tests/free-drive.cjs. Przeglądarka wymaga playwright-core oraz CHROME_EXECUTABLE wskazującego Chromium. Testy przeglądarkowe zapisują PNG w katalogu wywołania. W logach false to desktop 1280 × 800, true to emulacja dotykowa 390 × 844. Test ręczny sprawdza wejścia klawiatury i dotyku, potem symuluje kierowcę przez klawisze w silniku. Długie jazdy z asystą wykonują kroki fizyki 10 ms w przyspieszeniu z aktualizacją sceny na granicach, jedna granica na S7 jest pokonywana dodatkowo w zwykłej pętli animacji. Dystans liczony po osi drogi do zmiany ref lub końca sieci. Licznik windows zawiera pierwsze okno. Geometries to licznik WebGL, nie pomiar RAM.

## Wersja z oznakowaniem

Wybierz Odśwież przy starszym korytarzu, by pobrać metadane pasów i celów. Dotychczasowe paczki działają z ograniczonym oznakowaniem. Położenie tablic i barier jest umowne. Tekst pochodzi z OSM destination i destination:ref na łącznicach. Strzałki wynikają z obsługiwanych wartości turn:lanes. Brak danych nie daje potwierdzenia rzeczywistej liczby pasów. Szerokość jest modelowana również tam, gdzie brakuje tagu lanes. Korony drzew ilustrują przebieg granic lasów i szpalerów OSM. Nie odwzorowują pojedynczych drzew.

Poziomy pozostają schematyczne. Płaski grunt z lokalnymi zagłębieniami dla ujemnej warstwy, łagodzone dojazdy i interpolacja wysokości między węzłami nie są DEM. Wymiary wiaduktów nie stanowią pomiaru. Krawędzie jezdni ograniczają tor auta. Bariery nie mają niezależnej fizyki. Nie ma gwarancji zgodności każdego zwężenia i rozjazdu z aktualnym oznakowaniem drogowym.

Dodatkowe testy: node tests/manual-exits.cjs sprawdza zjazdy S51 i A1. node tests/compare-drive.cjs zapisuje trzy kadry przy tych samych krokach jazdy w katalogu RR_CAPTURE. Uruchom osobno z parami RR_PUBLIC i RR_MAPS dla starej oraz nowej wersji. Testy wejść obejmują Chromium i emulację dotyku. Przejazdy powtarzalne sterują przez stan klawiszy gry.
