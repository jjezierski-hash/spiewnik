/*
 * Zamiana tekstu pieśni na HTML.
 * Dwa formaty:
 *  1) "tekst + akordy z prawej" (jak w tradycyjnych śpiewnikach):
 *       Jak pięknie lśni jutrzenki blask      a d
 *     akordy oddzielone od tekstu tabulatorem, co najmniej 2 spacjami lub znakiem " | ".
 *  2) ChordPro (akordy w nawiasach kwadratowych w tekście):
 *       [a]Jak pięknie [d]lśni jutrzenki blask
 *     parsowane biblioteką ChordSheetJS.
 */
(function (global) {
  'use strict';
  const A = global.Akordy;

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function czyChordPro(piesn) {
    if (piesn.format) return piesn.format === 'chordpro';
    return /\[[A-Ha-h][^\]\s]{0,8}\]/.test(piesn.tekst);
  }

  /** Dzieli linię na tekst i akordy (format 1). */
  function podzielLinie(linia, notacja) {
    let m = linia.match(/^(.*?)\s+\|\s+(\S.*)$/);
    if (!m) m = linia.match(/^(.*?)(?:\t+[ \t]*| {2,}[ \t]*)(\S[^\t]*?)\s*$/);
    // szukamy OSTATNIEGO odstępu (tab / 2+ spacje), po którym są same akordy
    if (!m) {
      const sam = A.parsujAkordy(linia, notacja);
      if (sam && linia.trim().length < 40 && !/[a-ząćęłńóśźż]{4,}/i.test(linia.replace(/maj|sus|dim|add|aug/g, ''))) {
        return { tekst: '', akordy: sam };
      }
    }
    // przesuń podział jak najdalej w prawo
    const odstepy = [...linia.matchAll(/\t+[ \t]*| {2,}[ \t]*|\s+\|\s+/g)];
    for (let i = odstepy.length - 1; i >= 0; i--) {
      const o = odstepy[i];
      const prawa = linia.slice(o.index + o[0].length);
      const lewa = linia.slice(0, o.index);
      if (!prawa.trim()) continue;
      const akordy = A.parsujAkordy(prawa, notacja);
      if (akordy) {
        // spróbuj dołączyć wcześniejsze kawałki, jeśli też są akordami
        return { tekst: lewa.replace(/\s+$/, ''), akordy };
      }
      break;
    }
    // akordy po pojedynczej spacji na końcu linii: "…płakać będę, C G d a"
    const slowa = linia.replace(/\s+$/, '').split(' ');
    let najlepszy = null;
    for (let i = slowa.length - 1; i > 0; i--) {
      const w = slowa[i].replace(/[()]/g, '');
      // słowo z samych małych liter, które dzieli się na kilka akordów ("dam"), to raczej tekst
      if (/^[a-z]{2,}$/.test(w) && (A.rozbijSlowo(w, notacja) || []).length > 1) break;
      const prawa = slowa.slice(i).join(' ');
      const akordy = A.parsujAkordy(prawa, notacja);
      if (!akordy) break;
      najlepszy = { i, akordy };
    }
    if (najlepszy) {
      const lewa = slowa.slice(0, najlepszy.i).join(' ');
      const ile = najlepszy.akordy.filter((e) => e.typ === 'akord').length;
      if (ile >= 2 || /[,.;:!?)]$/.test(lewa)) return { tekst: lewa, akordy: najlepszy.akordy };
    }
    return { tekst: linia.replace(/\s+$/, ''), akordy: null };
  }

  function akordyHTML(elementy, n, notacja) {
    return elementy.map((e) => {
      if (e.typ === 'akord') return '<b>' + esc(A.zapisz(A.transponuj(e.a, n), notacja)) + '</b>';
      if (e.typ === 'odstep') return ' ';
      return '<i>' + esc(e.t) + '</i>';
    }).join('');
  }

  function klasaLinii(tekst) {
    if (/^\s*(ref|refren|ref\.)\b/i.test(tekst)) return ' ref';
    if (/^\s*\d+\s*\./.test(tekst)) return ' zwr';
    return '';
  }

  function tekstHTML(t) {
    // "2." na początku i "Ref.:" pogrubione
    return esc(t)
      .replace(/^(\s*)(\d+\s*\.)/, '$1<span class="nr">$2</span>')
      .replace(/^(\s*)(Ref(?:ren)?\.?:?)/i, '$1<span class="nr">$2</span>');
  }

  /** Linia złożona wyłącznie z akordów (zapis "akordy nad tekstem"): pozycje kolumn. */
  function liniaAkordow(linia, nota) {
    if (!linia.trim() || /[,.!?;:"„”]/.test(linia)) return null;
    const re = /\S+/g;
    const out = [];
    let m;
    while ((m = re.exec(linia))) {
      const el = A.parsujAkordy(m[0], nota);
      if (!el) return null;
      out.push({ col: m.index, el });
    }
    if (!out.length) return null;
    // pojedyncze słowo bez wcięcia (np. "Ach") traktujemy jak tekst
    if (out.length === 1 && out[0].col === 0 && /^[A-Ha-h][a-z]{2,}$/.test(linia.trim())) return null;
    return out;
  }

  /** Zamienia tekst pieśni na listę elementów do wyświetlenia. */
  function klasyfikuj(piesn) {
    const nota = piesn.notacja || 'pl';
    const linie = piesn.tekst.replace(/\r/g, '').replace(/^\s*\n/, '').replace(/\s+$/, '').split('\n')
      .map((l) => l.replace(/\t/g, '    '));
    const out = [];
    const bez = piesn.akordy === false;
    for (let i = 0; i < linie.length; i++) {
      const l = linie[i];
      if (!l.trim()) { out.push({ typ: 'odstep' }); continue; }
      if (bez) { out.push({ typ: 'w', tekst: l.replace(/\s+$/, ''), akordy: null }); continue; }
      const ak = liniaAkordow(l, nota);
      if (ak) {
        const nast = linie[i + 1];
        const nastJestTekstem = nast && nast.trim() && !liniaAkordow(nast, nota) && !podzielLinie(nast, nota).akordy;
        if (nastJestTekstem) {
          const txt = nast.replace(/\s+$/, '');
          const segs = [];
          if (ak[0].col > 0) segs.push({ akordy: null, tekst: txt.slice(0, ak[0].col) });
          ak.forEach((a, j) => {
            const od = a.col;
            const doK = j + 1 < ak.length ? ak[j + 1].col : Infinity;
            segs.push({ akordy: a.el, tekst: od < txt.length ? txt.slice(od, doK) : '' });
          });
          if (segs[0] && !segs[0].akordy) segs[0].tekst = segs[0].tekst.replace(/^\s+/, '');
          out.push({ typ: 'cp', segs, tekst: txt });
          i++;
        } else {
          out.push({ typ: 'cp', segs: ak.map((a) => ({ akordy: a.el, tekst: '' })), tekst: '', tylkoAkordy: true });
        }
        continue;
      }
      const p = podzielLinie(l, nota);
      out.push({ typ: 'w', tekst: p.tekst, akordy: p.akordy });
    }
    return out;
  }

  /** Pierwszy akord pieśni = tonacja. */
  function pierwszyAkord(piesn) {
    const nota = piesn.notacja || (czyChordPro(piesn) ? 'int' : 'pl');
    if (piesn.akordy === false) return null;
    if (czyChordPro(piesn)) {
      const m = piesn.tekst.match(/\[([^\]]+)\]/);
      if (m) { const a = A.rozbijSlowo(m[1], nota); if (a) return a[0]; }
      return null;
    }
    for (const e of klasyfikuj(piesn)) {
      const lista = e.typ === 'w' ? [e.akordy] : e.typ === 'cp' ? e.segs.map((s) => s.akordy) : [];
      for (const el of lista) {
        const x = el && el.find((y) => y.typ === 'akord');
        if (x) return x.a;
      }
    }
    return null;
  }

  function renderujProsty(piesn, opcje) {
    let html = '';
    let wRefrenie = false;
    const klasaLinii = (t) => {
      if (/^\s*(ref|refren|ref\.)\b/i.test(t)) { wRefrenie = true; return ' ref'; }
      if (/^\s*\d+\s*\./.test(t)) { wRefrenie = false; return ' zwr'; }
      return wRefrenie ? ' ref' : '';
    };
    for (const e of klasyfikuj(piesn)) {
      if (e.typ === 'odstep') { wRefrenie = false; html += '<div class="odstep"></div>'; continue; }
      if (e.typ === 'cp') {
        if (!opcje.akordy) {
          if (!e.tylkoAkordy) html += '<div class="w' + klasaLinii(e.tekst) + '"><span class="t">' + tekstHTML(e.tekst.replace(/^\s+/, '')) + '</span></div>';
          continue;
        }
        // segmenty tworzące jedno słowo trzymamy razem, żeby nie łamać wyrazów
        const segs = [];
        e.segs.forEach((s) => {
          const czesci = (s.tekst || '').split(/(?<=\s)(?=\S)/);
          czesci.forEach((t, k) => segs.push({ akordy: k === 0 ? s.akordy : null, tekst: t }));
        });
        const grupy = [];
        segs.forEach((s, j) => {
          const poprz = segs[j - 1];
          if (!grupy.length || !poprz.tekst || /\s$/.test(poprz.tekst) || /^\s/.test(s.tekst)) grupy.push([]);
          grupy[grupy.length - 1].push(s);
        });
        html += '<div class="cp' + klasaLinii(e.tekst) + '">' + grupy.map((g) => '<span class="slowo">' + g.map((s) =>
          (s.akordy ? '<span class="kol"><b>' + akordyHTML(s.akordy, opcje.transpozycja, opcje.notacja) + '</b>' : '<span class="kol"><b class="pusty">&nbsp;</b>') +
          '<span>' + (s.tekst ? tekstHTML(s.tekst) : '&nbsp;') + '</span></span>').join('') + '</span>').join('') + '</div>';
        continue;
      }
      const ch = e.akordy && opcje.akordy
        ? '<span class="ch">' + akordyHTML(e.akordy, opcje.transpozycja, opcje.notacja) + '</span>' : '';
      if (!e.tekst && !ch) continue;
      html += '<div class="w' + klasaLinii(e.tekst) + '"><span class="t">' + tekstHTML(e.tekst.replace(/^\s+/, '')) + '</span>' + ch + '</div>';
    }
    return html;
  }

  function renderujChordPro(piesn, opcje) {
    const CS = global.ChordSheetJS;
    const nota = piesn.notacja || 'int';
    const song = new CS.ChordProParser().parse(piesn.tekst);
    let html = '';
    for (const line of song.lines) {
      const pary = line.items.filter((it) => it instanceof CS.ChordLyricsPair);
      if (!pary.length) {
        const kom = line.items.find((it) => it instanceof CS.Tag && it.isRenderable && it.isRenderable());
        if (kom && kom.value) html += '<div class="kom">' + esc(kom.value) + '</div>';
        else if (!line.items.some((it) => it instanceof CS.Tag)) html += '<div class="odstep"></div>';
        continue;
      }
      if (!opcje.akordy) {
        const t = pary.map((p) => p.lyrics || '').join('');
        html += '<div class="w' + klasaLinii(t) + '"><span class="t">' + tekstHTML(t) + '</span></div>';
        continue;
      }
      html += '<div class="cp">' + pary.map((p) => {
        let c = '';
        if (p.chords) {
          const a = A.rozbijSlowo(p.chords.trim(), nota);
          c = a ? a.map((x) => A.zapisz(A.transponuj(x, opcje.transpozycja), opcje.notacja)).join(' ') : p.chords;
        }
        return '<span class="kol"><b>' + (esc(c) || '&nbsp;') + '</b><span>' + (esc(p.lyrics || '') || '&nbsp;') + '</span></span>';
      }).join('') + '</div>';
    }
    return html;
  }

  function renderuj(piesn, opcje) {
    try {
      return czyChordPro(piesn) ? renderujChordPro(piesn, opcje) : renderujProsty(piesn, opcje);
    } catch (e) {
      console.error('Błąd pieśni', piesn.numer, e);
      return '<pre>' + esc(piesn.tekst) + '</pre>';
    }
  }

  global.Piesn = { renderuj, pierwszyAkord, podzielLinie, klasyfikuj, esc };
})(typeof window !== 'undefined' ? window : globalThis);
