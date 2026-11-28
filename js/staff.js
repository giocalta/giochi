let staffSessionPassword = '';
let staffAuthenticated = false;
let staffSociList = [];
let staffNoleggiList = [];
let staffGiochiList = [];
let staffTentativiFalliti = 0;
let staffBloccatoFinoA = 0;
let mostraSoloNoleggiati = false;

function mostraFeedbackStaff(msg, tipo = 'ok') {
  const box = document.getElementById('staffGlobalFeedback');
  if (!box) return;
  box.textContent = msg;
  box.className = tipo === 'ok'
    ? 'text-xs font-bold p-3 rounded border bg-emerald-50 text-emerald-800 border-emerald-200'
    : 'text-xs font-bold p-3 rounded border bg-red-50 text-red-800 border-red-200';
  box.classList.remove('hidden');
}

window.aggiornaVistaStaff = function() {
  const loginBox = document.getElementById('boxStaffLogin');
  const dashBox = document.getElementById('boxStaffDashboard');
  if (staffAuthenticated && staffSessionPassword) {
    loginBox?.classList.add('hidden');
    dashBox?.classList.remove('hidden');
    aggiornaDatalistStaff();
    renderStaffGiochiLista();
    caricaStaffOverview();
  } else {
    loginBox?.classList.remove('hidden');
    dashBox?.classList.add('hidden');
  }
};

window.gestisciStaffLogin = function(e) {
  e.preventDefault();
  const pwd = document.getElementById('staffPasswordInput').value;
  const msg = document.getElementById('staffLoginMsg');
  const ora = Date.now();
  if (ora < staffBloccatoFinoA) {
    msg.textContent = `Troppi tentativi. Riprova tra ${Math.ceil((staffBloccatoFinoA - ora) / 1000)}s.`;
    msg.className = 'text-center text-xs font-bold p-3 rounded bg-red-50 text-red-700 border border-red-200';
    msg.classList.remove('hidden');
    return;
  }

  fetch(APPS_SCRIPT_URL + '?action=staffOverview&staffPassword=' + encodeURIComponent(pwd))
    .then(r => r.json())
    .then(data => {
      if (data && data.status === 'success') {
        staffSessionPassword = pwd;
        staffAuthenticated = true;
        staffTentativiFalliti = 0;
        document.getElementById('staffPasswordInput').value = '';
        msg.classList.add('hidden');
        window.aggiornaVistaStaff();
        applicaOverviewStaff(data);
      } else {
        staffAuthenticated = false;
        staffTentativiFalliti++;
        if (staffTentativiFalliti >= 5) { staffBloccatoFinoA = Date.now() + 60000; staffTentativiFalliti = 0; }
        msg.textContent = data?.message || 'Password staff non valida.';
        msg.className = 'text-center text-xs font-bold p-3 rounded bg-red-50 text-red-700 border border-red-200';
        msg.classList.remove('hidden');
      }
    });
};

window.eseguiLogoutStaff = function() {
  staffSessionPassword = '';
  staffAuthenticated = false;
  document.getElementById('staffGlobalFeedback')?.classList.add('hidden');
  window.aggiornaVistaStaff();
};

window.cambiaSchedaStaff = function(scheda) {
  ['noleggi', 'soci', 'sondaggi', 'agenda-catalogo'].forEach(id => {
    const tab = document.getElementById('staffTab-' + id);
    const panel = document.getElementById('staffPanel-' + id);
    if (tab) tab.className = id === scheda ? 'py-2.5 px-3 text-xs font-black rounded bg-orange-600 text-white' : 'py-2.5 px-3 text-xs font-bold rounded bg-slate-50 text-slate-700';
    if (panel) panel.classList.toggle('hidden', id !== scheda);
  });
};

function aggiornaDatalistStaff() {
  const dlGiochi = document.getElementById('listaGiochiSuggest');
  if (dlGiochi) {
    const titoli = staffGiochiList.length ? staffGiochiList.map(g => g.titolo) : window.giochiData.map(g => g.titolo);
    dlGiochi.innerHTML = titoli.map(t => `<option value="${escapeHtml(t)}"></option>`).join('');
  }
  const dlSoci = document.getElementById('listaSociSuggest');
  if (dlSoci) dlSoci.innerHTML = staffSociList.map(s => `<option value="${escapeHtml(s.email)}">${escapeHtml(s.nome)}</option>`).join('');
}

window.caricaStaffOverview = function() {
  if (!staffAuthenticated || !staffSessionPassword) return;
  fetch(APPS_SCRIPT_URL + '?action=staffOverview&staffPassword=' + encodeURIComponent(staffSessionPassword))
    .then(r => r.json())
    .then(data => { if (data && data.status === 'success') applicaOverviewStaff(data); });
};

function applicaOverviewStaff(data) {
  staffSociList = data.soci || [];
  staffNoleggiList = data.noleggi || [];
  staffGiochiList = data.giochi || [];
  const inCorso = staffNoleggiList.filter(n => !String(n.stato || '').toLowerCase().includes('restituit')).length;
  const sum = document.getElementById('staffStatsSummary');
  if (sum) sum.textContent = `Soci: ${staffSociList.length} • Prestiti in corso: ${inCorso} • Sondaggi: ${data.sondaggiCount || 0} • Eventi: ${data.agendaCount || 0}`;
  aggiornaDatalistStaff();
  window.renderStaffSoci();
  renderStaffNoleggi();
  window.renderStaffGiochiLista();
}

window.renderStaffSoci = function() {
  const cont = document.getElementById('staffSociLista');
  if (!cont) return;
  const q = (document.getElementById('staffFiltroSociInput')?.value || '').trim().toLowerCase();
  const stFilter = (document.getElementById('staffFiltroStatoSocio')?.value || '').trim().toLowerCase();

  const lista = staffSociList.filter(s => {
    const st = String(s.stato || '').toLowerCase();
    const okSt = !stFilter || st.includes(stFilter);
    const okQ = !q || [s.nome, s.email, s.telefono, s.id].some(v => String(v || '').toLowerCase().includes(q));
    return okSt && okQ;
  });

  cont.innerHTML = lista.length ? lista.map(s => {
    const st = String(s.stato || '').toLowerCase();
    const isAtt = ['attivo', 'registrato', 'socio', 'tesserato'].includes(st);
    return `<div class="p-3 border border-amber-200 rounded bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2"><div><div class="font-extrabold text-slate-900">${escapeHtml(s.nome)} <span class="text-[10px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">${escapeHtml(s.stato)}</span></div><div class="text-[11px] text-slate-600">${escapeHtml(s.email)} ${s.telefono ? '• ' + escapeHtml(s.telefono) : ''}</div></div><div class="flex gap-1.5"><button type="button" onclick="apriModificaSocioStaff(${Number(s.riga || 0)})" class="bg-amber-100 text-amber-900 font-bold px-2.5 py-1.5 rounded text-[11px]">Modifica</button>${!isAtt ? `<button type="button" onclick="cambiaStatoSocioStaff(${Number(s.riga || 0)}, 'Attivo')" class="bg-emerald-600 text-white font-bold px-2.5 py-1.5 rounded text-[11px]">Approva</button>` : `<button type="button" onclick="cambiaStatoSocioStaff(${Number(s.riga || 0)}, 'Sospeso')" class="bg-rose-50 text-rose-700 border border-rose-200 font-bold px-2.5 py-1.5 rounded text-[11px]">Disattiva</button>`}</div></div>`;
  }).join('') : '<p class="text-slate-400">Nessun socio trovato.</p>';
};

window.cambiaStatoSocioStaff = function(riga, stato) {
  chiamaAppsScript({ action: 'attivaSocio', staffPassword: staffSessionPassword, riga: Number(riga), stato }).then(res => {
    if (res && res.status === 'success') { mostraFeedbackStaff('Stato socio aggiornato.', 'ok'); window.caricaStaffOverview(); }
  });
};

window.apriModificaSocioStaff = function(riga) {
  const s = staffSociList.find(x => Number(x.riga || 0) === Number(riga));
  if (!s) return;
  document.getElementById('editSocioRiga').value = riga;
  document.getElementById('editSocioNome').value = s.nome || '';
  document.getElementById('editSocioEmail').value = s.email || '';
  document.getElementById('editSocioTelefono').value = s.telefono || '';
  document.getElementById('editSocioStato').value = s.stato || 'Attivo';
  document.getElementById('modalModificaSocio')?.classList.remove('hidden');
};

window.chiudiModificaSocioStaff = function() {
  document.getElementById('modalModificaSocio')?.classList.add('hidden');
};

window.salvaModificaSocioStaff = function(e) {
  e.preventDefault();
  chiamaAppsScript({
    action: 'modificaSocio',
    staffPassword: staffSessionPassword,
    riga: Number(document.getElementById('editSocioRiga').value),
    nome: document.getElementById('editSocioNome').value.trim(),
    email: document.getElementById('editSocioEmail').value.trim(),
    telefono: document.getElementById('editSocioTelefono').value.trim(),
    stato: document.getElementById('editSocioStato').value
  }).then(res => {
    if (res && res.status === 'success') {
      window.chiudiModificaSocioStaff();
      mostraFeedbackStaff('Dati socio salvati.', 'ok');
      window.caricaStaffOverview();
    }
  });
};

window.toggleFiltroSoloNoleggiati = function() {
  mostraSoloNoleggiati = !mostraSoloNoleggiati;
  const btn = document.getElementById('btnFiltroSoloNoleggiati');
  if (btn) btn.textContent = mostraSoloNoleggiati ? 'Mostra: Solo in corso' : 'Mostra: Tutti';
  renderStaffNoleggi();
};

function renderStaffNoleggi() {
  const cont = document.getElementById('staffNoleggiLista');
  if (!cont) return;
  const lista = mostraSoloNoleggiati ? staffNoleggiList.filter(n => String(n.stato || '').toLowerCase() !== 'restituito') : staffNoleggiList;
  const cnt = document.getElementById('staffNoleggiContatore');
  if (cnt) cnt.textContent = mostraSoloNoleggiati ? `In corso: ${lista.length}` : `Totale: ${staffNoleggiList.length}`;

  cont.innerHTML = lista.length ? lista.map(n => {
    const isRest = String(n.stato || '').toLowerCase() === 'restituito';
    return `<div class="p-3 border border-slate-200 rounded bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2"><div><div class="font-extrabold text-slate-900">🎲 ${escapeHtml(n.gioco)} <span class="text-[10px] px-2 py-0.5 rounded bg-orange-100 text-orange-800">${escapeHtml(n.stato)}</span></div><div class="text-[11px] text-slate-600">Socio: <strong>${escapeHtml(n.socio)}</strong> • Data: ${escapeHtml(formattaDataItaliana(n.data) || '-')}</div></div>${!isRest ? `<button type="button" onclick="chiudiNoleggioStaff(${Number(n.riga)}, '${encodeURIComponent(n.gioco)}')" class="bg-slate-900 text-white font-bold px-3 py-1.5 rounded text-[11px]">Chiudi / Restituito</button>` : ''}</div>`;
  }).join('') : '<p class="text-slate-400">Nessun prestito registrato.</p>';
}

window.gestisciAssegnaNoleggio = function(e) {
  e.preventDefault();
  chiamaAppsScript({
    action: 'assegnaNoleggio',
    staffPassword: staffSessionPassword,
    socio: document.getElementById('noleggioSocio').value.trim(),
    gioco: document.getElementById('noleggioGioco').value.trim(),
    data: document.getElementById('noleggioData').value,
    aggiornaDisponibilita: document.getElementById('noleggioAggiornaDisp').checked
  }).then(res => {
    if (res && res.status === 'success') {
      mostraFeedbackStaff('Prestito assegnato.', 'ok');
      document.getElementById('noleggioGioco').value = '';
      window.caricaStaffOverview();
      ricaricaSheet_('processGoogleSheetsData', '');
    }
  });
};

window.chiudiNoleggioStaff = function(riga, giocoEnc) {
  chiamaAppsScript({ action: 'chiudiNoleggio', staffPassword: staffSessionPassword, riga, gioco: decodeURIComponent(giocoEnc || ''), aggiornaDisponibilita: true })
    .then(res => {
      if (res && res.status === 'success') {
        mostraFeedbackStaff('Prestito chiuso.', 'ok');
        window.caricaStaffOverview();
        ricaricaSheet_('processGoogleSheetsData', '');
      }
    });
};

window.gestisciCreaSondaggio = function(e) {
  e.preventDefault();
  const opzioni = ['sondaggioOpz1', 'sondaggioOpz2', 'sondaggioOpz3', 'sondaggioOpz4'].map(id => document.getElementById(id).value.trim()).filter(Boolean);
  chiamaAppsScript({
    action: 'creaSondaggio',
    staffPassword: staffSessionPassword,
    titolo: document.getElementById('sondaggioTitolo').value.trim(),
    opzioni,
    sfondo: document.getElementById('sondaggioSfondo').value.trim(),
    trasparenza: document.getElementById('sondaggioTrasparenza').value.trim()
  }).then(res => {
    if (res && res.status === 'success') {
      mostraFeedbackStaff('Sondaggio pubblicato.', 'ok');
      document.getElementById('formCreaSondaggio').reset();
      caricaSondaggi();
      window.caricaStaffOverview();
    }
  });
};

window.gestisciAggiungiEvento = function(e) {
  e.preventDefault();
  chiamaAppsScript({
    action: 'aggiungiEvento',
    staffPassword: staffSessionPassword,
    giorno: document.getElementById('eventoGiorno').value.trim(),
    mese: document.getElementById('eventoMese').value.trim(),
    anno: document.getElementById('eventoAnno').value.trim(),
    titolo: document.getElementById('eventoTitolo').value.trim(),
    tipo: document.getElementById('eventoTipo').value.trim() || 'Serata Ludica',
    descrizione: document.getElementById('eventoDescrizione').value.trim(),
    fotoHome: document.getElementById('eventoFoto').value.trim(),
    altreFoto: document.getElementById('eventoAltreFoto').value.trim(),
    mostraInGalleria: document.getElementById('eventoGalleria').checked ? 'SI' : 'NO'
  }).then(res => {
    if (res && res.status === 'success') {
      mostraFeedbackStaff('Evento aggiunto in agenda.', 'ok');
      document.getElementById('formAggiungiEvento').reset();
      ricaricaSheet_('processAgendaData', '&sheet=Agenda');
      window.caricaStaffOverview();
    }
  });
};

window.resetFormGiocoStaff = function() {
  document.getElementById('formSalvaGioco')?.reset();
  document.getElementById('giocoModificaTitoloOriginale').value = '';
  document.getElementById('titoloFormGiocoStaff').textContent = 'Aggiungi o Modifica Gioco';
};

window.caricaGiocoInFormStaff = function(idGioco) {
  const g = window.giochiData.find(x => x.id === decodeURIComponent(idGioco));
  if (!g) return;
  document.getElementById('giocoModificaTitoloOriginale').value = g.titolo;
  document.getElementById('giocoIdFisso').value = g.idFisso || '';
  document.getElementById('giocoTitolo').value = g.titolo || '';
  document.getElementById('giocoTipo').value = g.tipo || '';
  document.getElementById('giocoPersone').value = g.persone !== '-' ? g.persone : '';
  document.getElementById('giocoTopPersone').value = g.topPersone || '';
  document.getElementById('giocoTempo').value = g.tempo !== '-' ? g.tempo : '';
  document.getElementById('giocoDifficolta').value = g.difficolta !== '-' ? g.difficolta : '';
  document.getElementById('giocoEta').value = g.eta || '';
  document.getElementById('giocoVoto').value = g.voto || '';
  document.getElementById('giocoPeso').value = g.peso ? String(g.peso).replace(/\s*\/\s*5$/i, '') : '';
  document.getElementById('giocoDisponibile').value = g.disponibile ? 'SI' : 'NO';
  document.getElementById('giocoCategoriaPrincipale').value = g.categoriaPrincipale || '';
  document.getElementById('giocoFoto').value = g.foto || '';
  document.getElementById('giocoTutorial').value = g.tutorial || '';
  document.getElementById('giocoDescrizione').value = g.descrizione || '';
  document.getElementById('titoloFormGiocoStaff').textContent = 'Modifica Gioco: ' + g.titolo;
};

window.gestisciSalvaGioco = function(e) {
  e.preventDefault();
  const orig = document.getElementById('giocoModificaTitoloOriginale').value.trim();
  chiamaAppsScript({
    action: orig ? 'modificaGioco' : 'aggiungiGioco',
    staffPassword: staffSessionPassword,
    titoloOriginale: orig,
    id: document.getElementById('giocoIdFisso').value.trim(),
    idFisso: document.getElementById('giocoIdFisso').value.trim(),
    foto: document.getElementById('giocoFoto').value.trim(),
    titolo: document.getElementById('giocoTitolo').value.trim(),
    persone: document.getElementById('giocoPersone').value.trim(),
    topPersone: document.getElementById('giocoTopPersone').value.trim(),
    tempo: document.getElementById('giocoTempo').value.trim(),
    difficolta: document.getElementById('giocoDifficolta').value.trim(),
    tipo: document.getElementById('giocoTipo').value.trim(),
    tutorial: document.getElementById('giocoTutorial').value.trim(),
    eta: document.getElementById('giocoEta').value.trim(),
    voto: document.getElementById('giocoVoto').value.trim(),
    peso: document.getElementById('giocoPeso').value.trim(),
    disponibile: document.getElementById('giocoDisponibile').value,
    descrizione: document.getElementById('giocoDescrizione').value.trim(),
    visibile: document.getElementById('giocoVisibile').value,
    categoriaPrincipale: document.getElementById('giocoCategoriaPrincipale').value.trim()
  }).then(res => {
    if (res && res.status === 'success') {
      mostraFeedbackStaff('Gioco salvato.', 'ok');
      window.resetFormGiocoStaff();
      ricaricaSheet_('processGoogleSheetsData', '');
      window.caricaStaffOverview();
    }
  });
};

window.nascondiGiocoStaff = function(idGioco) {
  const g = window.giochiData.find(x => x.id === decodeURIComponent(idGioco));
  if (!g || !confirm(`Nascondere "${g.titolo}" dal catalogo?`)) return;
  chiamaAppsScript({ action: 'nascondiGioco', staffPassword: staffSessionPassword, gioco: g.titolo, visibile: 'NO' })
    .then(res => {
      if (res && res.status === 'success') {
        mostraFeedbackStaff('Gioco nascosto.', 'ok');
        ricaricaSheet_('processGoogleSheetsData', '');
        window.caricaStaffOverview();
      }
    });
};

window.renderStaffGiochiLista = function() {
  const cont = document.getElementById('staffGiochiLista');
  if (!cont) return;
  const q = (document.getElementById('staffFiltroGiochiInput')?.value || '').trim().toLowerCase();
  const lista = window.giochiData.filter(g => !q || g.titolo.toLowerCase().includes(q) || g.tipo.toLowerCase().includes(q));
  cont.innerHTML = lista.map(g => `<div class="p-2.5 border border-slate-200 rounded bg-white flex items-center justify-between gap-2"><div class="min-w-0"><div class="font-bold text-slate-900 truncate">${escapeHtml(g.titolo)}</div><div class="text-[11px] text-slate-500 truncate">${escapeHtml(g.tipo)}</div></div><div class="flex gap-1.5 shrink-0"><button type="button" onclick="caricaGiocoInFormStaff('${encodeURIComponent(g.id)}')" class="bg-amber-100 text-amber-900 font-bold px-2.5 py-1 rounded text-[11px]">Modifica</button><button type="button" onclick="nascondiGiocoStaff('${encodeURIComponent(g.id)}')" class="bg-rose-50 text-rose-700 border border-rose-200 font-bold px-2.5 py-1 rounded text-[11px]">Nascondi</button></div></div>`).join('');
};

window.gestisciAggiornaDisponibilita = function(e) {
  e.preventDefault();
  chiamaAppsScript({
    action: 'aggiornaStatoGioco',
    staffPassword: staffSessionPassword,
    gioco: document.getElementById('dispGiocoTitolo').value.trim(),
    disponibile: document.getElementById('dispNuovoStato').value === 'true'
  }).then(res => {
    if (res && res.status === 'success') {
      mostraFeedbackStaff('Disponibilità aggiornata.', 'ok');
      ricaricaSheet_('processGoogleSheetsData', '');
      window.caricaStaffOverview();
    }
  });
};

function ricaricaSheet_(handlerName, extraParam) {
  const s = document.createElement('script');
  s.src = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=responseHandler:${handlerName}${extraParam}&cb=${Date.now()}`;
  document.body.appendChild(s);
}
