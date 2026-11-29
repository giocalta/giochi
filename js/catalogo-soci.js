// ==========================================
// NAVIGAZIONE, CATALOGO, PREFERITI E AREA SOCI
// ==========================================
function cambiaSezione(sezione) {
  const tutteLeSezioni = [
    'viewHome',
    'viewCatalogo',
    'viewGalleria',
    'viewPreferiti',
    'viewRegistrazione',
    'viewStaff',
    'viewInfo',
    'viewContatti',
    'viewGioco',
    'viewEvento'
  ];

  tutteLeSezioni.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });

  const mappaNav = {
    home: 'nav-home',
    catalogo: 'nav-catalogo',
    galleria: 'nav-galleria',
    preferiti: 'nav-preferiti',
    registrazione: 'nav-registrazione',
    staff: 'nav-staff'
  };

  Object.keys(mappaNav).forEach(key => {
    const btn = document.getElementById(mappaNav[key]);
    if (!btn) return;
    if (key === sezione) {
      btn.className = 'px-2.5 py-1.5 rounded font-bold transition-all bg-white text-orange-600 shadow-sm flex items-center gap-1.5';
    } else {
      btn.className = 'px-2.5 py-1.5 rounded font-semibold transition-all text-amber-100 hover:text-white hover:bg-white/10 flex items-center gap-1.5 relative';
    }
  });

  const stickyContainer = document.getElementById('stickySearchContainer');
  if (stickyContainer) {
    if (sezione === 'catalogo') stickyContainer.classList.remove('hidden');
    else stickyContainer.classList.add('hidden');
  }

  const mappaView = {
    home: 'viewHome',
    catalogo: 'viewCatalogo',
    galleria: 'viewGalleria',
    preferiti: 'viewPreferiti',
    registrazione: 'viewRegistrazione',
    staff: 'viewStaff',
    info: 'viewInfo',
    contatti: 'viewContatti'
  };

  const targetId = mappaView[sezione] || 'viewHome';
  const targetEl = document.getElementById(targetId);
  if (targetEl) targetEl.classList.remove('hidden');

  if (sezione === 'catalogo') {
    applicaFiltri();
  } else if (sezione === 'preferiti') {
    renderPreferiti();
  } else if (sezione === 'galleria') {
    if (typeof renderGalleria === 'function') renderGalleria();
  } else if (sezione === 'registrazione') {
    verificaStatoSessioneSocio();
  } else if (sezione === 'staff' && typeof window.aggiornaVistaStaff === 'function') {
    window.aggiornaVistaStaff();
  }

  window.scrollTo(0, 0);
}

function apriCatalogoPuro() {
  cambiaSezione('catalogo');
}

function gestisciClickAreaSoci() {
  cambiaSezione('registrazione');
}

function tornaIndietroDaGioco() {
  cambiaSezione(ultimaSezioneVisitata || 'catalogo');
  setTimeout(() => {
    window.scrollTo(0, savedScrollPosition || 0);
  }, 50);
}

window.addEventListener('popstate', function(event) {
  if (event.state && event.state.vista === 'dettaglio' && event.state.giocoId) {
    mostraDettaglioGioco(event.state.giocoId, true);
  } else {
    const viewGioco = document.getElementById('viewGioco');
    if (viewGioco && !viewGioco.classList.contains('hidden')) {
      cambiaSezione(ultimaSezioneVisitata || 'catalogo');
    }
  }
});

function toggleFiltersModal() {
  const modal = document.getElementById('filterModal');
  if (modal) modal.classList.toggle('hidden');
}

function resetFilters() {
  const boxVisibile = document.getElementById('searchBoxVisibile');
  const hiddenInput = document.getElementById('searchInput');
  if (boxVisibile) boxVisibile.textContent = '';
  if (hiddenInput) hiddenInput.value = '';

  const defaults = {
    playersFilter: '',
    mainCategoryFilter: '',
    specificCategoryFilter: '',
    statusFilter: '',
    difficultyFilter: '',
    minRatingFilter: '',
    timeFilter: '',
    sortOrder: 'recenti'
  };

  Object.keys(defaults).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = defaults[id];
  });

  applicaFiltri();
}

window.getLinkSezioneGiocalta = function(sezione) {
  const base = window.location.href.split('#')[0];
  return sezione ? `${base}#${sezione}` : base;
};

// ==========================================
// PREFERITI LOCALI E CLASSIFICA GLOBALE
// ==========================================
function aggiornaContatorePreferiti() {
  const badge = document.getElementById('prefCounterBadge');
  if (!badge) return;
  if (preferitiIds.length > 0) {
    badge.textContent = String(preferitiIds.length);
    badge.classList.remove('hidden');
  } else {
    badge.classList.add('hidden');
  }
}

function togglePreferito(idGioco, event) {
  if (event) event.stopPropagation();
  const idx = preferitiIds.indexOf(idGioco);
  const aggiunto = idx === -1;

  if (aggiunto) {
    preferitiIds.push(idGioco);
  } else {
    preferitiIds.splice(idx, 1);
  }

  localStorage.setItem('giocalta_preferiti', JSON.stringify(preferitiIds));
  aggiornaContatorePreferiti();

  const gioco = giochiData.find(g => g.id === idGioco);
  if (gioco) {
    const attuale = preferitiGlobaliMap[idGioco] || 0;
    preferitiGlobaliMap[idGioco] = Math.max(0, attuale + (aggiunto ? 1 : -1));
    chiamaAppsScript({
      action: 'votaPreferito',
      idGioco: idGioco,
      titolo: gioco.titolo,
      delta: aggiunto ? 1 : -1
    }).catch(() => {});
  }

  renderPiuVotati();
  applicaFiltri();
  renderPreferiti();
  renderPreferitiAreaPersonale();

  const viewGioco = document.getElementById('viewGioco');
  if (viewGioco && !viewGioco.classList.contains('hidden')) {
    mostraDettaglioGioco(idGioco, false);
  }
}

function caricaPreferitiGlobali() {
  fetch(APPS_SCRIPT_URL + '?action=getPreferitiGlobali')
    .then(r => r.json())
    .then(data => {
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        preferitiGlobaliMap = data;
      } else if (Array.isArray(data)) {
        const map = {};
        data.forEach(r => {
          if (Array.isArray(r) && r[0]) map[String(r[0]).trim()] = parseInt(r[1], 10) || 0;
        });
        preferitiGlobaliMap = map;
      }
      renderPiuVotati();
      applicaFiltri();
    })
    .catch(() => {
      renderPiuVotati();
    });
}

function renderPiuVotati() {
  const gridFav = document.getElementById('piuVotatiGrid');
  if (!gridFav) return;
  gridFav.innerHTML = '';

  if (!Array.isArray(giochiData) || giochiData.length === 0) {
    gridFav.innerHTML = '<p class="text-xs text-slate-400 py-2">Caricamento giochi...</p>';
    return;
  }

  const ordinati = [...giochiData]
    .sort((a, b) => (preferitiGlobaliMap[b.id] || 0) - (preferitiGlobaliMap[a.id] || 0))
    .slice(0, 10);

  ordinati.forEach(function(g) {
    const isPref = preferitiIds.includes(g.id);
    const heartSvg = isPref
      ? '<svg class="w-4 h-4 text-rose-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
      : '<svg class="w-4 h-4 text-rose-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>';
    const numVotiGlobali = preferitiGlobaliMap[g.id] || 0;

    const card = document.createElement('div');
    card.className = 'bg-white border border-amber-200/80 shadow-sm w-[280px] md:w-[320px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all relative rounded-xl';
    card.onclick = function() {
      savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
      ultimaSezioneVisitata = 'home';
      window.history.pushState({ vista: 'dettaglio', giocoId: g.id }, '', '');
      mostraDettaglioGioco(g.id, true);
    };
    card.innerHTML = `
      <div class="h-44 md:h-52 bg-slate-100 overflow-hidden relative shadow-inner">
        <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300" onerror="this.src='https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80'">
        <button type="button" onclick="togglePreferito('${escapeHtml(g.id)}', event)" class="absolute top-2 right-2 bg-white/90 backdrop-blur-sm p-1.5 rounded-full shadow-md z-20 flex items-center justify-center"><span>${heartSvg}</span></button>
        <span class="absolute bottom-2 left-2 bg-rose-600 text-white text-[11px] px-2 py-0.5 font-black shadow flex items-center gap-1 rounded">
          <svg class="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>${numVotiGlobali} voti
        </span>
      </div>
      <div class="p-3.5 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <span class="text-[10px] font-bold text-orange-600 uppercase tracking-wide block truncate">${escapeHtml(g.tipo)}</span>
          <h4 class="font-extrabold text-slate-800 text-sm mt-1 truncate group-hover:text-orange-600 transition-colors">${escapeHtml(g.titolo)}</h4>
          <p class="text-xs text-slate-500 mt-0.5 flex items-center gap-3">
            <span>👥 ${escapeHtml(g.persone)}</span>
            <span>⏱ ${escapeHtml(g.tempo)}</span>
          </p>
        </div>
      </div>
    `;
    gridFav.appendChild(card);
  });
}

// ==========================================
// RENDER GRIGLIE CATALOGO E DETTAGLIO GIOCO
// ==========================================
function renderGrigliaGiochi(lista, containerId) {
  const gridEl = document.getElementById(containerId);
  if (!gridEl) return;
  gridEl.innerHTML = '';

  if (!Array.isArray(lista) || lista.length === 0) {
    gridEl.innerHTML = '<p class="col-span-full text-center text-slate-400 py-12 text-xs font-medium">Nessun gioco trovato in questa sezione.</p>';
    return;
  }

  lista.forEach(function(g) {
    const isPref = preferitiIds.includes(g.id);
    const heartSvg = isPref
      ? '<svg class="w-4 h-4 text-rose-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
      : '<svg class="w-4 h-4 text-rose-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>';
    const numVotiGlobali = preferitiGlobaliMap[g.id] || 0;

    const statusBadge = g.disponibile
      ? '<span class="bg-emerald-100 text-emerald-800 text-[10px] md:text-xs px-2 py-0.5 font-bold shadow-sm rounded">Disp.</span>'
      : '<span class="bg-rose-100 text-rose-800 text-[10px] md:text-xs px-2 py-0.5 font-bold shadow-sm rounded">Nolegg.</span>';

    const tutorialIcon = g.tutorial
      ? `<a href="${escapeHtml(g.tutorial)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" class="absolute top-2 left-2 bg-red-600 text-white w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shadow-md z-10" title="Guarda Tutorial">▶</a>`
      : '';

    const card = document.createElement('div');
    card.className = 'bg-white shadow-sm border border-amber-200/60 rounded-xl overflow-hidden flex flex-row md:flex-col items-center md:items-stretch hover:shadow-lg transition-all cursor-pointer group h-36 md:h-auto p-2 md:p-0 gap-3.5 md:gap-0 relative';
    card.onclick = function() {
      savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
      ultimaSezioneVisitata = containerId === 'preferitiGrid' ? 'preferiti' : 'catalogo';
      window.history.pushState({ vista: 'dettaglio', giocoId: g.id }, '', '');
      mostraDettaglioGioco(g.id, true);
    };

    card.innerHTML = `
      <div class="w-32 md:w-full h-full md:h-52 bg-slate-200 overflow-hidden relative shrink-0 rounded-lg md:rounded-none">
        <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300" onerror="this.src='https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80';">
        ${tutorialIcon}
        <button type="button" onclick="togglePreferito('${escapeHtml(g.id)}', event)" class="absolute bottom-2 right-2 bg-white/90 backdrop-blur-sm p-1.5 rounded-full shadow-md z-20 flex items-center justify-center"><span>${heartSvg}</span></button>
        <div class="absolute top-2 right-2 z-10">${statusBadge}</div>
      </div>
      <div class="flex-grow min-w-0 flex flex-col justify-between p-0 md:p-4 py-1.5 md:py-4 pr-2 md:pr-4">
        <div>
          <div class="flex items-center justify-between gap-1 mb-1">
            <span class="text-[11px] md:text-xs font-bold text-orange-600 uppercase tracking-wide truncate">${escapeHtml(g.tipo)}</span>
            <span class="text-[11px] font-extrabold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded flex items-center gap-1">♥ ${numVotiGlobali}</span>
          </div>
          <h3 class="text-sm md:text-base font-extrabold text-slate-800 leading-snug group-hover:text-orange-600 truncate">${escapeHtml(g.titolo)}</h3>
        </div>
        <div class="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 md:mt-3">
          <span class="flex items-center gap-2 font-semibold text-slate-700">
            <span>👥 ${escapeHtml(g.persone)}</span>
            <span class="text-slate-300">|</span>
            <span>⏱ ${escapeHtml(g.tempo)}</span>
          </span>
          <span class="text-xs font-bold text-orange-600">Dettagli ➔</span>
        </div>
      </div>
    `;
    gridEl.appendChild(card);
  });
}

function renderGiochi(lista) {
  renderGrigliaGiochi(lista, 'gamesGrid');
}

function renderPreferiti() {
  renderGrigliaGiochi(giochiData.filter(g => preferitiIds.includes(g.id)), 'preferitiGrid');
}

function renderPreferitiAreaPersonale() {
  const grid = document.getElementById('preferitiAreaGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const preferitiLista = giochiData.filter(g => preferitiIds.includes(g.id)).slice(0, 4);
  if (preferitiLista.length === 0) {
    grid.innerHTML = '<p class="col-span-full text-xs text-slate-400 py-2">Nessun gioco preferito salvato.</p>';
    return;
  }

  preferitiLista.forEach(g => {
    const div = document.createElement('div');
    div.className = 'bg-amber-50/60 p-2 border border-amber-200 rounded-lg flex items-center gap-2 cursor-pointer hover:bg-amber-100 transition-colors';
    div.onclick = () => {
      savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
      ultimaSezioneVisitata = 'registrazione';
      window.history.pushState({ vista: 'dettaglio', giocoId: g.id }, '', '');
      mostraDettaglioGioco(g.id, true);
    };
    div.innerHTML = `
      <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-10 h-10 object-cover rounded shrink-0">
      <div class="min-w-0">
        <h4 class="font-bold text-slate-800 text-xs truncate">${escapeHtml(g.titolo)}</h4>
        <span class="text-[10px] text-orange-600">${escapeHtml(g.tipo)}</span>
      </div>
    `;
    grid.appendChild(div);
  });
}

function mostraDettaglioGioco(idGioco, scrollInCima) {
  const gioco = giochiData.find(g => g.id === idGioco);
  if (!gioco) return;

  ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewEvento'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  const viewGioco = document.getElementById('viewGioco');
  if (viewGioco) viewGioco.classList.remove('hidden');

  const stickyContainer = document.getElementById('stickySearchContainer');
  if (stickyContainer) stickyContainer.classList.add('hidden');

  const container = document.getElementById('dettaglioGiocoContainer');
  if (!container) return;

  const isPref = preferitiIds.includes(gioco.id);
  const heartBtnText = isPref ? '♥ Rimuovi dai Preferiti' : '♡ Aggiungi ai Preferiti';

  const statusBadge = gioco.disponibile
    ? '<span class="bg-emerald-100 text-emerald-800 text-xs px-3 py-1.5 font-bold rounded-lg">✓ Disponibile per prestito soci</span>'
    : '<span class="bg-rose-100 text-rose-800 text-xs px-3 py-1.5 font-bold rounded-lg">⏳ Attualmente in prestito</span>';

  const msgWA = encodeURIComponent(`Ciao GIOCALTA! Vorrei richiedere in prestito socio il gioco "${gioco.titolo}". È disponibile?`);
  const urlWA = `https://wa.me/${NUMERO_WHATSAPP}?text=${msgWA}`;
  const btnWA = gioco.disponibile
    ? `<a href="${urlWA}" target="_blank" rel="noopener noreferrer" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-6 rounded-xl flex items-center justify-center gap-2.5 transition-all shadow-md text-sm">💬 Richiedi Prestito su WhatsApp</a>`
    : '<button type="button" disabled class="w-full bg-slate-200 text-slate-400 font-bold py-3.5 px-6 rounded-xl cursor-not-allowed flex items-center justify-center gap-2.5 text-sm">🚫 Attualmente in Prestito</button>';

  const tutorialBtn = gioco.tutorial
    ? `<a href="${escapeHtml(gioco.tutorial)}" target="_blank" rel="noopener noreferrer" class="w-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 text-sm transition-all">▶ Guarda Tutorial su YouTube</a>`
    : '';

  container.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-0">
      <div class="md:col-span-5 bg-amber-50/50 p-4 flex items-center justify-center relative min-h-[280px] md:min-h-[420px] border-b md:border-b-0 md:border-r border-amber-100">
        <img src="${escapeHtml(gioco.foto)}" alt="${escapeHtml(gioco.titolo)}" class="w-full max-h-[400px] object-contain object-center rounded drop-shadow-sm" onerror="this.src='https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80';">
      </div>
      <div class="md:col-span-7 p-6 md:p-8 flex flex-col justify-between space-y-6">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span class="text-xs font-bold uppercase text-orange-600 bg-orange-50 px-3 py-1 rounded-lg border border-orange-100">${escapeHtml(gioco.tipo)}</span>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="condividiPaginaGioco('${escapeHtml(gioco.id)}', '${escapeHtml(gioco.titolo)}')" class="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors">
                Condividi
              </button>
              <button type="button" onclick="togglePreferito('${escapeHtml(gioco.id)}', event)" class="bg-amber-50 hover:bg-amber-100 border border-amber-200 text-slate-800 text-xs font-bold px-3.5 py-2 rounded-lg">
                ${heartBtnText}
              </button>
              ${statusBadge}
            </div>
          </div>

          <h2 class="text-2xl md:text-3xl font-black text-slate-900 mb-5 leading-tight">${escapeHtml(gioco.titolo)}</h2>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center mb-6">
            <div class="bg-amber-50/70 p-3 rounded-xl border border-amber-100">
              <span class="text-[10px] text-slate-400 block font-semibold mb-0.5">Giocatori</span>
              <span class="font-extrabold text-slate-800 text-xs">${escapeHtml(gioco.persone)}</span>
            </div>
            ${gioco.topPersone ? `<div class="bg-amber-50/70 p-3 rounded-xl border border-amber-100"><span class="text-[10px] text-slate-400 block font-semibold mb-0.5">Top Giocatori</span><span class="font-extrabold text-slate-800 text-xs">${escapeHtml(gioco.topPersone)}</span></div>` : ''}
            <div class="bg-amber-50/70 p-3 rounded-xl border border-amber-100">
              <span class="text-[10px] text-slate-400 block font-semibold mb-0.5">Durata</span>
              <span class="font-extrabold text-slate-800 text-xs">${escapeHtml(gioco.tempo)}</span>
            </div>
            ${gioco.eta ? `<div class="bg-amber-50/70 p-3 rounded-xl border border-amber-100"><span class="text-[10px] text-slate-400 block font-semibold mb-0.5">Età</span><span class="font-extrabold text-slate-800 text-xs">${escapeHtml(gioco.eta)}+</span></div>` : ''}
            ${gioco.voto ? `<div class="bg-amber-50/70 p-3 rounded-xl border border-amber-100"><span class="text-[10px] text-slate-400 block font-semibold mb-0.5">Voto BGG</span><span class="font-extrabold text-slate-800 text-xs">★ ${escapeHtml(gioco.voto)}</span></div>` : ''}
            ${gioco.peso ? `<div class="bg-amber-50/70 p-3 rounded-xl border border-amber-100"><span class="text-[10px] text-slate-400 block font-semibold mb-0.5">Complessità</span><span class="font-extrabold text-slate-800 text-xs">${escapeHtml(gioco.peso)}</span></div>` : ''}
          </div>

          <div class="bg-amber-50/50 p-4 rounded-xl border border-amber-200/80 space-y-2">
            <h3 class="text-xs font-black text-orange-800 uppercase tracking-wider">Panoramica e Regolamento</h3>
            <p class="text-slate-700 text-xs md:text-sm leading-relaxed whitespace-pre-line">${escapeHtml(gioco.descrizione)}</p>
          </div>
        </div>

        <div class="space-y-2.5 pt-4 border-t border-slate-100">
          ${btnWA}
          ${tutorialBtn}
        </div>
      </div>
    </div>
  `;

  if (scrollInCima) window.scrollTo(0, 0);
}

function condividiPaginaGioco(idGioco, titoloGioco) {
  const baseUrl = window.location.href.split('#')[0];
  const urlCondivisione = `${baseUrl}#gioco=${encodeURIComponent(idGioco)}`;
  const testo = `Guarda "${titoloGioco}" su GIOCALTA (Ludoteca e Prestito Giochi da Tavolo a Caltagirone):`;

  if (navigator.share) {
    navigator.share({
      title: `${titoloGioco} - GIOCALTA`,
      text: testo,
      url: urlCondivisione
    }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(`${testo} ${urlCondivisione}`).then(() => {
      alert('Link del gioco copiato negli appunti!');
    });
  } else {
    prompt('Copia questo link per condividere il gioco:', urlCondivisione);
  }
}

function applicaFiltri() {
  const searchEl = document.getElementById('searchInput');
  const playersEl = document.getElementById('playersFilter');
  const mainCatEl = document.getElementById('mainCategoryFilter');
  const specCatEl = document.getElementById('specificCategoryFilter');
  const statusEl = document.getElementById('statusFilter');
  const sortEl = document.getElementById('sortOrder');
  const diffEl = document.getElementById('difficultyFilter');
  const minRatingEl = document.getElementById('minRatingFilter');
  const timeEl = document.getElementById('timeFilter');

  const textQuery = (searchEl ? searchEl.value : '').toLowerCase();
  const playersQuery = playersEl ? playersEl.value : '';
  const mainCatQuery = mainCatEl ? mainCatEl.value : '';
  const specificCatQuery = (specCatEl ? specCatEl.value : '').toLowerCase();
  const statusQuery = statusEl ? statusEl.value : '';
  const sortQuery = sortEl ? sortEl.value : 'recenti';
  const diffQuery = (diffEl ? diffEl.value : '').toLowerCase();
  const minRatingQuery = minRatingEl ? minRatingEl.value : '';
  const timeQuery = timeEl ? timeEl.value : '';

  const hasActiveFilters =
    playersQuery !== '' ||
    mainCatQuery !== '' ||
    specificCatQuery !== '' ||
    statusQuery !== '' ||
    diffQuery !== '' ||
    minRatingQuery !== '' ||
    timeQuery !== '' ||
    sortQuery !== 'recenti';

  const badge = document.getElementById('activeFiltersBadge');
  if (badge) {
    if (hasActiveFilters) badge.classList.remove('hidden');
    else badge.classList.add('hidden');
  }

  const filtrati = giochiData.filter(function(g) {
    const matchTitle = g.titolo.toLowerCase().includes(textQuery);
    const matchPlayers = playersQuery === '' || verificaCompatibilitaGiocatori(g.persone, playersQuery);

    let matchMainCat = true;
    if (mainCatQuery !== '') {
      if (g.categoriaPrincipale) {
        matchMainCat = g.categoriaPrincipale === mainCatQuery;
      } else {
        const tipoLower = g.tipo.toLowerCase();
        if (mainCatQuery === 'party') {
          matchMainCat = tipoLower.includes('party') || tipoLower.includes('filler') || tipoLower.includes('bluff') || tipoLower.includes('deduz');
        } else if (mainCatQuery === 'famiglia') {
          matchMainCat = tipoLower.includes('famiglia') || tipoLower.includes('family') || tipoLower.includes('introduttiv') || tipoLower.includes('bambin');
        } else if (mainCatQuery === 'strategia') {
          matchMainCat = tipoLower.includes('strategia') || tipoLower.includes('strategy') || tipoLower.includes('gestion') || tipoLower.includes('euro') || tipoLower.includes('piazzamento') || tipoLower.includes('economico');
        } else if (mainCatQuery === 'avventura') {
          matchMainCat = tipoLower.includes('avventura') || tipoLower.includes('tematic') || tipoLower.includes('dungeon') || tipoLower.includes('miniatur') || tipoLower.includes('ambientat') || tipoLower.includes('narrativ');
        } else if (mainCatQuery === 'cooperativo') {
          matchMainCat = tipoLower.includes('cooperat') || tipoLower.includes('collaborativ');
        } else if (mainCatQuery === 'carte') {
          matchMainCat = tipoLower.includes('carte') || tipoLower.includes('card') || tipoLower.includes('astratta') || tipoLower.includes('astratto') || tipoLower.includes('deckbuilding');
        }
      }
    }

    const matchSpecificCat = specificCatQuery === '' || g.tipo.toLowerCase().includes(specificCatQuery);

    let matchStatus = true;
    if (statusQuery === 'disponibile') matchStatus = g.disponibile;
    if (statusQuery === 'noleggiato') matchStatus = !g.disponibile;

    let matchDiff = true;
    if (diffQuery !== '') {
      const diffStr = g.difficolta.toLowerCase();
      if (diffQuery === 'semplice') matchDiff = diffStr.includes('semplice') || diffStr.includes('facile');
      else if (diffQuery === 'media') matchDiff = diffStr.includes('medi');
      else if (diffQuery === 'elevata') matchDiff = diffStr.includes('elevat') || diffStr.includes('difficile');
    }

    let matchRating = true;
    if (minRatingQuery !== '') {
      const valVoto = parseFloat(String(g.voto || '').replace(',', '.')) || 0;
      matchRating = valVoto >= parseFloat(minRatingQuery);
    }

    let matchTime = true;
    if (timeQuery !== '') {
      if (timeQuery === '120+') matchTime = g.tempoMinuti > 120;
      else matchTime = g.tempoMinuti > 0 && g.tempoMinuti <= parseInt(timeQuery, 10);
    }

    return matchTitle && matchPlayers && matchMainCat && matchSpecificCat && matchStatus && matchDiff && matchRating && matchTime;
  });

  if (sortQuery === 'recenti') filtrati.sort((a, b) => b.idFisso - a.idFisso);
  else if (sortQuery === 'az') filtrati.sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
  else if (sortQuery === 'za') filtrati.sort((a, b) => b.titolo.localeCompare(a.titolo, 'it'));
  else if (sortQuery === 'voto') filtrati.sort((a, b) => (parseFloat(b.voto) || 0) - (parseFloat(a.voto) || 0));

  renderGiochi(filtrati);
}

// ==========================================
// AREA SOCI: LOGIN, REGISTRAZIONE E NOLEGGI
// ==========================================
function generaCaptcha() {
  const n1 = Math.floor(Math.random() * 9) + 1;
  const n2 = Math.floor(Math.random() * 9) + 1;
  captchaRisultatoCorretto = n1 + n2;
  const elDomanda = document.getElementById('captchaDomanda');
  if (elDomanda) elDomanda.textContent = `${n1} + ${n2}`;
  const elInput = document.getElementById('regCaptchaRisposta');
  if (elInput) elInput.value = '';
}

function mostraTabAuth(tab) {
  ['boxFormLogin', 'boxFormRegistrazione', 'boxFormRecupero'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });

  const btnLogin = document.getElementById('tabLoginBtn');
  const btnReg = document.getElementById('tabRegBtn');

  if (btnLogin) btnLogin.className = 'flex-1 py-3 text-xs md:text-sm font-bold text-slate-500 hover:text-slate-900 bg-slate-50';
  if (btnReg) btnReg.className = 'flex-1 py-3 text-xs md:text-sm font-bold text-slate-500 hover:text-slate-900 bg-slate-50';

  if (tab === 'login') {
    document.getElementById('boxFormLogin')?.classList.remove('hidden');
    if (btnLogin) btnLogin.className = 'flex-1 py-3 text-xs md:text-sm font-black text-orange-600 border-b-2 border-orange-600 bg-white';
  } else if (tab === 'registrazione') {
    document.getElementById('boxFormRegistrazione')?.classList.remove('hidden');
    if (btnReg) btnReg.className = 'flex-1 py-3 text-xs md:text-sm font-black text-orange-600 border-b-2 border-orange-600 bg-white';
    generaCaptcha();
  } else if (tab === 'recupero') {
    document.getElementById('boxFormRecupero')?.classList.remove('hidden');
  }
}

function toggleVisibilitaPassword() {
  const spanPass = document.getElementById('profiloPassword');
  const btn = document.getElementById('btnMostraPass');
  if (!spanPass || !btn) return;
  const socio = window.socioCorrenteGiocalta || {};
  if (spanPass.textContent === '••••••••') {
    spanPass.textContent = socio.password || '••••••••';
    btn.textContent = 'Nascondi';
  } else {
    spanPass.textContent = '••••••••';
    btn.textContent = 'Mostra';
  }
}

function caricaNoleggiSocio() {
  const container = document.getElementById('mieiNoleggiContainer');
  if (!container) return;
  const socio = window.socioCorrenteGiocalta;
  if (!socio || !socio.email) {
    container.innerHTML = '<p class="text-slate-400 py-2">Nessun prestito attivo.</p>';
    return;
  }

  fetch(APPS_SCRIPT_URL + '?action=getNoleggi')
    .then(r => r.json())
    .then(rows => {
      if (!Array.isArray(rows) || rows.length <= 1) {
        container.innerHTML = '<p class="text-slate-400 py-2">Nessun prestito registrato.</p>';
        return;
      }
      const emailLower = String(socio.email).trim().toLowerCase();
      const idLower = String(socio.id || '').trim().toLowerCase();
      const miei = [];

      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const rif = String(r[0] || '').trim().toLowerCase();
        if (rif === emailLower || (idLower && rif === idLower)) {
          miei.push({
            gioco: String(r[1] || '').trim(),
            data: formattaDataItaliana(r[2] || ''),
            stato: String(r[3] || 'In corso').trim()
          });
        }
      }

      if (miei.length === 0) {
        container.innerHTML = '<p class="text-slate-400 py-2">Non hai prestiti ludici registrati al momento.</p>';
        return;
      }

      container.innerHTML = miei.map(n => {
        const rest = n.stato.toLowerCase() === 'restituito';
        const badge = rest
          ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">Restituito</span>'
          : '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">In corso</span>';
        return `
          <div class="p-2.5 bg-amber-50/50 border border-amber-200/70 rounded-lg flex items-center justify-between gap-2">
            <div>
              <span class="font-bold text-slate-900">${escapeHtml(n.gioco)}</span>
              ${n.data ? `<span class="text-[11px] text-slate-500 block">Dal ${escapeHtml(n.data)}</span>` : ''}
            </div>
            ${badge}
          </div>
        `;
      }).join('');
    })
    .catch(() => {
      container.innerHTML = '<p class="text-slate-400 py-2">Impossibile caricare i prestiti.</p>';
    });
}

function verificaStatoSessioneSocio() {
  const socioLoggato = localStorage.getItem('giocalta_socio_corrente');
  const boxAuth = document.getElementById('boxAuthContenitore');
  const boxAreaPers = document.getElementById('boxAreaPersonale');
  const navText = document.getElementById('navAreaSociText');

  if (socioLoggato) {
    const socio = JSON.parse(socioLoggato);
    window.socioCorrenteGiocalta = socio;
    aggiornaBoxStatoIscrizione_();
    if (boxAuth) boxAuth.classList.add('hidden');
    if (boxAreaPers) boxAreaPers.classList.remove('hidden');
    const lblNome = document.getElementById('socioNomeLabel');
    const lblEmail = document.getElementById('profiloEmail');
    const lblPass = document.getElementById('profiloPassword');
    const btnPass = document.getElementById('btnMostraPass');
    if (lblNome) lblNome.textContent = socio.nome || 'Socio';
    if (lblEmail) lblEmail.textContent = socio.email || '';
    if (lblPass) lblPass.textContent = '••••••••';
    if (btnPass) btnPass.textContent = 'Mostra';
    if (navText) navText.textContent = 'Area Personale';

    renderPreferitiAreaPersonale();
    caricaNoleggiSocio();
    if (typeof renderSondaggiAreaPersonale === 'function') renderSondaggiAreaPersonale();
  } else {
    if (boxAuth) boxAuth.classList.remove('hidden');
    if (boxAreaPers) boxAreaPers.classList.add('hidden');
    if (navText) navText.textContent = 'Area Soci';
    mostraTabAuth('login');
  }
}

function gestisciLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value.trim();
  const msgBox = document.getElementById('loginMessaggio');

  msgBox.textContent = 'Verifica credenziali...';
  msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-blue-50 text-blue-700 border border-blue-200';
  msgBox.classList.remove('hidden');

  fetch(APPS_SCRIPT_URL + '?action=getSoci')
    .then(res => res.json())
    .then(data => {
      let trovato = null;
      let statoSocio = '';

      if (Array.isArray(data) && data.length > 1) {
        for (let i = 1; i < data.length; i++) {
          const rowEmail = String(data[i][2] || '').trim();
          const rowPass = String(data[i][4] || '').trim();
          if (rowEmail.toLowerCase() === email.toLowerCase() && rowPass === pass) {
            statoSocio = String(data[i][6] || '').trim();
            trovato = {
              id: data[i][0],
              nome: data[i][1],
              email: rowEmail,
              password: rowPass,
              stato: statoSocio
            };
            break;
          }
        }
      }

      if (trovato) {
        const statoLower = statoSocio.toLowerCase();
        const accessoConsentito = ['attivo', 'registrato', 'socio', 'tesserato'].includes(statoLower);
        if (!accessoConsentito) {
          msgBox.textContent = 'Il tuo account è ancora in attesa di approvazione da parte dello staff di GIOCALTA.';
          msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-amber-50 text-amber-800 border border-amber-300';
          return;
        }
        localStorage.setItem('giocalta_socio_corrente', JSON.stringify(trovato));
        window.socioCorrenteGiocalta = trovato;
        msgBox.textContent = 'Accesso effettuato!';
        msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-emerald-50 text-emerald-700 border border-emerald-200';
        setTimeout(() => verificaStatoSessioneSocio(), 600);
      } else {
        msgBox.textContent = 'Email o password errati. Riprova.';
        msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
      }
    })
    .catch(() => {
      msgBox.textContent = 'Errore di connessione al server.';
      msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
    });
}

function eseguiLogout() {
  localStorage.removeItem('giocalta_socio_corrente');
  window.socioCorrenteGiocalta = null;
  verificaStatoSessioneSocio();
  cambiaSezione('home');
}

function gestisciInvioReg(e) {
  e.preventDefault();
  const msgBox = document.getElementById('regMessaggio');
  const rispostaUtente = parseInt(document.getElementById('regCaptchaRisposta').value, 10);

  if (rispostaUtente !== captchaRisultatoCorretto) {
    msgBox.textContent = 'Risposta di verifica errata. Riprova il calcolo.';
    msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
    msgBox.classList.remove('hidden');
    generaCaptcha();
    return;
  }

  const dati = {
    action: 'registratiSocio',
    nome: document.getElementById('regNome').value.trim(),
    email: document.getElementById('regEmail').value.trim(),
    telefono: document.getElementById('regTelefono').value.trim(),
    password: document.getElementById('regPassword').value.trim()
  };

  msgBox.textContent = 'Invio richiesta in corso...';
  msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-blue-50 text-blue-700 border border-blue-200';
  msgBox.classList.remove('hidden');

  chiamaAppsScript(dati)
    .then(res => {
      if (res && res.status === 'success') {
        msgBox.innerHTML = 'Richiesta inviata con successo! Riceverai conferma non appena il tuo profilo sarà attivato dallo staff.';
        msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-emerald-50 text-emerald-800 border border-emerald-200';
        document.getElementById('formRegistrazione').reset();
        generaCaptcha();
      } else {
        msgBox.textContent = (res && res.message) || 'Errore durante la registrazione.';
        msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
      }
    })
    .catch(() => {
      msgBox.textContent = 'Errore di connessione. Riprova.';
      msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
    });
}

function gestisciInvioRec(e) {
  e.preventDefault();
  const emailCercata = document.getElementById('recEmail').value.trim().toLowerCase();
  const msgBox = document.getElementById('recMessaggio');

  msgBox.textContent = 'Verifica account in corso...';
  msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-blue-50 text-blue-700 border border-blue-200';
  msgBox.classList.remove('hidden');

  fetch(APPS_SCRIPT_URL + '?action=getSoci')
    .then(res => res.json())
    .then(rows => {
      let trovato = false;
      if (Array.isArray(rows) && rows.length > 1) {
        for (let i = 1; i < rows.length; i++) {
          if (String(rows[i][2] || '').trim().toLowerCase() === emailCercata) {
            trovato = true;
            break;
          }
        }
      }
      if (trovato) {
        msgBox.innerHTML = 'Account trovato. Per reimpostare la password contattaci su WhatsApp al <strong>+39 329 224 2750</strong>.';
        msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-emerald-50 text-emerald-800 border border-emerald-200';
      } else {
        msgBox.textContent = 'Nessun socio trovato con questa email.';
        msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-amber-50 text-amber-800 border border-amber-200';
      }
      document.getElementById('formRecupero').reset();
    })
    .catch(() => {
      msgBox.textContent = 'Errore di connessione. Riprova.';
      msgBox.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
    });
}

// ==========================================
// PRIVACY, COOKIE, RICERCA E DOMANDA LIBRO SOCI
// ==========================================
window.apriInformativaGiocalta = function(tipo) {
  const isCookie = tipo === 'cookie';
  const titolo = isCookie ? 'Cookie Policy — GIOCALTA' : 'Privacy Policy — GIOCALTA';
  const testo = isCookie
    ? 'GIOCALTA utilizza esclusivamente tecnologie tecniche e locali necessarie al funzionamento del catalogo, delle preferenze di navigazione e dei sondaggi della community, senza profilazione pubblicitaria invasiva.'
    : 'GIOCALTA tratta i dati forniti dai soci (richieste di prestito ludico, iscrizione al Libro Soci, preferenze e sondaggi) unicamente per gestire le attività ludiche e associative a Caltagirone nel rispetto del Regolamento UE 2016/679 (GDPR).';

  let modal = document.getElementById('giocaltaLegalModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'giocaltaLegalModal';
    modal.className = 'fixed inset-0 z-50 bg-slate-950/70 flex items-center justify-center p-4';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="bg-white border border-amber-200 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4 text-slate-800">
      <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
        <h3 class="font-black text-base text-slate-900">${escapeHtml(titolo)}</h3>
        <button type="button" onclick="document.getElementById('giocaltaLegalModal').remove()" class="text-slate-400 hover:text-slate-800 font-bold px-2 py-1">✕</button>
      </div>
      <p class="text-sm leading-relaxed text-slate-600">${escapeHtml(testo)}</p>
      <div class="pt-2 flex justify-end">
        <button type="button" onclick="document.getElementById('giocaltaLegalModal').remove()" class="bg-slate-900 hover:bg-black text-white text-xs font-bold px-4 py-2 rounded-lg">Chiudi</button>
      </div>
    </div>
  `;
  modal.classList.remove('hidden');
};

function initSearchBox_() {
  const box = document.getElementById('searchBoxVisibile');
  const hiddenInput = document.getElementById('searchInput');
  if (!box || !hiddenInput || box.dataset.collegato === '1') return;
  box.dataset.collegato = '1';

  box.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      box.blur();
    }
  });

  box.addEventListener('input', function() {
    const testo = (box.textContent || '').replace(/\n/g, ' ');
    if (box.textContent !== testo) box.textContent = testo;
    hiddenInput.value = testo;
    applicaFiltri();
  });
}

function aggiornaBoxStatoIscrizione_() {
  const areaPersonale = document.getElementById('boxAreaPersonale');
  const noleggiCont = document.getElementById('mieiNoleggiContainer');
  if (!areaPersonale || !noleggiCont) return;

  let bloccoTasto = document.getElementById('boxDomandaLibroSoci');
  if (!bloccoTasto) {
    bloccoTasto = document.createElement('div');
    bloccoTasto.id = 'boxDomandaLibroSoci';
    const sezioneNoleggi = noleggiCont.parentElement;
    sezioneNoleggi.parentNode.insertBefore(bloccoTasto, sezioneNoleggi);
  }

  const stato = String((window.socioCorrenteGiocalta && window.socioCorrenteGiocalta.stato) || '').trim().toLowerCase();
  const isSocioRegistrato = ['registrato', 'socio', 'tesserato'].includes(stato);

  if (isSocioRegistrato) {
    bloccoTasto.className = 'bg-emerald-50 p-4 border border-emerald-300 rounded-xl flex items-center justify-between gap-3';
    bloccoTasto.innerHTML = `
      <div>
        <p class="text-xs md:text-sm font-black text-emerald-700">✓ Sei socio dell'associazione GIOCALTA</p>
        <p class="text-[11px] text-emerald-700/80 mt-0.5">Iscrizione registrata nel Libro Soci: puoi richiedere i giochi in prestito dal catalogo e votare i sondaggi.</p>
      </div>
    `;
  } else {
    bloccoTasto.className = 'bg-gradient-to-r from-orange-50 to-amber-50 p-4 border border-orange-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3';
    bloccoTasto.innerHTML = `
      <div>
        <span class="inline-block text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-200/80 px-2 py-0.5 rounded">
          In attesa di registrazione al Libro Soci
        </span>
        <h3 class="text-xs font-extrabold text-slate-900 mt-1.5">Domanda Ufficiale Libro Soci GIOCALTA</h3>
        <p class="text-xs text-slate-600 mt-0.5">Invia la tua richiesta di ammissione via email per completare il tesseramento.</p>
      </div>
      <a href="mailto:${EMAIL_ASSOCIAZIONE}?subject=${encodeURIComponent('Domanda Ammissione Socio GIOCALTA')}" class="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs px-4 py-2.5 rounded-lg shadow-sm shrink-0 text-center">
        Invia Domanda via Email
      </a>
    `;
  }
}

function ricaricaCatalogoSheet() {
  const s = document.createElement('script');
  s.src = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=responseHandler:processGoogleSheetsData&cb=${Date.now()}`;
  document.body.appendChild(s);
}

function ricaricaAgendaSheet() {
  const s = document.createElement('script');
  s.src = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?sheet=Agenda&tqx=responseHandler:processAgendaData&cb=${Date.now()}`;
  document.body.appendChild(s);
}

window.renderGiochi = renderGiochi;
window.renderPiuVotati = renderPiuVotati;
window.renderPreferiti = renderPreferiti;
window.renderPreferitiAreaPersonale = renderPreferitiAreaPersonale;
window.ricaricaCatalogoSheet = ricaricaCatalogoSheet;
window.ricaricaAgendaSheet = ricaricaAgendaSheet;

window.addEventListener('DOMContentLoaded', function() {
  initSearchBox_();
  aggiornaContatorePreferiti();
  caricaNewsLudiche();
  caricaSondaggi();
  caricaPreferitiGlobali();

  const hashIniziale = window.location.hash.replace('#', '');
  if (hashIniziale.startsWith('gioco=')) {
    const idGiocoHash = decodeURIComponent(hashIniziale.replace('gioco=', ''));
    cambiaSezione('catalogo');
    setTimeout(() => mostraDettaglioGioco(idGiocoHash, true), 500);
  } else if (['home', 'catalogo', 'galleria', 'preferiti', 'registrazione', 'staff', 'info', 'contatti'].includes(hashIniziale)) {
    cambiaSezione(hashIniziale);
  } else {
    cambiaSezione('home');
  }
});

const scriptGiochi = document.createElement('script');
scriptGiochi.src = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=responseHandler:processGoogleSheetsData`;
document.body.appendChild(scriptGiochi);

const scriptAgenda = document.createElement('script');
scriptAgenda.src = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?sheet=Agenda&tqx=responseHandler:processAgendaData`;
document.body.appendChild(scriptAgenda);
