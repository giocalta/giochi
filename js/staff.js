(function() {
  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbx6iDH72KzUjakzw115F3kUnlGBfwF2A1eDMtIft51K5Ur49-WCKUC7SYu_WkBEYOhq4Q/exec';
  const STORAGE_STAFF_PWD = 'giocalta_staff_pwd_v1';

  function getStaffEndpoint() {
    return (
      window.APPS_SCRIPT_URL ||
      window.API_URL ||
      window.GAS_URL ||
      window.STAFF_API_URL ||
      window.SCRIPT_URL ||
      DEFAULT_GAS_URL ||
      ''
    );
  }

  function getStaffPassword() {
    try {
      return sessionStorage.getItem(STORAGE_STAFF_PWD) || localStorage.getItem(STORAGE_STAFF_PWD) || '';
    } catch (_) {
      return '';
    }
  }

  function setStaffPassword(pwd) {
    try {
      if (pwd) {
        sessionStorage.setItem(STORAGE_STAFF_PWD, pwd);
      } else {
        sessionStorage.removeItem(STORAGE_STAFF_PWD);
        localStorage.removeItem(STORAGE_STAFF_PWD);
      }
    } catch (_) {}
  }

  function mostraFeedback(testo, isErrore) {
    const box = document.getElementById('staffGlobalFeedback');
    if (!box) return;
    box.textContent = testo;
    box.className = isErrore
      ? 'text-xs font-bold p-3 rounded border bg-rose-50 text-rose-700 border-rose-200'
      : 'text-xs font-bold p-3 rounded border bg-emerald-50 text-emerald-700 border-emerald-200';
    box.classList.remove('hidden');
  }

  async function chiamaGetStaff(action, extraParams) {
    const endpoint = getStaffEndpoint();
    if (!endpoint) throw new Error('URL backend non configurato');
    const params = new URLSearchParams(Object.assign({
      action: action,
      staffPassword: getStaffPassword()
    }, extraParams || {}));
    const url = endpoint + (endpoint.includes('?') ? '&' : '?') + params.toString();
    const resp = await fetch(url);
    const data = await resp.json();
    if (data && (data.status === 'error' || data.success === false || data.error)) {
      throw new Error(data.message || data.error || 'Errore richiesta');
    }
    return data;
  }

  async function chiamaPostStaff(payload) {
    const endpoint = getStaffEndpoint();
    if (!endpoint) throw new Error('URL backend non configurato');
    const body = Object.assign({}, payload, {
      staffPassword: getStaffPassword()
    });
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    const data = await resp.json();
    if (data && (data.status === 'error' || data.success === false || data.error)) {
      throw new Error(data.message || data.error || 'Operazione non riuscita');
    }
    return data;
  }

  function aggiornaVistaLoginStaff() {
    const autenticato = Boolean(getStaffPassword());
    const loginBox = document.getElementById('boxStaffLogin');
    const dashBox = document.getElementById('boxStaffDashboard');
    if (loginBox) loginBox.classList.toggle('hidden', autenticato);
    if (dashBox) dashBox.classList.toggle('hidden', !autenticato);
  }

  window.gestisciStaffLogin = async function(event) {
    if (event) event.preventDefault();
    const input = document.getElementById('staffPasswordInput');
    const msg = document.getElementById('staffLoginMsg');
    const btn = document.getElementById('btnStaffLogin');
    const password = input ? input.value.trim() : '';
    if (!password) return;

    if (btn) btn.disabled = true;
    if (msg) {
      msg.className = 'text-center text-xs font-bold p-3 rounded bg-amber-50 text-amber-800';
      msg.textContent = 'Verifica accesso staff in corso...';
      msg.classList.remove('hidden');
    }

    try {
      setStaffPassword(password);
      const data = await chiamaGetStaff('staffOverview', { staffPassword: password });
      window.staffOverviewData = {
        soci: Array.isArray(data.soci) ? data.soci : [],
        noleggi: Array.isArray(data.noleggi) ? data.noleggi : [],
        giochi: Array.isArray(data.giochi) ? data.giochi : []
      };
      if (input) input.value = '';
      if (msg) msg.classList.add('hidden');
      aggiornaVistaLoginStaff();
      aggiornaUiDaOverview();
    } catch (err) {
      setStaffPassword('');
      aggiornaVistaLoginStaff();
      if (msg) {
        msg.className = 'text-center text-xs font-bold p-3 rounded bg-rose-50 text-rose-700 border border-rose-200';
        msg.textContent = err.message || 'Password staff non valida.';
        msg.classList.remove('hidden');
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  window.eseguiLogoutStaff = function() {
    setStaffPassword('');
    window.staffOverviewData = null;
    aggiornaVistaLoginStaff();
  };

  window.cambiaSchedaStaff = function(scheda) {
    const schede = ['noleggi', 'soci', 'sondaggi', 'agenda-catalogo'];
    schede.forEach(nome => {
      const tab = document.getElementById('staffTab-' + nome);
      const panel = document.getElementById('staffPanel-' + nome);
      const attiva = nome === scheda;
      if (tab) {
        tab.classList.toggle('bg-orange-600', attiva);
        tab.classList.toggle('text-white', attiva);
        tab.classList.toggle('font-black', attiva);
        tab.classList.toggle('bg-slate-50', !attiva);
        tab.classList.toggle('text-slate-700', !attiva);
        tab.classList.toggle('font-bold', !attiva);
      }
      if (panel) {
        panel.classList.toggle('hidden', !attiva);
      }
    });

    if (scheda === 'sondaggi') {
      window.caricaSondaggiStaff();
    } else if (scheda === 'soci') {
      window.renderStaffSoci();
    } else if (scheda === 'agenda-catalogo') {
      window.renderStaffGiochiLista();
    } else if (scheda === 'noleggi') {
      window.renderStaffNoleggi();
    }
  };

  let soloNoleggiatiAttivo = false;

  window.toggleFiltroSoloNoleggiati = function() {
    soloNoleggiatiAttivo = !soloNoleggiatiAttivo;
    const btn = document.getElementById('btnFiltroSoloNoleggiati');
    if (btn) {
      btn.textContent = soloNoleggiatiAttivo ? 'Mostra: Solo In Prestito' : 'Mostra: Tutti';
    }
    window.renderStaffNoleggi();
  };

  window.renderStaffNoleggi = function() {
    const container = document.getElementById('staffNoleggiLista');
    const contatore = document.getElementById('staffNoleggiContatore');
    if (!container) return;

    const overview = window.staffOverviewData || {};
    let lista = Array.isArray(overview.noleggi) ? overview.noleggi : [];
    if (soloNoleggiatiAttivo) {
      lista = lista.filter(n => String(n.stato || '').toLowerCase() !== 'restituito');
    }

    if (contatore) {
      contatore.textContent = 'Prestiti visualizzati: ' + lista.length;
    }

    if (!lista.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun prestito trovato.</p>';
      return;
    }

    container.innerHTML = lista.map((n, idx) => {
      const riga = n.riga ?? (idx + 2);
      const socio = n.socio || 'Socio';
      const gioco = n.gioco || 'Gioco';
      const dataPrestito = n.data || '';
      const stato = n.stato || 'In corso';
      const isRestituito = String(stato).toLowerCase() === 'restituito';
      return `
        <div class="p-3 border border-amber-200/80 bg-amber-50/30 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span class="font-black text-slate-900">${gioco}</span>
            <span class="text-slate-600"> — ${socio}</span>
            ${dataPrestito ? `<span class="text-[11px] text-slate-500 ml-2">(${dataPrestito})</span>` : ''}
          </div>
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${isRestituito ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-900'}">${stato}</span>
            ${!isRestituito ? `<button type="button" onclick="chiudiNoleggioStaff(${riga}, '${String(gioco).replace(/'/g, "\\'")}')" class="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">Segna Rientrato</button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  };

  window.gestisciAssegnaNoleggio = async function(event) {
    if (event) event.preventDefault();
    const socio = (document.getElementById('noleggioSocio')?.value || '').trim();
    const gioco = (document.getElementById('noleggioGioco')?.value || '').trim();
    const data = (document.getElementById('noleggioData')?.value || '').trim();
    const aggiornaDisp = Boolean(document.getElementById('noleggioAggiornaDisp')?.checked);
    if (!socio || !gioco) return;

    try {
      await chiamaPostStaff({
        action: 'assegnaNoleggio',
        socio: socio,
        gioco: gioco,
        data: data,
        aggiornaDisponibilita: aggiornaDisp
      });
      mostraFeedback('Prestito assegnato a ' + socio + ' per "' + gioco + '".', false);
      if (event.target) event.target.reset();
      await window.caricaStaffOverview();
    } catch (err) {
      mostraFeedback('Errore assegnazione prestito: ' + err.message, true);
    }
  };

  window.chiudiNoleggioStaff = async function(riga, gioco) {
    try {
      await chiamaPostStaff({
        action: 'chiudiNoleggio',
        riga: riga,
        gioco: gioco,
        aggiornaDisponibilita: true
      });
      mostraFeedback('Rientro registrato per "' + gioco + '".', false);
      await window.caricaStaffOverview();
    } catch (err) {
      mostraFeedback('Errore chiusura prestito: ' + err.message, true);
    }
  };

  window.renderStaffSoci = function() {
    const container = document.getElementById('staffSociLista');
    if (!container) return;
    const overview = window.staffOverviewData || {};
    const soci = Array.isArray(overview.soci) ? overview.soci : [];
    const filtroTesto = (document.getElementById('staffFiltroSociInput')?.value || '').toLowerCase().trim();
    const filtroStato = (document.getElementById('staffFiltroStatoSocio')?.value || '').toLowerCase().trim();

    const filtrati = soci.filter(s => {
      const nome = String(s.nome || '').toLowerCase();
      const email = String(s.email || '').toLowerCase();
      const stato = String(s.stato || '').toLowerCase();
      const okTesto = !filtroTesto || nome.includes(filtroTesto) || email.includes(filtroTesto);
      const okStato = !filtroStato || stato.includes(filtroStato);
      return okTesto && okStato;
    });

    if (!filtrati.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun socio corrispondente.</p>';
      return;
    }

    container.innerHTML = filtrati.map((s, idx) => {
      const riga = s.riga ?? (idx + 2);
      const nome = s.nome || 'Socio';
      const email = s.email || '';
      const telefono = s.telefono || '';
      const stato = s.stato || 'Attivo';
      return `
        <div class="p-3 border border-amber-200/80 bg-amber-50/30 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div class="font-black text-slate-900">${nome} <span class="text-[10px] px-2 py-0.5 rounded bg-slate-200 text-slate-800 ml-1">${stato}</span></div>
            <div class="text-[11px] text-slate-600">${email}${telefono ? ' • ' + telefono : ''}</div>
          </div>
          <button type="button" onclick="apriModificaSocioStaff(${riga}, '${String(nome).replace(/'/g, "\\'")}', '${String(email).replace(/'/g, "\\'")}', '${String(telefono).replace(/'/g, "\\'")}', '${String(stato).replace(/'/g, "\\'")}')" class="px-3 py-1 rounded bg-slate-900 text-white font-bold text-[11px] self-start sm:self-center">Modifica</button>
        </div>
      `;
    }).join('');
  };

  window.apriModificaSocioStaff = function(riga, nome, email, telefono, stato) {
    const modal = document.getElementById('modalModificaSocio');
    if (!modal) return;
    document.getElementById('editSocioRiga').value = riga;
    document.getElementById('editSocioNome').value = nome;
    document.getElementById('editSocioEmail').value = email;
    document.getElementById('editSocioTelefono').value = telefono;
    document.getElementById('editSocioStato').value = stato || 'Attivo';
    modal.classList.remove('hidden');
  };

  window.chiudiModificaSocioStaff = function() {
    const modal = document.getElementById('modalModificaSocio');
    if (modal) modal.classList.add('hidden');
  };

  window.salvaModificaSocioStaff = async function(event) {
    if (event) event.preventDefault();
    const riga = Number(document.getElementById('editSocioRiga')?.value);
    const nome = (document.getElementById('editSocioNome')?.value || '').trim();
    const email = (document.getElementById('editSocioEmail')?.value || '').trim();
    const telefono = (document.getElementById('editSocioTelefono')?.value || '').trim();
    const stato = (document.getElementById('editSocioStato')?.value || 'Attivo').trim();

    try {
      await chiamaPostStaff({
        action: 'modificaSocio',
        riga: riga,
        nome: nome,
        email: email,
        telefono: telefono,
        stato: stato
      });
      window.chiudiModificaSocioStaff();
      mostraFeedback('Dati socio aggiornati.', false);
      await window.caricaStaffOverview();
    } catch (err) {
      mostraFeedback('Errore aggiornamento socio: ' + err.message, true);
    }
  };

  window.renderStaffSondaggi = function(lista) {
    const container = document.getElementById('staffSondaggiLista');
    if (!container) return;
    const items = Array.isArray(lista) ? lista : (window.sondaggiCache || []);
    window.sondaggiCache = items;

    if (!items.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun sondaggio presente al momento.</p>';
      return;
    }

    container.innerHTML = items.map(s => {
      const titolo = s.titolo || 'Sondaggio';
      const opzioni = Array.isArray(s.opzioni) ? s.opzioni.map(o => `${o.testo} (${o.voti || 0})`).join(' • ') : '';
      return `
        <div class="p-3.5 border border-amber-200/80 bg-amber-50/30 rounded space-y-1">
          <div class="font-black text-slate-900">${titolo}</div>
          ${opzioni ? `<p class="text-[11px] text-slate-600">${opzioni}</p>` : ''}
        </div>
      `;
    }).join('');
  };

  window.caricaSondaggiStaff = async function() {
    const container = document.getElementById('staffSondaggiLista');
    if (container) {
      container.innerHTML = '<p class="text-slate-400 py-2">Caricamento sondaggi...</p>';
    }
    try {
      const data = await chiamaGetStaff('getSondaggi');
      const lista = Array.isArray(data) ? data : [];
      window.renderStaffSondaggi(lista);
    } catch (err) {
      if (container) container.innerHTML = '<p class="text-rose-600 py-2">' + err.message + '</p>';
    }
  };

  window.gestisciCreaSondaggio = async function(event) {
    if (event) event.preventDefault();
    const titolo = (document.getElementById('sondaggioTitolo')?.value || '').trim();
    const opzioni = [
      (document.getElementById('sondaggioOpz1')?.value || '').trim(),
      (document.getElementById('sondaggioOpz2')?.value || '').trim(),
      (document.getElementById('sondaggioOpz3')?.value || '').trim(),
      (document.getElementById('sondaggioOpz4')?.value || '').trim()
    ].filter(Boolean);
    const sfondo = (document.getElementById('sondaggioSfondo')?.value || '').trim();
    const trasparenza = (document.getElementById('sondaggioTrasparenza')?.value || '').trim();

    if (!titolo || opzioni.length < 2) return;

    try {
      await chiamaPostStaff({
        action: 'creaSondaggio',
        titolo: titolo,
        opzioni: opzioni,
        sfondo: sfondo,
        trasparenza: trasparenza
      });
      mostraFeedback('Sondaggio pubblicato con successo.', false);
      if (event.target) event.target.reset();
      await window.caricaSondaggiStaff();
      if (typeof window.caricaSondaggi === 'function') window.caricaSondaggi();
    } catch (err) {
      mostraFeedback('Errore creazione sondaggio: ' + err.message, true);
    }
  };

  window.gestisciAggiungiEvento = async function(event) {
    if (event) event.preventDefault();
    const payload = {
      action: 'aggiungiEvento',
      giorno: (document.getElementById('eventoGiorno')?.value || '').trim(),
      mese: (document.getElementById('eventoMese')?.value || '').trim(),
      anno: (document.getElementById('eventoAnno')?.value || '').trim(),
      titolo: (document.getElementById('eventoTitolo')?.value || '').trim(),
      tipo: (document.getElementById('eventoTipo')?.value || '').trim(),
      descrizione: (document.getElementById('eventoDescrizione')?.value || '').trim(),
      fotoHome: (document.getElementById('eventoFoto')?.value || '').trim(),
      altreFoto: (document.getElementById('eventoAltreFoto')?.value || '').trim(),
      mostraInGalleria: Boolean(document.getElementById('eventoGalleria')?.checked) ? 'SI' : 'NO'
    };
    try {
      await chiamaPostStaff(payload);
      mostraFeedback('Evento aggiunto in agenda.', false);
      if (event.target) event.target.reset();
    } catch (err) {
      mostraFeedback('Errore aggiunta evento: ' + err.message, true);
    }
  };

  window.resetFormGiocoStaff = function() {
    const form = document.getElementById('formSalvaGioco');
    if (form) form.reset();
    const orig = document.getElementById('giocoModificaTitoloOriginale');
    if (orig) orig.value = '';
    const titoloForm = document.getElementById('titoloFormGiocoStaff');
    if (titoloForm) titoloForm.textContent = 'Aggiungi o Modifica Gioco';
  };

  window.gestisciSalvaGioco = async function(event) {
    if (event) event.preventDefault();
    const titoloOriginale = (document.getElementById('giocoModificaTitoloOriginale')?.value || '').trim();
    const payload = {
      action: titoloOriginale ? 'modificaGioco' : 'aggiungiGioco',
      titoloOriginale: titoloOriginale,
      idFisso: (document.getElementById('giocoIdFisso')?.value || '').trim(),
      titolo: (document.getElementById('giocoTitolo')?.value || '').trim(),
      tipo: (document.getElementById('giocoTipo')?.value || '').trim(),
      persone: (document.getElementById('giocoPersone')?.value || '').trim(),
      topPersone: (document.getElementById('giocoTopPersone')?.value || '').trim(),
      tempo: (document.getElementById('giocoTempo')?.value || '').trim(),
      difficolta: (document.getElementById('giocoDifficolta')?.value || '').trim(),
      eta: (document.getElementById('giocoEta')?.value || '').trim(),
      voto: (document.getElementById('giocoVoto')?.value || '').trim(),
      peso: (document.getElementById('giocoPeso')?.value || '').trim(),
      disponibile: (document.getElementById('giocoDisponibile')?.value || 'SI').trim(),
      visibile: (document.getElementById('giocoVisibile')?.value || 'SI').trim(),
      categoriaPrincipale: (document.getElementById('giocoCategoriaPrincipale')?.value || '').trim(),
      foto: (document.getElementById('giocoFoto')?.value || '').trim(),
      tutorial: (document.getElementById('giocoTutorial')?.value || '').trim(),
      descrizione: (document.getElementById('giocoDescrizione')?.value || '').trim()
    };
    try {
      await chiamaPostStaff(payload);
      mostraFeedback('Gioco salvato correttamente.', false);
      window.resetFormGiocoStaff();
      await window.caricaStaffOverview();
    } catch (err) {
      mostraFeedback('Errore salvataggio gioco: ' + err.message, true);
    }
  };

  window.renderStaffGiochiLista = function() {
    const container = document.getElementById('staffGiochiLista');
    if (!container) return;
    const giochi = Array.isArray(window.giochiData) ? window.giochiData : [];
    const filtro = (document.getElementById('staffFiltroGiochiInput')?.value || '').toLowerCase().trim();
    const filtrati = giochi.filter(g => !filtro || String(g.titolo || '').toLowerCase().includes(filtro));

    if (!filtrati.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun gioco in elenco.</p>';
      return;
    }

    container.innerHTML = filtrati.slice(0, 60).map(g => {
      const titolo = g.titolo || '';
      const disp = g.disponibile === false ? 'NO' : 'SI';
      return `
        <div class="p-2.5 border border-amber-200/70 bg-white rounded flex items-center justify-between gap-2">
          <div>
            <span class="font-bold text-slate-900">${titolo}</span>
            <span class="text-[10px] ml-2 px-1.5 py-0.5 rounded font-bold ${disp === 'SI' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">Disp: ${disp}</span>
          </div>
          <button type="button" onclick="caricaGiocoInFormStaff('${String(titolo).replace(/'/g, "\\'")}')" class="px-2.5 py-1 rounded bg-slate-900 text-white font-bold text-[10px]">Modifica</button>
        </div>
      `;
    }).join('');
  };

  window.caricaGiocoInFormStaff = function(titolo) {
    const giochi = Array.isArray(window.giochiData) ? window.giochiData : [];
    const g = giochi.find(item => item.titolo === titolo);
    if (!g) return;
    document.getElementById('giocoModificaTitoloOriginale').value = g.titolo || '';
    document.getElementById('giocoTitolo').value = g.titolo || '';
    document.getElementById('giocoTipo').value = g.tipo || '';
    document.getElementById('giocoPersone').value = g.persone || '';
    document.getElementById('giocoTempo').value = g.tempo || '';
    document.getElementById('giocoDifficolta').value = g.difficolta || '';
    document.getElementById('giocoEta').value = g.eta || '';
    document.getElementById('giocoVoto').value = g.voto || '';
    document.getElementById('giocoPeso').value = g.peso ? String(g.peso).replace(/\s*\/\s*5$/, '') : '';
    document.getElementById('giocoFoto').value = g.foto || '';
    document.getElementById('giocoTutorial').value = g.tutorial || '';
    document.getElementById('giocoDescrizione').value = g.descrizione || '';
    document.getElementById('titoloFormGiocoStaff').textContent = 'Modifica Gioco: ' + g.titolo;
  };

  window.gestisciAggiornaDisponibilita = async function(event) {
    if (event) event.preventDefault();
    const titolo = (document.getElementById('dispGiocoTitolo')?.value || '').trim();
    const disponibile = document.getElementById('dispNuovoStato')?.value === 'true';
    if (!titolo) return;

    try {
      await chiamaPostStaff({
        action: 'aggiornaStatoGioco',
        gioco: titolo,
        disponibile: disponibile
      });
      mostraFeedback('Disponibilità aggiornata per "' + titolo + '".', false);
      if (event.target) event.target.reset();
      await window.caricaStaffOverview();
    } catch (err) {
      mostraFeedback('Errore aggiornamento disponibilità: ' + err.message, true);
    }
  };

  function aggiornaUiDaOverview() {
    const overview = window.staffOverviewData || { soci: [], noleggi: [] };
    const nSoci = Array.isArray(overview.soci) ? overview.soci.length : 0;
    const nNoleggi = Array.isArray(overview.noleggi) ? overview.noleggi.length : 0;

    const summaryEl = document.getElementById('staffStatsSummary');
    if (summaryEl) {
      summaryEl.textContent = 'Soci: ' + nSoci + ' • Prestiti: ' + nNoleggi;
    }

    const dlSoci = document.getElementById('listaSociSuggest');
    if (dlSoci && Array.isArray(overview.soci)) {
      dlSoci.innerHTML = overview.soci
        .map(s => `<option value="${s.email || s.nome || ''}"></option>`)
        .join('');
    }

    const dlGiochi = document.getElementById('listaGiochiSuggest');
    const giochi = Array.isArray(window.giochiData) ? window.giochiData : [];
    if (dlGiochi && giochi.length) {
      dlGiochi.innerHTML = giochi
        .map(g => `<option value="${g.titolo || ''}"></option>`)
        .join('');
    }

    window.renderStaffNoleggi();
    window.renderStaffSoci();
    window.renderStaffGiochiLista();
  }

  window.caricaStaffOverview = async function() {
    aggiornaVistaLoginStaff();
    if (!getStaffPassword()) return;

    try {
      const data = await chiamaGetStaff('staffOverview');
      window.staffOverviewData = {
        soci: Array.isArray(data.soci) ? data.soci : [],
        noleggi: Array.isArray(data.noleggi) ? data.noleggi : [],
        giochi: Array.isArray(data.giochi) ? data.giochi : []
      };
      aggiornaUiDaOverview();
    } catch (err) {
      mostraFeedback('Errore caricamento dati staff: ' + err.message, true);
    }
  };

  window.aggiornaVistaStaff = window.caricaStaffOverview;

  window.addEventListener('load', function() {
    aggiornaVistaLoginStaff();
    if (getStaffPassword()) {
      window.caricaStaffOverview();
    }
  });
})();
