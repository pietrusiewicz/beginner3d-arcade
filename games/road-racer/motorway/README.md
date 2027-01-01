# Road Racer · laboratoryjny tryb 2D
Serwuj z localhost lub HTTPS. W menedżerze regionów wybierz Korytarz S/A i Diagnostyka 2D, pobierz wycinek, wybierz start. Gaz i hamulec działają przy przytrzymaniu. Strzałki w bok zmieniają odnogę do 600 m przed węzłem. Po instalacji wracaj offline bezpośrednio pod motorway/index.html. Aplikacja używa własnego zakresu service workera i osobnej pamięci. Usuń kasuje bieżący wycinek.

Dane © OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright . Bazy JSON udostępniane na tej samej licencji. Geofabrik, https://download.geofabrik.de/europe/poland/ . Python z osmium 4.4.0, uruchom w tym katalogu z RR_MAPS ustawionym na repozytorium map:
~~~
python3 build.py warminsko-mazurskie-261231.osm.pbf 19.54 53.99 19.73 54.10 >"$RR_MAPS/packs/osm-20261231-v2/motor-east/roads.json"
python3 build.py warminsko-mazurskie-261231.osm.pbf 20.25 53.56 20.43 53.68 >"$RR_MAPS/packs/osm-20261231-v2/motor-south/roads.json"
python3 build.py pomorskie-261231.osm.pbf 18.52 54.10 18.70 54.25 >"$RR_MAPS/packs/osm-20261231-v2/motor-coast/roads.json"
CHROME_EXECUTABLE=/path/to/chromium node ../tests/motorway.cjs
~~~
Test wymaga playwright-core. Odległości mierzone w lokalnym przybliżeniu płaskim. Nie używać do nawigacji. Brak DEM, fizyki 3D, obsługi pasów, barier na węzłach oraz pełnych ograniczeń warunkowych. Dla złożonych relacji via-way wyłączamy odcinek źródłowy. Graf mieści się w RAM, okna 500 m dotyczą renderowania. Dystanse domyślnych przejazdów obejmują także kontynuacje innymi drogami.
