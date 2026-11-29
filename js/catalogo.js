const SPREADSHEET_ID = '1ALGM_zFq0ES2E_evYvDP9bCw-_OkbMC7RQe_zSrGeEE';
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx6iDH72KzUjakzw115F3kUnlGBfwF2A1eDMtIft51K5Ur49-WCKUC7SYu_WkBEYOhq4Q/exec';
const NUMERO_WHATSAPP = '393292242750';

window.SPREADSHEET_ID = SPREADSHEET_ID;
window.APPS_SCRIPT_URL = APPS_SCRIPT_URL;
window.GAS_URL = APPS_SCRIPT_URL;
window.API_URL = APPS_SCRIPT_URL;
window.NUMERO_WHATSAPP = NUMERO_WHATSAPP;

window.giochiData = window.giochiData || [];
window.eventiData = window.eventiData || JSON.parse(localStorage.getItem('giocalta_cache_agenda') || '[]');
window.newsData = window.newsData || [];
window.preferitiIds = window.preferitiIds || JSON.parse(localStorage.getItem('giocalta_preferiti') || '[]');
window.preferitiGlobaliMap = window.preferitiGlobaliMap || {};
window.sondaggiData = window.sondaggiData || [];
window.votiUtenteMap = window.votiUtenteMap || JSON.parse(localStorage.getItem('giocalta_voti_sondaggi') || '{}');

let newsAutoScrollTimer = null;
let inCambioSezione = false;
let ignoraProssimoHashChange = false;

let statoSchedaGioco = {
  sezioneRitorno: 'home',
  scrollY: 0
};

let statoSchedaEvento = {
  sezioneRitorno: 'home',
  scrollY: 0
};

window.preparaAperturaGioco = function(sezioneOrigine) {
  const pulita = String(sezioneOrigine || 'catalogo').replace(/^#/, '').toLowerCase();
  const scrollCorrente = window.pageYOffset || document.documentElement.scrollTop || 0;
  if (pulita !== 'gioco' && pulita !== 'evento') {
    statoSchedaGioco = {
      sezioneRitorno: pulita,
      scrollY: scrollCorrente
    };
    window.sezioneRitornoGioco = pulita;
  }
};

window.getSezioneRitornoScheda = function() {
  const s = (statoSchedaGioco && statoSchedaGioco.sezioneRitorno) || window.sezioneRitornoGioco || 'catalogo';
  return (s !== 'gioco' && s !== 'evento') ? s : 'catalogo';
};

window.indietroDaSchedaGioco = function() {
  const destinazione = window.getSezioneRitornoScheda();
  const yTarget = (statoSchedaGioco && typeof statoSchedaGioco.scrollY === 'number') ? statoSchedaGioco.scrollY : 0;

  if (typeof window.cambiaSezione === 'function') {
    window.cambiaSezione(destinazione, { noHash: true, noScrollReset: true });
  }

  requestAnimationFrame(() => {
    window.scrollTo({ top: yTarget, behavior: 'instant' in window ? 'instant' : 'auto' });
  });
};

window.preparaAperturaEvento = function(sezioneOrigine) {
  const pulita = String(sezioneOrigine || 'home').replace(/^#/, '').toLowerCase();
  const scrollCorrente = window.pageYOffset || document.documentElement.scrollTop || 0;
  if (pulita !== 'gioco' && pulita !== 'evento') {
    statoSchedaEvento = {
      sezioneRitorno: pulita,
      scrollY: scrollCorrente
    };
  }
};

window.indietroDaSchedaEvento = function() {
  const destinazione = (statoSchedaEvento && statoSchedaEvento.sezioneRitorno) || 'home';
  const yTarget = (statoSchedaEvento && typeof statoSchedaEvento.scrollY === 'number') ? statoSchedaEvento.scrollY : 0;

  if (typeof window.cambiaSezione === 'function') {
    window.cambiaSezione(destinazione, { noHash: true, noScrollReset: true });
  }

  requestAnimationFrame(() => {
    window.scrollTo({ top: yTarget, behavior: 'instant' in window ? 'instant' : 'auto' });
  });
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function chiamaAppsScript(payload) {
  return fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  }).then(res => res.json());
}

window.apriInformativaGiocalta = function(tipo) {
  const isCookie = tipo === 'cookie';
  const titolo = isCookie ? 'Cookie Policy — GIOCALTA' : 'Privacy Policy — GIOCALTA';
  const testo = isCookie
    ? 'GIOCALTA utilizza esclusivamente tecnologie tecniche e locali necessarie al funzionamento del catalogo, delle preferenze di navigazione e dei sondaggi, senza profilazione pubblicitaria invasiva.'
    : 'GIOCALTA tratta i dati forniti dagli utenti e dai soci unicamente per le attività ludiche e associative a Caltagirone nel rispetto del Regolamento UE 2016/679 (GDPR).';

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
        <h3 class="font-black text-base text-slate-900">${titolo}</h3>
        <button type="button" onclick="document.getElementById('giocaltaLegalModal').remove()" class="text-slate-400 hover:text-slate-800 font-bold px-2 py-1">✕</button>
      </div>
      <p class="text-sm leading-relaxed text-slate-600">${testo}</p>
      <div class="pt-2 flex justify-end">
        <button type="button" onclick="document.getElementById('giocaltaLegalModal').remove()" class="bg-slate-900 text-white text-xs font-bold px-4 py-2 rounded-lg">Chiudi</button>
      </div>
    </div>
  `;
  modal.classList.remove('hidden');
};

window.cambiaSezione = function(nomeSezione, opzioni) {
  if (inCambioSezione) return;
  inCambioSezione = true;
  try {
    const opts = opzioni || {};
    const sezionePulita = String(nomeSezione || 'home').replace(/^#/, '').toLowerCase();

    if (!opts.noHash && sezionePulita && window.location.hash !== '#' + sezionePulita) {
      ignoraProssimoHashChange = true;
      window.location.hash = sezionePulita;
      setTimeout(() => { ignoraProssimoHashChange = false; }, 50);
    }

    const filterModal = document.getElementById('filterModal');
    if (filterModal) filterModal.classList.add('hidden');

    ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewGioco', 'viewEvento'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    });

    ['home', 'catalogo', 'galleria', 'preferiti', 'registrazione', 'staff', 'info', 'contatti'].forEach(s => {
      const btn = document.getElementById('nav-' + s);
      if (btn) {
        btn.classList.remove('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
        btn.classList.add('text-amber-100', 'font-semibold');
      }
    });

    const mappaViste = {
      home: 'viewHome',
      catalogo: 'viewCatalogo',
      galleria: 'viewGalleria',
      preferiti: 'viewPreferiti',
      registrazione: 'viewRegistrazione',
      staff: 'viewStaff',
      info: 'viewInfo',
      contatti: 'viewContatti'
    };

    const view = document.getElementById(mappaViste[sezionePulita] || 'viewHome');
    if (view) view.classList.remove('hidden');

    const navBtn = document.getElementById('nav-' + sezionePulita);
    if (navBtn) {
      navBtn.classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
      navBtn.classList.remove('text-amber-100', 'font-semibold');
    }

    const stickyContainer = document.getElementById('stickySearchContainer');
    if (stickyContainer) {
      stickyContainer.classList.toggle('hidden', sezionePulita !== 'catalogo');
    }

    if (sezionePulita === 'home') {
      renderHomeContenuti();
      if (typeof caricaSondaggi === 'function') caricaSondaggi();
      if (typeof caricaPreferitiGlobali === 'function') caricaPreferitiGlobali();
      avviaAutoScrollNews();
      if (!opts.noScrollReset) window.scrollTo(0, 0);
    } else if (sezionePulita === 'catalogo') {
      applicaFiltri();
      if (!opts.noScrollReset) window.scrollTo(0, 0);
    } else if (sezionePulita === 'galleria') {
      renderPaginaGalleria();
      if (!opts.noScrollReset) window.scrollTo(0, 0);
    } else if (sezionePulita === 'preferiti') {
      if (typeof renderPreferiti === 'function') renderPreferiti();
      if (!opts.noScrollReset) window.scrollTo(0, 0);
    } else if (sezionePulita === 'registrazione') {
      if (typeof caricaSondaggi === 'function') caricaSondaggi();
      if (!opts.noScrollReset) window.scrollTo(0, 0);
    } else if (sezionePulita === 'staff') {
      if (typeof caricaStaffOverview === 'function') caricaStaffOverview();
      else if (typeof aggiornaVistaStaff === 'function') aggiornaVistaStaff();
      if (!opts.noScrollReset) window.scrollTo(0, 0);
    } else {
      if (!opts.noScrollReset) window.scrollTo(0, 0);
    }
  } finally {
    inCambioSezione = false;
  }
};

window.apriCatalogoPuro = function() {
  window.cambiaSezione('catalogo');
};

function scorriCarosello(idElemento, quantita) {
  const el = document.getElementById(idElemento);
  if (el) el.scrollBy({ left: quantita, behavior: 'smooth' });
}

function fermaAutoScrollNews() {
  if (newsAutoScrollTimer) {
    clearInterval(newsAutoScrollTimer);
    newsAutoScrollTimer = null;
  }
}

function avviaAutoScrollNews() {
  fermaAutoScrollNews();
  const grid = document.getElementById('newsGrid');
  if (!grid || !Array.isArray(window.newsData) || window.newsData.length <= 1) return;
  newsAutoScrollTimer = setInterval(() => {
    const home = document.getElementById('viewHome');
    if (!home || home.classList.contains('hidden')) return;
    const maxScroll = grid.scrollWidth - grid.clientWidth;
    if (maxScroll <= 0) return;
    if (grid.scrollLeft >= maxScroll - 10) grid.scrollTo({ left: 0, behavior: 'smooth' });
    else grid.scrollBy({ left: 320, behavior: 'smooth' });
  }, 4500);
}

// ==========================================
// SONDAGGI
// ==========================================
window.caricaSondaggi = function() {
  const container = document.getElementById('sondaggiContainer');
  if (!container) return;

  fetch(APPS_SCRIPT_URL + (APPS_SCRIPT_URL.includes('?') ? '&' : '?') + 'action=getSondaggi')
    .then(r => r.json())
    .then(data => {
      const lista = Array.isArray(data) ? data : (data.sondaggi || []);
      window.sondaggiData = lista;
      window.sondaggiCache = lista;
      renderSondaggi();
      if (typeof window.renderStaffSondaggi === 'function') {
        window.renderStaffSondaggi(lista);
      }
    })
    .catch(() => {
      if (Array.isArray(window.sondaggiData) && window.sondaggiData.length > 0) {
        renderSondaggi();
      } else {
        container.innerHTML = '<p class="text-slate-400 text-xs py-2">Nessun sondaggio disponibile al momento.</p>';
      }
    });
};

function renderSondaggi() {
  const container = document.getElementById('sondaggiContainer');
  if (!container) return;

  const sondaggi = Array.isArray(window.sondaggiData) ? window.sondaggiData : [];
  if (!sondaggi.length) {
    container.innerHTML = '<p class="text-slate-400 text-xs py-2">Nessun sondaggio attivo al momento.</p>';
    return;
  }

  container.innerHTML = '';
  sondaggi.forEach((s, sIdx) => {
    const idSondaggio = s.id || generaSlug(s.titolo || ('sondaggio-' + sIdx));
    const opzioni = Array.isArray(s.opzioni) ? s.opzioni : [];
    const totaleVoti = opzioni.reduce((acc, o) => acc + (Number(o.voti) || 0), 0);
    const opzioneVotata = window.votiUtenteMap ? window.votiUtenteMap[idSondaggio] : '';

    const sfondoUrl = pulisciUrlFoto(s.sfondo || '');
    const traspNum = parseFloat(String(s.trasparenza || '').replace(',', '.'));
    const overlayOpacity = !isNaN(traspNum) ? Math.max(0.15, Math.min(0.95, traspNum > 1 ? traspNum / 100 : traspNum)) : 0.88;

    const card = document.createElement('div');
    card.className = 'bg-white border border-amber-200/80 rounded-2xl p-5 shadow-sm relative overflow-hidden space-y-4';

    const bgHtml = sfondoUrl
      ? `<div class="absolute inset-0 bg-cover bg-center pointer-events-none" style="background-image:url('${escapeHtml(sfondoUrl)}')"></div><div class="absolute inset-0 bg-white pointer-events-none" style="opacity:${overlayOpacity}"></div>`
      : '';

    const opzioniHtml = opzioni.map((opz, oIdx) => {
      const idOpz = opz.id || ('OPZ-' + (oIdx + 1));
      const votiOpz = Number(opz.voti) || 0;
      const pct = totaleVoti > 0 ? Math.round((votiOpz / totaleVoti) * 100) : 0;
      const haVotatoQuesta = opzioneVotata === idOpz;
      const haGiaVotato = Boolean(opzioneVotata);

      return `
        <button
          type="button"
          ${haGiaVotato ? 'disabled' : `onclick="votaSondaggio('${escapeHtml(idSondaggio)}', '${escapeHtml(idOpz)}', ${oIdx})"`}
          class="w-full text-left border ${haVotatoQuesta ? 'border-orange-600 bg-orange-50/90' : 'border-amber-200/80 bg-white/90 hover:border-orange-400'} rounded-xl p-3 transition-all relative overflow-hidden ${haGiaVotato ? 'cursor-default' : 'cursor-pointer'}"
        >
          <div class="absolute inset-y-0 left-0 ${haVotatoQuesta ? 'bg-orange-200/60' : 'bg-amber-100/70'} transition-all duration-300" style="width:${pct}%"></div>
          <div class="relative z-10 flex items-center justify-between gap-2 text-xs">
            <span class="font-bold text-slate-900">
              ${haVotatoQuesta ? '✓ ' : ''}${escapeHtml(opz.testo || opz.opzione || '')}
            </span>
            <span class="font-black text-slate-800 shrink-0">${pct}% (${votiOpz})</span>
          </div>
        </button>
      `;
    }).join('');

    card.innerHTML = `
      ${bgHtml}
      <div class="relative z-10 space-y-3">
        <div class="flex items-start justify-between gap-2">
          <h3 class="font-black text-sm sm:text-base text-slate-900">${escapeHtml(s.titolo || 'Sondaggio')}</h3>
          <span class="text-[11px] font-bold text-slate-500 shrink-0">${totaleVoti} voti</span>
        </div>
        <div class="space-y-2">
          ${opzioniHtml}
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

window.votaSondaggio = function(idSondaggio, idOpzione, opzioneIdx) {
  if (!idSondaggio || !idOpzione) return;
  if (window.votiUtenteMap && window.votiUtenteMap[idSondaggio]) return;

  window.votiUtenteMap[idSondaggio] = idOpzione;
  try {
    localStorage.setItem('giocalta_voti_sondaggi', JSON.stringify(window.votiUtenteMap));
  } catch (_) {}

  window.sondaggiData = (window.sondaggiData || []).map((s, sIdx) => {
    const currentId = s.id || generaSlug(s.titolo || ('sondaggio-' + sIdx));
    if (currentId !== idSondaggio) return s;
    const nuoveOpzioni = (s.opzioni || []).map((o, idx) => {
      const oId = o.id || ('OPZ-' + (idx + 1));
      if (oId === idOpzione || idx === opzioneIdx) {
        return Object.assign({}, o, { voti: (Number(o.voti) || 0) + 1 });
      }
      return o;
    });
    return Object.assign({}, s, { opzioni: nuoveOpzioni });
  });
  renderSondaggi();

  chiamaAppsScript({
    action: 'votaSondaggio',
    idSondaggio: idSondaggio,
    idOpzione: idOpzione,
    opzioneIdx: opzioneIdx
  })
    .then(() => {
      window.caricaSondaggi();
    })
    .catch(() => {});
};

// ==========================================
// PREFERITI
// ==========================================
window.aggiornaContatorePreferiti = function() {
  const navPref = document.getElementById('nav-preferiti');
  if (!navPref) return;
  const count = Array.isArray(window.preferitiIds) ? window.preferitiIds.length : 0;
  navPref.textContent = count > 0 ? `Preferiti (${count})` : 'Preferiti';
};

window.togglePreferito = function(idGioco, event) {
  if (event) event.stopPropagation();
  if (!idGioco) return;

  const idx = window.preferitiIds.indexOf(idGioco);
  const isAggiunta = idx === -1;
  if (isAggiunta) {
    window.preferitiIds.push(idGioco);
    window.preferitiGlobaliMap[idGioco] = (window.preferitiGlobaliMap[idGioco] || 0) + 1;
  } else {
    window.preferitiIds.splice(idx, 1);
    window.preferitiGlobaliMap[idGioco] = Math.max(0, (window.preferitiGlobaliMap[idGioco] || 1) - 1);
  }

  try {
    localStorage.setItem('giocalta_preferiti', JSON.stringify(window.preferitiIds));
  } catch (_) {}

  window.aggiornaContatorePreferiti();

  const catView = document.getElementById('viewCatalogo');
  if (catView && !catView.classList.contains('hidden')) applicaFiltri();

  const prefView = document.getElementById('viewPreferiti');
  if (prefView && !prefView.classList.contains('hidden')) window.renderPreferiti();

  const homeView = document.getElementById('viewHome');
  if (homeView && !homeView.classList.contains('hidden')) renderHomeContenuti();

  const giocoView = document.getElementById('viewGioco');
  if (giocoView && !giocoView.classList.contains('hidden')) {
    window.mostraDettaglioGioco(idGioco, false);
  }

  chiamaAppsScript({
    action: 'votaPreferito',
    idGioco: idGioco,
    tipo: isAggiunta ? 'aggiungi' : 'rimuovi'
  }).catch(() => {});
};

window.renderPreferiti = function() {
  const listaPref = window.giochiData.filter(g => window.preferitiIds.includes(g.id));
  renderGrigliaGiochi(listaPref, 'preferitiGrid');
};

window.caricaPreferitiGlobali = function() {
  fetch(APPS_SCRIPT_URL + (APPS_SCRIPT_URL.includes('?') ? '&' : '?') + 'action=getPreferiti')
    .then(r => r.json())
    .then(rows => {
      if (!Array.isArray(rows)) return;
      const mappa = {};
      rows.forEach((r, idx) => {
        if (idx === 0 && String(r[0] || '').toLowerCase() === 'idgioco') return;
        const idG = String(r[0] || '').trim();
        const voti = Number(r[1]) || 0;
        if (idG) mappa[idG] = voti;
      });
      window.preferitiGlobaliMap = mappa;
      renderHomeContenuti();
      const catView = document.getElementById('viewCatalogo');
      if (catView && !catView.classList.contains('hidden')) applicaFiltri();
    })
    .catch(() => {});
};

// ==========================================
// NEWS LUDICHE
// ==========================================
function caricaNewsLudiche() {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;
  fetch(APPS_SCRIPT_URL + '?action=news')
    .then(r => r.json())
    .then(data => {
      const lista = Array.isArray(data) ? data : (data.news || []);
      let articoli = lista.map(item => {
        const testoPulito = (item.descrizione || '').replace(/<[^>]*>?/gm, '').trim();
        return {
          titolo: item.titolo || 'Novità dal mondo dei giochi da tavolo',
          link: item.link || '#catalogo',
          data: item.data || '',
          fonte: item.fonte || 'News Ludiche',
          estratto: testoPulito.slice(0, 120) + (testoPulito.length > 120 ? '...' : ''),
          foto: item.immagine || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80'
        };
      });
      if (articoli.length === 0) {
        articoli = [{
          titolo: 'Novità editoriali sul catalogo GIOCALTA',
          link: '#catalogo',
          data: 'Aggiornato oggi',
          fonte: 'GIOCALTA',
          estratto: 'Scopri i giochi disponibili per il prestito ai soci e le prossime serate a Caltagirone.',
          foto: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80'
        }];
      }
      window.newsData = articoli.slice(0, 10);
      renderNewsLudiche();
      avviaAutoScrollNews();
    })
    .catch(() => {
      grid.innerHTML = '<p class="text-slate-400 text-xs py-4 px-2">Notizie temporaneamente non disponibili.</p>';
    });
}

function renderNewsLudiche() {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;
  grid.innerHTML = '';
  window.newsData.forEach(n => {
    const card = document.createElement('a');
    card.href = n.link;
    if (n.link.startsWith('http')) {
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
    }
    card.className = 'bg-white border border-amber-200/80 shadow-sm w-[280px] md:w-[320px] shrink-0 flex flex-col overflow-hidden group hover:shadow-md transition-all';
    card.innerHTML = `
      <div class="h-44 md:h-48 bg-slate-100 overflow-hidden relative">
        <img src="${escapeHtml(n.foto)}" alt="${escapeHtml(n.titolo)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
        <span class="absolute top-2 left-2 bg-orange-600 text-white text-[10px] px-2 py-0.5 font-black uppercase">${escapeHtml(n.fonte)}</span>
      </div>
      <div class="p-3.5 flex flex-col justify-between flex-grow gap-2">
        <div>
          <span class="text-[10px] font-bold text-slate-400 block">${escapeHtml(n.data)}</span>
          <h4 class="font-extrabold text-slate-800 text-sm mt-1 line-clamp-2 group-hover:text-orange-600">${escapeHtml(n.titolo)}</h4>
          <p class="text-xs text-slate-500 mt-1 line-clamp-2">${escapeHtml(n.estratto)}</p>
        </div>
        <span class="text-[11px] font-bold text-orange-600 pt-1">Leggi articolo ➔</span>
      </div>
    `;
    grid.appendChild(card);
  });
}

// ==========================================
// CATALOGO, FILTRI, AGENDA E SCHEDE
// ==========================================
function popolaDropdownGeneriSpecifici() {
  const selectSpec = document.getElementById('specificCategoryFilter');
  if (!selectSpec) return;
  const valoreAttuale = selectSpec.value;
  const mappaGeneri = new Map();

  window.giochiData.forEach(g => {
    if (!g || !g.tipo) return;
    String(g.tipo).split(',').map(p => p.trim()).filter(Boolean).forEach(singoloGenere => {
      const chiave = singoloGenere.toLowerCase();
      if (!mappaGeneri.has(chiave)) mappaGeneri.set(chiave, singoloGenere);
    });
  });

  const generiUnici = Array.from(mappaGeneri.values()).sort((a, b) => a.localeCompare(b, 'it'));
  selectSpec.innerHTML = '<option value="">Tutti i generi</option>';
  generiUnici.forEach(genere => {
    const opt = document.createElement('option');
    opt.value = genere;
    opt.textContent = genere;
    selectSpec.appendChild(opt);
  });

  if (valoreAttuale && Array.from(selectSpec.options).some(o => o.value === valoreAttuale)) {
    selectSpec.value = valoreAttuale;
  } else {
    selectSpec.value = '';
  }
}

function toggleFiltriModale() {
  const m = document.getElementById('filterModal');
  if (m) m.classList.toggle('hidden');
}

function applicaFiltriModal() {
  toggleFiltriModale();
  applicaFiltri();
}

function azzeraFiltriModal() {
  ['mainCategoryFilter', 'specificCategoryFilter', 'playersFilter', 'timeFilter', 'difficultyFilter', 'minRatingFilter', 'statusFilter'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  const sort = document.getElementById('sortOrder');
  if (sort) sort.value = 'recenti';
}

window.azzeraFiltri = function() {
  const box = document.getElementById('searchBoxVisibile');
  const hid = document.getElementById('searchInput');
  if (box) box.textContent = '';
  if (hid) hid.value = '';
  azzeraFiltriModal();
  applicaFiltri();
};

function generaSlug(testo) {
  return String(testo || '').toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
}

function pulisciValore(val) {
  if (!val) return '';
  if (val.indexOf('Date(') !== -1) {
    const parts = val.split(',');
    if (parts.length >= 3) return parts[2].replace(/\)/g, '').trim();
  }
  return val;
}

function pulisciUrlFoto(url) {
  if (!url) return '';
  let clean = url.trim();
  const matchUrl = clean.match(/(https?:\/\/[^\s"']+)/i);
  if (matchUrl) clean = matchUrl[1];
  if (clean.indexOf('drive.google.com') !== -1) {
    const matchId = clean.match(/\/d\/([^\/]+)/) || clean.match(/id=([^&]+)/);
    if (matchId && matchId[1]) return 'https://lh3.googleusercontent.com/d/' + matchId[1] + '=s800';
  }
  return clean;
}

function ottieniLinkTutorial(cellObj, titoloGioco) {
  if (!cellObj) return '';
  const valV = (cellObj.v !== null && cellObj.v !== undefined) ? String(cellObj.v).trim() : '';
  const valF = (cellObj.f !== null && cellObj.f !== undefined) ? String(cellObj.f).trim() : '';
  const matchV = valV.match(/(https?:\/\/[^\s"']+)/i);
  if (matchV) return matchV[1];
  const matchF = valF.match(/(https?:\/\/[^\s"']+)/i);
  if (matchF) return matchF[1];
  if (valV.indexOf('youtube.com') !== -1 || valV.indexOf('youtu.be') !== -1) {
    return valV.startsWith('http') ? valV : 'https://' + valV;
  }
  if (titoloGioco && valV !== '') {
    return 'https://www.youtube.com/results?search_query=' + encodeURIComponent('tutorial ' + titoloGioco + ' gioco da tavolo');
  }
  return '';
}

function estraiMinuti(tempoStr) {
  if (!tempoStr) return 0;
  const str = tempoStr.toLowerCase();
  if (str.includes('h') || str.includes('ora') || str.includes('ore')) {
    const matches = str.match(/(\d+[\.,]?\d*)/g);
    if (matches && matches.length > 0) return Math.round(Math.max(...matches.map(n => parseFloat(n.replace(',', '.')))) * 60);
  }
  const numMatches = str.match(/\d+/g);
  return numMatches && numMatches.length > 0 ? Math.max(...numMatches.map(n => parseInt(n, 10))) : 0;
}

function verificaCompatibilitaGiocatori(personeStr, reqCount) {
  if (!personeStr || personeStr === '-') return true;
  const target = parseInt(reqCount, 10);
  const numbers = personeStr.match(/\d+/g);
  if (!numbers || numbers.length === 0) return true;
  const nums = numbers.map(n => parseInt(n, 10));
  const minP = Math.min(...nums);
  const maxP = Math.max(...nums);
  if (reqCount === '6+') return maxP >= 6;
  if (nums.length === 1) return personeStr.includes('+') ? target >= minP : target === minP;
  return target >= minP && target <= maxP;
}

function convertiDataInTimestamp(giorno, mese, anno) {
  const g = parseInt(giorno, 10) || 1;
  const a = parseInt(anno, 10) || 2026;
  const mesiMap = { gen: 0, feb: 1, mar: 2, apr: 3, mag: 4, giu: 5, lug: 6, ago: 7, set: 8, ott: 9, nov: 10, dic: 11 };
  const m = mesiMap[(mese || '').toLowerCase().substring(0, 3)] ?? 0;
  return new Date(a, m, g).getTime();
}

function normalizzaCategoriaPrincipale(catRaw) {
  const c = String(catRaw || '').trim().toLowerCase();
  if (!c) return '';
  if (c.includes('party')) return 'party';
  if (c.includes('famiglia') || c.includes('family')) return 'famiglia';
  if (c.includes('strateg')) return 'strategia';
  if (c.includes('avvent') || c.includes('tematic')) return 'avventura';
  if (c.includes('cooperat')) return 'cooperativo';
  if (c.includes('carte') || c.includes('card') || c.includes('astrat')) return 'carte';
  return c;
}

window.processGoogleSheetsData = function(json) {
  const loadingEl = document.getElementById('loading');
  const errorEl = document.getElementById('errorMessage');
  try {
    if (!json || !json.table || !json.table.rows) throw new Error('Formato dati non valido');
    const lista = [];
    json.table.rows.forEach(r => {
      const c = r.c || [];
      function val(idx) {
        if (!c[idx]) return '';
        const raw = c[idx].f !== null && c[idx].f !== undefined ? String(c[idx].f).trim() : (c[idx].v !== null && c[idx].v !== undefined ? String(c[idx].v).trim() : '');
        return pulisciValore(raw);
      }
      const titolo = val(2);
      const visibileStr = val(14).toLowerCase();
      if (!titolo || titolo.toLowerCase() === 'titolo' || visibileStr === 'no') return;

      const dispStr = val(12).trim().toUpperCase();
      const isDisp = dispStr === '' || !['NO', 'NOLEGGIATO', 'OCCUPATO', 'FALSE', '0', 'NON DISPONIBILE'].includes(dispStr);
      const pesoRaw = val(11);

      lista.push({
        id: generaSlug(titolo),
        idFisso: parseInt(val(0), 10) || 0,
        titolo,
        tipo: val(7) || 'Generico',
        categoriaPrincipale: normalizzaCategoriaPrincipale(val(15)),
        persone: val(3) || '-',
        topPersone: val(4),
        tempo: val(5) || '-',
        tempoMinuti: estraiMinuti(val(5) || '-'),
        difficolta: val(6) || '-',
        tutorial: ottieniLinkTutorial(c[8], titolo),
        eta: val(9),
        voto: val(10),
        peso: pesoRaw ? pesoRaw + ' / 5' : '',
        disponibile: isDisp,
        descrizione: val(13) || 'Nessuna descrizione dettagliata disponibile al momento.',
        foto: pulisciUrlFoto((c[1] && (c[1].f || c[1].v)) ? String(c[1].f || c[1].v) : '') || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80'
      });
    });

    window.giochiData = lista;
    if (loadingEl) loadingEl.classList.add('hidden');
    popolaDropdownGeneriSpecifici();
    if (typeof renderStaffGiochiLista === 'function') renderStaffGiochiLista();
    window.aggiornaContatorePreferiti();
    applicaFiltri();
    renderHomeContenuti();
    window.caricaPreferitiGlobali();
  } catch (err) {
    console.error(err);
    if (loadingEl) loadingEl.classList.add('hidden');
    if (errorEl) errorEl.classList.remove('hidden');
  }
};

window.processAgendaData = function(json) {
  try {
    if (!json || !json.table || !json.table.rows) return;
    const lista = [];
    json.table.rows.forEach(r => {
      const c = r.c || [];
      function val(idx) {
        if (!c[idx]) return '';
        return c[idx].f !== null && c[idx].f !== undefined ? String(c[idx].f).trim() : (c[idx].v !== null && c[idx].v !== undefined ? String(c[idx].v).trim() : '');
      }
      const titolo = val(3);
      if (!titolo || titolo.toLowerCase() === 'titolo') return;
      const giorno = val(0);
      const mese = val(1);
      const anno = val(2) || '2026';
      const fotoHome = pulisciUrlFoto((c[6] && (c[6].f || c[6].v)) ? String(c[6].f || c[6].v) : '');
      const rawAltre = (c[7] && (c[7].f || c[7].v)) ? String(c[7].f || c[7].v) : '';
      const altreFotoList = rawAltre ? rawAltre.split(',').map(l => pulisciUrlFoto(l)).filter(Boolean) : [];
      const fotoDef = fotoHome || altreFotoList[0] || '';

      lista.push({
        id: generaSlug(titolo),
        giorno,
        mese,
        anno,
        timestamp: convertiDataInTimestamp(giorno, mese, anno),
        titolo,
        descrizione: val(4),
        tipo: val(5) || 'Evento',
        fotoHome: fotoDef,
        fotoGalleria: altreFotoList[0] || fotoDef,
        altreFoto: altreFotoList,
        vaInGalleria: val(8).toLowerCase() !== 'no',
        customSfondo: val(9),
        trasparenzaSfondo: val(10)
      });
    });

    lista.sort((a, b) => b.timestamp - a.timestamp);
    window.eventiData = lista;
    try { localStorage.setItem('giocalta_cache_agenda', JSON.stringify(lista)); } catch (_) {}
    renderAgenda();
    const gal = document.getElementById('viewGalleria');
    if (gal && !gal.classList.contains('hidden')) renderPaginaGalleria();
  } catch (err) {
    console.error('Errore agenda:', err);
  }
};

function renderAgenda() {
  const grid = document.getElementById('agendaGrid');
  if (!grid) return;
  grid.innerHTML = '';
  if (!window.eventiData.length) {
    grid.innerHTML = '<p class="text-slate-400 text-xs py-4 px-2">Nessun evento in programma al momento.</p>';
    return;
  }
  window.eventiData.forEach(ev => {
    const item = document.createElement('div');
    item.className = 'bg-white border border-amber-200/85 shadow-sm w-[300px] md:w-[350px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all';
    item.onclick = () => {
      window.preparaAperturaEvento('home');
      mostraDettaglioEvento(ev.id, true);
    };
    const urlFoto = ev.fotoHome || ev.fotoGalleria;
    const banner = urlFoto ? `<div class="h-48 bg-slate-100 overflow-hidden"><img src="${escapeHtml(urlFoto)}" alt="${escapeHtml(ev.titolo)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"></div>` : '';
    item.innerHTML = banner + `
      <div class="p-4 flex items-start gap-3">
        <div class="bg-orange-600 text-white font-black text-center p-2.5 shrink-0 w-14">
          <span class="block text-[8px] uppercase">${escapeHtml(ev.mese || 'ORA')}</span>
          <span class="block text-base leading-tight">${escapeHtml(ev.giorno || '•')}</span>
          <span class="block text-[9px] opacity-90">${escapeHtml(ev.anno || '')}</span>
        </div>
        <div class="min-w-0">
          <span class="text-[10px] font-bold text-orange-700 bg-orange-100 px-2 py-0.5">${escapeHtml(ev.tipo)}</span>
          <h3 class="font-bold text-slate-800 text-sm mt-1 truncate group-hover:text-orange-600">${escapeHtml(ev.titolo)}</h3>
          <p class="text-xs text-slate-600 mt-0.5 line-clamp-2">${escapeHtml(ev.descrizione)}</p>
        </div>
      </div>
    `;
    grid.appendChild(item);
  });
}

function renderPaginaGalleria() {
  const grid = document.getElementById('galleriaGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const eventiGal = window.eventiData.filter(e => e.vaInGalleria);
  if (!eventiGal.length) {
    grid.innerHTML = '<p class="col-span-full text-center text-slate-400 py-12 text-xs">Nessun evento in galleria al momento.</p>';
    return;
  }
  eventiGal.forEach(ev => {
    const card = document.createElement('div');
    card.className = 'bg-white border border-amber-200/80 shadow-sm overflow-hidden cursor-pointer group hover:shadow-xl transition-all relative';
    card.onclick = () => {
      window.preparaAperturaEvento('galleria');
      mostraDettaglioEvento(ev.id, true);
    };
    const foto = ev.fotoGalleria || ev.fotoHome || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80';
    card.innerHTML = `
      <div class="h-64 bg-slate-100 overflow-hidden relative">
        <img src="${escapeHtml(foto)}" alt="${escapeHtml(ev.titolo)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent"></div>
        <div class="absolute bottom-3 left-3 right-3 text-white">
          <span class="text-[10px] font-bold uppercase text-orange-400 bg-orange-950/60 px-2 py-0.5">${escapeHtml(ev.tipo)}</span>
          <h3 class="font-black text-base mt-1 truncate">${escapeHtml(ev.titolo)}</h3>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function mostraDettaglioEvento(idEvento, scrollInCima) {
  const evento = window.eventiData.find(e => e.id === idEvento);
  if (!evento) return;

  ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewGioco'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  document.getElementById('viewEvento').classList.remove('hidden');
  const sticky = document.getElementById('stickySearchContainer');
  if (sticky) sticky.classList.add('hidden');

  const container = document.getElementById('dettaglioEventoContainer');
  const fotoGrid = (evento.altreFoto || []).map(fUrl => `<div class="h-48 bg-slate-100 overflow-hidden border"><img src="${escapeHtml(fUrl)}" class="w-full h-full object-cover"></div>`).join('');
  container.innerHTML = `
    <div class="space-y-4">
      <button type="button" onclick="indietroDaSchedaEvento()" class="bg-white hover:bg-amber-50 text-slate-900 px-3.5 py-1.5 text-xs font-bold border border-amber-200 shadow-sm inline-flex items-center gap-1.5">← Torna indietro</button>
      <span class="text-xs font-bold text-orange-700 bg-orange-100 px-2.5 py-1 block w-fit">${escapeHtml(evento.tipo)}</span>
      <h2 class="text-2xl font-black text-slate-900">${escapeHtml(evento.titolo)}</h2>
      <p class="text-xs text-slate-500">${escapeHtml(evento.giorno)} ${escapeHtml(evento.mese)} ${escapeHtml(evento.anno)}</p>
      <p class="text-sm text-slate-700 whitespace-pre-line">${escapeHtml(evento.descrizione)}</p>
      ${fotoGrid ? `<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-4">${fotoGrid}</div>` : ''}
    </div>
  `;
  if (scrollInCima) window.scrollTo(0, 0);
}

function renderHomeContenuti() {
  renderAgenda();
  const gridRecent = document.getElementById('homeRecentGrid');
  if (gridRecent) {
    gridRecent.innerHTML = '';
    [...window.giochiData].sort((a, b) => b.idFisso - a.idFisso).slice(0, 6).forEach(g => {
      const card = document.createElement('div');
      card.className = 'bg-white border border-amber-200/80 shadow-sm w-[280px] md:w-[320px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all';
      card.onclick = () => {
        window.preparaAperturaGioco('home');
        mostraDettaglioGioco(g.id, true);
      };
      card.innerHTML = `
        <div class="h-44 bg-slate-100 overflow-hidden relative">
          <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
          ${g.voto ? `<span class="absolute bottom-2 left-2 bg-slate-900/80 text-white text-xs px-2 py-0.5 font-bold">⭐ ${escapeHtml(g.voto)}</span>` : ''}
        </div>
        <div class="p-3.5">
          <span class="text-[10px] font-bold text-orange-600 uppercase block truncate">${escapeHtml(g.tipo)}</span>
          <h4 class="font-extrabold text-slate-800 text-sm mt-1 truncate group-hover:text-orange-600">${escapeHtml(g.titolo)}</h4>
          <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(g.persone)} • ${escapeHtml(g.tempo)}</p>
        </div>
      `;
      gridRecent.appendChild(card);
    });
  }

  const gridFav = document.getElementById('homeFavoritesGrid');
  if (gridFav) {
    gridFav.innerHTML = '';
    let favLista = [...window.giochiData].sort((a, b) => (window.preferitiGlobaliMap[b.id] || 0) - (window.preferitiGlobaliMap[a.id] || 0)).filter(g => (window.preferitiGlobaliMap[g.id] || 0) > 0).slice(0, 6);
    if (!favLista.length) favLista = window.giochiData.slice(0, 4);
    favLista.forEach(g => {
      const voti = window.preferitiGlobaliMap[g.id] || 0;
      const card = document.createElement('div');
      card.className = 'bg-white border border-amber-200/80 shadow-sm w-[280px] md:w-[320px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all';
      card.onclick = () => {
        window.preparaAperturaGioco('home');
        mostraDettaglioGioco(g.id, true);
      };
      card.innerHTML = `
        <div class="h-44 bg-slate-100 overflow-hidden relative">
          <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
          <span class="absolute bottom-2 left-2 bg-rose-600 text-white text-[11px] px-2 py-0.5 font-black">♥ ${voti} voti</span>
        </div>
        <div class="p-3.5">
          <span class="text-[10px] font-bold text-orange-600 uppercase block truncate">${escapeHtml(g.tipo)}</span>
          <h4 class="font-extrabold text-slate-800 text-sm mt-1 truncate group-hover:text-orange-600">${escapeHtml(g.titolo)}</h4>
          <p class="text-xs text-slate-500 mt-0.5">${escapeHtml(g.persone)} • ${escapeHtml(g.tempo)}</p>
        </div>
      `;
      gridFav.appendChild(card);
    });
  }
}

function renderGrigliaGiochi(lista, containerId) {
  const gridEl = document.getElementById(containerId);
  if (!gridEl) return;
  gridEl.innerHTML = '';
  if (!lista.length) {
    gridEl.innerHTML = '<p class="col-span-full text-center text-slate-400 py-12 text-xs font-medium">Nessun gioco trovato.</p>';
    return;
  }

  lista.forEach(g => {
    const isPref = window.preferitiIds.includes(g.id);
    const voti = window.preferitiGlobaliMap[g.id] || 0;
    const statusBadge = g.disponibile
      ? '<span class="bg-emerald-100 text-emerald-800 text-[10px] md:text-xs px-2 py-0.5 font-bold">Disp.</span>'
      : '<span class="bg-rose-100 text-rose-800 text-[10px] md:text-xs px-2 py-0.5 font-bold">In prestito</span>';
    const tutorialIcon = g.tutorial
      ? `<a href="${escapeHtml(g.tutorial)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" class="absolute top-2 left-2 bg-red-600 text-white w-7 h-7 flex items-center justify-center font-bold text-xs z-10">▶</a>`
      : '';

    const sezioneCard = containerId === 'preferitiGrid' ? 'preferiti' : 'catalogo';
    const card = document.createElement('div');
    card.className = 'bg-white shadow-sm border border-amber-200/60 overflow-hidden flex flex-row md:flex-col items-center md:items-stretch hover:shadow-lg transition-all cursor-pointer group h-36 md:h-auto p-2 md:p-0 gap-3.5 md:gap-0 relative';
    card.onclick = () => {
      window.preparaAperturaGioco(sezioneCard);
      mostraDettaglioGioco(g.id, true);
    };

    card.innerHTML = `
      <div class="w-32 md:w-full h-full md:h-52 bg-slate-200 overflow-hidden relative shrink-0">
        <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
        ${tutorialIcon}
        <button type="button" onclick="togglePreferito('${escapeHtml(g.id)}', event)" class="absolute bottom-2 right-2 bg-white/90 px-2 py-1 rounded-full shadow z-20 text-xs font-bold">${isPref ? '♥' : '♡'}</button>
        <div class="absolute top-2 right-2 z-10">${statusBadge}</div>
      </div>
      <div class="flex-grow min-w-0 flex flex-col justify-between p-0 md:p-4 py-1.5 md:py-4 pr-2 md:pr-4">
        <div>
          <div class="flex items-center justify-between gap-1 mb-1">
            <span class="text-[11px] font-bold text-orange-600 uppercase truncate">${escapeHtml(g.tipo)}</span>
            <span class="text-[11px] font-extrabold text-rose-600 bg-rose-50 px-1.5 py-0.5">♥ ${voti}</span>
          </div>
          <h3 class="text-sm md:text-base font-extrabold text-slate-800 leading-snug group-hover:text-orange-600 truncate">${escapeHtml(g.titolo)}</h3>
        </div>
        <div class="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 md:mt-3">
          <span class="font-semibold text-slate-700">${escapeHtml(g.persone)} • ${escapeHtml(g.tempo)}</span>
          <span class="text-xs font-bold text-orange-600">Dettagli ➔</span>
        </div>
      </div>
    `;
    gridEl.appendChild(card);
  });
}

window.mostraDettaglioGioco = function(idGioco, scrollInCima) {
  const gioco = window.giochiData.find(g => g.id === idGioco);
  if (!gioco) return;

  ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewEvento'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  document.getElementById('viewGioco').classList.remove('hidden');
  const sticky = document.getElementById('stickySearchContainer');
  if (sticky) sticky.classList.add('hidden');

  const isPref = window.preferitiIds.includes(gioco.id);
  const statusBadge = gioco.disponibile
    ? '<span class="bg-emerald-100 text-emerald-800 text-xs px-3 py-1.5 font-bold">✓ Disponibile per il prestito</span>'
    : '<span class="bg-rose-100 text-rose-800 text-xs px-3 py-1.5 font-bold">⏳ Attualmente in prestito</span>';
  const msgWA = encodeURIComponent('Ciao Staff di GIOCALTA! Vorrei richiedere il prestito del gioco "' + gioco.titolo + '". È disponibile?');
  const btnWA = gioco.disponibile
    ? `<a href="https://wa.me/${NUMERO_WHATSAPP}?text=${msgWA}" target="_blank" rel="noopener noreferrer" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-6 flex items-center justify-center gap-2 text-sm">💬 Richiedi prestito su WhatsApp</a>`
    : '<button disabled class="w-full bg-slate-200 text-slate-400 font-bold py-3.5 px-6 cursor-not-allowed">🚫 Attualmente in prestito</button>';
  const tutorialBtn = gioco.tutorial
    ? `<a href="${escapeHtml(gioco.tutorial)}" target="_blank" rel="noopener noreferrer" class="w-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold py-3.5 px-4 flex items-center justify-center gap-2 text-sm">▶ Guarda Tutorial su YouTube</a>`
    : '';

  document.getElementById('dettaglioGiocoContainer').innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-12">
      <div class="md:col-span-5 bg-amber-50/50 p-4 flex items-center justify-center border-b md:border-b-0 md:border-r border-amber-100">
        <img src="${escapeHtml(gioco.foto)}" alt="${escapeHtml(gioco.titolo)}" class="w-full max-h-[420px] object-contain rounded">
      </div>
      <div class="md:col-span-7 p-6 md:p-8 flex flex-col justify-between space-y-6">
        <div>
          <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span class="text-xs font-bold uppercase text-orange-600 bg-orange-50 px-3 py-1.5 border border-orange-100">${escapeHtml(gioco.tipo)}</span>
            <div class="flex items-center gap-2">
              <button type="button" onclick="condividiPaginaGioco('${escapeHtml(gioco.id)}', '${escapeHtml(gioco.titolo)}')" class="bg-slate-900 text-white text-xs font-bold px-3 py-2">Condividi</button>
              <button type="button" onclick="togglePreferito('${escapeHtml(gioco.id)}', event)" class="bg-amber-50 border border-amber-200 text-slate-800 text-xs font-bold px-3 py-2">${isPref ? '♥ Nei Preferiti' : '♡ Preferiti'}</button>
              ${statusBadge}
            </div>
          </div>
          <h2 class="text-2xl md:text-4xl font-black text-slate-900 mb-4">${escapeHtml(gioco.titolo)}</h2>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center mb-5 text-xs">
            <div class="bg-amber-50/70 p-3 border border-amber-100"><span class="text-[10px] text-slate-400 block">Giocatori</span><strong>${escapeHtml(gioco.persone)}</strong></div>
            <div class="bg-amber-50/70 p-3 border border-amber-100"><span class="text-[10px] text-slate-400 block">Durata</span><strong>${escapeHtml(gioco.tempo)}</strong></div>
            <div class="bg-amber-50/70 p-3 border border-amber-100"><span class="text-[10px] text-slate-400 block">Complessità</span><strong>${escapeHtml(gioco.peso || gioco.difficolta)}</strong></div>
          </div>
          <p class="text-slate-700 text-xs md:text-sm leading-relaxed whitespace-pre-line">${escapeHtml(gioco.descrizione)}</p>
        </div>
        <div class="space-y-3 pt-5 border-t border-slate-100">${btnWA}${tutorialBtn}</div>
      </div>
    </div>
  `;
  if (scrollInCima) window.scrollTo(0, 0);
};

window.applicaFiltri = function() {
  const textQuery = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
  const playersQuery = document.getElementById('playersFilter')?.value || '';
  const mainCatQuery = document.getElementById('mainCategoryFilter')?.value || '';
  const specificCatQuery = (document.getElementById('specificCategoryFilter')?.value || '').toLowerCase().trim();
  const statusQuery = document.getElementById('statusFilter')?.value || '';
  const sortQuery = document.getElementById('sortOrder')?.value || 'recenti';
  const diffQuery = (document.getElementById('difficultyFilter')?.value || '').toLowerCase();
  const minRatingQuery = document.getElementById('minRatingFilter')?.value || '';
  const timeQuery = document.getElementById('timeFilter')?.value || '';

  const hasActive = !!(playersQuery || mainCatQuery || specificCatQuery || statusQuery || diffQuery || minRatingQuery || timeQuery || sortQuery !== 'recenti');
  const badge = document.getElementById('activeFiltersBadge');
  if (badge) badge.classList.toggle('hidden', !hasActive);

  const filtrati = window.giochiData.filter(g => {
    if (textQuery && g.titolo.toLowerCase().indexOf(textQuery) === -1) return false;
    if (playersQuery && !verificaCompatibilitaGiocatori(g.persone, playersQuery)) return false;

    if (mainCatQuery) {
      if (g.categoriaPrincipale) {
        if (g.categoriaPrincipale !== mainCatQuery) return false;
      } else {
        const t = g.tipo.toLowerCase();
        const mapCat = {
          party: ['party', 'filler', 'bluff', 'deduz'],
          famiglia: ['famiglia', 'family', 'introduttiv', 'bambin'],
          strategia: ['strategia', 'strategy', 'gestion', 'euro', 'piazzamento', 'economico'],
          avventura: ['avventura', 'tematic', 'dungeon', 'miniatur', 'ambientat', 'narrativ'],
          cooperativo: ['cooperat', 'collaborativ'],
          carte: ['carte', 'card', 'astratta', 'astratto', 'deckbuilding']
        };
        if (!(mapCat[mainCatQuery] || []).some(k => t.includes(k))) return false;
      }
    }

    if (specificCatQuery) {
      const generiGioco = String(g.tipo || '').split(',').map(p => p.trim().toLowerCase()).filter(Boolean);
      if (!generiGioco.includes(specificCatQuery)) return false;
    }

    if (statusQuery === 'disponibile' && !g.disponibile) return false;
    if (statusQuery === 'noleggiato' && g.disponibile) return false;

    if (diffQuery) {
      const d = g.difficolta.toLowerCase();
      if (diffQuery === 'semplice' && !(d.includes('semplice') || d.includes('facile'))) return false;
      if (diffQuery === 'media' && !d.includes('medi')) return false;
      if (diffQuery === 'elevata' && !(d.includes('elevat') || d.includes('difficile'))) return false;
    }

    if (minRatingQuery) {
      const votoNum = parseFloat(String(g.voto || '').replace(',', '.')) || 0;
      if (votoNum < parseFloat(minRatingQuery)) return false;
    }

    if (timeQuery) {
      if (timeQuery === '120+' && !(g.tempoMinuti > 120)) return false;
      if (timeQuery !== '120+' && !(g.tempoMinuti > 0 && g.tempoMinuti <= parseInt(timeQuery, 10))) return false;
    }

    return true;
  });

  if (sortQuery === 'recenti') filtrati.sort((a, b) => b.idFisso - a.idFisso);
  else if (sortQuery === 'az') filtrati.sort((a, b) => a.titolo.localeCompare(b.titolo, 'it'));
  else if (sortQuery === 'za') filtrati.sort((a, b) => b.titolo.localeCompare(a.titolo, 'it'));
  else if (sortQuery === 'voto') filtrati.sort((a, b) => (parseFloat(b.voto) || 0) - (parseFloat(a.voto) || 0));

  renderGrigliaGiochi(filtrati, 'gamesGrid');
};

window.condividiPaginaGioco = function(idGioco, titoloGioco) {
  const url = window.location.href.split('#')[0] + '#gioco=' + encodeURIComponent(idGioco);
  const testo = `Scopri "${titoloGioco}" su GIOCALTA: ${url}`;
  if (navigator.share) {
    navigator.share({ title: titoloGioco + ' - GIOCALTA', text: testo, url }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard.writeText(testo).then(() => alert('Link copiato!'));
  }
};

function initSearchBox_() {
  const box = document.getElementById('searchBoxVisibile');
  const hiddenInput = document.getElementById('searchInput');
  if (!box || !hiddenInput || box.dataset.collegato === '1') return;
  box.dataset.collegato = '1';

  box.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); box.blur(); }
  });
  box.addEventListener('input', () => {
    const testo = (box.textContent || '').replace(/\n/g, ' ');
    if (box.textContent !== testo) box.textContent = testo;
    hiddenInput.value = testo;
    applicaFiltri();
  });
}

window.addEventListener('hashchange', () => {
  if (ignoraProssimoHashChange || inCambioSezione) return;
  const h = window.location.hash.replace('#', '').toLowerCase();
  if (h.startsWith('gioco=')) {
    const idG = h.replace('gioco=', '').trim();
    if (window.giochiData.length > 0) {
      mostraDettaglioGioco(idG, true);
    }
  } else if (['home', 'catalogo', 'galleria', 'preferiti', 'registrazione', 'staff', 'info', 'contatti'].includes(h)) {
    window.cambiaSezione(h, { noHash: true });
  }
});

document.addEventListener('click', e => {
  const modal = document.getElementById('filterModal');
  const btn = document.getElementById('btnToggleFiltri');
  if (modal && !modal.classList.contains('hidden') && !modal.contains(e.target) && (!btn || !btn.contains(e.target))) {
    modal.classList.add('hidden');
  }
});

window.addEventListener('DOMContentLoaded', () => {
  initSearchBox_();
  ['playersFilter', 'timeFilter', 'difficultyFilter', 'minRatingFilter', 'statusFilter', 'sortOrder'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('change', applicaFiltri);
  });

  const dataInput = document.getElementById('noleggioData');
  if (dataInput) dataInput.value = new Date().toISOString().slice(0, 10);

  caricaNewsLudiche();
  window.caricaSondaggi();
  window.aggiornaContatorePreferiti();

  const hash = window.location.hash.replace('#', '');
  if (hash.startsWith('gioco=')) {
    const idG = hash.replace('gioco=', '').trim();
    const timer = setInterval(() => {
      if (window.giochiData.length > 0) {
        clearInterval(timer);
        mostraDettaglioGioco(idG, true);
      }
    }, 200);
  } else if (hash && ['home', 'catalogo', 'galleria', 'preferiti', 'registrazione', 'staff', 'info', 'contatti'].includes(hash)) {
    window.cambiaSezione(hash, { noHash: true });
  } else {
    window.cambiaSezione('home', { noHash: true });
  }

  const sGiochi = document.createElement('script');
  sGiochi.src = 'https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID + '/gviz/tq?tqx=responseHandler:processGoogleSheetsData';
  sGiochi.onerror = () => {
    const l = document.getElementById('loading');
    const err = document.getElementById('errorMessage');
    if (l) l.classList.add('hidden');
    if (err) err.classList.remove('hidden');
  };
  document.body.appendChild(sGiochi);

  const sAgenda = document.createElement('script');
  sAgenda.src = 'https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID + '/gviz/tq?sheet=Agenda&tqx=responseHandler:processAgendaData';
  document.body.appendChild(sAgenda);
});
