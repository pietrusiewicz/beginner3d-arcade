# Road Racer • Mazury

Otwórz index.html w przeglądarce z WebGL. Gra działa z pliku i na statycznym serwerze bez kompilacji, CDN i usług sieciowych. Do uruchomienia wystarczą index.html, route.js, world.js, game.js i vendor/. Zachowaj atrybucję oraz plik licencji biblioteki.

Enter lub Start rozpoczyna próbę. W/S to gaz i hamulec, A/D sterują. Działają też strzałki i przyciski dotykowe. Esc lub przycisk pauzy pozwala wznowić albo ponowić próbę. Czas biegnie od pierwszego ruszenia. Rekord jest lokalny, zależny od dostępności localStorage. To wirtualna próba na zamkniętym torze. Gra nie służy do nawigacji ani porównywania czasów na drodze publicznej.

## Trasa i dane

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Wyciąg w route.js udostępniony na [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Jedno zapytanie do [API OSM](https://api.openstreetmap.org/api/0.6/map.json?bbox=21.742,54.023,21.762,54.033), bez kafelków. Ul. Stanisława Moniuszki w Giżycku, kierunek na południe, ok. 1431 m. Kolejne drogi to [721314092 v8](https://www.openstreetmap.org/way/721314092/history/8), [834604452 v6](https://www.openstreetmap.org/way/834604452/history/6) i [177595067 v21](https://www.openstreetmap.org/way/177595067/history/21).

route.js przechowuje źródło, drogi [id, wersja, znacznik czasu edycji, liczba węzłów] i punkty [id, wersja, długość, szerokość geograficzna]. Łączniki są zapisane raz. Aby odświeżyć wyciąg, zapisz odpowiedź podanego API jako map.json i uruchom `node import.cjs map.json` w tym folderze. Ten sam JSON daje identyczny wynik. Importer wymaga ciągłości węzłów. Po zmianie OSM zweryfikuj przebieg i wersje, zmień klucz rekordu przy zmianie trasy.

## Budowa

- world.js przelicza oś drogi na lokalne metry, wygładza przez węzły krzywą Catmulla–Roma i próbkuje pasy co metr. Przed startem i za metą są wizualne przedłużenia. Szerokość, malowanie, płaski teren, jezioro, roślinność i zabudowa to stylizacja. Tekstury Canvas i instancje brył korzystają ze stałego ziarna.
- game.js buduje samochód i prowadzi symulację wzdłuż drogi z bocznym przesunięciem, kątem odchylenia i wspomaganiem. Pobocze spowalnia, granica ogranicza ruch. Brak ruchu ulicznego i zderzeń z otoczeniem. Stoper liczy czas symulacji, przy bardzo niskiej wydajności krok na klatkę jest ograniczony do 120 ms.
- Jedyna biblioteka gry to Three.js 0.160.1, skopiowana z pakietu npm three/build/three.min.js, MIT w [vendor/three-LICENSE.txt](vendor/three-LICENSE.txt). Model, tekstury i pozostałe elementy graficzne powstały w kodzie gry. Brak zewnętrznych modeli i muzyki. Dla autorskiego kodu i grafiki nie nadano odrębnej licencji.
- Test lokalny wymaga Node 24, Chrome i `npm install --no-save --package-lock=false playwright-core@1.51.1`. Uruchom `node tests/smoke.cjs` albo podaj dodatkowo istniejący katalog na zrzuty. Test obejmuje klawiaturę, pauzę, hamulec, przejazd ze sterowaniem skryptowym, rekord i emulację dotyku.
