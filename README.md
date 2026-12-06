# Śpiewnik

Śpiewnik on-line z akordami i **transpozycją tonacji**. Działa na komputerze i telefonie
(można go „zainstalować” na ekranie głównym i używać bez internetu).

## Funkcje
- lista pieśni, sortowanie wg numeru lub tytułu, ulubione (★),
- wyszukiwanie po numerze, tytule i słowach (bez względu na polskie znaki),
- akordy z prawej strony tekstu, **transpozycja −½ / +½** (zapamiętywana dla każdej pieśni),
  stuknięcie w nazwę tonacji przywraca oryginał,
- zapis akordów polski (a, H, B) lub międzynarodowy (Am, B, Bb),
- ukrywanie akordów, powiększanie tekstu, tryb ciemny, druk, udostępnianie linku,
- na telefonie: przesunięcie palcem w lewo/prawo = następna/poprzednia pieśń, ekran nie gaśnie.

## Jak uruchomić
- **Najprościej (komputer):** kliknij dwa razy `index.html`.
- **Na telefonie w domu:** kliknij dwa razy `uruchom.command` (Mac) i na telefonie
  w tej samej sieci Wi-Fi otwórz adres, który się wyświetli.
  (Za pierwszym razem macOS może zapytać o zgodę: prawy klik → Otwórz.)
- **Na stałe w internecie:** wystarczy wrzucić cały folder na dowolny hosting stron statycznych,
  np. GitHub Pages (za darmo). Potem na telefonie: „Udostępnij → Do ekranu początkowego”.

## Jak dodać pieśń
Otwórz `piesni.js` w dowolnym edytorze tekstu i dopisz blok:

```js
{
  numer: '043',
  tytul: 'Tytuł pieśni',
  tekst: `
1. Pierwsza linijka zwrotki | a d
Druga linijka | G C E7

Ref.: Refren | C G
`},
```

Akordy po znaku ` | ` na końcu linii (albo w linii nad tekstem, jak w wielu śpiewnikach). Wielka litera = dur, mała = moll (polski zapis).
Można też pisać w formacie ChordPro: `[a]Pierwsza [d]linijka`.

Po zmianach na serwerze zwiększ numer `WERSJA` w `sw.js`, żeby telefony pobrały nowe pieśni.

## Użyte otwarte oprogramowanie
- [ChordSheetJS](https://github.com/martijnversluis/ChordSheetJS) (licencja GPL-2.0) –
  transpozycja akordów i format ChordPro. Plik: `vendor/chordsheetjs/`.

## Pieśni
`piesni.js` zawiera 1346 pieśni:
- **001–203**: pieśni uwielbienia z akordami (ze spiewnik.roxroth.pl),
- **SP1–SP860**: cały Śpiewnik Pielgrzyma (z kajetansuchanski.pl/spiewnikpielgrzyma), z własną numeracją.
  70 z nich jest też w części z akordami – wtedy mają tekst i akordy z roxroth (i odnośnik do numeru).
  105 kolejnych dostało akordy z Goldów. Pozostałe są bez akordów.
- **G1–G283**: grupa „Goldy” (z plików Word w `import/`, z podziałem na albumy).
Pod pieśnią są odnośniki do tej samej pieśni w innych częściach. Wyszukiwarka: „sp 36”, „g 12”.
Podział zwrotek Śpiewnika Pielgrzyma na wersy był robiony automatycznie – w kilku miejscach może wymagać poprawki.
Surowe pobrane dane leżą w folderze `import/`.
