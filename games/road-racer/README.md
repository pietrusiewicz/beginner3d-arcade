# Road Racer • Mazury

Otwórz index.html w przeglądarce z WebGL. Gra działa z pliku i na statycznym serwerze bez kompilacji, CDN i usług sieciowych. Zachowaj układ games/road-racer/ i współdzielony plik assets/arcade-xp.js w katalogu repozytorium dla obsługi XP. Zachowaj atrybucję oraz plik licencji biblioteki.

Enter lub Start rozpoczyna próbę. W/S to gaz i hamulec, A/D sterują. Działają też strzałki i przyciski dotykowe. Esc lub przycisk pauzy pozwala wznowić albo ponowić próbę. Odliczanie 3–2–1 blokuje ruch i stoper. Czas biegnie od sygnału START, także na postoju. Pauza zatrzymuje odliczanie, a wznowienie kontynuuje próbę. Rekord jest osobny dla każdej trasy i lokalny, zależny od dostępności localStorage. Dotychczasowy rekord Giżycka pozostaje pod kluczem rr-01. To wirtualna próba na zamkniętym torze. Gra nie służy do nawigacji ani porównywania czasów na drodze publicznej.

## Garaż, trasy i ustawienia

Po otwarciu gry garaż pojawia się bez inicjalizowania WebGL. Wybierz trasę z listy albo mapy, lub wybierz obszar w Free Drive. Dopiero wtedy wczytujemy dane i budujemy scenę 3D. Po wczytaniu garaż pokazuje podgląd świata z bieżącej kamery, trasę, dystans, lokalny rekord i stan auta. Na pauzie można wznowić jazdę lub wystartować od nowa. Po mecie można powtórzyć odcinek. Zakładka Trasy zawiera wybór odcinka i lokalną mapę OSM. Ustawienia zapisują wybraną metodę sterowania w rr-controls. Klawiatura jest zawsze dostępna, a na małych ekranach i urządzeniach dotykowych pozostają przyciski ekranowe. Widok dotykowy można też włączyć na komputerze.

## Bariera i stan pojazdu

Po obu stronach toru znajdują się ciągłe bariery. Ich wewnętrzna krawędź leży 5,40 m od osi. Symulacja uwzględnia połowę szerokości auta 1,08 m i zatrzymuje ruch poprzeczny przy przesunięciu 4,32 m. Kontakt powoduje utratę prędkości i punktów stanu, jeśli prędkość przekracza 10 m/s, a jej składowa boczna 2,5 m/s. Siła uderzenia zależy od obu wartości. Kolejne uderzenie z tej samej strony jest możliwe po odsunięciu się o ponad 35 cm. Jazda wzdłuż bariery nie nalicza kolejnych strat. Poniżej 90% stanu siła napędowa maleje liniowo, maksymalnie o 40%. Pauza zachowuje uszkodzenia. Każda nowa próba zaczyna się ze stanem 100%.

To uproszczona kolizja boczna. Drzewa, zabudowa, wzgórza i pozostałe dekoracje poza torem nie mają własnych brył kolizji. Poza DK63 oś jazdy jest płaska. Warstwy asfaltu, śladów kół, kruszywa, ziemi i murawy powstają proceduralnie. Bariera jest generowana z tej samej osi OSM co droga.

Test lokalny `node tests/garage-damage.cjs screenshots` obejmuje nawigację, ustawienia, dostęp do mapy, siłę uderzenia, kontakt ciągły, powtórne uderzenie, porównanie przyspieszeń, pauzę, ponowienie próby i małe ekrany. Katalog na zrzuty jest opcjonalny. Test korzysta z Chrome i playwright-core tak jak smoke.cjs.

## Trasa i dane

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Wyciąg w route.js udostępniony na [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Jedno zapytanie do [API OSM](https://api.openstreetmap.org/api/0.6/map.json?bbox=21.742,54.023,21.762,54.033), bez kafelków. Ul. Stanisława Moniuszki w Giżycku, kierunek na południe, ok. 1431 m. Kolejne drogi to [721314092 v8](https://www.openstreetmap.org/way/721314092/history/8), [834604452 v6](https://www.openstreetmap.org/way/834604452/history/6) i [177595067 v21](https://www.openstreetmap.org/way/177595067/history/21).

W menu głównym lub po ukończeniu próby wybierz trasę. Wybór przeładowuje stronę z identyfikatorem trasy w adresie, buduje nową scenę 3D i minimapę oraz wczytuje właściwy rekord. Na pauzie wybór innej trasy wymaga potwierdzenia zakończenia rozpoczętej próby; anulowanie zachowuje bieżący przejazd.

Dwie dodatkowe trasy to rzeczywiste odcinki dróg:
- Gołdap — ul. Wojska Polskiego (DW 650), [way 47187675, v22](https://www.openstreetmap.org/way/47187675/history/22), kierunek południowy zachód; odwrócona kolejność węzłów z [API OSM](https://api.openstreetmap.org/api/0.6/map.json?bbox=22.294,54.294,22.313,54.314).
- Olecko — ul. Ełcka, [way 228135162 v3](https://www.openstreetmap.org/way/228135162/history/3) i [228135163 v2](https://www.openstreetmap.org/way/228135163/history/2), połączone węzłem 2367698868, kierunek południowy zachód; [API OSM](https://api.openstreetmap.org/api/0.6/map.json?bbox=22.48,54.025,22.5,54.043).

Przebieg osi drogi pochodzi z OSM, zaś jeziora, zieleń i zabudowa są stylizacją lokalnego krajobrazu, nie odwzorowaniem rzeczywistych obiektów na tych odcinkach. Brak zapytań do OSM podczas gry.

route.js przechowuje źródło, drogi [id, wersja, znacznik czasu edycji, liczba węzłów] i punkty [id, wersja, długość, szerokość geograficzna]. Łączniki są zapisane raz. Aby odświeżyć wyciąg, zapisz odpowiedź podanego API jako map.json i uruchom `node import.cjs map.json gizycko` albo podaj goldap/olecko w tym folderze. Importer aktualizuje tylko wybraną trasę. Ten sam JSON daje identyczny wynik. Importer wymaga ciągłości węzłów. Po zmianie OSM zweryfikuj przebieg i wersje, zmień klucz rekordu przy zmianie trasy.

## Budowa

- world.js przelicza oś drogi na lokalne metry, wygładza przez węzły krzywą Catmulla–Roma i próbkuje pasy co metr. Na trzech krótkich trasach szeroki teren korzysta ze wspólnej linii brzegu i stałych granic świata, aby nie zawijać powierzchni na łukach. Przed startem i za metą są wizualne przedłużenia. Szerokość i malowanie są stylizowane. Tekstury Canvas i instancje brył korzystają ze stałego ziarna.
- game.js buduje samochód i prowadzi symulację w układzie osi trasy: tylko przy włączonej asyście neutralny skręt utrzymuje wybrany pas również na łukach, a kamera zachowuje stałe przesunięcie względem drogi. Na zewnętrznej krawędzi pobocza działa bariera ochronna. Sam wjazd na szuter nie ogranicza osiągów. Stoper liczy czas symulacji, przy bardzo niskiej wydajności krok na klatkę jest ograniczony do 120 ms.
- Jedyna biblioteka gry to Three.js 0.160.1, skopiowana z pakietu npm three/build/three.min.js, MIT w [vendor/three-LICENSE.txt](vendor/three-LICENSE.txt). Model, tekstury i pozostałe elementy graficzne powstały w kodzie gry. Brak zewnętrznych modeli i muzyki. Dla autorskiego kodu i grafiki nie nadano odrębnej licencji.
- Test lokalny wymaga Node 24, Chrome i `npm install --no-save --package-lock=false playwright-core@1.51.1`. Uruchom `node tests/smoke.cjs` albo podaj dodatkowo istniejący katalog na zrzuty. Test obejmuje klawiaturę, pauzę, hamulec, przejazd ze sterowaniem skryptowym, rekord i emulację dotyku.

## Sterowanie myszą

W zakładce Ustawienia wybierz **Mysz**, potem Start lub Wznów. Przesuwaj kursor poziomo nad drogą. Pierwsza próbka po wejściu ustawia punkt odniesienia. Martwa strefa wynosi 8% zakresu skrętu. Po 160 ms bez ruchu poziomego kierownica płynnie wraca do środka. Najlepiej zacząć blisko środka okna i wykonywać krótkie ruchy.

Przytrzymaj lewy przycisk myszy lub W, żeby przyspieszać, a prawy lub S, żeby hamować. Działają też strzałki. Wyjazd kursorem poza płótno zwalnia przyciski myszy. Esc pauzuje. Gra nie blokuje kursora i nie nasłuchuje kółka myszy. Menu kontekstowe jest wyłączone tylko na płótnie podczas jazdy myszą.

Test w Chrome uruchom poleceniem `node tests/mouse.cjs` z opcjonalnym katalogiem zrzutów. Test używa zdarzeń myszy Playwright, obejmuje oba kierunki skrętu, centrowanie, ponowne wejście, oba przyciski, W/S, pauzę i powrót do klawiatury. Pełny przejazd bez skręcania sprawdza niedryfowanie przez całą trasę, również po wybraniu pasa obok osi. Sprawdzane są położenie auta, kamery i znacznika mapy na łukach oraz zmiany biegów i obrotów.

## Nawigacja i skrzynia biegów

Minimapa pokazuje 440 m wokół samochodu. Kursor pozostaje na środku, a kierunek osi drogi jest u góry. N wskazuje północ. Jasna linia pokazuje dalszą trasę, zgaszona zieleń przebyty odcinek. Start i meta poruszają się razem z drogą. Widok jest ilustracją do gry.

Pięciobiegowy automat wyznacza siłę napędową z przełożenia, obrotów i obciążenia. Zmiana w górę zajmuje 210 ms, a redukcja 150 ms z krótkim podbiciem obrotów. Podczas zmiany moment wraca stopniowo. Gaz i hamulec mają osobne czasy narastania i zwalniania. Po odjęciu gazu działają opory ruchu i hamowanie silnikiem. Sterowanie klawiaturą, myszą i dotykiem korzysta ze wspólnego wygładzania. Przy dużej prędkości maksymalny kąt skrętu maleje. Z asystą neutralny układ utrzymuje wybrany pas. Kamera zwiększa dystans wraz z prędkością.


## Dźwięk silnika

Autorska synteza Web Audio; brak nagrań, muzyki i zewnętrznych usług. Silnik czterosuwowy czterocylindrowy: częstotliwość impulsów wydechu to RPM × 2/60 Hz, z harmonicznymi i filtrowanym szumem dolotu. Drugi oscylator modeluje nierówności cyklu czterech cylindrów. Rozstrojone delikatnie obroty jałowe, filtrowany szum wydechu i krótkie podbicie przy redukcji zależą od stanu napędu. Obciążenie reguluje głośność i barwę. Pauza, meta i wyjście z karty wyciszają silnik. Dźwięk jest odblokowywany przez Start/Wznów. Menu zawiera osobną regulację głośności i wyciszenie, zapamiętywane lokalnie; ikona w HUD pozwala wyciszyć w czasie jazdy. Brak obsługi Web Audio nie blokuje gry.

Testy: `node tests/routes-audio.cjs screenshots` sprawdza trzy trasy, oddzielne rekordy, działanie offline, realny sygnał audio, wyciszenie/pauzę, głośność, tryb bez Web Audio i widok mobilny. Aby użyć własnego Chromium, podaj CHROME_EXECUTABLE=/ścieżka/do/chromium.


Dodatkowy test lokalny `node tests/driving.cjs screenshots` prowadzi auto klawiszem W do mety w pętli animacji Chrome, bez wywoływania kroków symulacji z testu. Mierzy sygnał za kompresorem przez AnalyserNode na postoju, przy przyspieszaniu, po odjęciu gazu i po hamowaniu. Sprawdza pięć biegów, przerwę w napędzie, położenie na pasie i zapis rekordu. Katalog zrzutów jest opcjonalny i powinien wcześniej istnieć.

## Arcade XP

Wspólny pasek Arcade jest widoczny w menu, na pauzie i po mecie, nie podczas jazdy. Wynik XP jest obliczany z zapisanych rekordów, bez osobnego licznika prób ani modyfikacji zapisów Goal Atlas. Na trzech krótkich odcinkach pierwsze zapisane ukończenie trasy daje 5 XP, osiągnięcie ustalonego celu kolejne 5 XP (Giżycko ≤50 s, Gołdap ≤42 s, Olecko ≤28 s); maksymalnie 30 XP z Road Racer. Wcześniejszy poprawny rekord również się liczy. Nie ma możliwości wielokrotnego naliczania nagrody za tę samą trasę przez ponawianie próby lub odświeżanie. Brak lub usunięcie lokalnych zapisów oznacza brak naliczonego XP.


## Mapa wyboru trasy

Przycisk „Otwórz mapę” w zakładce Trasy otwiera okno wyboru. Zakładka „Gotowe trasy” pokazuje punkty startowe czterech tras w rzeczywistym położeniu geograficznym (północ u góry). To schemat z węzłów OSM zapisanych w route.js i north.js, bez podkładu mapowego ani wprowadzonych zmyślonych dróg. Po kliknięciu punktu wyświetla się rzeczywisty przebieg odcinka z węzłów OSM, długość tej samej krzywej co w świecie gry i zapisany lokalnie rekord. Dopiero „Wybierz trasę” przełącza świat; na pauzie obowiązuje to samo potwierdzenie przerwania próby co w rozwijanej liście. Klawisze Tab, Enter i Escape działają w oknie; lista rozwijana pozostaje dostępna również wtedy, gdy przeglądarka nie obsługuje okien dialogowych. Brak zapytań sieciowych.

Test: `node tests/route-picker.cjs screenshots`. Test `node tests/lazy-start.cjs screenshots` sprawdza pierwsze wejście bez ciężkich zasobów, osobne ładowanie mapy, Free Drive, obsługę błędu i start z pliku offline. Po każdej zmianie źródłowych danych tras lub kontekstu wykonaj `node split-context.cjs` i zapisz wygenerowane wyciągi regionalne oraz route-catalog.js. CI sprawdza ich aktualność.


## Własny odcinek z mapy OSM w Gołdapi i Węgorzewie

Przełącznik obszaru oferuje też wycinek Węgorzewa 1,4 × 1,8 km. Dane z 30.12.2026, © OpenStreetMap contributors, ODbL 1.0. Pobierz https://api.openstreetmap.org/api/0.6/map.json?bbox=21.743,54.195,21.765,54.211 i uruchom `node import-road-graph.cjs map.json wegorzewo`. Plik weg-graph.js zawiera 354 węzły i 366 segmentów. Parametr area=wegorzewo rozróżnia własne trasy. Poprzednie URL Gołdapi działają bez tego parametru.

W początkowym garażu otwiera się przegląd gotowych tras. Wybierz zakładkę „Własna trasa” i obszar (Gołdap lub Węgorzewo), aby pobrać lokalną sieć dróg. Obszary pozostają ograniczone do opisanych wycinków. Kliknij najpierw punkt startu, potem metę na drodze lub wybierz węzły z listy klawiaturą. Algorytm Dijkstry liczy najkrótszy dopuszczalny ciąg odcinków OSM. Zielone węzły wskazują możliwe mety; kolorowa linia nie jest podkładem mapowym i pochodzi wyłącznie z grafu OSM. Po „Jedź tą trasą” gra wczytuje własny przebieg, buduje tor i minimapę, a rekord zapisuje oddzielnie dla kierunkowej pary start/meta oraz wersji grafu. Własne trasy nie naliczają XP. Nie ma połączenia z zewnętrznym serwisem w trakcie gry.

Dane: [źródłowy wycinek OSM](https://api.openstreetmap.org/api/0.6/map.json?bbox=22.280,54.287,22.300,54.303), 341 węzłów, 49 ways, 351 odcinków. [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Każdy zachowany węzeł i way ma ID, wersję, współrzędne lub odcinki; ways zachowują datę edycji, nazwę oraz kierunek. Wyciąg można odtworzyć z odpowiedzi API przez `node import-road-graph.cjs map.json`, bez danych osobowych edytorów ani pozostałych elementów mapy. Przy aktualizacji geometrii należy zwiększyć numer wersji grafu (i wersję cache w HTML), by nie mieszać rekordów.

Pilotaż ogranicza trasy do 350–2400 m; przypięcie kliknięcia do węzła najwyżej 100 m. Wyłączone są drogi piesze, wąskie/nieutwardzone typy wg oznaczeń, prywatne lub niedostępne odcinki i zbyt ciasne zakręty. Uwzględniane są kierunki jednostronne, nie są modelowane wszystkie relacje zakazów skrętu. To zamknięta próba wirtualna, nie nawigacja ani potwierdzenie legalnego przejazdu drogą publiczną. Oś własnego toru wykorzystuje rzeczywiste węzły, a renderer wygładza geometrię na stylizowanym płaskim terenie (bez przypisywania przypadkowego jeziora do dowolnej drogi). Obszary poza wycinkiem nie są dostępne. Zakładka gotowych tras pozostaje niezależna.

Test: `node tests/custom-routes.cjs screenshots` (routing, kierunki jednokierunkowe, kliknięcia start/meta, pełne przejazdy po czterech trasach w tym dwóch wielodrogowych, rekordy, pause/confirm, mobile i bezpośredni adres).

## Węgorzewo do Giżycka

Wejdź w **Trasy** i wybierz **Węgorzewo · Do Giżycka · DK63**, również przez Otwórz mapę i Gotowe trasy. Adres z parametrem `?route=wegorzewo` działa offline. Odcinek ma 22 495 m w lokalnej projekcji gry. Start na ul. Łuczańskiej (węzeł [1954759841](https://www.openstreetmap.org/node/1954759841)), przejazd drogą 63 i przez rondo Solidarności, meta na Alei 1 Maja (węzeł [2615694481](https://www.openstreetmap.org/node/2615694481)). Osobny rekord rr-dk63-v1, bez dodatkowych XP. Trzy dotychczasowe progi XP oraz klucze własnych tras Gołdapi pozostają takie same.

### Źródło i odtworzenie

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), wyciąg north.js na [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Dane pobrane 30 grudnia 2026 przez [Overpass API](https://overpass-api.de/api/interpreter), znacznik bazy 2026-12-30T08:06:05Z. W zapytaniu są tylko odcinki z ref 63 w ograniczonym obszarze oraz ulice wjazdowe w Giżycku. Test is_in potwierdził obszary miejskie Węgorzewa 3602946559 oraz Giżycka 3602979009. Oznaczenia i zagospodarowanie pobocza są wyłącznie ilustracją gry. To nie jest narzędzie do nawigacji.

W pliku import-north.cjs stała query zawiera pełne zapytanie. Wyślij je jako pole data do Overpass API, zapisz odpowiedź JSON i uruchom `node import-north.cjs overpass.json`. Ten sam plik wejściowy daje identyczny wynik. Importer składa przejazd według wspólnych identyfikatorów węzłów i kierunków OSM. Nie łączy luk linią prostą. Sprawdza oba końce, obszary administracyjne, brak powtórzonych węzłów oraz zgodność współrzędnych na łączeniach. Ponowne pobranie może dać inną wersję bazy.

Pełna lista 44 dróg w kolejności przejazdu znajduje się w north.js w ways. Każdy wpis to [ID, wersja, data edycji, liczba węzłów, kierunek 1 lub -1, nazwa, jednokierunkowość lub rondo]. Tablica points zawiera 479 wpisów [ID węzła, null, długość, szerokość]. Pole wersji węzła pozostaje puste, bo zapytanie pobiera metadane dróg. Sąsiednie odcinki dzielą jeden punkt. Gra korzysta z lokalnej kopii. Po zmianie geometrii należy ponownie sprawdzić przebieg i zmienić wersję klucza rekordu.

### Widoczność, znaki i rozbite auto

- world.js dzieli instancje otoczenia na grupy co 256 m. Odrzuca odległe grupy, skraca zasięg detali i ogranicza indeksy pasów nawierzchni do okna wokół samochodu. Przy generowaniu drzewa i zabudowa korzystają z indeksu przestrzennego o komórkach 64 m. Dane powstają raz w pamięci, bez doczytywania przez sieć. Długa trasa korzysta z 60 000 podziałów tabeli długości łuku i próbek nawierzchni co metr.
- signs.js mierzy zmianę kierunku osi w oknach 50 m co 5 m. Znaki umieszcza 75 m przed silnymi łukami lub 40 m przed nimi, gdy podejście skręca przeciwnie. Sąsiednie słabsze ostrzeżenia są pomijane. Symbole zakrętów, tablice i słupki są autorskie. Nie odwzorowują przepisów ani faktycznego oznakowania.
- Utrata punktów stanu w istniejącej fizyce kontaktu wygina zderzak i przesuwa klosz po stronie uderzenia. Rysy i pęknięcia narastają z uszkodzeniami. Pauza zachowuje obie strony. Nowa próba odtwarza początkowe wierzchołki. Dekoracje poza barierami nadal nie mają kolizji.

### Dodatkowe testy lokalne

`node tests/north.cjs screenshots` sprawdza wybór na mapie, kierunki znaków, niezależne strony uszkodzeń, reset i pauzę, pełny przejazd krokowy, odczyt rekordu, pozycję na mapie, kamerę przy rondzie i uderzenie wywołane klawiszami. Kadry porównawcze ustawiają auto w tym samym miejscu po fizycznym kontakcie z barierą. `node tests/endurance.cjs screenshots` prowadzi samochód klawiszem W przez całość w zwykłej pętli animacji, bez przeskakiwania kroków. Wymaga ponad ośmiu minut. W obu testach katalog jest opcjonalny i powinien istnieć. Oba testy wykorzystują Chrome i playwright-core, jak pozostałe zestawy.

### Tablice miejscowości i teren Mazur

Wzorem są [E-17a i E-18a, pkt 6.3.8 i 6.3.9](https://www.gov.pl/attachment/9a372081-6a9b-4843-9a39-8b38da07436d#page=292). Zielona tablica oznacza wjazd, czerwona kreska wyjazd. D-42 i D-43 dotyczą obszaru zabudowanego i gra ich nie symuluje. Nie zmieniamy limitu prędkości. Grafikę rysuje lokalnie Canvas. Wysokość i słupki są powiększone dla czytelności w TPP. Odległości mierzymy po osi gry. Wszystkie pozycje są ilustracyjne. Nawet city_limit nie identyfikuje typu fizycznej tablicy ani jej strony.

| Miejscowość | Metry od startu DK63 | Podstawa OSM |
| --- | --- | --- |
| Węgorzewo | wyjazd 1775 | węzeł city_limit 2981324091 na drodze, znak dotyczy nazwy miasta |
| Kolonia Rybacka | 2420 do 3595 | granica relacji 3208499 |
| Ogonki | 3595 do 5211 | granica relacji 3208500, wspólny stelaż na styku miejscowości |
| Pozezdrze | 9115 do 10451 | przecięcie zabudowy 327496516 zawierającej wieś 3009667266 |
| Spytkowo | 17674 do 17957 | zabudowa 327679320, wieś 31519115 |
| Gajewo | 21782 do 21992 | zabudowa 1064296525, wieś 2842013630 |
| Giżycko | wjazd 22112 | granica relacji 2979009 |

Zasięg residential jest wskazówką ilustracyjną, nie ustala formalnej granicy. Pominęliśmy miejsca, dla których mamy jedynie punkt obok osi lub rozproszone adresy, np. Kolonię Pozezdrze. Na krótkich odcinkach Giżycka i Olecka brak przecięcia granic relacji 2979009 i 2983133. Dla Gołdapi i tras własnych sprawdzamy przecięcia osi co metr z obrysem 2970193 w obu kierunkach. Na trasie Wojska Polskiego jest jeden wyjazd. Gra nie dodaje domyślnej tablicy przy starcie.

Dane pochodzą z [Overpass API](https://overpass-api.de/api/interpreter), © OpenStreetMap contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Każdy z plików localities.overpassql i cover.overpassql wyślij w polu data zapytania POST, zachowaj wyniki jako localities.json i cover.json. Uruchom `node import-scenery.cjs localities.json cover.json` w katalogu gry. Stan bazy z 30 grudnia 2026, odpowiednio 13:31:30 i 13:32:30 UTC. Po ponownym pobraniu sprawdź wersje, zmiany wielokątów i tabelę przejazdu. scenery.js zawiera wyciąg offline, źródła i metry. Zasięg zapytania o pokrycie terenu dotyczy DK63.

Co 20 m na obu stronach DK63 importer próbuje punkty oddalone o 18, 42 i 85 m od osi. Typ krajobrazu wybiera według przecięcia z wielokątami OSM, preferując wodę i mokradła. Pole land przechowuje stronę, początek, koniec, rodzaj i identyfikator. Przykładowo 74492 to relacja Święcajt. Pasy wody i upraw, drzewa, wzniesienia, łąki w lukach i zabudowa są stylizowane. Wyjątki dla DK63 opisano poniżej. Wzory wody i pól są generowane lokalnie. Bieżące sterowanie, kolizje i geometria trasy pozostają niezależne od dekoracji.

Minimapa przemieszcza i obraca lokalny fragment SVG pod kursorem. Próbki co 3 m, odświeżanie fragmentu co 80 m z zapasem poza promieniem widoku. `node tests/local-map.cjs screenshots` sprawdza pozycję w pikselach ekranu, transformację drogi, każdą trasę gotową i trasę własną, obie szerokości ekranu, zmianę fragmentu i ostatnie 10 cm oraz kolejność tablic. Test endurance dodatkowo sprawdza środek podczas rzeczywistej jazdy i zapisuje zrzuty na całym odcinku.

## DK63, profil i zabudowa

Na gotowym odcinku Węgorzewo → Giżycko wysokości pochodzą z [NMT GUGiK](https://www.geoportal.gov.pl/pl/dane/numeryczny-model-terenu-nmt/). Pobrano 30.12.2026 z [GetHByPointList](https://services.gugik.gov.pl/nmt/). [Dokumentacja GUGiK, s. 50](https://www.gov.pl/attachment/1dc7c9f1-c803-447e-9a74-d7b9cdc75e48#page=52) podaje dla odczytu punktowego GRID 1 m, PUWG 1992 i PL-KRON86-NH. To opis usługi, odpowiedź tekstowa nie zawiera identyfikatora układu pionowego ani daty nalotu. Brak niezależnego pomiaru geodezyjnego. Nie stosowano korekty do EVRF2007. Pełny odczyt WCS nie powiódł się i nie został połączony z próbkami.

- import-relief.cjs odtwarza lokalną oś w Three.js i przelicza WGS84 na EPSG:2180 przez proj4 2.15.0 (MIT, tylko do importu). Proj4 zwraca easting, northing, usługa przyjmuje X północ, Y wschód. Start X 707891 Y 679667 dał 133,8 m zarówno w GetHByXY jak i liście. Na mecie X 690419 Y 681723 uzyskano 136,3 m. Kontrola odwróconych osi na starcie dała 149,0 m. WCS EVRF2007 z osobnej próby w tym punkcie dał 133,87 m.
- Wymagany Node z proj4 i curl.exe w PATH. Utwórz katalog cache i uruchom `node import-relief.cjs cache --download`. W trybie offline pomiń ostatnią flagę. Importer pobiera 26 kolejnych porcji po maksymalnie 160 punktów, sprawdza kolejność i wartości, zapisuje relief-data.js w decymetrach. Nie dodawaj surowego cache do repozytorium. Podczas gry zasoby są lokalne.
- 2251 próbek osi co 10 m, ostatnia na mecie. 1804 próbki co 50 m w przekrojach po obu stronach w odległości 35 i 105 m. Odległości są mierzone w lokalnej projekcji gry. Surowe 115,9–178,2 m obejmują wodę pod [mostem 310511447](https://www.openstreetmap.org/way/310511447). Na 4080–4150 m łączymy podejścia interpolacją. Po filtrze 1:2:1 i interpolacji Hermite’a profil jezdni ma około 117,8–178,2 m i maksymalne nachylenie 5,38%. To przybliżenie, a nie inwentaryzacja nawierzchni.
- relief.js tworzy teren o kroku 10 m na ok. 160 m w każdą stronę, interpoluje profil poprzeczny i dopasowuje podłoże do korony drogi. Obiekty korzystają z tych samych trójkątów co teren. Asfalt, szuter, barierki, znaki, wysokościomierz, pochylenie auta i kamera śledzą profil. Dystans i model napędu pozostają w planie poziomym dla zgodności rekordów. Gra nie symuluje grawitacji na podjazdach.
- [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), wyciąg context.js na [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Wyślij footprints.overpassql, blocks.overpassql, nearby.overpassql i cover.overpassql do Overpass API jako pole data, zapisz odpowiedzi pod odpowiadającymi nazwami JSON i uruchom `node import-context.cjs footprints.json blocks.json nearby.json cover.json`. Stan OSM z 30.12.2026, 14:10 i 14:13 UTC, brzeg Święcajt z 13:32 UTC. Węzły obrysów bez adresów i metadanych autorów. Dla Święcajt użyto granicy relacji 74492 oraz przybliżonej tafli 115,9 m. Pozostałe mokradła i woda są stylizowane.
- houses.js przetwarza 455 obrysów w promieniu 65 m od wybranych dróg. Pokazuje 451 brył. Odrzuca zbyt małe obiekty, brak podłoża i konflikt z 7-metrową strefą od osi. Nie przesuwa punktów planu. 203 bryły korzystają z height lub building:levels. Jeśli nie ma wysokości, liczymy ok. 3,1 m na kondygnację z dodatkiem na dach. Gdy brakuje obu tagów, stosujemy jedną kondygnację. Elewacje, dachy, okna i cokoły są autorskie i umowne. Przykład to [budynek B w Ogonkach](https://www.openstreetmap.org/way/1362293080) z czterema kondygnacjami w pobliżu km 5. Na pozostałych trasach świat 3D nadal jest płaską ilustracją.
- Minimapę uzupełniają szare rzeczywiste ulice i rzuty budynków z ograniczonych wycinków OSM. Indeks 100 m zwraca lokalne elementy przy zmianie fragmentu co 80 m. Dane na obrzeżach są niepełne. Linie boczne są kontekstem mapy, a jazda jest ograniczona do wybranej trasy.

## Prowadzenie i rekordy

Domyślnie asysta jest wyłączona. Klawisze, mysz lub dotyk zmieniają kierunek auta. Na koniec kroku kompensujemy obrót układu drogi. Po wyprostowaniu kierownicy auto zachowuje kierunek świata do kolejnego skrętu lub kontaktu z barierą. To nadal model arcade z ograniczeniem kąta i odbiciem od bariery. Opcja Asysta zakrętów w Ustawieniach przywraca prowadzenie względem pasa. Wybór jest zapamiętany w rr-assist i zablokowany przy pauzie.

Czasy obu trybów mają przyrostki -manual i -assisted. Dotychczasowy wynik uznajemy za przejazd z asystą. Zachowujemy najlepszy czas obu trybów pod starym kluczem dla XP i zgodności z katalogiem. Tryb ręczny ma odrębną tabelę od pierwszego przejazdu. Dodatkowe testy poza istniejącym CI uruchom przez `node tests/manual.cjs screenshots` i `node tests/relief.cjs screenshots`. Pierwszy wybiera węzły Węgorzewa i testuje sterowanie, dotyk i osobne wyniki. Drugi bada prześwit, obrysy, profil i pełny odcinek ręczny przy sterowaniu skryptem klawiszy w kroku 10 ms. Test endurance wybiera asystę przez menu i przejeżdża trasę z W w czasie rzeczywistym. Poprzednie testy jazdy po pasie jawnie wybierają asystę.

## Free Drive i obsługa mapy

Wybierz Free Drive w garażu, miasto i Start. To lokalny tryb arcade bez czasu, mety, XP i rekordów. Wracasz przez pauzę i przycisk Próba czasu. Parametr free=wegorzewo lub free=goldap zostawia poprzedni wybór trasy i jej punkty w adresie. Tryb nie korzysta z asysty. Układ ulic jest z istniejących danych OSM, świat jest płaską interpretacją. Nie ma połączenia pomiędzy wycinkami. To nie jest nawigacja.

- Gra wykorzystuje spójną część dwukierunkowej sieci OSM dostępną z punktu startu. Węgorzewo ma 345 węzłów i 44 skrzyżowania, Gołdap 202 węzły i 16 skrzyżowań. Liczymy skrzyżowania z co najmniej trzema krawędziami. Ulice jednokierunkowe i odłączone są wyłączone. Jasne linie na minimapie pokazują dostępne drogi. Pomarańczowe punkty i zapory wskazują granice.
- free-drive.js oblicza prędkość, kierunek auta, opóźniony kierunek ruchu i obrót kamery co najwyżej co 10 ms. Auto porusza się w płaszczyźnie świata. Przejście na kolejną krawędź wymaga współdzielonego węzła w promieniu 5,5 m. Pozycja pozostaje ciągła. Środek auta ma do dyspozycji 3,7 m w obie strony od osi. Na końcu drogi lub przy wyjeździe poza pobocze auto się zatrzymuje. Bez uszkodzeń, ruchu ulicznego i symulacji przepisów.
- Gaz i kierownica korzystają z tych samych wejść co próby. S, prawy przycisk myszy lub ▼ hamuje, przytrzymanie po zatrzymaniu pozwala cofać. Spacja uruchamia ręczny. U lub ↶ hamuje i obraca pojazd w miejscu, bez zmiany współrzędnych podczas obrotu. To uproszczony manewr powrotu.
- Własna trasa korzysta z map-viewport.js. Kółko przy kursorze, przeciąganie, szczypanie i przyciski regulują widok od 1 do 8 razy. Po ustawieniu fokusu na mapie działają strzałki, +, − oraz Home lub 0. Pozycje kliknięć liczymy przez odwrotną macierz SVG. Przesunięcie o 6 pikseli albo drugi kontakt unieważnia wybór. Wciąż dostępne są listy startu i mety.
- Dodatkowe testy uruchom przez `node tests/map-viewport.cjs screenshots` i `node tests/free-drive.cjs screenshots`. Pierwszy testuje wybór i start po zmianie widoku, drugi obejmuje rzeczywiste wejścia klawiaturą i dotykiem, stałokrokową próbę dwóch odnóg z węzła 2010658607, zatrzymanie na wybranym końcu grafu, nawrót, anulowanie i powrót do poprzedniego trybu. Katalog zrzutów powinien istnieć.

## Oprawa miejscowości

Dachy dwuspadowe mają kalenicę równoległą do najdłuższej krawędzi obrysu. Każdy trójkąt planu dzielimy wzdłuż kalenicy, również dla wklęsłych budynków. W pilotażu DK63 kalenica mieści się w dotychczasowej wysokości budynku, dachy oznaczone jako płaskie pozostają płaskie. Elewacje, stolarka, kolory, drzewa i ogrodzenia są ilustracją. Ogrodzenia DK63 trafiają tylko w wybrane strefy mieszkalne blisko zabudowy z kontrolą odległości od trasy, domów i znaków.

W Free Drive bryły bazują na dostępnych obrysach OSM. Piętra, dachy, szerokości ulic, chodniki i żywopłoty są umowne. Przed rozmieszczeniem żywopłotu sprawdzamy odstęp od wszystkich aktywnych krawędzi i obrysów budynków. Jezdnie przykrywają chodnik na skrzyżowaniach. Drzewa, zapory i zieleń dzielimy na grupy instancji w komórkach 144 m, ukrywając grupy odległe o ponad 240 m od auta. Budynki i dekoracje nie symulują kolizji.

Test `node tests/scenery.cjs screenshots` porównuje powierzchnię rzutu obu połaci z wklęsłym planem, sprawdza wysokość i minimalny próbkowany odstęp zabudowy DK63 od osi. Zapisuje sześć widoków z wybranych punktów DK63 i start Free Drive w Węgorzewie. Podaje liczbę wywołań renderowania, trójkątów i odstępy klatek requestAnimationFrame w ms. Są to krótkie pomiary nieruchomych kadrów w przeglądarce.

## Regionalne własne trasy po Mazurach

W garażu wybierz **Własna trasa → Mazury · sieć dróg do 60 km**. Lokalne mapy Gołdapi, Giżycka, Węgorzewa i istniejący korytarz DK63 pozostają dostępne. Nowa sieć obsługuje własne próby czasu o długości od 350 m do 60 km na wybranych połączonych drogach. Nie jest to otwarty świat ani regionalny Free Drive. Swobodna jazda pozostaje ograniczona do Gołdapi i Węgorzewa. Dostępność zależy od wybranych punktów, kierunku jazdy, ograniczeń i geometrii zakrętów. Nowe regionalne trasy mają płaski teren i ilustracyjne otoczenie; rzeczywisty profil wysokości dotychczasowej DK63 pozostaje bez zmian.

Regionalny wyciąg [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), pochodzi z datowanego pliku Geofabrik [warminsko-mazurskie-261230.osm.pbf](https://download.geofabrik.de/europe/poland/warminsko-mazurskie-261230.osm.pbf) (SHA-256 `80b7ea8f301345ff2c863e1a39741c69368599784add712dcf1c3e69247cd3da`). Polecenie `python import-mazury.py warminsko-mazurskie-261230.osm.pbf` z osmium 4.4.0 odtwarza `mazury-graph.js`. Graf obejmuje wybrane primary/secondary/tertiary i ich łączniki; zachowuje kierunki jednokierunkowe, wybrane relacje zakazów/nakazów skrętu i oryginalne identyfikatory dróg. Dane są lokalne i ładowane dopiero po wyborze obszaru. Nie jest to nawigacja ani potwierdzenie legalnego przejazdu drogą publiczną.

### Świat online (pilot)
Opcjonalna zakładka mapy świata nie pobiera żadnych zewnętrznych danych przed jej otwarciem. Przeciągaj, przybliż do ulic, wybierz dwa punkty lub podaj współrzędne, następnie **Wyznacz trasę**. FOSSGIS/OSRM dobiera rzeczywiste połączenie samochodowe. Pilot przyjmuje od 350 m do 8 km po drogach (do 6,5 km w linii prostej), odrzuca zbyt ciasne zakręty, promy i brak połączenia. Trasa jest zapisana do 12 h tylko w pamięci bieżącej karty. Rekordy globalne są lokalne i nie dają XP.

Dodatkowo użytkownik może ręcznie pobrać obrysy budynków i sąsiednie odcinki OSM. Domyślny dostawca Private.coffee zezwala na użycie w aplikacjach; działa pojedyncze zapytanie POST o małą obwiednię (trasa do 4 km, do 1,8 km²), filtrowaną do 100 m od przebiegu. Można wskazać własny zatwierdzony adres HTTPS. Bez danych otoczenia gra używa wyłącznie przebiegu trasy na płaskim, neutralnym terenie; bez fikcyjnych ulic lub budynków. Szerokość toru, nawierzchnia, elewacje i nieznane wysokości są ilustracyjne, a sąsiednie drogi to tło, nie przejezdna sieć. Nie pobieramy cyfrowego modelu terenu, znaków ani całego świata. Dostęp do usług może być czasowo ograniczony; nie ma automatycznych ponowień, zapytań w tle, masowego pobierania kafelków ani kluczy API.

Źródła i zasady (sprawdzone 2026-12-31):
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL; [zasady kafelków](https://operations.osmfoundation.org/policies/tiles/): tylko bieżący widoczny obszar w interaktywnej mapie, z domyślną pamięcią podręczną przeglądarki i referrerem. [Zgłoś błąd mapy](https://www.openstreetmap.org/fixthemap).
- [OSRM/FOSSGIS](https://routing.openstreetmap.de/about.html): usługa publiczna do rozsądnego, niekomercyjnego użytku, maks. 1 zapytanie/s, bez gwarancji; zapisuje żądania tras w logach. Pilot stosuje co najmniej 1,5 s odstępu, cache i ręczne wyznaczenie.
- [Private.coffee Overpass, warunki i prywatność](https://overpass.private.coffee/): pozwala na użycie aplikacyjne, preferuje POST i ograniczanie obciążenia. Nie wybieraj prywatnych adresów ani danych osobowych.
- Odpowiedzi użyte w testach offline są niewielkimi rzeczywistymi, przypisanymi do OSM wycinkami z 2026-12-31: Avenue des Champs-Élysées (Paryż) i 7th Avenue (Nowy Jork). Test offline nie odpytuje dostawców. Test rzeczywisty **wyłącznie ręcznie**, z jawnym ustawieniem RR_LIVE=1: node tests/global-route-live.cjs (opcjonalnie RR_LIVE_CASE=paris lub nyc). Dodatkowe dane w grze na żądanie; nie stosować testu sieciowego w CI.

## Koci Free Drive (pilotaż)

W zakładce Free Drive wybierz Koci Free Drive w Węgorzewie. Oryginalny animowany kot porusza się po zamkniętym fragmencie zabudowy (190 × 190 m) z istniejącymi ulicami, chodnikami i wąskim poboczem. Futro i detale roślinności powstają proceduralnie; granica i drewniane zapory są elementami gry, nie rzeczywistymi ogrodzeniami OSM. W/S to ruch, A/D obrót, Shift bieg; na dotyku Bieg przełącza prędkość. Kamera jest niska, bez auta, silnika, mety, rekordu i XP. Obrysy widocznych budynków są przeszkodami. Nie jest to pełna mapa ścieżek dla pieszych ani symulacja ruchu ulicznego. Wróć do garażu lub Esc kończy spacer. Test: `node tests/cat-drive.cjs`.

### Online Free Drive: signs from OSM metadata
Every bounded online-area response now retains named place and traffic-control nodes (`traffic_sign`, `highway=stop/give_way/city_limit`) and numeric, direction-specific `maxspeed` and explicit one-way tags from its existing highway ways. The request keeps the same bounding box, provider, rate limit and one request per chunk; no new background fetch. Lane-specific/conditional limits and unknown or unresolved direction controls are omitted, as are controls on roads excluded from the playable graph. Mapped independent poles require an unambiguous heading and a safe roadside location. Road-node controls and way-level rules use illustrative roadside positions, not surveyed sign poles. Named city-limit nodes with uncertain facing and nearby actual place centers use a deliberately distinct PUNKT NA MAPIE plaque rather than fabricated entry/exit boundaries. Graphics are stylized; not a legal navigation service.

The visual layer consumes the current rolling window's existing deduplicated metadata, retains at most 48 signs, batches nearby geometry, and disposes its old geometry, materials and textures after each successful loaded/evicted chunk replacement. It never changes road access, collision, car physics or XP. The first cached pre-update area may have only the older sign metadata; new generated areas include the extra tags. Tests use actual bounded replay from the dated Geofabrik Warmian-Masurian PBF (2026-12-30; SHA-256 recorded in `tests/fixtures/online-signs-osm.json`, ODbL 1.0, © OpenStreetMap contributors), including Węgorzewo rolling chunks, Giżycko and Banie Mazurskie, with zero provider calls. Regenerate with `python tools/record-online-signs.py warminsko-mazurskie-261230.osm.pbf`.
