/* Śpiewnik – logika aplikacji (lista, wyszukiwanie, widok pieśni, transpozycja). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = Piesn.esc;

  // ---------- Ustawienia zapisywane w telefonie/przeglądarce ----------
  const MAGAZYN = 'spiewnik.v2';
  const domyslne = {
    sort: 'tytul', zrodlo: '', ulubione: [], transpozycje: {}, rozmiar: 18,
    akordy: true, notacja: 'pl', motyw: null,
  };
  let ust;
  try { ust = Object.assign({}, domyslne, JSON.parse(localStorage.getItem(MAGAZYN) || 'null') || {}); }
  catch (e) { ust = Object.assign({}, domyslne); }
  const zapisz = () => { try { localStorage.setItem(MAGAZYN, JSON.stringify(ust)); } catch (e) { /* tryb prywatny */ } };

  // ---------- Dane ----------
  const piesni = (window.PIESNI || []).map((p, i) => ({
    ...p,
    numer: String(p.numer != null ? p.numer : i + 1),
    _szukaj: normalizuj(p.numer + ' ' + p.tytul + ' ' + usunAkordy(p.tekst)),
    _tytul: normalizuj(p.tytul),
  }));
  const KOLEJNOSC = { sc: 0, su: 1, goldy: 2, sp: 3 };
  const NAZWY = { sc: 'Śpiewnik Ciechanowski', su: 'Śpiewnik Ustroń', goldy: 'Goldy', sp: 'Śpiewnik Pielgrzyma' };
  const SKROTY = { sc: 'SC', su: 'SU', goldy: 'G', sp: 'SP' };
  const kol = (p) => (KOLEJNOSC[p.zrodlo] != null ? KOLEJNOSC[p.zrodlo] : 9);
  const liczba = (p) => parseInt(p.numer.replace(/\D/g, ''), 10) || 0;

  // przeniesienie ulubionych i transpozycji ze starej wersji (numery 001–203 → SU1–SU203)
  try {
    const stare = JSON.parse(localStorage.getItem('spiewnik.v1') || 'null');
    if (stare && !localStorage.getItem(MAGAZYN)) {
      const mapa = {};
      piesni.forEach((p) => { if (p.stary) mapa[p.stary] = p.numer; });
      const nowy = (nr) => mapa[nr] || nr;
      ust.ulubione = (stare.ulubione || []).map(nowy);
      Object.entries(stare.transpozycje || {}).forEach(([nr, n]) => { ust.transpozycje[nowy(nr)] = n; });
      ['rozmiar', 'akordy', 'notacja', 'motyw'].forEach((k) => { if (stare[k] != null) ust[k] = stare[k]; });
      zapisz();
    }
  } catch (e) { /* bez migracji */ }

  function normalizuj(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/ł/g, 'l').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function usunAkordy(t) {
    return t.split('\n').map((l) => Piesn.podzielLinie(l, 'pl').tekst).join('\n').replace(/\[[^\]]*\]/g, '');
  }

  // ---------- Motyw ----------
  function ustawMotyw() {
    const ciemny = ust.motyw ? ust.motyw === 'ciemny' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.motyw = ciemny ? 'ciemny' : 'jasny';
  }
  function przelaczMotyw() {
    ust.motyw = document.documentElement.dataset.motyw === 'ciemny' ? 'jasny' : 'ciemny';
    zapisz(); ustawMotyw();
  }
  ustawMotyw();
  $('btnMotyw').onclick = przelaczMotyw;
  $('btnMotyw2').onclick = przelaczMotyw;

  // ---------- Lista ----------
  let tylkoUlubione = false;
  let widoczne = [];

  function posortowane() {
    // widok ogólny: każda pieśń raz (bez duplikatów z innych śpiewników)
    const arr = piesni.filter((p) => (ust.zrodlo ? p.zrodlo === ust.zrodlo : p.glowna));
    if (ust.sort === 'tytul') arr.sort((a, b) => a._tytul.localeCompare(b._tytul, 'pl') || kol(a) - kol(b));
    else arr.sort((a, b) => kol(a) - kol(b) || liczba(a) - liczba(b));
    return arr;
  }

  function fragment(p, slowa) {
    // pokazuje linijkę tekstu z trafieniem (gdy nie trafiliśmy w tytuł)
    const linie = usunAkordy(p.tekst).split('\n');
    for (const l of linie) {
      const n = normalizuj(l);
      if (slowa.every((s) => n.includes(s))) {
        return esc(l.trim().slice(0, 90));
      }
    }
    return '';
  }

  function rysujListe() {
    const q = normalizuj($('szukaj').value);
    const slowa = q ? q.split(' ') : [];
    $('btnWyczysc').hidden = !q;
    const RE_NR = /^(sc|su|sp|p|g)? ?\d+$/;
    const szukNr = RE_NR.test(q);
    // szukanie po numerze obejmuje wszystkie śpiewniki (także duplikaty)
    const baza = szukNr && !ust.zrodlo ? piesni.slice().sort((a, b) => kol(a) - kol(b) || liczba(a) - liczba(b)) : posortowane();
    widoczne = baza.filter((p) => {
      if (tylkoUlubione && !ust.ulubione.includes(p.numer)) return false;
      if (!slowa.length) return true;
      if (szukNr) {
        const cyfry = q.replace(/\D/g, '').replace(/^0+/, '') || '0';
        const nr = String(liczba(p));
        const pref = (q.match(/^[a-z]+/) || [''])[0];
        const zPref = { sc: 'sc', su: 'su', sp: 'sp', p: 'sp', g: 'goldy' }[pref];
        if (zPref) return p.zrodlo === zPref && nr === cyfry;
        return nr === cyfry;
      }
      return slowa.every((s) => p._szukaj.includes(s));
    });
    if (slowa.length && !szukNr) {
      const ocena = (p) => {
        const t = normalizuj(p.numer + ' ' + p.tytul);
        if (p._tytul.startsWith(q)) return 0;
        if (t.includes(q)) return 1;
        if (slowa.every((x) => t.includes(x))) return 2;
        if (p._szukaj.includes(q)) return 3;
        return 4;
      };
      // najpierw SC, potem SU, Goldy, na końcu SP
      widoczne = widoczne.map((p, i) => [kol(p), ocena(p), i, p])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map((x) => x[3]);
    }
    $('licznik').textContent = widoczne.length + (ust.zrodlo ? ' pieśni · ' + NAZWY[ust.zrodlo] : ' pieśni · wszystkie śpiewniki, bez powtórzeń');
    const ul = $('listaPiesni');
    if (!widoczne.length) {
      ul.innerHTML = '<li class="pusto">' + (tylkoUlubione && !slowa.length
        ? 'Nie masz jeszcze ulubionych. Otwórz pieśń i stuknij ☆.' : 'Nic nie znaleziono.') + '</li>';
      return;
    }
    ul.innerHTML = widoczne.map((p) => {
      const tytulTrafiony = !slowa.length || slowa.every((s) => normalizuj(p.numer + ' ' + p.tytul).includes(s));
      const fr = tytulTrafiony ? '' : fragment(p, slowa);
      return '<li data-nr="' + esc(p.numer) + '"><span class="nr">' + esc((SKROTY[p.zrodlo] || '') + ' ' + liczba(p)) + '</span>' +
        '<span class="tyt">' + esc(p.tytul) + (fr ? '<span class="fragment">' + fr + '</span>' : '') + '</span>' +
        (ust.ulubione.includes(p.numer) ? '<span class="gw">★</span>' : '') + '</li>';
    }).join('');
  }

  $('listaPiesni').onclick = (e) => {
    const li = e.target.closest('li[data-nr]');
    if (li) location.hash = '#/p/' + encodeURIComponent(li.dataset.nr);
  };
  $('szukaj').oninput = rysujListe;
  $('szukaj').onkeydown = (e) => {
    if (e.key === 'Enter' && widoczne.length) location.hash = '#/p/' + encodeURIComponent(widoczne[0].numer);
  };
  $('btnWyczysc').onclick = () => { $('szukaj').value = ''; rysujListe(); $('szukaj').focus(); };
  document.querySelectorAll('[data-sort]').forEach((b) => {
    b.classList.toggle('aktywny', b.dataset.sort === ust.sort);
    b.onclick = () => {
      ust.sort = b.dataset.sort; zapisz();
      document.querySelectorAll('[data-sort]').forEach((x) => x.classList.toggle('aktywny', x === b));
      rysujListe();
    };
  });
  document.querySelectorAll('[data-zrodlo]').forEach((b) => {
    b.classList.toggle('aktywny', b.dataset.zrodlo === ust.zrodlo);
    b.onclick = () => {
      ust.zrodlo = b.dataset.zrodlo; zapisz();
      document.querySelectorAll('[data-zrodlo]').forEach((x) => x.classList.toggle('aktywny', x === b));
      rysujListe();
    };
  });
  $('btnUlubione').onclick = () => {
    tylkoUlubione = !tylkoUlubione;
    $('btnUlubione').setAttribute('aria-pressed', tylkoUlubione);
    rysujListe();
  };

  // ---------- Widok pieśni ----------
  let biezaca = null;

  function rysujPiesn() {
    const p = biezaca;
    const n = ust.transpozycje[p.numer] || 0;
    document.documentElement.style.setProperty('--rozmiar', ust.rozmiar + 'px');
    $('tytulPiesni').textContent = (SKROTY[p.zrodlo] || '') + ' ' + liczba(p) + '. ' + p.tytul;
    $('piesn').dataset.tytul = p.numer + '. ' + p.tytul;
    document.title = p.tytul + ' · Śpiewnik';
    $('trescPiesni').innerHTML = Piesn.renderuj(p, { akordy: ust.akordy, transpozycja: n, notacja: ust.notacja });
    const nazwyZrodel = NAZWY;
    const rel = (p.rel || []).filter((nr) => piesni.some((x) => x.numer === nr));
    const info = [];
    info.push(esc(NAZWY[p.zrodlo] || ''));
    if (p.album) info.push('Album: ' + esc(p.album));
    if (p.autor) info.push(esc(p.autor));
    if (p.werset) info.push(esc(p.werset));
    if (rel.length) {
      info.push('Ta sama pieśń także jako: ' + rel.map((nr) => {
        const x = piesni.find((y) => y.numer === nr);
        return '<a href="#/p/' + encodeURIComponent(nr) + '">' + esc((SKROTY[x.zrodlo] || '') + ' ' + liczba(x)) + '</a> <small>(' + esc(nazwyZrodel[x.zrodlo] || '') + ')</small>';
      }).join(', '));
    }
    $('werset').innerHTML = info.join('<br>');

    const pierwszy = Piesn.pierwszyAkord(p);
    const ton = $('btnTonacja');
    if (pierwszy) {
      const teraz = Akordy.nazwaTonacji(Akordy.transponuj(pierwszy, n), ust.notacja);
      ton.textContent = teraz + (n ? ' (' + (n > 0 ? '+' : '') + n + ')' : '');
    } else {
      ton.textContent = n ? (n > 0 ? '+' : '') + n : 'oryginał';
    }
    ton.classList.toggle('zmieniona', !!n);
    const maAkordy = !!pierwszy;
    document.querySelector('.transpozycja').hidden = !ust.akordy || !maAkordy;
    $('btnAkordy').hidden = !maAkordy;

    const ulub = ust.ulubione.includes(p.numer);
    $('btnUlub').textContent = ulub ? '★' : '☆';
    $('btnUlub').setAttribute('aria-label', ulub ? 'Usuń z ulubionych' : 'Dodaj do ulubionych');
    $('btnAkordy').setAttribute('aria-pressed', ust.akordy);
    $('selNotacja').value = ust.notacja;

    const lista = widoczne.some((x) => x.numer === biezaca.numer) ? widoczne : posortowane();
    const i = lista.findIndex((x) => x.numer === p.numer);
    $('btnPoprzednia').disabled = i <= 0;
    $('btnNastepna').disabled = i < 0 || i >= lista.length - 1;
  }

  function sasiednia(krok) {
    const lista = widoczne.some((x) => x.numer === biezaca.numer) ? widoczne : posortowane();
    const i = lista.findIndex((x) => x.numer === biezaca.numer);
    const nast = lista[i + krok];
    if (nast) location.replace('#/p/' + encodeURIComponent(nast.numer));
  }

  function transponuj(krok) {
    const nr = biezaca.numer;
    let n = (ust.transpozycje[nr] || 0) + krok;
    if (n > 11) n -= 12; if (n < -11) n += 12;
    if (n) ust.transpozycje[nr] = n; else delete ust.transpozycje[nr];
    zapisz(); rysujPiesn();
  }

  $('btnGora').onclick = () => transponuj(1);
  $('btnDol').onclick = () => transponuj(-1);
  $('btnTonacja').onclick = () => { delete ust.transpozycje[biezaca.numer]; zapisz(); rysujPiesn(); };
  $('btnWiecej').onclick = () => { ust.rozmiar = Math.min(40, ust.rozmiar + 2); zapisz(); rysujPiesn(); };
  $('btnMniej').onclick = () => { ust.rozmiar = Math.max(12, ust.rozmiar - 2); zapisz(); rysujPiesn(); };
  $('btnAkordy').onclick = () => { ust.akordy = !ust.akordy; zapisz(); rysujPiesn(); };
  $('selNotacja').onchange = (e) => { ust.notacja = e.target.value; zapisz(); rysujPiesn(); };
  $('btnUlub').onclick = () => {
    const nr = biezaca.numer;
    ust.ulubione = ust.ulubione.includes(nr) ? ust.ulubione.filter((x) => x !== nr) : ust.ulubione.concat(nr);
    zapisz(); rysujPiesn();
  };
  $('btnWiecejOpcji').onclick = () => {
    const o = $('opcje'); o.hidden = !o.hidden;
    $('btnWiecejOpcji').setAttribute('aria-expanded', !o.hidden);
  };
  $('btnWstecz').onclick = () => {
    if (history.length > 1 && sessionStorage.getItem('zListy')) history.back(); else location.hash = '#/';
  };
  $('btnPoprzednia').onclick = () => sasiednia(-1);
  $('btnNastepna').onclick = () => sasiednia(1);
  $('btnDrukuj').onclick = () => window.print();
  $('btnLink').onclick = async () => {
    const url = location.href;
    try {
      if (navigator.share && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ title: biezaca.tytul, url });
      } else {
        await navigator.clipboard.writeText(url); pokaz('Link skopiowany');
      }
    } catch (e) { /* anulowano */ }
  };

  // Przesuwanie palcem: w lewo = następna, w prawo = poprzednia
  let dotyk = null;
  $('trescPiesni').addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) dotyk = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: true });
  $('trescPiesni').addEventListener('touchend', (e) => {
    if (!dotyk) return;
    const dx = e.changedTouches[0].clientX - dotyk.x;
    const dy = e.changedTouches[0].clientY - dotyk.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50 && Date.now() - dotyk.t < 600) sasiednia(dx < 0 ? 1 : -1);
    dotyk = null;
  });

  // Klawiatura (komputer): strzałki
  document.addEventListener('keydown', (e) => {
    if ($('piesn').hidden || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    if (e.key === 'ArrowRight') sasiednia(1);
    else if (e.key === 'ArrowLeft') sasiednia(-1);
    else if (e.key === 'ArrowUp' && e.altKey) { e.preventDefault(); transponuj(1); }
    else if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); transponuj(-1); }
    else if (e.key === 'Escape') location.hash = '#/';
  });

  // Ekran nie gaśnie podczas śpiewania (jeśli telefon to wspiera)
  let blokada = null;
  async function nieGasnij(wl) {
    try {
      if (wl && 'wakeLock' in navigator && !blokada) {
        blokada = await navigator.wakeLock.request('screen');
        blokada.addEventListener('release', () => { blokada = null; });
      } else if (!wl && blokada) { await blokada.release(); blokada = null; }
    } catch (e) { /* brak wsparcia */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !$('piesn').hidden) nieGasnij(true);
  });

  // ---------- Komunikaty ----------
  let tKom;
  function pokaz(t) {
    const k = $('komunikat'); k.textContent = t; k.hidden = false;
    clearTimeout(tKom); tKom = setTimeout(() => { k.hidden = true; }, 1800);
  }

  // ---------- Routing (#/ i #/p/numer) ----------
  let pozycjaListy = 0;
  function trasa() {
    const m = location.hash.match(/^#\/p\/(.+)$/);
    const p = m && piesni.find((x) => x.numer === decodeURIComponent(m[1]));
    if (p) {
      if (!$('lista').hidden) { pozycjaListy = scrollY; sessionStorage.setItem('zListy', '1'); }
      biezaca = p;
      $('lista').hidden = true; $('piesn').hidden = false;
      $('opcje').hidden = true;
      rysujPiesn(); scrollTo(0, 0); nieGasnij(true);
    } else {
      biezaca = null;
      $('piesn').hidden = true; $('lista').hidden = false;
      document.title = 'Śpiewnik';
      rysujListe(); scrollTo(0, pozycjaListy); nieGasnij(false);
    }
  }
  window.addEventListener('hashchange', trasa);
  trasa();

  // ---------- Praca bez internetu (gdy strona jest na serwerze) ----------
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
