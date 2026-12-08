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
Cztery śpiewniki, każdy z własną numeracją:
- **SC** – Śpiewnik Ciechanowski (z pliku Word i spisu treści w Excelu),
- **SU** – Śpiewnik Ustroń (dawniej „Uwielbienie”, numery 001–203 → SU 1–203),
- **G** – Goldy (albumy z plików Word w `import/`),
- **SP** – Śpiewnik Pielgrzyma.

Domyślnie lista pokazuje wszystkie śpiewniki alfabetycznie i **bez powtórzeń**: jeśli pieśń jest w kilku
śpiewnikach, na liście jest raz – w kolejności SC, SU, Goldy, SP. Wersje z innych śpiewników są podlinkowane
pod pieśnią. Jeśli którakolwiek wersja ma akordy, mają je wszystkie wersje tej pieśni.
Wyszukiwarka: tytuł, słowa albo numer z przedrostkiem („sc 12”, „su 5”, „g 3”, „sp 36”).
Podział plików Word na pieśni był automatyczny – w kilku miejscach może wymagać poprawki.

