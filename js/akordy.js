/*
 * Akordy: rozpoznawanie, transpozycja i zapis akordów.
 * Obsługuje polski zapis (a = a-moll, H, B = b, Fis, Es, gis...)
 * oraz zapis międzynarodowy (Am, B, Bb, F#...).
 * Transpozycję wykonuje biblioteka ChordSheetJS (github.com/martijnversluis/ChordSheetJS),
 * a gdy jakiegoś akordu nie zrozumie, liczymy półtony sami.
 */
(function (global) {
  'use strict';

  const PL_DUR = ['C', 'Cis', 'D', 'Es', 'E', 'F', 'Fis', 'G', 'As', 'A', 'B', 'H'];
  const PL_MOL = ['c', 'cis', 'd', 'es', 'e', 'f', 'fis', 'g', 'gis', 'a', 'b', 'h'];
  const INT = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const PL_BAZA = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 10, h: 11 };
  const INT_BAZA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  const EXT = '(?:maj7|maj9|maj|sus2|sus4|sus|dim7|dim|aug|add9|add11|add|0|\\+|7|6|9|11|13|5|4|2)*';

  // Polski zapis. "As"/"Es" = as/es (bemol), ale "Asus4" to A sus4.
  const RE_PL = new RegExp(
    '(?:([AEae])(s(?!us))|([A-Ha-h])(is|es|#)?)' + // 1-4: podstawa
    '(m(?!aj)|-)?' +                                // 5: moll po wielkiej literze (Am)
    '(' + EXT + ')' +                               // 6: rozszerzenie
    '(?:/(?:([AEae])(s(?!us))|([A-Ha-h])(is|es|#)?))?', // 7-10: bas
    'y'
  );
  const RE_INT = new RegExp(
    '([A-G])(#|b)?(m(?!aj)|-)?(' + EXT + ')(?:/([A-G])(#|b)?)?', 'y'
  );

  function plPolton(litera, znak) {
    let s = PL_BAZA[litera.toLowerCase()];
    if (znak === 'is' || znak === '#') s += 1;
    else if (znak === 'es' || znak === 's') s -= 1;
    return (s + 12) % 12;
  }
  function intPolton(litera, znak) {
    let s = INT_BAZA[litera];
    if (znak === '#') s += 1; else if (znak === 'b') s -= 1;
    return (s + 12) % 12;
  }

  /** Dzieli słowo typu "adG" lub "Am7" na akordy. Zwraca tablicę albo null. */
  function rozbijSlowo(slowo, notacja) {
    const re = notacja === 'int' ? RE_INT : RE_PL;
    const wynik = [];
    let poz = 0;
    while (poz < slowo.length) {
      re.lastIndex = poz;
      const m = re.exec(slowo);
      if (!m || m[0].length === 0) return null;
      let a;
      if (notacja === 'int') {
        a = {
          root: intPolton(m[1], m[2]),
          minor: !!m[3],
          ext: m[4] || '',
          bass: m[5] ? intPolton(m[5], m[6]) : null,
        };
      } else {
        const lit = m[1] || m[3];
        const znak = m[2] || m[4];
        const blit = m[7] || m[9];
        const bznak = m[8] || m[10];
        a = {
          root: plPolton(lit, znak),
          minor: lit === lit.toLowerCase() || !!m[5],
          ext: m[6] || '',
          bass: blit ? plPolton(blit, bznak) : null,
        };
      }
      wynik.push(a);
      poz = re.lastIndex;
    }
    return wynik;
  }

  /**
   * Rozbija ciąg akordów ("G C E7 (CEa)", "adG", "x2") na elementy:
   * {typ:'akord', a:{...}} lub {typ:'tekst', t:'('}.
   * Zwraca null, jeśli to nie wygląda na akordy.
   */
  function parsujAkordy(tekst, notacja) {
    const kawalki = tekst.trim().split(/(\s+|[()[\]|/])/).filter((k) => k !== '');
    const out = [];
    let ileAkordow = 0;
    for (const k of kawalki) {
      if (/^\s+$/.test(k)) { out.push({ typ: 'odstep' }); continue; }
      if (/^[()[\]|/–-]$/.test(k) || /^x\d+$/i.test(k) || /^\d+x$/i.test(k) || /^przez$/i.test(k)) {
        out.push({ typ: 'tekst', t: k });
        continue;
      }
      const akordy = rozbijSlowo(k, notacja);
      if (!akordy) return null;
      akordy.forEach((a, i) => {
        if (i > 0) out.push({ typ: 'odstep' });
        out.push({ typ: 'akord', a });
        ileAkordow++;
      });
    }
    return ileAkordow ? out : null;
  }

  function doMiedzynarodowego(a) {
    return INT[a.root] + (a.minor ? 'm' : '') + a.ext + (a.bass != null ? '/' + INT[a.bass] : '');
  }

  /** Transpozycja jednego akordu o n półtonów. */
  function transponuj(a, n) {
    n = ((n % 12) + 12) % 12;
    if (n === 0) return a;
    const CS = global.ChordSheetJS;
    if (CS && CS.Chord) {
      try {
        const ch = CS.Chord.parse(doMiedzynarodowego(a));
        if (ch) {
          const wynik = ch.transpose(n).normalize().toString();
          const p = rozbijSlowo(wynik, 'int');
          if (p && p.length === 1) return Object.assign({}, p[0], { ext: a.ext });
        }
      } catch (e) { /* liczymy sami niżej */ }
    }
    return {
      root: (a.root + n) % 12,
      minor: a.minor,
      ext: a.ext,
      bass: a.bass != null ? (a.bass + n) % 12 : null,
    };
  }

  /** Zapis akordu w wybranej notacji: 'pl' (a, H, B) lub 'int' (Am, B, Bb). */
  function zapisz(a, notacja) {
    if (notacja === 'int') return doMiedzynarodowego(a);
    const glowny = a.minor ? PL_MOL[a.root] : PL_DUR[a.root];
    return glowny + a.ext + (a.bass != null ? '/' + PL_DUR[a.bass] : '');
  }

  /** Nazwa tonacji, np. "a-moll" / "G-dur". */
  function nazwaTonacji(a, notacja) {
    if (!a) return '—';
    if (notacja === 'int') return INT[a.root] + (a.minor ? 'm' : '');
    return (a.minor ? PL_MOL[a.root] + '-moll' : PL_DUR[a.root] + '-dur');
  }

  global.Akordy = { parsujAkordy, rozbijSlowo, transponuj, zapisz, nazwaTonacji };
})(typeof window !== 'undefined' ? window : globalThis);
