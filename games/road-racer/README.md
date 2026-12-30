# Road Racer • Mazury

Otwórz index.html w przeglądarce z WebGL. Gra działa z pliku i na statycznym serwerze bez kompilacji, CDN i usług sieciowych. Zachowaj układ games/road-racer/ i współdzielony plik assets/arcade-xp.js w katalogu repozytorium dla obsługi XP. Zachowaj atrybucję oraz plik licencji biblioteki.

Enter lub Start rozpoczyna próbę. W/S to gaz i hamulec, A/D sterują. Działają też strzałki i przyciski dotykowe. Esc lub przycisk pauzy pozwala wznowić albo ponowić próbę. Odliczanie 3–2–1 blokuje ruch i stoper. Czas biegnie od sygnału START, także na postoju. Pauza zatrzymuje odliczanie, a wznowienie kontynuuje próbę. Rekord jest osobny dla każdej trasy i lokalny, zależny od dostępności localStorage. Dotychczasowy rekord Giżycka pozostaje pod kluczem rr-01. To wirtualna próba na zamkniętym torze. Gra nie służy do nawigacji ani porównywania czasów na drodze publicznej.

## Garaż, trasy i ustawienia

Garaż pokazuje podgląd świata z bieżącej kamery, trasę, dystans, lokalny rekord i stan auta. Na pauzie można wznowić jazdę lub wystartować od nowa. Po mecie można powtórzyć odcinek. Zakładka Trasy zawiera wybór odcinka i lokalną mapę OSM. Ustawienia zapisują wybraną metodę sterowania w rr-controls. Klawiatura jest zawsze dostępna, a na małych ekranach i urządzeniach dotykowych pozostają przyciski ekranowe. Widok dotykowy można też włączyć na komputerze.

## Bariera i stan pojazdu

Po obu stronach toru znajdują się ciągłe bariery. Ich wewnętrzna krawędź leży 5,40 m od osi. Symulacja uwzględnia połowę szerokości auta 1,08 m i zatrzymuje ruch poprzeczny przy przesunięciu 4,32 m. Kontakt powoduje utratę prędkości i punktów stanu, jeśli prędkość przekracza 10 m/s, a jej składowa boczna 2,5 m/s. Siła uderzenia zależy od obu wartości. Kolejne uderzenie z tej samej strony jest możliwe po odsunięciu się o ponad 35 cm. Jazda wzdłuż bariery nie nalicza kolejnych strat. Poniżej 90% stanu siła napędowa maleje liniowo, maksymalnie o 40%. Pauza zachowuje uszkodzenia. Każda nowa próba zaczyna się ze stanem 100%.

To uproszczona kolizja boczna. Drzewa, zabudowa, wzgórza i pozostałe dekoracje poza torem nie mają własnych brył kolizji. Wysokości terenu są ilustracyjne. Oś jazdy jest płaska. Warstwy asfaltu, śladów kół, kruszywa, ziemi i murawy powstają proceduralnie. Bariera jest generowana z tej samej osi OSM co droga.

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

- world.js przelicza oś drogi na lokalne metry, wygładza przez węzły krzywą Catmulla–Roma i próbkuje pasy co metr. Szeroki teren korzysta ze wspólnej linii brzegu i stałych granic świata, aby nie zawijać powierzchni na łukach. Przed startem i za metą są wizualne przedłużenia. Szerokość, malowanie, płaski teren, jezioro, roślinność i zabudowa to stylizacja. Tekstury Canvas i instancje brył korzystają ze stałego ziarna.
- game.js buduje samochód i prowadzi symulację w układzie osi trasy: neutralny skręt utrzymuje wybrany pas również na łukach, a kamera zachowuje stałe przesunięcie względem drogi. Na zewnętrznej krawędzi pobocza działa bariera ochronna. Sam wjazd na szuter nie ogranicza osiągów. Stoper liczy czas symulacji, przy bardzo niskiej wydajności krok na klatkę jest ograniczony do 120 ms.
- Jedyna biblioteka gry to Three.js 0.160.1, skopiowana z pakietu npm three/build/three.min.js, MIT w [vendor/three-LICENSE.txt](vendor/three-LICENSE.txt). Model, tekstury i pozostałe elementy graficzne powstały w kodzie gry. Brak zewnętrznych modeli i muzyki. Dla autorskiego kodu i grafiki nie nadano odrębnej licencji.
- Test lokalny wymaga Node 24, Chrome i `npm install --no-save --package-lock=false playwright-core@1.51.1`. Uruchom `node tests/smoke.cjs` albo podaj dodatkowo istniejący katalog na zrzuty. Test obejmuje klawiaturę, pauzę, hamulec, przejazd ze sterowaniem skryptowym, rekord i emulację dotyku.

## Sterowanie myszą

W zakładce Ustawienia wybierz **Mysz**, potem Start lub Wznów. Przesuwaj kursor poziomo nad drogą. Pierwsza próbka po wejściu ustawia punkt odniesienia. Martwa strefa wynosi 8% zakresu skrętu. Po 160 ms bez ruchu poziomego kierownica płynnie wraca do środka. Najlepiej zacząć blisko środka okna i wykonywać krótkie ruchy.

Przytrzymaj lewy przycisk myszy lub W, żeby przyspieszać, a prawy lub S, żeby hamować. Działają też strzałki. Wyjazd kursorem poza płótno zwalnia przyciski myszy. Esc pauzuje. Gra nie blokuje kursora i nie nasłuchuje kółka myszy. Menu kontekstowe jest wyłączone tylko na płótnie podczas jazdy myszą.

Test w Chrome uruchom poleceniem `node tests/mouse.cjs` z opcjonalnym katalogiem zrzutów. Test używa zdarzeń myszy Playwright, obejmuje oba kierunki skrętu, centrowanie, ponowne wejście, oba przyciski, W/S, pauzę i powrót do klawiatury. Pełny przejazd bez skręcania sprawdza niedryfowanie przez całą trasę, również po wybraniu pasa obok osi. Sprawdzane są położenie auta, kamery i znacznika mapy na łukach oraz zmiany biegów i obrotów.

## Nawigacja i skrzynia biegów

Minimapa pokazuje ten sam wygładzony przebieg trasy OSM, co droga 3D, północ na górze, start, metę, aktualne położenie i pokonany odcinek. To mapa gry, nie nawigacja drogowa.

Pięciobiegowy automat wyznacza siłę napędową z przełożenia, obrotów i obciążenia. Zmiana w górę zajmuje 210 ms, a redukcja 150 ms z krótkim podbiciem obrotów. Podczas zmiany moment wraca stopniowo. Gaz i hamulec mają osobne czasy narastania i zwalniania. Po odjęciu gazu działają opory ruchu i hamowanie silnikiem. Sterowanie klawiaturą, myszą i dotykiem korzysta ze wspólnego wygładzania. Przy dużej prędkości maksymalny kąt skrętu maleje. Neutralny układ utrzymuje wybrany pas. Kamera zwiększa dystans wraz z prędkością.


## Dźwięk silnika

Autorska synteza Web Audio; brak nagrań, muzyki i zewnętrznych usług. Silnik czterosuwowy czterocylindrowy: częstotliwość impulsów wydechu to RPM × 2/60 Hz, z harmonicznymi i filtrowanym szumem dolotu. Drugi oscylator modeluje nierówności cyklu czterech cylindrów. Rozstrojone delikatnie obroty jałowe, filtrowany szum wydechu i krótkie podbicie przy redukcji zależą od stanu napędu. Obciążenie reguluje głośność i barwę. Pauza, meta i wyjście z karty wyciszają silnik. Dźwięk jest odblokowywany przez Start/Wznów. Menu zawiera osobną regulację głośności i wyciszenie, zapamiętywane lokalnie; ikona w HUD pozwala wyciszyć w czasie jazdy. Brak obsługi Web Audio nie blokuje gry.

Testy: `node tests/routes-audio.cjs screenshots` sprawdza trzy trasy, oddzielne rekordy, działanie offline, realny sygnał audio, wyciszenie/pauzę, głośność, tryb bez Web Audio i widok mobilny. Aby użyć własnego Chromium, podaj CHROME_EXECUTABLE=/ścieżka/do/chromium.


Dodatkowy test lokalny `node tests/driving.cjs screenshots` prowadzi auto klawiszem W do mety w pętli animacji Chrome, bez wywoływania kroków symulacji z testu. Mierzy sygnał za kompresorem przez AnalyserNode na postoju, przy przyspieszaniu, po odjęciu gazu i po hamowaniu. Sprawdza pięć biegów, przerwę w napędzie, położenie na pasie i zapis rekordu. Katalog zrzutów jest opcjonalny i powinien wcześniej istnieć.

## Arcade XP

Wspólny pasek Arcade jest widoczny w menu, na pauzie i po mecie, nie podczas jazdy. Wynik XP jest obliczany z zapisanych rekordów, bez osobnego licznika prób ani modyfikacji zapisów Goal Atlas. Pierwsze zapisane ukończenie trasy daje 5 XP, osiągnięcie ustalonego celu kolejne 5 XP (Giżycko ≤50 s, Gołdap ≤42 s, Olecko ≤28 s); maksymalnie 30 XP z Road Racer. Wcześniejszy poprawny rekord również się liczy. Nie ma możliwości wielokrotnego naliczania nagrody za tę samą trasę przez ponawianie próby lub odświeżanie. Brak lub usunięcie lokalnych zapisów oznacza brak naliczonego XP.


## Mapa wyboru trasy

Przycisk „Otwórz mapę” w zakładce Trasy otwiera okno wyboru. Zakładka „Gotowe trasy” pokazuje punkty startowe trzech tras w rzeczywistym położeniu geograficznym (północ u góry). To schemat z węzłów OSM zapisanych w route.js, bez podkładu mapowego ani wprowadzonych zmyślonych dróg. Po kliknięciu punktu wyświetla się rzeczywisty przebieg odcinka z węzłów OSM, długość tej samej krzywej co w świecie gry i zapisany lokalnie rekord. Dopiero „Wybierz trasę” przełącza świat; na pauzie obowiązuje to samo potwierdzenie przerwania próby co w rozwijanej liście. Klawisze Tab, Enter i Escape działają w oknie; lista rozwijana pozostaje dostępna również wtedy, gdy przeglądarka nie obsługuje okien dialogowych. Brak zapytań sieciowych.

Test: `node tests/route-picker.cjs screenshots`.


## Własny odcinek z mapy OSM — pilotaż Gołdap

Domyślna zakładka „Własna trasa” pokazuje rzeczywistą sieć drogową w wycinku Gołdapi (ok. 1,3 × 1,8 km). Kliknij najpierw punkt startu, potem metę na drodze lub wybierz węzły z listy klawiaturą. Algorytm Dijkstry liczy najkrótszy dopuszczalny ciąg odcinków OSM. Zielone węzły wskazują możliwe mety; kolorowa linia nie jest podkładem mapowym i pochodzi wyłącznie z grafu OSM. Po „Jedź tą trasą” gra wczytuje własny przebieg, buduje tor i minimapę, a rekord zapisuje oddzielnie dla kierunkowej pary start/meta oraz wersji grafu. Własne trasy nie naliczają XP. Nie ma połączenia z zewnętrznym serwisem w trakcie gry.

Dane: [źródłowy wycinek OSM](https://api.openstreetmap.org/api/0.6/map.json?bbox=22.280,54.287,22.300,54.303), 341 węzłów, 49 ways, 351 odcinków. [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Każdy zachowany węzeł i way ma ID, wersję, współrzędne lub odcinki; ways zachowują datę edycji, nazwę oraz kierunek. Wyciąg można odtworzyć z odpowiedzi API przez `node import-road-graph.cjs map.json`, bez danych osobowych edytorów ani pozostałych elementów mapy. Przy aktualizacji geometrii należy zwiększyć numer wersji grafu (i wersję cache w HTML), by nie mieszać rekordów.

Pilotaż ogranicza trasy do 350–2400 m; przypięcie kliknięcia do węzła najwyżej 100 m. Wyłączone są drogi piesze, wąskie/nieutwardzone typy wg oznaczeń, prywatne lub niedostępne odcinki i zbyt ciasne zakręty. Uwzględniane są kierunki jednostronne, nie są modelowane wszystkie relacje zakazów skrętu. To zamknięta próba wirtualna, nie nawigacja ani potwierdzenie legalnego przejazdu drogą publiczną. Oś własnego toru wykorzystuje rzeczywiste węzły, a renderer wygładza geometrię na stylizowanym płaskim terenie (bez przypisywania przypadkowego jeziora do dowolnej drogi). Obszary poza wycinkiem nie są dostępne. Zakładka gotowych tras pozostaje niezależna.

Test: `node tests/custom-routes.cjs screenshots` (routing, kierunki jednokierunkowe, kliknięcia start/meta, pełne przejazdy po czterech trasach w tym dwóch wielodrogowych, rekordy, pause/confirm, mobile i bezpośredni adres).
