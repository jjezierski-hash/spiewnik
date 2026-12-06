/* Śpiewnik – logika aplikacji (lista, wyszukiwanie, widok pieśni, transpozycja). */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const esc = Piesn.esc;

  // ---------- Ustawienia zapisywane w telefonie/przeglądarce ----------
  const MAGAZYN = 'spiewnik.v1';
  const domyslne = {
    sort: 'numer', zrodlo: '', ulubione: [], transpozycje: {}, rozmiar: 18,
    akordy: true, notacja: 'pl', motyw: null,
  };
  let ust;
  try { ust = Object.assign({}, domyslne, JSON.parse(localStorage.getItem(MAGAZYN) || '{}')); }
  catch (e) { ust = Object.assign({}, domyslne); }
  const zapisz = () => { try { localStorage.setItem(MAGAZYN, JSON.stringify(ust)); } catch (e) { /* tryb prywatny */ } };

  // ---------- Dane ----------
  const piesni = (window.PIESNI || []).map((p, i) => ({
    ...p,
    numer: String(p.numer != null ? p.numer : i + 1),
    _szukaj: normalizuj(p.numer + ' ' + p.tytul + ' ' + usunAkordy(p.tekst)),
  }));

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
    const arr = piesni.slice();
    if (ust.sort === 'tytul') arr.sort((a, b) => a.tytul.localeCompare(b.tytul, 'pl'));
    else arr.sort((a, b) => a.numer.localeCompare(b.numer, 'pl', { numeric: true }));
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
    widoczne = posortowane().filter((p) => {
      if (tylkoUlubione && !ust.ulubione.includes(p.numer)) return false;
      if (ust.zrodlo && p.zrodlo !== ust.zrodlo) return false;
      if (!slowa.length) return true;
      if (/^(sp|p|g)? ?\d+$/.test(q)) {
        const cyfry = q.replace(/\D/g, '').replace(/^0+/, '') || '0';
        const nr = p.numer.replace(/\D/g, '').replace(/^0+/, '');
        if (/^(sp|p)/.test(q)) return p.zrodlo === 'pielgrzym' && nr === cyfry;
        if (/^g/.test(q)) return p.zrodlo === 'goldy' && nr === cyfry;
        return nr === cyfry || nr.startsWith(cyfry) || p._szukaj.includes(q);
      }
      return slowa.every((s) => p._szukaj.includes(s));
    });
    if (slowa.length && !/^(sp|p|g)? ?\d+$/.test(q)) {
      const ocena = (p) => {
        const t = normalizuj(p.numer + ' ' + p.tytul);
        if (t.includes(q)) return 0;
        if (slowa.every((x) => t.includes(x))) return 1;
        if (p._szukaj.includes(q)) return 2;
        return 3;
      };
      // najpierw główny śpiewnik, potem Goldy, na końcu Śpiewnik Pielgrzyma
      const kolejnosc = { roxroth: 0, goldy: 1, pielgrzym: 2 };
      const kol = (p) => (kolejnosc[p.zrodlo] != null ? kolejnosc[p.zrodlo] : 3);
      widoczne = widoczne.map((p, i) => [kol(p), ocena(p), i, p])
        .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map((x) => x[3]);
    }
    $('licznik').textContent = widoczne.length + ' z ' + piesni.length;
    const ul = $('listaPiesni');
    if (!widoczne.length) {
      ul.innerHTML = '<li class="pusto">' + (tylkoUlubione && !slowa.length
        ? 'Nie masz jeszcze ulubionych. Otwórz pieśń i stuknij ☆.' : 'Nic nie znaleziono.') + '</li>';
      return;
    }
    ul.innerHTML = widoczne.map((p) => {
      const tytulTrafiony = !slowa.length || slowa.every((s) => normalizuj(p.numer + ' ' + p.tytul).includes(s));
      const fr = tytulTrafiony ? '' : fragment(p, slowa);
      return '<li data-nr="' + esc(p.numer) + '"><span class="nr">' + esc(p.numer) + '</span>' +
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
    $('tytulPiesni').textContent = p.numer + '. ' + p.tytul;
    $('piesn').dataset.tytul = p.numer + '. ' + p.tytul;
    document.title = p.tytul + ' · Śpiewnik';
    $('trescPiesni').innerHTML = Piesn.renderuj(p, { akordy: ust.akordy, transpozycja: n, notacja: ust.notacja });
    const nazwyZrodel = { roxroth: 'Uwielbienie', pielgrzym: 'Śpiewnik Pielgrzyma', goldy: 'Goldy' };
    const rel = (p.rel || []).filter((nr) => piesni.some((x) => x.numer === nr));
    const info = [];
    if (p.album) info.push('Album: ' + esc(p.album));
    if (p.autor) info.push(esc(p.autor));
    if (p.werset) info.push(esc(p.werset));
    if (rel.length) {
      info.push('Ta sama pieśń także jako: ' + rel.map((nr) => {
        const x = piesni.find((y) => y.numer === nr);
        return '<a href="#/p/' + encodeURIComponent(nr) + '">' + esc(nr) + '</a> <small>(' + esc(nazwyZrodel[x.zrodlo] || '') + ')</small>';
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
