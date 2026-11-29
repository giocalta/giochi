// ==========================================
// PANNELLO STAFF GIOCALTA
// ==========================================
(function() {
  const STAFF_STORAGE_KEY = 'giocalta_staff_password';
  let staffPasswordCorrente = localStorage.getItem(STAFF_STORAGE_KEY) || '';
  let staffSociCache = [];
  let staffNoleggiCache = [];
  let mostraSoloNoleggiatiStaff = false;

  function getScriptUrl() {
    return window.APPS_SCRIPT_URL || APPS_SCRIPT_URL;
  }

  function esc(str) {
    if (typeof window.escapeHtml === 'function') return window.escapeHtml(str);
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function formatDate(d) {
    if (typeof window.formattaDataItaliana === 'function') return window.formattaDataItaliana(d);
    return d || '';
  }

  function mostraFeedbackStaff(messaggio, tipo) {
    const el = document.getElementById('staffGlobalFeedback');
    if (!el) return;
    const classiBase = 'text-xs font-bold p-3 rounded border ';
    if (tipo === 'ok') {
      el.className = classiBase + 'bg-emerald-50 text-emerald-800 border-emerald-200';
    } else if (tipo === 'warn') {
      el.className = classiBase + 'bg-amber-50 text-amber-800 border-amber-200';
    } else {
      el.className = classiBase + 'bg-rose-50 text-rose-800 border-rose-200';
    }
    el.textContent = messaggio;
    el.classList.remove('hidden');
  }

  function nascondiFeedbackStaff() {
    const el = document.getElementById('staffGlobalFeedback');
    if (el) el.classList.add('hidden');
  }

  function inviaAzioneStaff(payload) {
    const body = Object.assign({}, payload, {
      staffPassword: staffPasswordCorrente,
      passwordStaff: staffPasswordCorrente
    });
    return fetch(getScriptUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    }).then(r => r.json());
  }

  function isAuthError(res) {
    const msg = String((res && (res.message || res.error)) || '').toLowerCase();
    return Boolean(res && res.status !== 'success' && (
      msg.includes('password') ||
      msg.includes('autorizz') ||
      msg.includes('staff') ||
      msg.includes('permess') ||
      msg.includes('non valida')
    ));
  }

  window.aggiornaVistaStaff = function() {
    const loginBox = document.getElementById('boxStaffLogin');
    const dashBox = document.getElementById('boxStaffDashboard');
    if (!loginBox || !dashBox) return;

    if (staffPasswordCorrente) {
      loginBox.classList.add('hidden');
      dashBox.classList.remove('hidden');
      const dataInput = document.getElementById('noleggioData');
      if (dataInput && !dataInput.value) {
        dataInput.value = new Date().toISOString().slice(0, 10);
      }
      window.aggiornaDatalistStaff();
      window.caricaStaffOverview();
      window.renderStaffSondaggi();
      window.renderStaffAgendaLista();
      window.renderStaffGiochiLista();
    } else {
      loginBox.classList.remove('hidden');
      dashBox.classList.add('hidden');
    }
  };

  window.gestisciStaffLogin = function(e) {
    e.preventDefault();
    const pwdInput = document.getElementById('staffPasswordInput');
    const msgEl = document.getElementById('staffLoginMsg');
    const btn = document.getElementById('btnStaffLogin');
    const pwd = ((pwdInput && pwdInput.value) || '').trim();
    if (!pwd) return;

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Verifica in corso...';
    }
    if (msgEl) {
      msgEl.className = 'text-center text-xs font-bold p-3 rounded bg-blue-50 text-blue-700 border border-blue-200';
      msgEl.textContent = 'Verifica credenziali staff...';
      msgEl.classList.remove('hidden');
    }

    staffPasswordCorrente = pwd;
    inviaAzioneStaff({ action: 'verificaStaff' })
      .then(res => {
        if (res && res.status === 'success') {
          localStorage.setItem(STAFF_STORAGE_KEY, pwd);
          if (msgEl) msgEl.classList.add('hidden');
          if (pwdInput) pwdInput.value = '';
          window.aggiornaVistaStaff();
        } else {
          staffPasswordCorrente = '';
          localStorage.removeItem(STAFF_STORAGE_KEY);
          if (msgEl) {
            msgEl.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
            msgEl.textContent = (res && res.message) || 'Password staff non valida.';
            msgEl.classList.remove('hidden');
          }
        }
      })
      .catch(() => {
        staffPasswordCorrente = '';
        if (msgEl) {
          msgEl.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
          msgEl.textContent = 'Errore di connessione durante la verifica.';
          msgEl.classList.remove('hidden');
        }
      })
      .finally(() => {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Accedi al Pannello';
        }
      });
  };

  window.eseguiLogoutStaff = function() {
    staffPasswordCorrente = '';
    localStorage.removeItem(STAFF_STORAGE_KEY);
    nascondiFeedbackStaff();
    window.aggiornaVistaStaff();
  };

  window.cambiaSchedaStaff = function(scheda) {
    const schede = ['noleggi', 'soci', 'sondaggi', 'agenda-catalogo'];
    schede.forEach(s => {
      const panel = document.getElementById('staffPanel-' + s);
      const tab = document.getElementById('staffTab-' + s);
      const attiva = s === scheda;
      if (panel) panel.classList.toggle('hidden', !attiva);
      if (tab) {
        tab.className = attiva
          ? 'py-2.5 px-3 text-xs font-black rounded bg-orange-600 text-white shadow-xs transition-all'
          : 'py-2.5 px-3 text-xs font-bold rounded bg-slate-50 text-slate-700 hover:bg-amber-50 transition-all';
      }
    });

    if (scheda === 'sondaggi') {
      if (typeof window.caricaSondaggi === 'function') window.caricaSondaggi();
      window.renderStaffSondaggi();
    } else if (scheda === 'agenda-catalogo') {
      window.renderStaffAgendaLista();
      window.renderStaffGiochiLista();
    }
  };

  window.aggiornaDatalistStaff = function() {
    const dlSoci = document.getElementById('listaSociSuggest');
    if (dlSoci && Array.isArray(staffSociCache)) {
      dlSoci.innerHTML = staffSociCache.map(s => {
        const val = esc(s.email || s.id || '');
        const label = esc(`${s.nome || ''} (${s.email || s.id || ''})`);
        return `<option value="${val}">${label}</option>`;
      }).join('');
    }

    const dlGiochi = document.getElementById('listaGiochiSuggest');
    const giochi = window.giochiData || [];
    if (dlGiochi && Array.isArray(giochi)) {
      dlGiochi.innerHTML = giochi.map(g => `<option value="${esc(g.titolo)}"></option>`).join('');
    }
  };

  window.caricaStaffOverview = function() {
    if (!staffPasswordCorrente) return;
    nascondiFeedbackStaff();

    Promise.all([
      fetch(getScriptUrl() + '?action=getSoci').then(r => r.json()).catch(() => []),
      fetch(getScriptUrl() + '?action=getNoleggi').then(r => r.json()).catch(() => [])
    ]).then(([sociRows, noleggiRows]) => {
      staffSociCache = [];
      if (Array.isArray(sociRows) && sociRows.length > 1) {
        for (let i = 1; i < sociRows.length; i++) {
          const r = sociRows[i];
          const idSocio = String(r[0] || '').trim();
          const nome = String(r[1] || '').trim();
          const email = String(r[2] || '').trim();
          const telefono = String(r[3] || '').trim();
          const stato = String(r[6] || 'In attesa').trim();
          if (idSocio || nome || email) {
            staffSociCache.push({ riga: i + 1, id: idSocio, nome, email, telefono, stato });
          }
        }
      }

      staffNoleggiCache = [];
      if (Array.isArray(noleggiRows) && noleggiRows.length > 1) {
        for (let i = 1; i < noleggiRows.length; i++) {
          const r = noleggiRows[i];
          const socioRef = String(r[0] || '').trim();
          const gioco = String(r[1] || '').trim();
          const data = String(r[2] || '').trim();
          const stato = String(r[3] || 'In corso').trim();
          if (socioRef || gioco) {
            staffNoleggiCache.push({ riga: i + 1, socio: socioRef, gioco, data, stato });
          }
        }
      }

      const summary = document.getElementById('staffStatsSummary');
      const attiviCount = staffSociCache.filter(s => s.stato.toLowerCase() === 'attivo').length;
      const inCorsoCount = staffNoleggiCache.filter(n => n.stato.toLowerCase() !== 'restituito').length;
      if (summary) {
        summary.textContent = `Soci totali: ${staffSociCache.length} (${attiviCount} attivi) • Noleggi aperti: ${inCorsoCount}`;
      }

      window.aggiornaDatalistStaff();
      window.renderStaffSoci();
      renderStaffNoleggi();
      window.renderStaffSondaggi();
      window.renderStaffAgendaLista();
    });
  };

  window.renderStaffSoci = function() {
    const container = document.getElementById('staffSociLista');
    if (!container) return;

    const q = ((document.getElementById('staffFiltroSociInput') && document.getElementById('staffFiltroSociInput').value) || '').trim().toLowerCase();
    const statoFiltro = ((document.getElementById('staffFiltroStatoSocio') && document.getElementById('staffFiltroStatoSocio').value) || '').trim().toLowerCase();

    const filtrati = staffSociCache.filter(s => {
      const matchStato = !statoFiltro || s.stato.toLowerCase() === statoFiltro;
      const matchTesto = !q ||
        s.nome.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.telefono.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q);
      return matchStato && matchTesto;
    });

    if (filtrati.length === 0) {
      container.innerHTML = '<p class="text-slate-400 py-3">Nessun socio corrispondente ai filtri.</p>';
      return;
    }

    container.innerHTML = filtrati.map(s => {
      const stLower = s.stato.toLowerCase();
      const badgeClass = stLower === 'attivo'
        ? 'bg-emerald-100 text-emerald-800'
        : (stLower === 'sospeso' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800');

      const isAttivo = stLower === 'attivo';
      const btnAzione = isAttivo
        ? `<button type="button" onclick="cambiaStatoSocioStaff(${s.riga}, '${esc(s.email)}', 'Sospeso')" class="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px]">Sospendi</button>`
        : `<button type="button" onclick="cambiaStatoSocioStaff(${s.riga}, '${esc(s.email)}', 'Attivo')" class="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">Approva / Attiva</button>`;

      return `
        <div class="p-3 bg-amber-50/40 border border-amber-200/80 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-black text-slate-900">${esc(s.nome || 'Senza nome')}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded ${badgeClass}">${esc(s.stato)}</span>
              ${s.id ? `<span class="text-[10px] text-slate-400 font-mono">${esc(s.id)}</span>` : ''}
            </div>
            <p class="text-[11px] text-slate-600 mt-0.5 truncate">${esc(s.email)} ${s.telefono ? '• ' + esc(s.telefono) : ''}</p>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            ${btnAzione}
            <button type="button" onclick="apriModificaSocioStaff(${s.riga})" class="px-2.5 py-1 rounded bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-[11px]">Modifica</button>
          </div>
        </div>
      `;
    }).join('');
  };

  window.cambiaStatoSocioStaff = function(riga, email, nuovoStato) {
    inviaAzioneStaff({
      action: 'aggiornaStatoSocio',
      riga: riga,
      email: email,
      stato: nuovoStato,
      nuovoStato: nuovoStato
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        mostraFeedbackStaff(`Stato socio aggiornato a "${nuovoStato}".`, 'ok');
        window.caricaStaffOverview();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore aggiornamento stato socio.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete durante aggiornamento stato socio.', 'err'));
  };

  window.apriModificaSocioStaff = function(riga) {
    const socio = staffSociCache.find(s => Number(s.riga) === Number(riga));
    if (!socio) return;
    document.getElementById('editSocioRiga').value = socio.riga;
    document.getElementById('editSocioNome').value = socio.nome || '';
    document.getElementById('editSocioEmail').value = socio.email || '';
    document.getElementById('editSocioTelefono').value = socio.telefono || '';
    const selectStato = document.getElementById('editSocioStato');
    if (selectStato) {
      const matchOpt = Array.from(selectStato.options).find(o => o.value.toLowerCase() === String(socio.stato || '').toLowerCase());
      selectStato.value = matchOpt ? matchOpt.value : 'Attivo';
    }
    const modal = document.getElementById('modalModificaSocio');
    if (modal) modal.classList.remove('hidden');
  };

  window.chiudiModificaSocioStaff = function() {
    const modal = document.getElementById('modalModificaSocio');
    if (modal) modal.classList.add('hidden');
  };

  window.salvaModificaSocioStaff = function(e) {
    e.preventDefault();
    const riga = Number(document.getElementById('editSocioRiga').value);
    const nome = document.getElementById('editSocioNome').value.trim();
    const email = document.getElementById('editSocioEmail').value.trim();
    const telefono = document.getElementById('editSocioTelefono').value.trim();
    const stato = document.getElementById('editSocioStato').value;

    inviaAzioneStaff({
      action: 'modificaSocio',
      riga: riga,
      nome: nome,
      email: email,
      telefono: telefono,
      stato: stato
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        window.chiudiModificaSocioStaff();
        mostraFeedbackStaff('Dati socio salvati con successo.', 'ok');
        window.caricaStaffOverview();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore durante il salvataggio del socio.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete durante il salvataggio del socio.', 'err'));
  };

  window.gestisciAssegnaNoleggio = function(e) {
    e.preventDefault();
    const socio = document.getElementById('noleggioSocio').value.trim();
    const gioco = document.getElementById('noleggioGioco').value.trim();
    const data = document.getElementById('noleggioData').value || new Date().toISOString().slice(0, 10);
    const aggiornaDisp = Boolean(document.getElementById('noleggioAggiornaDisp').checked);

    inviaAzioneStaff({
      action: 'assegnaNoleggio',
      socio: socio,
      emailSocio: socio,
      gioco: gioco,
      titoloGioco: gioco,
      data: data,
      aggiornaDisponibilita: aggiornaDisp
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        document.getElementById('noleggioGioco').value = '';
        mostraFeedbackStaff(`Noleggio assegnato per "${gioco}".`, 'ok');
        window.caricaStaffOverview();
        if (aggiornaDisp && typeof window.ricaricaCatalogoSheet === 'function') {
          window.ricaricaCatalogoSheet();
        }
      } else {
        mostraFeedbackStaff((res && res.message) || 'Impossibile assegnare il noleggio.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete durante assegnazione noleggio.', 'err'));
  };

  function renderStaffNoleggi() {
    const container = document.getElementById('staffNoleggiLista');
    const contatoreEl = document.getElementById('staffNoleggiContatore');
    if (!container) return;

    const listaVisibile = mostraSoloNoleggiatiStaff
      ? staffNoleggiCache.filter(n => String(n.stato || '').trim().toLowerCase() !== 'restituito')
      : staffNoleggiCache;

    if (contatoreEl) {
      contatoreEl.textContent = mostraSoloNoleggiatiStaff
        ? `Visualizzati: ${listaVisibile.length} noleggi in corso su ${staffNoleggiCache.length} totali`
        : `Visualizzati: ${listaVisibile.length} noleggi totali`;
    }

    if (!listaVisibile || listaVisibile.length === 0) {
      container.innerHTML = mostraSoloNoleggiatiStaff
        ? '<p class="text-slate-400 py-2">Nessun noleggio attualmente in corso.</p>'
        : '<p class="text-slate-400 py-2">Nessun noleggio registrato.</p>';
      return;
    }

    container.innerHTML = listaVisibile.map(n => {
      const isRestituito = n.stato.toLowerCase() === 'restituito';
      const badge = isRestituito
        ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">Restituito</span>'
        : '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">In corso</span>';

      const btnRestituisci = !isRestituito
        ? `<button type="button" onclick="segnaRestituitoStaff(${n.riga}, '${esc(n.gioco)}')" class="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-950 text-white font-bold text-[11px]">Segna Restituito</button>`
        : '';

      return `
        <div class="p-3 bg-amber-50/40 border border-amber-200/80 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-black text-slate-900">${esc(n.gioco)}</span>
              ${badge}
            </div>
            <p class="text-[11px] text-slate-600 mt-0.5">Socio: <strong>${esc(n.socio)}</strong> ${n.data ? '• Data: ' + esc(formatDate(n.data)) : ''}</p>
          </div>
          <div class="shrink-0">
            ${btnRestituisci}
          </div>
        </div>
      `;
    }).join('');
  }

  window.toggleFiltroSoloNoleggiati = function() {
    mostraSoloNoleggiatiStaff = !mostraSoloNoleggiatiStaff;
    const btn = document.getElementById('btnFiltroSoloNoleggiati');
    if (btn) {
      btn.textContent = mostraSoloNoleggiatiStaff ? 'Mostra: Solo in corso' : 'Mostra: Tutti';
    }
    renderStaffNoleggi();
  };

  window.segnaRestituitoStaff = function(riga, titoloGioco) {
    inviaAzioneStaff({
      action: 'segnaRestituito',
      riga: riga,
      gioco: titoloGioco,
      titoloGioco: titoloGioco,
      stato: 'Restituito'
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        mostraFeedbackStaff(`Noleggio di "${titoloGioco}" segnato come restituito.`, 'ok');
        window.caricaStaffOverview();
        if (typeof window.ricaricaCatalogoSheet === 'function') {
          window.ricaricaCatalogoSheet();
        }
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore durante la restituzione.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete durante la restituzione.', 'err'));
  };

  window.gestisciCreaSondaggio = function(e) {
    e.preventDefault();
    const titolo = document.getElementById('sondaggioTitolo').value.trim();
    const opzioni = [
      document.getElementById('sondaggioOpz1').value.trim(),
      document.getElementById('sondaggioOpz2').value.trim(),
      document.getElementById('sondaggioOpz3').value.trim(),
      document.getElementById('sondaggioOpz4').value.trim()
    ].filter(Boolean);
    const sfondo = document.getElementById('sondaggioSfondo').value.trim();
    const trasparenza = document.getElementById('sondaggioTrasparenza').value.trim();

    if (opzioni.length < 2) {
      mostraFeedbackStaff('Inserisci almeno 2 opzioni per il sondaggio.', 'warn');
      return;
    }

    inviaAzioneStaff({
      action: 'creaSondaggio',
      titolo: titolo,
      opzioni: opzioni,
      sfondo: sfondo,
      trasparenza: trasparenza
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        document.getElementById('formCreaSondaggio').reset();
        mostraFeedbackStaff('Sondaggio pubblicato con successo.', 'ok');
        if (typeof window.caricaSondaggi === 'function') window.caricaSondaggi();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore nella pubblicazione del sondaggio.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete nella pubblicazione del sondaggio.', 'err'));
  };

  window.renderStaffSondaggi = function() {
    const container = document.getElementById('staffSondaggiLista');
    if (!container) return;

    const lista = Array.isArray(window.sondaggiData) ? window.sondaggiData : [];
    if (lista.length === 0) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun sondaggio presente.</p>';
      return;
    }

    container.innerHTML = lista.map((s, idx) => {
      const idSondaggio = String(s.id || '');
      const titoloSondaggio = String(s.titolo || 'Sondaggio senza titolo');
      const opzioniArr = Array.isArray(s.opzioni) ? s.opzioni : [];
      const totVoti = opzioniArr.reduce((acc, o) => acc + (parseInt(o.voti, 10) || 0), 0);
      const riepilogoOpzioni = opzioniArr
        .map(o => `${esc(o.testo)} (${parseInt(o.voti, 10) || 0})`)
        .join(' • ');

      return `
        <div class="p-3 bg-amber-50/40 border border-amber-200/80 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-black text-slate-900">${esc(titoloSondaggio)}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-800">${totVoti} voti totali</span>
              ${idSondaggio ? `<span class="text-[10px] text-slate-400 font-mono">${esc(idSondaggio)}</span>` : ''}
            </div>
            <p class="text-[11px] text-slate-600 mt-0.5">${riepilogoOpzioni || 'Nessuna opzione'}</p>
          </div>
          <div class="shrink-0">
            <button type="button" onclick="rimuoviSondaggioStaff(${idx})" class="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px]">
              Rimuovi
            </button>
          </div>
        </div>
      `;
    }).join('');
  };

  window.rimuoviSondaggioStaff = function(index) {
    const lista = Array.isArray(window.sondaggiData) ? window.sondaggiData : [];
    const s = lista[index];
    if (!s) return;

    const titolo = String(s.titolo || 'questo sondaggio');
    if (!confirm(`Vuoi davvero rimuovere il sondaggio "${titolo}"?`)) return;

    inviaAzioneStaff({
      action: 'eliminaSondaggio',
      id: s.id || '',
      idSondaggio: s.id || '',
      titolo: s.titolo || ''
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        mostraFeedbackStaff(`Sondaggio "${titolo}" rimosso.`, 'ok');
        if (typeof window.caricaSondaggi === 'function') window.caricaSondaggi();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Impossibile rimuovere il sondaggio.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete durante la rimozione del sondaggio.', 'err'));
  };

  window.gestisciAggiungiEvento = function(e) {
    e.preventDefault();
    const giorno = document.getElementById('eventoGiorno').value.trim();
    const mese = document.getElementById('eventoMese').value.trim();
    const anno = document.getElementById('eventoAnno').value.trim() || '2026';
    const titolo = document.getElementById('eventoTitolo').value.trim();
    const tipo = document.getElementById('eventoTipo').value.trim() || 'Evento';
    const descrizione = document.getElementById('eventoDescrizione').value.trim();
    const foto = document.getElementById('eventoFoto').value.trim();
    const altreFoto = document.getElementById('eventoAltreFoto').value.trim();
    const mostraInGalleria = document.getElementById('eventoGalleria').checked ? 'SI' : 'NO';

    inviaAzioneStaff({
      action: 'aggiungiEvento',
      giorno: giorno,
      mese: mese,
      anno: anno,
      titolo: titolo,
      tipo: tipo,
      descrizione: descrizione,
      foto: foto,
      altreFoto: altreFoto,
      mostraInGalleria: mostraInGalleria
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        document.getElementById('formAggiungiEvento').reset();
        document.getElementById('eventoAnno').value = anno;
        document.getElementById('eventoGalleria').checked = true;
        mostraFeedbackStaff(`Evento "${titolo}" aggiunto in agenda.`, 'ok');
        if (typeof window.ricaricaAgendaSheet === 'function') window.ricaricaAgendaSheet();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore aggiunta evento in agenda.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete aggiunta evento in agenda.', 'err'));
  };

  window.renderStaffAgendaLista = function() {
    const container = document.getElementById('staffAgendaLista');
    if (!container) return;

    const lista = Array.isArray(window.eventiData) ? window.eventiData : [];
    if (lista.length === 0) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun evento presente in agenda.</p>';
      return;
    }

    container.innerHTML = lista.map((ev, idx) => {
      const dataStr = `${ev.giorno || ''} ${ev.mese || ''} ${ev.anno || ''}`.trim();
      return `
        <div class="p-3 bg-amber-50/40 border border-amber-200/80 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-black text-slate-900">${esc(ev.titolo)}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-100 text-orange-800">${esc(dataStr || 'Data N/D')}</span>
              <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">${esc(ev.tipo || 'Evento')}</span>
              <span class="text-[10px] font-semibold text-slate-500">Galleria: ${ev.vaInGalleria ? 'SI' : 'NO'}</span>
            </div>
            <p class="text-[11px] text-slate-600 mt-0.5 line-clamp-1">${esc(ev.descrizione || '')}</p>
          </div>
          <div class="shrink-0">
            <button type="button" onclick="rimuoviEventoStaff(${idx})" class="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px]">
              Rimuovi
            </button>
          </div>
        </div>
      `;
    }).join('');
  };

  window.rimuoviEventoStaff = function(index) {
    const lista = Array.isArray(window.eventiData) ? window.eventiData : [];
    const ev = lista[index];
    if (!ev) return;

    const titolo = String(ev.titolo || 'questo evento');
    if (!confirm(`Vuoi davvero rimuovere l'evento "${titolo}" dall'agenda?`)) return;

    inviaAzioneStaff({
      action: 'eliminaEvento',
      riga: ev.riga || '',
      id: ev.id || '',
      titolo: ev.titolo || '',
      giorno: ev.giorno || '',
      mese: ev.mese || '',
      anno: ev.anno || ''
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        mostraFeedbackStaff(`Evento "${titolo}" rimosso dall'agenda.`, 'ok');
        if (typeof window.ricaricaAgendaSheet === 'function') window.ricaricaAgendaSheet();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Impossibile rimuovere l\'evento.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete durante la rimozione dell\'evento.', 'err'));
  };

  window.gestisciAggiornaDisponibilita = function(e) {
    e.preventDefault();
    const titolo = document.getElementById('dispGiocoTitolo').value.trim();
    const disponibileBool = document.getElementById('dispNuovoStato').value === 'true';

    inviaAzioneStaff({
      action: 'aggiornaDisponibilita',
      titolo: titolo,
      gioco: titolo,
      disponibile: disponibileBool,
      disponibileStr: disponibileBool ? 'SI' : 'NO'
    }).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        mostraFeedbackStaff(`Disponibilità aggiornata per "${titolo}" (${disponibileBool ? 'SI' : 'NO'}).`, 'ok');
        if (typeof window.ricaricaCatalogoSheet === 'function') window.ricaricaCatalogoSheet();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore aggiornamento disponibilità gioco.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete aggiornamento disponibilità gioco.', 'err'));
  };

  window.resetFormGiocoStaff = function() {
    const form = document.getElementById('formSalvaGioco');
    if (form) form.reset();
    const orig = document.getElementById('giocoModificaTitoloOriginale');
    if (orig) orig.value = '';
    const titoloForm = document.getElementById('titoloFormGiocoStaff');
    if (titoloForm) titoloForm.textContent = 'Aggiungi o Modifica Gioco a Catalogo';
    const btn = document.getElementById('btnSalvaGiocoStaff');
    if (btn) btn.textContent = 'Salva Gioco';
  };

  window.caricaGiocoInFormStaff = function(idGioco) {
    const giochi = window.giochiData || [];
    const g = giochi.find(item => item.id === idGioco);
    if (!g) return;

    document.getElementById('giocoModificaTitoloOriginale').value = g.titolo || '';
    document.getElementById('giocoIdFisso').value = g.idFisso || '';
    document.getElementById('giocoTitolo').value = g.titolo || '';
    document.getElementById('giocoTipo').value = g.tipo || '';
    document.getElementById('giocoPersone').value = g.persone && g.persone !== '-' ? g.persone : '';
    document.getElementById('giocoTopPersone').value = g.topPersone || '';
    document.getElementById('giocoTempo').value = g.tempo && g.tempo !== '-' ? g.tempo : '';
    document.getElementById('giocoDifficolta').value = g.difficolta && g.difficolta !== '-' ? g.difficolta : '';
    document.getElementById('giocoEta').value = g.eta || '';
    document.getElementById('giocoVoto').value = g.voto || '';
    document.getElementById('giocoPeso').value = g.peso ? String(g.peso).replace(/\s*\/\s*5$/i, '') : '';
    document.getElementById('giocoDisponibile').value = g.disponibile ? 'SI' : 'NO';
    document.getElementById('giocoVisibile').value = 'SI';
    document.getElementById('giocoCategoriaPrincipale').value = g.categoriaPrincipale || '';
    document.getElementById('giocoFoto').value = g.foto || '';
    document.getElementById('giocoTutorial').value = g.tutorial || '';
    document.getElementById('giocoDescrizione').value = g.descrizione || '';

    const titoloForm = document.getElementById('titoloFormGiocoStaff');
    if (titoloForm) titoloForm.textContent = `Modifica Gioco: ${g.titolo}`;
    const btn = document.getElementById('btnSalvaGiocoStaff');
    if (btn) btn.textContent = 'Aggiorna Gioco';
  };

  window.gestisciSalvaGioco = function(e) {
    e.preventDefault();
    const titoloOriginale = (document.getElementById('giocoModificaTitoloOriginale').value || '').trim();
    const titolo = document.getElementById('giocoTitolo').value.trim();
    const disponibile = document.getElementById('giocoDisponibile').value;
    const visibile = document.getElementById('giocoVisibile').value;
    const categoriaPrincipale = document.getElementById('giocoCategoriaPrincipale').value;

    const payload = {
      action: titoloOriginale ? 'modificaGioco' : 'aggiungiGioco',
      titoloOriginale: titoloOriginale,
      idFisso: document.getElementById('giocoIdFisso').value.trim(),
      titolo: titolo,
      tipo: document.getElementById('giocoTipo').value.trim(),
      persone: document.getElementById('giocoPersone').value.trim(),
      topPersone: document.getElementById('giocoTopPersone').value.trim(),
      tempo: document.getElementById('giocoTempo').value.trim(),
      difficolta: document.getElementById('giocoDifficolta').value.trim(),
      eta: document.getElementById('giocoEta').value.trim(),
      voto: document.getElementById('giocoVoto').value.trim(),
      peso: document.getElementById('giocoPeso').value.trim(),
      disponibile: disponibile,
      disponibileBool: disponibile === 'SI',
      visibile: visibile,
      categoriaPrincipale: categoriaPrincipale,
      foto: document.getElementById('giocoFoto').value.trim(),
      tutorial: document.getElementById('giocoTutorial').value.trim(),
      descrizione: document.getElementById('giocoDescrizione').value.trim()
    };

    inviaAzioneStaff(payload).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        mostraFeedbackStaff(`Gioco "${titolo}" salvato a catalogo.`, 'ok');
        window.resetFormGiocoStaff();
        if (typeof window.ricaricaCatalogoSheet === 'function') window.ricaricaCatalogoSheet();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore durante il salvataggio del gioco.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete durante il salvataggio del gioco.', 'err'));
  };

  window.toggleStatoRapidoGiocoStaff = function(idGioco, campo) {
    const giochi = window.giochiData || [];
    const g = giochi.find(item => item.id === idGioco);
    if (!g) return;

    const payload = {
      action: 'modificaGioco',
      titoloOriginale: g.titolo,
      idFisso: g.idFisso || '',
      titolo: g.titolo,
      tipo: g.tipo || '',
      persone: g.persone && g.persone !== '-' ? g.persone : '',
      topPersone: g.topPersone || '',
      tempo: g.tempo && g.tempo !== '-' ? g.tempo : '',
      difficolta: g.difficolta && g.difficolta !== '-' ? g.difficolta : '',
      eta: g.eta || '',
      voto: g.voto || '',
      peso: g.peso ? String(g.peso).replace(/\s*\/\s*5$/i, '') : '',
      disponibile: campo === 'disponibile' ? (g.disponibile ? 'NO' : 'SI') : (g.disponibile ? 'SI' : 'NO'),
      disponibileBool: campo === 'disponibile' ? !g.disponibile : g.disponibile,
      visibile: campo === 'visibile' ? 'NO' : 'SI',
      categoriaPrincipale: g.categoriaPrincipale || '',
      foto: g.foto || '',
      tutorial: g.tutorial || '',
      descrizione: g.descrizione || ''
    };

    inviaAzioneStaff(payload).then(res => {
      if (isAuthError(res)) {
        window.eseguiLogoutStaff();
        return;
      }
      if (res && res.status === 'success') {
        mostraFeedbackStaff(`Aggiornato "${g.titolo}".`, 'ok');
        if (typeof window.ricaricaCatalogoSheet === 'function') window.ricaricaCatalogoSheet();
      } else {
        mostraFeedbackStaff((res && res.message) || 'Errore aggiornamento rapido gioco.', 'err');
      }
    }).catch(() => mostraFeedbackStaff('Errore di rete aggiornamento rapido gioco.', 'err'));
  };

  window.renderStaffGiochiLista = function() {
    const container = document.getElementById('staffGiochiLista');
    if (!container) return;

    const q = ((document.getElementById('staffFiltroGiochiInput') && document.getElementById('staffFiltroGiochiInput').value) || '').trim().toLowerCase();
    const giochi = Array.isArray(window.giochiData) ? window.giochiData : [];

    const filtrati = giochi.filter(g => !q ||
      String(g.titolo || '').toLowerCase().includes(q) ||
      String(g.tipo || '').toLowerCase().includes(q)
    );

    if (filtrati.length === 0) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun gioco trovato.</p>';
      return;
    }

    container.innerHTML = filtrati.map(g => {
      const dispBadge = g.disponibile
        ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">Disp. SI</span>'
        : '<span class="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-100 text-rose-800">Disp. NO</span>';

      return `
        <div class="p-2.5 bg-slate-50 border border-slate-200 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-slate-900">${esc(g.titolo)}</span>
              ${dispBadge}
              <span class="text-[10px] text-orange-700 font-semibold">${esc(g.tipo)}</span>
            </div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0 flex-wrap">
            <button type="button" onclick="caricaGiocoInFormStaff('${esc(g.id)}')" class="px-2.5 py-1 rounded bg-white hover:bg-amber-50 text-slate-800 border border-slate-300 font-bold text-[11px]">Modifica</button>
            <button type="button" onclick="toggleStatoRapidoGiocoStaff('${esc(g.id)}', 'disponibile')" class="px-2.5 py-1 rounded bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 font-bold text-[11px]">${g.disponibile ? 'Segna NO' : 'Segna SI'}</button>
            <button type="button" onclick="toggleStatoRapidoGiocoStaff('${esc(g.id)}', 'visibile')" class="px-2.5 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px]">Nascondi</button>
          </div>
        </div>
      `;
    }).join('');
  };
})();
