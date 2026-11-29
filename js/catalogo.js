const SPREADSHEET_ID = '1ALGM_zFq0ES2E_evYvDP9bCw-_OkbMC7RQe_zSrGeEE';
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx6iDH72KzUjakzw115F3kUnlGBfwF2A1eDMtIft51K5Ur49-WCKUC7SYu_WkBEYOhq4Q/exec';
const NUMERO_WHATSAPP = '393292242750';

let giochiData = [];
let eventiData = JSON.parse(localStorage.getItem('giocalta_cache_agenda') || '[]');
let newsAutoScrollTimer = null;
let preferitiIds = JSON.parse(localStorage.getItem('giocalta_preferiti') || '[]');
let preferitiGlobaliMap = {};
let sondaggiData = [];
let votiUtenteMap = JSON.parse(localStorage.getItem('giocalta_voti_sondaggi') || '{}');
let savedScrollPosition = 0;
let ultimaSezioneVisitata = 'home';
let votoInCorso = false;
let captchaRisultatoCorretto = 0;

window.giochiData = giochiData;
window.newsData = [];

const baseUrlGiocalta = window.location.origin + window.location.pathname.replace(/index\.html$/i, '');
window.GIOCALTA_BASE_URL = baseUrlGiocalta.endsWith('/') ? baseUrlGiocalta : baseUrlGiocalta + '/';
window.getLinkSezioneGiocalta = function(sezione) {
  const hash = sezione ? '#' + String(sezione).replace(/^#/, '') : '';
  return window.GIOCALTA_BASE_URL + hash;
};

function chiamaAppsScript(payload) {
  return fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  }).then(res => res.json());
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formattaDataItaliana(dataStr) {
  if (!dataStr) return '';
  const s = String(dataStr).trim();
  const matchIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (matchIso) return `${matchIso[3]}/${matchIso[2]}/${matchIso[1]}`;
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const gg = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const aaaa = d.getFullYear();
    return `${gg}/${mm}/${aaaa}`;
  }
  return s;
}

function aggiornaContatorePreferiti() {
  const badge = document.getElementById('prefCounterBadge');
  const countArea = document.getElementById('countPrefArea');
  if (badge) {
    if (preferitiIds.length > 0) {
      badge.textContent = preferitiIds.length;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
  if (countArea) countArea.textContent = preferitiIds.length;
}

function togglePreferito(idGioco, event) {
  if (event) event.stopPropagation();

  const socioLoggato = localStorage.getItem('giocalta_socio_corrente');
  if (!socioLoggato) {
    alert("⚠️ Devi effettuare il login nell'Area Soci per mettere o togliere i giochi dai preferiti!");
    cambiaSezione('registrazione');
    return;
  }
  const socio = JSON.parse(socioLoggato);

  const isCurrentlyFav = preferitiIds.includes(idGioco);
  const nuovaAzione = isCurrentlyFav ? 'rimuovi' : 'aggiungi';

  if (isCurrentlyFav) {
    preferitiIds = preferitiIds.filter(id => id !== idGioco);
    preferitiGlobaliMap[idGioco] = Math.max(0, (preferitiGlobaliMap[idGioco] || 1) - 1);
  } else {
    preferitiIds.push(idGioco);
    preferitiGlobaliMap[idGioco] = (preferitiGlobaliMap[idGioco] || 0) + 1;
  }
  localStorage.setItem('giocalta_preferiti', JSON.stringify(preferitiIds));
  aggiornaContatorePreferiti();

  if (!document.getElementById('viewCatalogo').classList.contains('hidden')) applicaFiltri();
  if (!document.getElementById('viewPreferiti').classList.contains('hidden')) renderPreferiti();
  if (!document.getElementById('viewHome').classList.contains('hidden')) renderHomeContenuti();
  if (!document.getElementById('viewRegistrazione').classList.contains('hidden')) renderPreferitiAreaPersonale();
  if (!document.getElementById('viewGioco').classList.contains('hidden')) mostraDettaglioGioco(idGioco, false);

  chiamaAppsScript({
    action: 'votaPreferito',
    emailSocio: socio.email,
    idGioco: idGioco,
    tipo: nuovaAzione
  })
  .then(() => { caricaPreferitiGlobali(); })
  .catch(err => console.error("Errore salvataggio preferito:", err));
}

function caricaPreferitiGlobali() {
  fetch(APPS_SCRIPT_URL + '?action=getPreferiti')
    .then(res => res.json())
    .then(rows => {
      const nuovaMappa = {};
      if (Array.isArray(rows) && rows.length > 1) {
        for (let i = 1; i < rows.length; i++) {
          const idG = String(rows[i][0] || '').trim();
          const voti = parseInt(rows[i][1], 10) || 0;
          if (idG) nuovaMappa[idG] = voti;
        }
      }
      preferitiGlobaliMap = nuovaMappa;
      if (!document.getElementById('viewHome').classList.contains('hidden')) renderHomeContenuti();
      if (!document.getElementById('viewCatalogo').classList.contains('hidden')) applicaFiltri();
      if (!document.getElementById('viewPreferiti').classList.contains('hidden')) renderPreferiti();
    })
    .catch(() => {});
}

function caricaSondaggi() {
  fetch(APPS_SCRIPT_URL + '?action=getSondaggi')
    .then(res => res.json())
    .then(data => {
      sondaggiData = Array.isArray(data) ? data : [];
      renderSondaggiHome();
      if (!document.getElementById('viewRegistrazione').classList.contains('hidden')) {
        caricaSondaggiAreaPersonale();
      }
    })
    .catch(() => {});
}

function renderSondaggiHome() {
  const box = document.getElementById('boxSondaggiLista');
  if (!box) return;

  if (!sondaggiData || sondaggiData.length === 0) {
    box.innerHTML = '<p class="text-slate-400 text-xs">Nessun sondaggio attivo al momento.</p>';
    return;
  }

  let html = '';
  sondaggiData.forEach(s => {
    const totVoti = s.opzioni.reduce((acc, o) => acc + (parseInt(o.voti, 10) || 0), 0);

    let opzioniHtml = '';
    s.opzioni.forEach((opz) => {
      const votiOpz = parseInt(opz.voti, 10) || 0;
      const perc = totVoti > 0 ? Math.round((votiOpz / totVoti) * 100) : 0;

      opzioniHtml += `
        <div class="w-full text-left p-2.5 bg-white/95 border border-amber-200 rounded mb-2 shadow-xs">
          <div class="flex items-center justify-between text-xs font-bold text-slate-800 mb-1">
            <span>${escapeHtml(opz.testo)}</span>
            <span class="text-orange-600 font-black">${perc}% (${votiOpz} voti)</span>
          </div>
          <div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div class="bg-orange-600 h-2 transition-all duration-300" style="width: ${perc}%"></div>
          </div>
        </div>
      `;
    });

    let stileCard = "bg-amber-50/40 p-4 border border-amber-200/80 rounded relative overflow-hidden";
    let overlayHtml = '';

    if (s.sfondo) {
      const sfondoPulito = pulisciUrlFoto(s.sfondo);
      const opacita = s.trasparenza !== '' && s.trasparenza !== undefined ? s.trasparenza : '0.8';
      if (sfondoPulito.startsWith('http') || sfondoPulito.includes('drive.google.com') || sfondoPulito.includes('lh3.googleusercontent.com')) {
        stileCard = "p-4 border border-amber-200/80 rounded relative overflow-hidden bg-cover bg-center";
        overlayHtml = `<div class="absolute inset-0 bg-white pointer-events-none" style="opacity: ${opacita};"></div>`;
      } else {
        stileCard = "p-4 border border-amber-200/80 rounded relative overflow-hidden";
        overlayHtml = `<div class="absolute inset-0 pointer-events-none" style="background-color: ${escapeHtml(s.sfondo)}; opacity: ${opacita};"></div>`;
      }
    }

    html += `
      <div class="${stileCard}">
        ${overlayHtml}
        <div class="relative z-10">
          <h3 class="font-black text-slate-900 text-sm mb-3 flex items-center justify-between gap-2">
            <span>${escapeHtml(s.titolo)}</span>
            <span class="text-[10px] font-bold text-slate-600 bg-white/90 px-2 py-0.5 rounded border border-amber-200 shrink-0">Totale: ${totVoti} voti</span>
          </h3>
          <div>${opzioniHtml}</div>
        </div>
      </div>
    `;
  });
  box.innerHTML = html;
}

function caricaSondaggiAreaPersonale() {
  const container = document.getElementById('sondaggiSocioContainer');
  if (!container) return;

  if (!sondaggiData || sondaggiData.length === 0) {
    container.innerHTML = '<p class="text-xs text-slate-400">Nessun sondaggio attivo al momento.</p>';
    return;
  }

  let html = '';
  sondaggiData.forEach(s => {
    const haGiaVotato = votiUtenteMap[s.id] !== undefined;
    const opzioneScelta = votiUtenteMap[s.id];

    let opzioniHtml = '';
    s.opzioni.forEach((opz, idx) => {
      const isSelected = (haGiaVotato && opzioneScelta === idx);
      opzioniHtml += `
        <button type="button" onclick="votaSondaggioSocio('${escapeHtml(s.id)}', ${idx})"
                class="w-full text-left p-2.5 border rounded mb-2 text-xs font-bold flex items-center justify-between transition-all ${isSelected ? 'bg-orange-600 text-white border-orange-600 shadow' : 'bg-white text-slate-800 border-amber-200 hover:bg-amber-50'}">
          <span>${escapeHtml(opz.testo)}</span>
          ${isSelected ? '<span class="text-[10px] bg-white/20 px-2 py-0.5 rounded font-black">✓ Votato</span>' : '<span class="text-[10px] text-orange-600 font-bold">Vota</span>'}
        </button>
      `;
    });

    html += `
      <div class="bg-amber-50/40 p-4 border border-amber-200/80 rounded">
        <h4 class="font-black text-slate-900 text-xs md:text-sm mb-2">${escapeHtml(s.titolo)}</h4>
        <div>${opzioniHtml}</div>
      </div>
    `;
  });
  container.innerHTML = html;
}

function votaSondaggioSocio(idSondaggio, opzioneIdx) {
  if (votoInCorso) return;

  const socioLoggato = localStorage.getItem('giocalta_socio_corrente');
  if (!socioLoggato) {
    alert("⚠️ Devi essere loggato nell'Area Soci per votare.");
    return;
  }

  if (votiUtenteMap[idSondaggio] !== undefined) {
    alert("⚠️ Hai già votato questo sondaggio!");
    return;
  }

  const sondaggio = sondaggiData.find(item => item.id === idSondaggio);
  const opzObj = (sondaggio && sondaggio.opzioni && sondaggio.opzioni[opzioneIdx]) ? sondaggio.opzioni[opzioneIdx] : null;
  const idOpzione = opzObj && opzObj.id ? opzObj.id : ('OPZ-' + (opzioneIdx + 1));

  votoInCorso = true;
  const socio = JSON.parse(socioLoggato);

  chiamaAppsScript({
    action: 'votaSondaggio',
    idSondaggio: idSondaggio,
    idOpzione: idOpzione,
    opzioneIdx: opzioneIdx,
    emailSocio: socio.email
  })
  .then(response => {
    votoInCorso = false;
    if (response && response.status === 'già_votato') {
      votiUtenteMap[idSondaggio] = opzioneIdx;
      localStorage.setItem('giocalta_voti_sondaggi', JSON.stringify(votiUtenteMap));
      alert("Hai già votato questo sondaggio!");
      caricaSondaggi();
    } else if (response && response.status === 'success') {
      votiUtenteMap[idSondaggio] = opzioneIdx;
      localStorage.setItem('giocalta_voti_sondaggi', JSON.stringify(votiUtenteMap));
      alert("Voto registrato con successo!");
      caricaSondaggi();
    } else {
      alert("Errore: " + ((response && response.message) || "Impossibile registrare il voto."));
    }
  })
  .catch(err => {
    votoInCorso = false;
    console.error("Errore voto socio:", err);
    alert("Errore di connessione durante il voto.");
  });
}

function togglePasswordInChiaro() {
  const spanPass = document.getElementById('profiloPassword');
  const btnPass = document.getElementById('btnMostraPass');
  const socioLoggato = JSON.parse(localStorage.getItem('giocalta_socio_corrente') || '{}');

  if (spanPass.innerText === "••••••••") {
    spanPass.innerText = socioLoggato.password || 'Non disponibile';
    btnPass.innerText = "Nascondi";
  } else {
    spanPass.innerText = "••••••••";
    btnPass.innerText = "Mostra";
  }
}

function cambiaPasswordSocio() {
  const nuovaPass = document.getElementById('nuovaPasswordInput').value.trim();
  const msgBox = document.getElementById('cambioPassMessaggio');
  const socioLoggato = JSON.parse(localStorage.getItem('giocalta_socio_corrente') || '{}');

  if (!nuovaPass || nuovaPass.length < 4) {
    msgBox.textContent = "Inserisci una password valida (almeno 4 caratteri).";
    msgBox.className = "text-xs font-bold p-2 text-center bg-red-50 text-red-700 border border-red-200";
    msgBox.classList.remove('hidden');
    return;
  }

  msgBox.textContent = "Aggiornamento password in corso...";
  msgBox.className = "text-xs font-bold p-2 text-center bg-blue-50 text-blue-700 border border-blue-200";
  msgBox.classList.remove('hidden');

  chiamaAppsScript({
    action: 'cambiaPassword',
    email: socioLoggato.email,
    nuovaPassword: nuovaPass
  })
  .then(response => {
    if (response && response.status === 'success') {
      msgBox.textContent = "Password aggiornata con successo!";
      msgBox.className = "text-xs font-bold p-2 text-center bg-emerald-50 text-emerald-700 border border-emerald-200";
      socioLoggato.password = nuovaPass;
      localStorage.setItem('giocalta_socio_corrente', JSON.stringify(socioLoggato));
      document.getElementById('nuovaPasswordInput').value = '';
      document.getElementById('profiloPassword').innerText = nuovaPass;
    } else {
      msgBox.textContent = "Errore: " + ((response && response.message) || "Impossibile aggiornare.");
      msgBox.className = "text-xs font-bold p-2 text-center bg-red-50 text-red-700 border border-red-200";
    }
  })
  .catch(() => {
    msgBox.textContent = "Errore di connessione.";
    msgBox.className = "text-xs font-bold p-2 text-center bg-red-50 text-red-700 border border-red-200";
  });
}

function caricaNoleggiSocio() {
  const socioLoggato = localStorage.getItem('giocalta_socio_corrente');
  if (!socioLoggato) return;
  const socio = JSON.parse(socioLoggato);

  fetch(APPS_SCRIPT_URL + '?action=getNoleggi')
    .then(res => res.json())
    .then(data => {
      const container = document.getElementById('mieiNoleggiContainer');
      if (!container) return;

      const mieiNoleggi = [];
      if (Array.isArray(data) && data.length > 1) {
        for (let i = 1; i < data.length; i++) {
          const idSocioCol = String(data[i][0] || '').trim();
          const statoCol = String(data[i][3] || 'In corso').trim();
          if ((idSocioCol.toLowerCase() === socio.email.toLowerCase() || idSocioCol.toLowerCase() === String(socio.id || '').toLowerCase()) && statoCol.toLowerCase() !== 'restituito') {
            mieiNoleggi.push({
              gioco: data[i][1],
              data: formattaDataItaliana(data[i][2]),
              stato: statoCol
            });
          }
        }
      }

      if (mieiNoleggi.length === 0) {
        container.innerHTML = '<p class="text-xs text-slate-600">Non hai noleggi attivi in questo momento. Scegli un gioco dal catalogo e prenotalo via WhatsApp!</p>';
      } else {
        let htmlList = '<div class="space-y-2">';
        mieiNoleggi.forEach(n => {
          htmlList += `
            <div class="bg-white p-3 border border-amber-200 flex items-center justify-between shadow-sm">
              <div>
                <span class="font-black text-slate-900 text-xs block">🎲 ${escapeHtml(n.gioco)}</span>
                <span class="text-[10px] text-slate-500">Data: ${escapeHtml(n.data)}</span>
              </div>
              <span class="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-1">${escapeHtml(n.stato)}</span>
            </div>
          `;
        });
        htmlList += '</div>';
        container.innerHTML = htmlList;
      }
    })
    .catch(err => console.error("Errore caricamento noleggi:", err));
}

function apriCatalogoPuro() { cambiaSezione('catalogo'); }

function scorriCarosello(idElemento, quantita) {
  const el = document.getElementById(idElemento);
  if (el) { el.scrollBy({ left: quantita, behavior: 'smooth' }); }
}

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
          link: item.link || '#',
          data: item.data || '',
          fonte: item.fonte || 'News Ludiche',
          estratto: testoPulito.slice(0, 120) + (testoPulito.length > 120 ? '...' : ''),
          foto: item.immagine || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80'
        };
      });

      if (articoli.length === 0) {
        articoli = [
          {
            titolo: 'Novità editoriali e nuove uscite sul catalogo GIOCALTA',
            link: '#catalogo',
            data: 'Aggiornato oggi',
            fonte: 'GIOCALTA',
            estratto: 'Scopri gli ultimi giochi da tavolo disponibili per il noleggio e le prossime serate ludiche a Caltagirone.',
            foto: 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80'
          }
        ];
      }

      window.newsData = articoli.slice(0, 10);
      renderNewsLudiche();
      avviaAutoScrollNews();
    }).catch(() => {
      grid.innerHTML = '<p class="text-slate-400 text-xs py-4 px-2">Notizie temporaneamente non disponibili.</p>';
    });
}

function renderNewsLudiche() {
  const grid = document.getElementById('newsGrid');
  if (!grid) return;
  grid.innerHTML = '';

  (window.newsData || []).forEach(n => {
    const card = document.createElement('a');
    card.href = n.link;
    if (n.link.startsWith('http')) {
      card.target = '_blank';
      card.rel = 'noopener noreferrer';
    }
    card.className = "bg-white border border-amber-200/80 shadow-sm w-[280px] md:w-[320px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all";
    card.innerHTML = `
      <div class="h-44 md:h-48 bg-slate-100 overflow-hidden relative shadow-inner">
        <img src="${escapeHtml(n.foto)}" alt="${escapeHtml(n.titolo)}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300" onerror="this.src='https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80'">
        <span class="absolute top-2 left-2 bg-orange-600 text-white text-[10px] px-2 py-0.5 font-black uppercase shadow">${escapeHtml(n.fonte)}</span>
      </div>
      <div class="p-3.5 flex flex-col justify-between flex-grow gap-2">
        <div>
          <span class="text-[10px] font-bold text-slate-400 block">${escapeHtml(n.data)}</span>
          <h4 class="font-extrabold text-slate-800 text-sm mt-1 line-clamp-2 group-hover:text-orange-600 transition-colors">${escapeHtml(n.titolo)}</h4>
          <p class="text-xs text-slate-500 mt-1 line-clamp-2">${escapeHtml(n.estratto)}</p>
        </div>
        <span class="text-[11px] font-bold text-orange-600 pt-1">Leggi articolo ➔</span>
      </div>
    `;
    grid.appendChild(card);
  });
}

function avviaAutoScrollNews() {
  fermaAutoScrollNews();
  const grid = document.getElementById('newsGrid');
  if (!grid || !Array.isArray(window.newsData) || window.newsData.length <= 1) return;
  newsAutoScrollTimer = setInterval(() => {
    const viewHome = document.getElementById('viewHome');
    if (!viewHome || viewHome.classList.contains('hidden')) return;
    const maxScroll = grid.scrollWidth - grid.clientWidth;
    if (maxScroll <= 0) return;
    if (grid.scrollLeft >= maxScroll - 10) {
      grid.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      grid.scrollBy({ left: 320, behavior: 'smooth' });
    }
  }, 4500);
}

function fermaAutoScrollNews() {
  if (newsAutoScrollTimer) {
    clearInterval(newsAutoScrollTimer);
    newsAutoScrollTimer = null;
  }
}

window.avviaAutoScrollNews = avviaAutoScrollNews;
window.fermaAutoScrollNews = fermaAutoScrollNews;

function popolaDropdownGeneriSpecifici() {
  const selectSpec = document.getElementById('specificCategoryFilter');
  if (!selectSpec) return;
  const valoreAttuale = selectSpec.value;

  const mappaGeneri = new Map();
  giochiData.forEach(g => {
    if (!g || !g.tipo) return;
    String(g.tipo)
      .split(',')
      .map(parte => parte.trim())
      .filter(Boolean)
      .forEach(singoloGenere => {
        const chiave = singoloGenere.toLowerCase();
        if (!mappaGeneri.has(chiave)) {
          mappaGeneri.set(chiave, singoloGenere);
        }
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

function cambiaSezione(nomeSezione) {
  ultimaSezioneVisitata = nomeSezione;
  window.location.hash = nomeSezione;

  const filterModal = document.getElementById('filterModal');
  if (filterModal) filterModal.classList.add('hidden');

  ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewGioco', 'viewEvento'].forEach(id => {
    document.getElementById(id).classList.add('hidden');
  });

  const stickyContainer = document.getElementById('stickySearchContainer');

  ['home', 'catalogo', 'galleria', 'preferiti', 'registrazione', 'staff', 'info', 'contatti'].forEach(s => {
    const btn = document.getElementById('nav-' + s);
    if (btn) {
      btn.classList.remove('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
      btn.classList.add('text-amber-100', 'font-semibold');
    }
  });

  if (nomeSezione === 'home') {
    document.getElementById('viewHome').classList.remove('hidden');
    document.getElementById('nav-home').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-home').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.add('hidden');
    renderHomeContenuti();
    caricaSondaggi();
    caricaPreferitiGlobali();
    avviaAutoScrollNews();
    window.scrollTo(0, 0);
  } else if (nomeSezione === 'catalogo') {
    document.getElementById('viewCatalogo').classList.remove('hidden');
    document.getElementById('nav-catalogo').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-catalogo').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.remove('hidden');
    applicaFiltri();
  } else if (nomeSezione === 'galleria') {
    document.getElementById('viewGalleria').classList.remove('hidden');
    document.getElementById('nav-galleria').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-galleria').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.add('hidden');
    renderPaginaGalleria();
    window.scrollTo(0, 0);
  } else if (nomeSezione === 'preferiti') {
    document.getElementById('viewPreferiti').classList.remove('hidden');
    document.getElementById('nav-preferiti').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-preferiti').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.add('hidden');
    renderPreferiti();
    window.scrollTo(0, 0);
  } else if (nomeSezione === 'registrazione') {
    document.getElementById('viewRegistrazione').classList.remove('hidden');
    document.getElementById('nav-registrazione').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-registrazione').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.add('hidden');
    caricaSondaggi();
    verificaStatoSessioneSocio();
    window.scrollTo(0, 0);
  } else if (nomeSezione === 'staff') {
    document.getElementById('viewStaff').classList.remove('hidden');
    document.getElementById('nav-staff').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-staff').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.add('hidden');
    aggiornaVistaStaff();
    window.scrollTo(0, 0);
  } else if (nomeSezione === 'info') {
    document.getElementById('viewInfo').classList.remove('hidden');
    document.getElementById('nav-info').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-info').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.add('hidden');
    window.scrollTo(0, 0);
  } else if (nomeSezione === 'contatti') {
    document.getElementById('viewContatti').classList.remove('hidden');
    document.getElementById('nav-contatti').classList.add('bg-white', 'text-orange-600', 'shadow-sm', 'font-bold');
    document.getElementById('nav-contatti').classList.remove('text-amber-100', 'font-semibold');
    if (stickyContainer) stickyContainer.classList.add('hidden');
    window.scrollTo(0, 0);
  }
}

function gestisciClickAreaSoci() {
  cambiaSezione('registrazione');
}

window.addEventListener('popstate', function(e) {
  if (e.state && e.state.vista === 'dettaglio') {
    mostraDettaglioGioco(e.state.giocoId, false);
  } else if (e.state && e.state.vista === 'evento') {
    mostraDettaglioEvento(e.state.eventoId, false);
  } else {
    ['viewGioco', 'viewEvento', 'viewInfo', 'viewContatti', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewHome', 'viewCatalogo'].forEach(id => {
      document.getElementById(id).classList.add('hidden');
    });
    const stickyContainer = document.getElementById('stickySearchContainer');

    if (ultimaSezioneVisitata === 'catalogo') {
      document.getElementById('viewCatalogo').classList.remove('hidden');
      if (stickyContainer) stickyContainer.classList.remove('hidden');
      window.scrollTo(0, savedScrollPosition);
    } else if (ultimaSezioneVisitata === 'preferiti') {
      document.getElementById('viewPreferiti').classList.remove('hidden');
      if (stickyContainer) stickyContainer.classList.add('hidden');
      window.scrollTo(0, savedScrollPosition);
    } else if (ultimaSezioneVisitata === 'registrazione') {
      document.getElementById('viewRegistrazione').classList.remove('hidden');
      if (stickyContainer) stickyContainer.classList.add('hidden');
      window.scrollTo(0, 0);
    } else if (ultimaSezioneVisitata === 'staff') {
      document.getElementById('viewStaff').classList.remove('hidden');
      if (stickyContainer) stickyContainer.classList.add('hidden');
      window.scrollTo(0, 0);
    } else {
      document.getElementById('viewHome').classList.remove('hidden');
      if (stickyContainer) stickyContainer.classList.add('hidden');
      window.scrollTo(0, 0);
    }
  }
});

function tornaAlCatalogo(usaHistoryBack) {
  if (usaHistoryBack) { window.history.back(); } else { cambiaSezione('catalogo'); }
}

function tornaIndietroEvento() { cambiaSezione(ultimaSezioneVisitata); }

function toggleFiltriModale() {
  document.getElementById('filterModal').classList.toggle('hidden');
}

document.addEventListener('click', function(e) {
  const modal = document.getElementById('filterModal');
  const btn = document.getElementById('btnToggleFiltri');
  if (modal && !modal.classList.contains('hidden')) {
    if (!modal.contains(e.target) && (!btn || !btn.contains(e.target))) {
      modal.classList.add('hidden');
    }
  }
});

function applicaFiltriModal() {
  toggleFiltriModale();
  applicaFiltri();
}

function azzeraFiltriModal() {
  document.getElementById('mainCategoryFilter').value = '';
  document.getElementById('specificCategoryFilter').value = '';
  document.getElementById('playersFilter').value = '';
  document.getElementById('timeFilter').value = '';
  document.getElementById('difficultyFilter').value = '';
  document.getElementById('minRatingFilter').value = '';
  document.getElementById('statusFilter').value = '';
  document.getElementById('sortOrder').value = 'recenti';
}

function azzeraFiltri() {
  const box = document.getElementById('searchBoxVisibile');
  const inp = document.getElementById('searchInput');
  if (box) box.textContent = '';
  if (inp) inp.value = '';
  azzeraFiltriModal();
  applicaFiltri();
}

function generaSlug(testo) {
  return testo.toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
}

function pulisciValore(val) {
  if (!val) return '';
  if (val.indexOf('Date(') !== -1) {
    const parts = val.split(',');
    if (parts.length >= 3) { return parts[2].replace(/\)/g, '').trim(); }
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
    if (matchId && matchId[1]) { return 'https://lh3.googleusercontent.com/d/' + matchId[1] + '=s800'; }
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
    if (matches && matches.length > 0) {
      const maxVal = Math.max(...matches.map(n => parseFloat(n.replace(',', '.'))));
      return Math.round(maxVal * 60);
    }
  }
  const numMatches = str.match(/\d+/g);
  if (numMatches && numMatches.length > 0) { return Math.max(...numMatches.map(n => parseInt(n, 10))); }
  return 0;
}

function verificaCompatibilitaGiocatori(personeStr, reqCount) {
  if (!personeStr || personeStr === '-') return true;
  const target = parseInt(reqCount, 10);
  const numbers = personeStr.match(/\d+/g);
  if (!numbers || numbers.length === 0) return true;
  const nums = numbers.map(n => parseInt(n, 10));
  const minP = Math.min(...nums);
  const maxP = Math.max(...nums);
  if (reqCount === '8+') return maxP >= 8;
  if (nums.length === 1) {
    if (personeStr.includes('+')) return target >= minP;
    return target === minP;
  }
  return target >= minP && target <= maxP;
}

function convertiDataInTimestamp(giorno, mese, anno) {
  const g = parseInt(giorno, 10) || 1;
  const a = parseInt(anno, 10) || 2026;
  const mesiMap = { 'gen': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'mag': 4, 'giu': 5, 'lug': 6, 'ago': 7, 'set': 8, 'ott': 9, 'nov': 10, 'dic': 11 };
  const mStr = (mese || '').toLowerCase().substring(0, 3);
  const m = mesiMap[mStr] !== undefined ? mesiMap[mStr] : 0;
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

function processGoogleSheetsData(json) {
  const loadingEl = document.getElementById('loading');
  const errorEl = document.getElementById('errorMessage');

  try {
    if (!json || !json.table || !json.table.rows) throw new Error("Formato dati non valido");
    const rows = json.table.rows;
    giochiData = [];

    rows.forEach(function(r) {
      const c = r.c || [];
      function getFormattedVal(idx) {
        if (!c[idx]) return '';
        let val = '';
        if (c[idx].f !== null && c[idx].f !== undefined) val = String(c[idx].f).trim();
        else if (c[idx].v !== null && c[idx].v !== undefined) val = String(c[idx].v).trim();
        return pulisciValore(val);
      }

      const idFisso = parseInt(getFormattedVal(0), 10) || 0;
      const foto = pulisciUrlFoto((c[1] && (c[1].f || c[1].v)) ? String(c[1].f || c[1].v) : '');
      const titolo = getFormattedVal(2);
      const persone = getFormattedVal(3);
      const topPersone = getFormattedVal(4);
      const tempo = getFormattedVal(5) || '-';
      const difficolta = getFormattedVal(6) || '-';
      const tipo = getFormattedVal(7) || 'Generico';
      const tutorial = ottieniLinkTutorial(c[8], titolo);
      const eta = getFormattedVal(9);
      const voto = getFormattedVal(10);
      const peso = getFormattedVal(11);
      const dispStr = getFormattedVal(12).trim().toUpperCase();
      const descrizione = getFormattedVal(13);
      const visibileStr = getFormattedVal(14).toLowerCase();
      const categoriaPrincipale = normalizzaCategoriaPrincipale(getFormattedVal(15));

      if (!titolo || titolo.toLowerCase() === 'titolo') return;
      if (visibileStr === 'no') return;

      const isDisp = dispStr === '' || !['NO', 'NOLEGGIATO', 'OCCUPATO', 'FALSE', '0', 'NON DISPONIBILE'].includes(dispStr);

      giochiData.push({
        id: generaSlug(titolo),
        idFisso: idFisso,
        titolo: titolo,
        tipo: tipo,
        categoriaPrincipale: categoriaPrincipale,
        persone: persone || '-',
        topPersone: topPersone,
        tempo: tempo,
        tempoMinuti: estraiMinuti(tempo),
        difficolta: difficolta,
        tutorial: tutorial,
        eta: eta,
        voto: voto,
        peso: peso ? peso + ' / 5' : '',
        disponibile: isDisp,
        descrizione: descrizione || 'Nessuna descrizione dettagliata disponibile al momento.',
        foto: foto || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80'
      });
    });

    window.giochiData = giochiData;
    loadingEl.classList.add('hidden');
    popolaDropdownGeneriSpecifici();
    if (typeof aggiornaDatalistStaff === 'function') aggiornaDatalistStaff();
    if (typeof renderStaffGiochiLista === 'function') renderStaffGiochiLista();
    aggiornaContatorePreferiti();
    applicaFiltri();
    renderHomeContenuti();
    caricaPreferitiGlobali();
  } catch (err) {
    console.error(err);
    loadingEl.classList.add('hidden');
    errorEl.classList.remove('hidden');
  }
}

function processAgendaData(json) {
  try {
    if (!json || !json.table || !json.table.rows) return;
    const rows = json.table.rows;
    eventiData = [];

    rows.forEach(function(r) {
      const c = r.c || [];
      function getVal(idx) {
        if (!c[idx]) return '';
        return c[idx].f !== null && c[idx].f !== undefined ? String(c[idx].f).trim() : (c[idx].v !== null && c[idx].v !== undefined ? String(c[idx].v).trim() : '');
      }

      const giorno = getVal(0);
      const mese = getVal(1);
      const anno = getVal(2) || '2026';
      const titolo = getVal(3);
      const descrizione = getVal(4);
      const tipo = getVal(5) || 'Evento';
      const fotoHome = pulisciUrlFoto((c[6] && (c[6].f || c[6].v)) ? String(c[6].f || c[6].v) : '');

      const rawAltreFoto = (c[7] && (c[7].f || c[7].v)) ? String(c[7].f || c[7].v) : '';
      const altreFotoList = rawAltreFoto ? rawAltreFoto.split(',').map(link => pulisciUrlFoto(link)).filter(l => l !== '') : [];

      const mostraInGalleriaStr = getVal(8).toLowerCase();
      const customSfondo = getVal(9);
      const trasparenzaSfondo = getVal(10);

      if (!titolo || titolo.toLowerCase() === 'titolo') return;

      const fotoHomeDefinitiva = fotoHome || (altreFotoList.length > 0 ? altreFotoList[0] : '');
      const timestamp = convertiDataInTimestamp(giorno, mese, anno);

      eventiData.push({
        id: generaSlug(titolo),
        giorno, mese, anno, timestamp, titolo, descrizione, tipo,
        fotoHome: fotoHomeDefinitiva,
        fotoGalleria: altreFotoList.length > 0 ? altreFotoList[0] : fotoHomeDefinitiva,
        altreFoto: altreFotoList,
        vaInGalleria: mostraInGalleriaStr !== 'no',
        customSfondo: customSfondo || '',
        trasparenzaSfondo: trasparenzaSfondo || ''
      });
    });

    eventiData.sort((a, b) => b.timestamp - a.timestamp);
    localStorage.setItem('giocalta_cache_agenda', JSON.stringify(eventiData));
    renderAgenda();
    if (!document.getElementById('viewGalleria').classList.contains('hidden')) { renderPaginaGalleria(); }
  } catch (err) {
    console.error("Errore caricamento agenda:", err);
  }
}

function renderAgenda() {
  const grid = document.getElementById('agendaGrid');
  if (!grid) return;
  grid.innerHTML = '';

  if (eventiData.length === 0) {
    grid.innerHTML = '<p class="text-slate-400 text-xs py-4 px-2">Nessun evento in programma al momento.</p>';
    return;
  }

  eventiData.forEach(function(ev) {
    const item = document.createElement('div');
    item.className = "bg-white border border-amber-200/85 shadow-sm w-[300px] md:w-[350px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all";
    item.onclick = function() {
      savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
      ultimaSezioneVisitata = 'home';
      window.history.pushState({ vista: 'evento', eventoId: ev.id }, '', '');
      mostraDettaglioEvento(ev.id, true);
    };

    const urlFotoEvento = ev.fotoHome || ev.fotoGalleria;
    const bannerFoto = urlFotoEvento
      ? '<div class="h-48 md:h-56 bg-slate-100 overflow-hidden relative"><img src="' + escapeHtml(urlFotoEvento) + '" alt="' + escapeHtml(ev.titolo) + '" loading="lazy" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300" onerror="this.src=\'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=600&q=80\';"></div>'
      : '';

    item.innerHTML = bannerFoto + `
      <div class="p-4 flex items-start justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0">
          <div class="bg-orange-600 text-white font-black text-center p-2.5 shrink-0 w-14 shadow">
            <span class="block text-[8px] uppercase tracking-wider">${escapeHtml(ev.mese || 'ORA')}</span>
            <span class="block text-base leading-tight">${escapeHtml(ev.giorno || '•')}</span>
            <span class="block text-[9px] opacity-90 leading-none mt-0.5">${escapeHtml(ev.anno || '')}</span>
          </div>
          <div class="min-w-0">
            <span class="text-[10px] font-bold text-orange-700 bg-orange-100/90 px-2 py-0.5">${escapeHtml(ev.tipo)}</span>
            <h3 class="font-bold text-slate-800 text-sm mt-1 truncate group-hover:text-orange-600 transition-colors">${escapeHtml(ev.titolo)}</h3>
            <p class="text-xs text-slate-600 mt-0.5 line-clamp-2">${escapeHtml(ev.descrizione)}</p>
          </div>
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
  const eventiGalleria = eventiData.filter(e => e.vaInGalleria);

  if (eventiGalleria.length === 0) {
    grid.innerHTML = '<p class="col-span-full text-center text-slate-400 py-12 text-xs font-medium">Nessun evento nella galleria al momento.</p>';
    return;
  }

  eventiGalleria.forEach(function(ev) {
    const card = document.createElement('div');
    card.className = "bg-white border border-amber-200/80 shadow-sm overflow-hidden cursor-pointer group hover:shadow-xl transition-all relative flex flex-col";
    card.onclick = function() {
      savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
      ultimaSezioneVisitata = 'galleria';
      window.history.pushState({ vista: 'evento', eventoId: ev.id }, '', '');
      mostraDettaglioEvento(ev.id, true);
    };

    const fotoGrid = ev.fotoGalleria || ev.fotoHome || 'https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80';

    card.innerHTML = `
      <div class="h-64 md:h-72 bg-slate-100 overflow-hidden relative">
        <img src="${escapeHtml(fotoGrid)}" alt="${escapeHtml(ev.titolo)}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500">
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent"></div>
        <div class="absolute inset-0 flex items-center justify-center pointer-events-none opacity-30 group-hover:opacity-40 transition-opacity">
          <img src="logo-bianco.png" alt="Watermark" class="w-24 md:w-32 h-auto object-contain drop-shadow-lg" onerror="this.onerror=null; this.style.display='none';">
        </div>
        <div class="absolute top-3 left-3 bg-orange-600 text-white font-black text-center px-2.5 py-1.5 shadow-md">
          <span class="block text-[9px] uppercase tracking-wide leading-none">${escapeHtml(ev.mese || '')}</span>
          <span class="block text-base leading-none mt-0.5">${escapeHtml(ev.giorno || '•')}</span>
          <span class="block text-[10px] opacity-90 leading-none mt-0.5">${escapeHtml(ev.anno || '')}</span>
        </div>
        <div class="absolute bottom-3 left-3 right-3 text-white">
          <span class="text-[10px] font-bold uppercase tracking-wider text-orange-400 bg-orange-950/60 px-2 py-0.5 backdrop-blur-sm">${escapeHtml(ev.tipo)}</span>
          <h3 class="font-black text-base md:text-lg mt-1 leading-snug drop-shadow-md truncate">${escapeHtml(ev.titolo)}</h3>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function mostraDettaglioEvento(idEvento, scrollInCima) {
  const evento = eventiData.find(e => e.id === idEvento);
  if (!evento) return;

  ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewGioco'].forEach(id => {
    document.getElementById(id).classList.add('hidden');
  });
  document.getElementById('viewEvento').classList.remove('hidden');

  const stickyContainer = document.getElementById('stickySearchContainer');
  if (stickyContainer) stickyContainer.classList.add('hidden');

  const container = document.getElementById('dettaglioEventoContainer');

  container.style.background = '';
  container.style.backgroundImage = '';
  container.style.opacity = '';

  if (evento.customSfondo) {
    const opacita = evento.trasparenzaSfondo !== '' ? evento.trasparenzaSfondo : '1';
    container.style.opacity = opacita;

    const sfondoPulito = pulisciUrlFoto(evento.customSfondo);
    if (sfondoPulito.startsWith('http') || sfondoPulito.includes('drive.google.com') || sfondoPulito.includes('lh3.googleusercontent.com')) {
      container.style.backgroundImage = `url('${sfondoPulito}')`;
      container.style.backgroundSize = 'cover';
      container.style.backgroundPosition = 'center';
    } else {
      container.style.backgroundColor = evento.customSfondo;
    }
  }

  let galleriaHtml = '';
  if (evento.altreFoto && evento.altreFoto.length > 0) {
    let gridFoto = '';
    evento.altreFoto.forEach(fUrl => {
      gridFoto += `
        <div class="h-48 md:h-64 bg-slate-100 overflow-hidden shadow-sm border border-slate-200 relative group">
          <img src="${escapeHtml(fUrl)}" alt="Foto evento" class="w-full h-full object-cover object-center hover:scale-105 transition-transform duration-300">
          <div class="absolute inset-0 flex items-center justify-center pointer-events-none opacity-30">
            <img src="logo-bianco.png" alt="Watermark" class="w-20 h-auto object-contain">
          </div>
        </div>`;
    });
    galleriaHtml = `
      <div class="border-t border-slate-100 pt-6 space-y-4 bg-white/90 p-4 rounded">
        <h3 class="text-base font-black text-slate-900 flex items-center gap-2">📸 Tutte le Foto della Serata</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">${gridFoto}</div>
      </div>
    `;
  } else {
    galleriaHtml = `<div class="border-t border-slate-100 pt-6 text-center text-slate-400 text-xs py-8 bg-white/80"><p>Altre foto della serata in arrivo...</p></div>`;
  }

  const bannerCopertina = evento.fotoGalleria
    ? `<div class="h-64 md:h-96 bg-slate-100 overflow-hidden shadow-inner relative"><img src="${escapeHtml(evento.fotoGalleria)}" alt="${escapeHtml(evento.titolo)}" class="w-full h-full object-cover object-center"><div class="absolute inset-0 flex items-center justify-center pointer-events-none opacity-30"><img src="logo-bianco.png" alt="Watermark" class="w-28 md:w-40 h-auto object-contain"></div></div>`
    : '';

  container.innerHTML = `
    <div class="bg-white/95 p-6 rounded shadow-sm space-y-6">
      <div class="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div class="flex items-center gap-4">
          <div class="bg-orange-600 text-white font-black text-center p-3 shrink-0 w-16 shadow">
            <span class="block text-[10px] uppercase tracking-wide">${escapeHtml(evento.mese || 'ORA')}</span>
            <span class="block text-2xl">${escapeHtml(evento.giorno || '•')}</span>
            <span class="block text-[11px] opacity-90">${escapeHtml(evento.anno || '')}</span>
          </div>
          <div>
            <span class="text-xs font-bold text-orange-700 bg-orange-100 px-2.5 py-1">${escapeHtml(evento.tipo)}</span>
            <h2 class="text-2xl md:text-3xl font-black text-slate-900 mt-1">${escapeHtml(evento.titolo)}</h2>
          </div>
        </div>
      </div>
      ${bannerCopertina}
      <div class="space-y-2">
        <h3 class="text-xs font-extrabold text-slate-700 uppercase tracking-wider">Dettagli Serata</h3>
        <p class="text-slate-600 text-sm md:text-base leading-relaxed whitespace-pre-line">${escapeHtml(evento.descrizione)}</p>
      </div>
      ${galleriaHtml}
    </div>
  `;

  if (scrollInCima) { window.scrollTo(0, 0); }
}

function renderHomeContenuti() {
  renderAgenda();

  const gridRecent = document.getElementById('homeRecentGrid');
  if (gridRecent) {
    gridRecent.innerHTML = '';
    const recenti = [...giochiData].sort((a, b) => b.idFisso - a.idFisso).slice(0, 6);
    recenti.forEach(function(g) {
      const card = document.createElement('div');
      card.className = "bg-white border border-amber-200/80 shadow-sm w-[280px] md:w-[320px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all";
      card.onclick = function() {
        savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
        ultimaSezioneVisitata = 'home';
        window.history.pushState({ vista: 'dettaglio', giocoId: g.id }, '', '');
        mostraDettaglioGioco(g.id, true);
      };

      const votoHtml = g.voto
        ? `<span class="absolute bottom-2 left-2 bg-slate-900/80 text-white text-xs px-2 py-0.5 font-bold flex items-center gap-1"><svg class="w-3.5 h-3.5 text-amber-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>${escapeHtml(g.voto)}</span>`
        : '';

      card.innerHTML = `
        <div class="h-44 md:h-52 bg-slate-100 overflow-hidden relative shadow-inner">
          <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300" onerror="this.src='https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80'">
          ${votoHtml}
        </div>
        <div class="p-3.5 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <span class="text-[10px] font-bold text-orange-600 uppercase tracking-wide block truncate">${escapeHtml(g.tipo)}</span>
            <h4 class="font-extrabold text-slate-800 text-sm mt-1 truncate group-hover:text-orange-600 transition-colors">${escapeHtml(g.titolo)}</h4>
            <p class="text-xs text-slate-500 mt-0.5 flex items-center gap-3">
              <span class="flex items-center gap-1"><svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>${escapeHtml(g.persone)}</span>
              <span class="flex items-center gap-1"><svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>${escapeHtml(g.tempo)}</span>
            </p>
          </div>
        </div>
      `;
      gridRecent.appendChild(card);
    });
  }

  const gridFav = document.getElementById('homeFavoritesGrid');
  if (gridFav) {
    gridFav.innerHTML = '';
    const giochiOrdinatiPerVoti = [...giochiData].sort((a, b) => (preferitiGlobaliMap[b.id] || 0) - (preferitiGlobaliMap[a.id] || 0));
    let preferitiLista = giochiOrdinatiPerVoti.filter(g => (preferitiGlobaliMap[g.id] || 0) > 0).slice(0, 6);
    if (preferitiLista.length === 0) preferitiLista = giochiData.slice(0, 4);

    preferitiLista.forEach(function(g) {
      const isPref = preferitiIds.includes(g.id);
      const heartSvg = isPref
        ? '<svg class="w-4 h-4 text-rose-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>'
        : '<svg class="w-4 h-4 text-rose-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>';
      const numVotiGlobali = preferitiGlobaliMap[g.id] || 0;

      const card = document.createElement('div');
      card.className = "bg-white border border-amber-200/80 shadow-sm w-[280px] md:w-[320px] shrink-0 flex flex-col overflow-hidden cursor-pointer group hover:shadow-md transition-all relative";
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
          <span class="absolute bottom-2 left-2 bg-rose-600 text-white text-[11px] px-2 py-0.5 font-black shadow flex items-center gap-1"><svg class="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>${numVotiGlobali} voti</span>
        </div>
        <div class="p-3.5 flex items-start justify-between gap-3">
          <div class="min-w-0">
            <span class="text-[10px] font-bold text-orange-600 uppercase tracking-wide block truncate">${escapeHtml(g.tipo)}</span>
            <h4 class="font-extrabold text-slate-800 text-sm mt-1 truncate group-hover:text-orange-600 transition-colors">${escapeHtml(g.titolo)}</h4>
            <p class="text-xs text-slate-500 mt-0.5 flex items-center gap-3">
              <span class="flex items-center gap-1"><svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>${escapeHtml(g.persone)}</span>
              <span class="flex items-center gap-1"><svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>${escapeHtml(g.tempo)}</span>
            </p>
          </div>
        </div>
      `;
      gridFav.appendChild(card);
    });
  }
}

function renderGrigliaGiochi(lista, containerId) {
  const gridEl = document.getElementById(containerId);
  gridEl.innerHTML = '';
  if (lista.length === 0) {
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
      ? '<span class="bg-emerald-100 text-emerald-800 text-[10px] md:text-xs px-2 py-0.5 font-bold shadow-sm">Disp.</span>'
      : '<span class="bg-rose-100 text-rose-800 text-[10px] md:text-xs px-2 py-0.5 font-bold shadow-sm">Nolegg.</span>';

    const tutorialIcon = g.tutorial
      ? '<a href="' + escapeHtml(g.tutorial) + '" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" class="absolute top-2 left-2 bg-red-600 text-white w-7 h-7 flex items-center justify-center font-bold text-xs shadow-md z-10" title="Guarda Tutorial">▶</a>'
      : '';

    const card = document.createElement('div');
    card.className = "bg-white shadow-sm border border-amber-200/60 overflow-hidden flex flex-row md:flex-col items-center md:items-stretch hover:shadow-lg transition-all cursor-pointer group h-36 md:h-auto p-2 md:p-0 gap-3.5 md:gap-0 relative";
    card.onclick = function() {
      savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
      ultimaSezioneVisitata = containerId === 'preferitiGrid' ? 'preferiti' : 'catalogo';
      window.history.pushState({ vista: 'dettaglio', giocoId: g.id }, '', '');
      mostraDettaglioGioco(g.id, true);
    };

    card.innerHTML = `
      <div class="w-32 md:w-full h-full md:h-52 bg-slate-200 overflow-hidden relative shrink-0">
        <img src="${escapeHtml(g.foto)}" alt="${escapeHtml(g.titolo)}" class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300" onerror="this.src='https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80';">
        ${tutorialIcon}
        <button type="button" onclick="togglePreferito('${escapeHtml(g.id)}', event)" class="absolute bottom-2 right-2 bg-white/90 backdrop-blur-sm p-1.5 rounded-full shadow-md z-20 flex items-center justify-center"><span>${heartSvg}</span></button>
        <div class="absolute top-2 right-2 z-10">${statusBadge}</div>
      </div>
      <div class="flex-grow min-w-0 flex flex-col justify-between p-0 md:p-4 py-1.5 md:py-4 pr-2 md:pr-4">
        <div>
          <div class="flex items-center justify-between gap-1 mb-1">
            <span class="text-[11px] md:text-xs font-bold text-orange-600 uppercase tracking-wide truncate">${escapeHtml(g.tipo)}</span>
            <span class="text-[11px] font-extrabold text-rose-600 bg-rose-50 px-1.5 py-0.5 flex items-center gap-1"><svg class="w-3 h-3 text-rose-500" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>${numVotiGlobali}</span>
          </div>
          <h3 class="text-sm md:text-base font-extrabold text-slate-800 leading-snug group-hover:text-orange-600 truncate">${escapeHtml(g.titolo)}</h3>
        </div>
        <div class="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 md:mt-3">
          <span class="flex items-center gap-2 font-semibold text-slate-700">
            <span class="flex items-center gap-1"><svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"></path></svg>${escapeHtml(g.persone)}</span>
            <span class="text-slate-300">|</span>
            <span class="flex items-center gap-1"><svg class="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>${escapeHtml(g.tempo)}</span>
          </span>
          <span class="text-xs font-bold text-orange-600">Dettagli ➔</span>
        </div>
      </div>
    `;
    gridEl.appendChild(card);
  });
}

function renderGiochi(lista) { renderGrigliaGiochi(lista, 'gamesGrid'); }
function renderPreferiti() { renderGrigliaGiochi(giochiData.filter(g => preferitiIds.includes(g.id)), 'preferitiGrid'); }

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
    div.className = "bg-amber-50/60 p-2 border border-amber-200 rounded flex items-center gap-2 cursor-pointer hover:bg-amber-100 transition-colors";
    div.onclick = () => {
      savedScrollPosition = window.pageYOffset || document.documentElement.scrollTop;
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

function copiaLinkGiocalta(linkCodificato) {
  const url = decodeURIComponent(linkCodificato);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(function() {
      alert('Link copiato negli appunti!');
    });
  }
}

function condividiAppSocialGiocalta(nomeSocial, urlSocial, testoEnc, linkEnc) {
  const testoCompleto = decodeURIComponent(testoEnc);
  const link = decodeURIComponent(linkEnc);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(testoCompleto).catch(function() {});
  }
  alert('Testo e link copiati! Aprirà ' + nomeSocial + ': incolla dove vuoi condividere.');
  window.open(urlSocial, '_blank', 'noopener,noreferrer');
}

function apriPannelloSocialGiocalta(titolo, testoCompleto, link) {
  const waUrl = 'https://wa.me/?text=' + encodeURIComponent(testoCompleto);
  const fbUrl = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(link);
  const tgUrl = 'https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(titolo);
  const xUrl = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(testoCompleto);
  const liUrl = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link);
  const mailUrl = 'mailto:?subject=' + encodeURIComponent(titolo) + '&body=' + encodeURIComponent(testoCompleto);
  const tEnc = encodeURIComponent(testoCompleto);
  const lEnc = encodeURIComponent(link);

  let box = document.getElementById('giocaltaSharePanel');
  if (!box) {
    box = document.createElement('div');
    box.id = 'giocaltaSharePanel';
    box.className = 'fixed bottom-4 right-4 z-50 bg-white border border-amber-300 shadow-2xl rounded-xl p-3.5 text-xs space-y-2.5 w-64';
    document.body.appendChild(box);
  }

  box.innerHTML = `
    <div class="flex items-center justify-between font-black text-slate-900 border-b border-slate-100 pb-1.5">
      <span>Condividi "${escapeHtml(titolo || 'GIOCALTA')}"</span>
      <button type="button" onclick="document.getElementById('giocaltaSharePanel').remove()" class="text-slate-400 hover:text-slate-800 px-1 font-bold">✕</button>
    </div>
    <div class="grid grid-cols-2 gap-1.5">
      <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-2 rounded text-center">WhatsApp</a>
      <a href="${fbUrl}" target="_blank" rel="noopener noreferrer" class="bg-blue-600 hover:bg-blue-700 text-white font-bold px-2.5 py-2 rounded text-center">Facebook</a>
      <a href="${tgUrl}" target="_blank" rel="noopener noreferrer" class="bg-sky-500 hover:bg-sky-600 text-white font-bold px-2.5 py-2 rounded text-center">Telegram</a>
      <a href="${xUrl}" target="_blank" rel="noopener noreferrer" class="bg-slate-800 hover:bg-slate-900 text-white font-bold px-2.5 py-2 rounded text-center">X (Twitter)</a>
      <a href="${liUrl}" target="_blank" rel="noopener noreferrer" class="bg-blue-800 hover:bg-blue-900 text-white font-bold px-2.5 py-2 rounded text-center">LinkedIn</a>
      <a href="${mailUrl}" class="bg-amber-600 hover:bg-amber-700 text-white font-bold px-2.5 py-2 rounded text-center">Email</a>
      <button type="button" onclick="condividiAppSocialGiocalta('Instagram', 'https://www.instagram.com/', '${tEnc}', '${lEnc}')" class="bg-pink-600 hover:bg-pink-700 text-white font-bold px-2.5 py-2 rounded text-center">Instagram</button>
      <button type="button" onclick="condividiAppSocialGiocalta('TikTok', 'https://www.tiktok.com/', '${tEnc}', '${lEnc}')" class="bg-neutral-950 hover:bg-neutral-800 text-white font-bold px-2.5 py-2 rounded text-center">TikTok</button>
    </div>
    <button type="button" onclick="copiaLinkGiocalta('${lEnc}')" class="w-full bg-slate-950 hover:bg-black text-white font-bold px-3 py-2 rounded text-center">Copia link</button>
  `;
}

function condividiGiocoGiocalta(idGioco, event) {
  if (event) event.stopPropagation();
  const gioco = giochiData.find(g => g.id === idGioco) || { id: 'giocalta', titolo: 'GIOCALTA' };
  const titoloGioco = gioco.titolo || 'GIOCALTA';
  const linkCondivisione = window.getLinkSezioneGiocalta('catalogo');
  const testo = 'Scopri "' + titoloGioco + '" su GIOCALTA';

  if (navigator.share) {
    navigator.share({
      title: 'GIOCALTA - ' + titoloGioco,
      text: testo,
      url: linkCondivisione
    }).catch(function(err) {
      if (!err || err.name !== 'AbortError') {
        apriPannelloSocialGiocalta(titoloGioco, testo + ' ' + linkCondivisione, linkCondivisione);
      }
    });
  } else {
    apriPannelloSocialGiocalta(titoloGioco, testo + ' ' + linkCondivisione, linkCondivisione);
  }
}

function mostraDettaglioGioco(idGioco, scrollInCima) {
  const gioco = giochiData.find(g => g.id === idGioco);
  if (!gioco) return;

  ['viewHome', 'viewCatalogo', 'viewGalleria', 'viewPreferiti', 'viewRegistrazione', 'viewStaff', 'viewInfo', 'viewContatti', 'viewEvento'].forEach(id => {
    document.getElementById(id).classList.add('hidden');
  });
  document.getElementById('viewGioco').classList.remove('hidden');

  const stickyContainer = document.getElementById('stickySearchContainer');
  if (stickyContainer) stickyContainer.classList.add('hidden');

  const container = document.getElementById('dettaglioGiocoContainer');
  const isPref = preferitiIds.includes(gioco.id);

  const heartBtnSvg = isPref
    ? '<svg class="w-4 h-4 text-rose-500 inline-block mr-1.5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>Rimuovi dai Preferiti'
    : '<svg class="w-4 h-4 text-rose-400 inline-block mr-1.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>Aggiungi ai Preferiti';

  const statusBadge = gioco.disponibile
    ? '<span class="bg-emerald-100 text-emerald-800 text-xs px-3 py-1.5 font-bold">✓ Disponibile per il noleggio</span>'
    : '<span class="bg-rose-100 text-rose-800 text-xs px-3 py-1.5 font-bold">⏳ Attualmente noleggiato</span>';

  const msgWA = encodeURIComponent('Ciao Giuseppe! Vorrei noleggiare il gioco "' + gioco.titolo + '". È disponibile?');
  const urlWA = 'https://wa.me/' + NUMERO_WHATSAPP + '?text=' + msgWA;
  const btnWA = gioco.disponibile
    ? '<a href="' + urlWA + '" target="_blank" rel="noopener noreferrer" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 px-6 flex items-center justify-center gap-2.5 transition-all shadow-md text-sm md:text-base">💬 Prenota su WhatsApp</a>'
    : '<button disabled class="w-full bg-slate-200 text-slate-400 font-bold py-3.5 px-6 cursor-not-allowed flex items-center justify-center gap-2.5">🚫 Attualmente Noleggiato</button>';
  const tutorialBtn = gioco.tutorial
    ? '<a href="' + escapeHtml(gioco.tutorial) + '" target="_blank" rel="noopener noreferrer" class="w-full bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 font-bold py-3.5 px-4 flex items-center justify-center gap-2 text-sm transition-all">▶ Guarda Tutorial Su YouTube</a>'
    : '';

  container.innerHTML = `
    <div class="grid grid-cols-1 md:grid-cols-12 gap-0">
      <div class="md:col-span-5 bg-amber-50/50 p-4 flex items-center justify-center relative min-h-[280px] md:min-h-[450px] border-b md:border-b-0 md:border-r border-amber-100">
        <img src="${escapeHtml(gioco.foto)}" alt="${escapeHtml(gioco.titolo)}" class="w-full max-h-[420px] object-contain object-center rounded drop-shadow-sm" onerror="this.src='https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=500&q=80';">
      </div>
      <div class="md:col-span-7 p-6 md:p-8 flex flex-col justify-between space-y-6">
        <div>
          <div class="flex flex-wrap items-center
