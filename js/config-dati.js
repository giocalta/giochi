// ==========================================
// CONFIGURAZIONE, STATO E DATI (GIOCALTA)
// ==========================================
const SPREADSHEET_ID = '11234935455561578055';
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwkfQ60Y1C6E_iM73c3jM80o4C307X97V98P4w234Y3x9W173Y8T271A403N378F120/exec';
const NUMERO_WHATSAPP = '393292242750';
const EMAIL_ASSOCIAZIONE = 'info@giocalta.it';

const CACHE_KEY = 'giocalta_cache_v1';
const CACHE_EXPIRATION_MS = 30 * 60 * 1000;

let giochiData = [];
let preferitiIds = JSON.parse(localStorage.getItem('giocalta_preferiti')) || [];
let preferitiGlobaliMap = {};
let eventiData = [];
let sondaggiData = [];
let savedScrollPosition = 0;
let ultimaSezioneVisitata = 'home';
let captchaRisultatoCorretto = 0;

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function salvaCacheCatalogo(lista) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      timestamp: Date.now(),
      data: lista
    }));
  } catch (_) {}
}

function caricaCacheCatalogo() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data)) return null;
    if (Date.now() - (parsed.timestamp || 0) > CACHE_EXPIRATION_MS) return null;
    return parsed.data;
  } catch (_) {
    return null;
  }
}

function chiamaAppsScript(payload) {
  return fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  }).then(r => r.json());
}

function estraiMinutiDurata(tempoStr) {
  if (!tempoStr) return 0;
  const s = String(tempoStr).toLowerCase();
  const oreMatch = s.match(/(\d+)\s*h/);
  const minMatch = s.match(/(\d+)\s*min/);
  let tot = 0;
  if (oreMatch) tot += parseInt(oreMatch[1], 10) * 60;
  if (minMatch) tot += parseInt(minMatch[1], 10);
  if (!tot) {
    const soloNum = s.match(/(\d+)/);
    if (soloNum) tot = parseInt(soloNum[1], 10);
  }
  return tot;
}

function verificaCompatibilitaGiocatori(personeStr, filtroVal) {
  if (!personeStr || !filtroVal) return true;
  const s = String(personeStr).trim();
  const nums = (s.match(/\d+/g) || []).map(n => parseInt(n, 10));
  const haPiu = s.includes('+');
  if (nums.length === 0) return true;

  const minG = Math.min.apply(null, nums);
  const maxG = haPiu ? 99 : Math.max.apply(null, nums);

  if (filtroVal === '5+') return maxG >= 5 || haPiu;
  const target = parseInt(filtroVal, 10);
  return target >= minG && target <= maxG;
}

function formattaDataItaliana(val) {
  if (!val) return '';
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const parti = s.slice(0, 10).split('-');
    return `${parti[2]}/${parti[1]}/${parti[0]}`;
  }
  return s;
}

function processGoogleSheetsData(response) {
  try {
    const rows = (response && response.table && response.table.rows) || [];
    const parsed = [];

    for (let i = 0; i < rows.length; i++) {
      const c = rows[i].c || [];
      const getVal = idx => (c[idx] && c[idx].v !== null && c[idx].v !== undefined) ? String(c[idx].v).trim() : '';

      const titolo = getVal(1);
      if (!titolo || titolo.toLowerCase() === 'titolo') continue;

      const visibileRaw = getVal(12).toUpperCase();
      if (visibileRaw === 'NO' || visibileRaw === 'FALSE' || visibileRaw === '0') continue;

      const dispRaw = getVal(8).toUpperCase();
      const disponibile = !(dispRaw === 'NO' || dispRaw === 'FALSE' || dispRaw === '0' || dispRaw.includes('NOLEGG'));

      const idFissoNum = parseInt(getVal(0), 10) || (i + 1);
      const tempoStr = getVal(4) || '-';
      const pesoRaw = getVal(10);

      parsed.push({
        id: 'gioco-' + idFissoNum + '-' + titolo.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        idFisso: idFissoNum,
        titolo: titolo,
        tipo: getVal(2) || 'Gioco da Tavolo',
        persone: getVal(3) || '-',
        tempo: tempoStr,
        tempoMinuti: estraiMinutiDurata(tempoStr),
        difficolta: getVal(5) || '-',
        descrizione: getVal(6) || 'Scheda gioco in aggiornamento.',
        foto: getVal(7) || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80',
        disponibile: disponibile,
        voto: getVal(9),
        peso: pesoRaw ? (pesoRaw.includes('/') ? pesoRaw : pesoRaw + ' / 5') : '',
        eta: getVal(11),
        categoriaPrincipale: getVal(13).toLowerCase(),
        topPersone: getVal(14),
        tutorial: getVal(15)
      });
    }

    giochiData = parsed;
    window.giochiData = giochiData;
    salvaCacheCatalogo(giochiData);
    popolaCategorieSpecifiche();

    if (typeof window.renderGiochi === 'function') window.renderGiochi(giochiData);
    if (typeof window.renderPiuVotati === 'function') window.renderPiuVotati();
    if (typeof window.renderPreferiti === 'function') window.renderPreferiti();
    if (typeof window.renderPreferitiAreaPersonale === 'function') window.renderPreferitiAreaPersonale();
    if (typeof window.aggiornaDatalistStaff === 'function') window.aggiornaDatalistStaff();
    if (typeof window.renderStaffGiochiLista === 'function') window.renderStaffGiochiLista();
  } catch (_) {
    const cache = caricaCacheCatalogo();
    if (cache) {
      giochiData = cache;
      window.giochiData = giochiData;
      if (typeof window.renderGiochi === 'function') window.renderGiochi(giochiData);
    }
  }
}

function popolaCategorieSpecifiche() {
  const select = document.getElementById('specificCategoryFilter');
  if (!select) return;
  const valoreAttuale = select.value;
  const setTipi = new Set();

  giochiData.forEach(g => {
    if (g.tipo && g.tipo !== 'Gioco da Tavolo') {
      setTipi.add(g.tipo);
    }
  });

  const ordinati = Array.from(setTipi).sort((a, b) => a.localeCompare(b, 'it'));
  select.innerHTML = '<option value="">Tutte</option>' + ordinati.map(t =>
    `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`
  ).join('');

  if (valoreAttuale && ordinati.includes(valoreAttuale)) {
    select.value = valoreAttuale;
  }
}

function processAgendaData(response) {
  try {
    const rows = (response && response.table && response.table.rows) || [];
    const lista = [];

    for (let i = 0; i < rows.length; i++) {
      const c = rows[i].c || [];
      const getVal = idx => (c[idx] && c[idx].v !== null && c[idx].v !== undefined) ? String(c[idx].v).trim() : '';

      const titolo = getVal(3);
      if (!titolo || titolo.toLowerCase() === 'titolo') continue;

      const galleriaRaw = getVal(8).toUpperCase();
      const vaInGalleria = galleriaRaw === 'SI' || galleriaRaw === 'TRUE' || galleriaRaw === '1' || galleriaRaw === '';

      const altreFotoRaw = getVal(7);
      const altreFoto = altreFotoRaw
        ? altreFotoRaw.split(',').map(u => u.trim()).filter(Boolean)
        : [];

      lista.push({
        id: 'evento-' + (i + 1) + '-' + titolo.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        riga: i + 1,
        giorno: getVal(0),
        mese: getVal(1),
        anno: getVal(2) || '2026',
        titolo: titolo,
        tipo: getVal(4) || 'Evento',
        descrizione: getVal(5) || '',
        foto: getVal(6) || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80',
        altreFoto: altreFoto,
        vaInGalleria: vaInGalleria
      });
    }

    eventiData = lista;
    window.eventiData = eventiData;
    renderAgenda();
    renderGalleria();
    if (typeof window.renderStaffAgendaLista === 'function') {
      window.renderStaffAgendaLista();
    }
  } catch (_) {}
}

function renderAgenda() {
  const container = document.getElementById('agendaContainer');
  if (!container) return;

  if (!eventiData || eventiData.length === 0) {
    container.innerHTML = '<p class="col-span-full text-xs text-slate-400 py-2">Nessun evento in programma al momento.</p>';
    return;
  }

  container.innerHTML = eventiData.map(ev => `
    <div onclick="mostraDettaglioEvento('${escapeHtml(ev.id)}')" class="bg-amber-50/50 hover:bg-amber-50 border border-amber-200/80 rounded-xl p-3.5 cursor-pointer transition-all flex items-start gap-3">
      <div class="bg-orange-600 text-white rounded-lg px-2.5 py-1.5 text-center shrink-0 min-w-[54px]">
        <span class="block text-sm font-black leading-none">${escapeHtml(ev.giorno || '--')}</span>
        <span class="block text-[10px] font-bold uppercase mt-0.5">${escapeHtml(ev.mese || '')}</span>
      </div>
      <div class="min-w-0 flex-grow">
        <span class="text-[10px] font-bold uppercase text-orange-700 block truncate">${escapeHtml(ev.tipo)}</span>
        <h3 class="text-sm font-extrabold text-slate-900 truncate mt-0.5">${escapeHtml(ev.titolo)}</h3>
        <p class="text-xs text-slate-600 line-clamp-2 mt-1">${escapeHtml(ev.descrizione)}</p>
      </div>
    </div>
  `).join('');
}

function mostraDettaglioEvento(idEvento) {
  const ev = eventiData.find(item => item.id === idEvento);
  if (!ev) return;

  ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewGioco'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });
  const viewEvento = document.getElementById('viewEvento');
  if (viewEvento) viewEvento.classList.remove('hidden');

  const container = document.getElementById('dettaglioEventoContainer');
  if (!container) return;

  const fotoExtraHtml = (ev.altreFoto || []).map(url => `
    <img src="${escapeHtml(url)}" alt="${escapeHtml(ev.titolo)}" class="w-full h-48 object-cover rounded-xl border border-amber-200/60" onerror="this.style.display='none'">
  `).join('');

  container.innerHTML = `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center gap-2">
        <span class="bg-orange-600 text-white text-xs font-black px-3 py-1 rounded-full">${escapeHtml(`${ev.giorno || ''} ${ev.mese || ''} ${ev.anno || ''}`.trim())}</span>
        <span class="bg-orange-50 text-orange-700 border border-orange-200 text-xs font-bold px-3 py-1 rounded-full">${escapeHtml(ev.tipo)}</span>
      </div>
      <h2 class="text-2xl md:text-3xl font-black text-slate-900">${escapeHtml(ev.titolo)}</h2>
      <img src="${escapeHtml(ev.foto)}" alt="${escapeHtml(ev.titolo)}" class="w-full max-h-96 object-cover rounded-xl border border-amber-200/60" onerror="this.style.display='none'">
      <p class="text-sm text-slate-700 leading-relaxed whitespace-pre-line">${escapeHtml(ev.descrizione)}</p>
      ${fotoExtraHtml ? `<div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">${fotoExtraHtml}</div>` : ''}
    </div>
  `;
  window.scrollTo(0, 0);
}

function renderGalleria() {
  const container = document.getElementById('galleriaContainer');
  if (!container) return;

  const fotoList = [];
  eventiData.forEach(ev => {
    if (!ev.vaInGalleria) return;
    if (ev.foto) fotoList.push({ src: ev.foto, titolo: ev.titolo });
    (ev.altreFoto || []).forEach(u => fotoList.push({ src: u, titolo: ev.titolo }));
  });

  if (fotoList.length === 0) {
    container.innerHTML = '<p class="col-span-full text-xs text-slate-400 py-6 text-center">Nessuna foto disponibile in galleria.</p>';
    return;
  }

  container.innerHTML = fotoList.map(item => `
    <div class="bg-white border border-amber-200/80 rounded-xl overflow-hidden shadow-xs">
      <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.titolo)}" class="w-full h-44 object-cover" onerror="this.parentElement.style.display='none'">
      <div class="p-2.5 text-xs font-bold text-slate-800 truncate">${escapeHtml(item.titolo)}</div>
    </div>
  `).join('');
}

function caricaNewsLudiche() {
  const container = document.getElementById('newsContainer');
  if (!container) return;

  fetch(APPS_SCRIPT_URL + '?action=getNews')
    .then(r => r.json())
    .then(rows => {
      if (!Array.isArray(rows) || rows.length <= 1) {
        container.innerHTML = '<p class="text-xs text-slate-400 py-2">Nessuna news al momento.</p>';
        return;
      }
      const items = [];
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (!r[0] && !r[1]) continue;
        items.push({
          titolo: String(r[0] || 'News GIOCALTA').trim(),
          testo: String(r[1] || '').trim(),
          data: formattaDataItaliana(r[2] || '')
        });
      }
      if (items.length === 0) {
        container.innerHTML = '<p class="text-xs text-slate-400 py-2">Nessuna news al momento.</p>';
        return;
      }
      container.innerHTML = items.map(n => `
        <div class="bg-amber-50/60 border border-amber-200/80 rounded-xl p-3.5 w-72 shrink-0 space-y-1">
          ${n.data ? `<span class="text-[10px] font-bold text-orange-700 block">${escapeHtml(n.data)}</span>` : ''}
          <h3 class="text-xs md:text-sm font-extrabold text-slate-900">${escapeHtml(n.titolo)}</h3>
          <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(n.testo)}</p>
        </div>
      `).join('');
    })
    .catch(() => {
      container.innerHTML = '<p class="text-xs text-slate-400 py-2">Impossibile caricare le news.</p>';
    });
}

function caricaSondaggi() {
  fetch(APPS_SCRIPT_URL + '?action=getSondaggi')
    .then(r => r.json())
    .then(data => {
      const lista = Array.isArray(data) ? data : (Array.isArray(data && data.sondaggi) ? data.sondaggi : []);
      sondaggiData = lista;
      window.sondaggiData = sondaggiData;
      renderSondaggiHome();
      renderSondaggiAreaPersonale();
      if (typeof window.renderStaffSondaggi === 'function') {
        window.renderStaffSondaggi();
      }
    })
    .catch(() => {
      const el = document.getElementById('sondaggiContainer');
      if (el) el.innerHTML = '<p class="text-xs text-slate-400 py-2">Nessun sondaggio disponibile al momento.</p>';
    });
}

function renderSondaggiHome() {
  const container = document.getElementById('sondaggiContainer');
  if (!container) return;

  if (!Array.isArray(sondaggiData) || sondaggiData.length === 0) {
    container.innerHTML = '<p class="text-xs text-slate-400 py-2">Nessun sondaggio attivo al momento.</p>';
    return;
  }

  container.innerHTML = sondaggiData.map((s, sIdx) => {
    const opzioni = Array.isArray(s.opzioni) ? s.opzioni : [];
    const totVoti = opzioni.reduce((sum, o) => sum + (parseInt(o.voti, 10) || 0), 0);

    const opzioniHtml = opzioni.map((o, oIdx) => {
      const voti = parseInt(o.voti, 10) || 0;
      const perc = totVoti > 0 ? Math.round((voti / totVoti) * 100) : 0;
      return `
        <button type="button" onclick="votaSondaggio(${sIdx}, ${oIdx})" class="w-full text-left bg-white hover:bg-orange-50/60 border border-amber-200/80 rounded-lg p-2.5 transition-all space-y-1">
          <div class="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
            <span>${escapeHtml(o.testo)}</span>
            <span class="text-orange-700 shrink-0">${perc}% (${voti})</span>
          </div>
          <div class="w-full bg-amber-100/70 h-1.5 rounded-full overflow-hidden">
            <div class="bg-orange-600 h-full transition-all" style="width: ${perc}%"></div>
          </div>
        </button>
      `;
    }).join('');

    return `
      <div class="bg-amber-50/40 border border-amber-200/80 rounded-xl p-4 space-y-2.5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-black text-slate-900">${escapeHtml(s.titolo || 'Sondaggio')}</h3>
          <span class="text-[11px] font-bold text-slate-500 shrink-0">${totVoti} voti</span>
        </div>
        <div class="space-y-2">${opzioniHtml}</div>
      </div>
    `;
  }).join('');
}

function renderSondaggiAreaPersonale() {
  const container = document.getElementById('sondaggiAreaPersonale');
  if (!container) return;

  if (!Array.isArray(sondaggiData) || sondaggiData.length === 0) {
    container.innerHTML = '<p class="text-xs text-slate-400 py-2">Nessun sondaggio attivo.</p>';
    return;
  }

  container.innerHTML = sondaggiData.map((s, sIdx) => {
    const opzioni = Array.isArray(s.opzioni) ? s.opzioni : [];
    return `
      <div class="p-3 bg-amber-50/50 border border-amber-200/70 rounded-lg space-y-2">
        <p class="font-bold text-slate-900">${escapeHtml(s.titolo || 'Sondaggio')}</p>
        <div class="flex flex-wrap gap-1.5">
          ${opzioni.map((o, oIdx) => `
            <button type="button" onclick="votaSondaggio(${sIdx}, ${oIdx})" class="px-2.5 py-1 rounded bg-white hover:bg-orange-600 hover:text-white border border-amber-200 text-slate-800 font-bold text-[11px] transition-colors">
              ${escapeHtml(o.testo)} (${parseInt(o.voti, 10) || 0})
            </button>
          `).join('')}
        </div>
      </div>
    `;
  }).join('');
}

function votaSondaggio(sondaggioIndex, opzioneIndex) {
  const s = sondaggiData[sondaggioIndex];
  if (!s || !Array.isArray(s.opzioni) || !s.opzioni[opzioneIndex]) return;

  const chiaveVoto = 'giocalta_voto_' + (s.id || s.titolo || sondaggioIndex);
  if (localStorage.getItem(chiaveVoto)) {
    alert('Hai già espresso il tuo voto per questo sondaggio.');
    return;
  }

  chiamaAppsScript({
    action: 'votaSondaggio',
    id: s.id || '',
    titolo: s.titolo || '',
    opzione: s.opzioni[opzioneIndex].testo || '',
    indiceOpzione: opzioneIndex
  }).then(res => {
    if (res && res.status === 'success') {
      localStorage.setItem(chiaveVoto, '1');
      caricaSondaggi();
    } else {
      alert((res && res.message) || 'Impossibile registrare il voto.');
    }
  }).catch(() => {
    alert('Errore di connessione durante il voto.');
  });
}

window.caricaSondaggi = caricaSondaggi;
window.votaSondaggio = votaSondaggio;
