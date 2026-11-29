(function() {
  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbx6iDH72KzUjakzw115F3kUnlGBfwF2A1eDMtIft51K5Ur49-WCKUC7SYu_WkBEYOhq4Q/exec';
  const STORAGE_STAFF_AUTH = 'giocalta_staff_auth_v1';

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

  function getStaffToken() {
    try {
      return sessionStorage.getItem(STORAGE_STAFF_AUTH) || localStorage.getItem(STORAGE_STAFF_AUTH) || '';
    } catch (_) {
      return '';
    }
  }

  function setStaffToken(token) {
    try {
      if (token) {
        sessionStorage.setItem(STORAGE_STAFF_AUTH, token);
      } else {
        sessionStorage.removeItem(STORAGE_STAFF_AUTH);
        localStorage.removeItem(STORAGE_STAFF_AUTH);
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

  async function chiamaBackendRaw(payload) {
    const endpoint = getStaffEndpoint();
    if (!endpoint) {
      throw new Error('URL backend non configurato');
    }
    const token = getStaffToken();
    const body = Object.assign({}, payload, {
      staffToken: token,
      token: token,
      password: payload.password || token
    });
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    const text = await resp.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (_) {
      throw new Error('Risposta non JSON dal backend: ' + text.slice(0, 140));
    }
    if (data && (data.success === false || data.ok === false || data.error)) {
      const msgErr = data.error || data.message || 'Operazione non riuscita';
      if (payload.action === 'staffLogin' || !/azione non valida|unknown action|action/i.test(msgErr)) {
        throw new Error(msgErr);
      }
    }
    return data;
  }

  async function chiamaBackend(payload) {
    const data = await chiamaBackendRaw(payload);
    if (data && (data.success === false || data.ok === false || data.error)) {
      throw new Error(data.error || data.message || 'Operazione non riuscita');
    }
    return data;
  }

  function estraiArrayDaOggetto(obj, chiaviPossibili) {
    if (!obj || typeof obj !== 'object') return [];
    for (const k of chiaviPossibili) {
      if (Array.isArray(obj[k])) return obj[k];
    }
    const subOggetti = [obj.overview, obj.data, obj.result, obj.payload].filter(Boolean);
    for (const sub of subOggetti) {
      if (typeof sub === 'object') {
        for (const k of chiaviPossibili) {
          if (Array.isArray(sub[k])) return sub[k];
        }
      }
    }
    return [];
  }

  function normalizzaOverview(rawData) {
    const soci = estraiArrayDaOggetto(rawData, ['soci', 'elencoSoci', 'members', 'utenti']);
    const noleggi = estraiArrayDaOggetto(rawData, ['noleggi', 'prestiti', 'prestitiAttivi', 'noleggiAttivi', 'loans']);
    const sondaggi = estraiArrayDaOggetto(rawData, ['sondaggi', 'polls', 'surveys']);
    return {
      soci: soci,
      noleggi: noleggi,
      prestiti: noleggi,
      sondaggi: sondaggi
    };
  }

  function aggiornaVistaLoginStaff() {
    const autenticato = Boolean(getStaffToken());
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

    const azioniLogin = ['staffLogin', 'loginStaff', 'verificaStaff', 'authStaff'];
    let ultimoErrore = null;
    let loginRiuscito = false;
    let datiLogin = null;

    for (const act of azioniLogin) {
      try {
        const res = await chiamaBackendRaw({ action: act, password: password });
        if (res && (res.success === false || res.ok === false || res.error)) {
          ultimoErrore = new Error(res.error || res.message || 'Password staff non valida.');
          if (/password|credenzial|errat|invalid/i.test(ultimoErrore.message)) {
            break;
          }
          continue;
        }
        loginRiuscito = true;
        datiLogin = res;
        break;
      } catch (err) {
        ultimoErrore = err;
      }
    }

    try {
      if (!loginRiuscito) {
        throw (ultimoErrore || new Error('Password staff non valida.'));
      }
      const tokenSalvato = (datiLogin && (datiLogin.token || datiLogin.staffToken)) || password;
      setStaffToken(tokenSalvato);
      if (input) input.value = '';
      if (msg) msg.classList.add('hidden');
      aggiornaVistaLoginStaff();

      if (datiLogin && (Array.isArray(datiLogin.soci) || Array.isArray(datiLogin.noleggi) || Array.isArray(datiLogin.prestiti) || datiLogin.overview)) {
        window.staffOverviewData = normalizzaOverview(datiLogin);
        aggiornaUiDaOverview();
      }
      await window.caricaStaffOverview();
    } catch (err) {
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
    setStaffToken('');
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
    let lista = Array.isArray(overview.noleggi) ? overview.noleggi : (Array.isArray(overview.prestiti) ? overview.prestiti : []);
    if (soloNoleggiatiAttivo) {
      lista = lista.filter(n => {
        const stato = String(n.stato || n.status || '').toLowerCase();
        return !stato.includes('restit') && stato !== 'chiuso' && stato !== 'concluso';
      });
    }

    if (contatore) {
      contatore.textContent = 'Prestiti visualizzati: ' + lista.length;
    }

    if (!lista.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun prestito trovato.</p>';
      return;
    }

    container.innerHTML = lista.map((n, idx) => {
      const id = n.id ?? n.riga ?? (idx + 1);
      const socio = n.socio || n.email || n.nomeSocio || n.nome || 'Socio';
      const gioco = n.gioco || n.titolo || n.nomeGioco || 'Gioco';
      const dataPrestito = n.data || n.dataPrestito || n.data_prestito || '';
      const stato = n.stato || n.status || 'In corso';
      return `
        <div class="p-3 border border-amber-200/80 bg-amber-50/30 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span class="font-black text-slate-900">${gioco}</span>
            <span class="text-slate-600"> — ${socio}</span>
            ${dataPrestito ? `<span class="text-[11px] text-slate-500 ml-2">(${dataPrestito})</span>` : ''}
          </div>
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">${stato}</span>
            <button type="button" onclick="chiudiNoleggioStaff('${String(id).replace(/'/g, "\\'")}', '${String(gioco).replace(/'/g, "\\'")}')" class="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px]">Segna Rientrato</button>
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
      await chiamaBackend({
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

  window.chiudiNoleggioStaff = async function(id, gioco) {
    try {
      await chiamaBackend({
        action: 'chiudiNoleggio',
        id: id,
        gioco: gioco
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
      const nome = String(s.nome || s.nomeCognome || s.nominativo || '').toLowerCase();
      const email = String(s.email || s.mail || '').toLowerCase();
      const stato = String(s.stato || s.status || '').toLowerCase();
      const okTesto = !filtroTesto || nome.includes(filtroTesto) || email.includes(filtroTesto);
      const okStato = !filtroStato || stato.includes(filtroStato);
      return okTesto && okStato;
    });

    if (!filtrati.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun socio corrispondente.</p>';
      return;
    }

    container.innerHTML = filtrati.map((s, idx) => {
      const riga = s.riga ?? s.row ?? s.id ?? (idx + 2);
      const nome = s.nome || s.nomeCognome || s.nominativo || 'Socio';
      const email = s.email || s.mail || '';
      const telefono = s.telefono || s.cellulare || s.whatsapp || '';
      const stato = s.stato || s.status || 'Registrato';
      return `
        <div class="p-3 border border-amber-200/80 bg-amber-50/30 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div class="font-black text-slate-900">${nome} <span class="text-[10px] px-2 py-0.5 rounded bg-slate-200 text-slate-800 ml-1">${stato}</span></div>
            <div class="text-[11px] text-slate-600">${email}${telefono ? ' • ' + telefono : ''}</div>
          </div>
          <button type="button" onclick="apriModificaSocioStaff('${riga}', '${String(nome).replace(/'/g, "\\'")}', '${String(email).replace(/'/g, "\\'")}', '${String(telefono).replace(/'/g, "\\'")}', '${String(stato).replace(/'/g, "\\'")}')" class="px-3 py-1 rounded bg-slate-900 text-white font-bold text-[11px] self-start sm:self-center">Modifica</button>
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
    const riga = document.getElementById('editSocioRiga')?.value;
    const nome = (document.getElementById('editSocioNome')?.value || '').trim();
    const email = (document.getElementById('editSocioEmail')?.value || '').trim();
    const telefono = (document.getElementById('editSocioTelefono')?.value || '').trim();
    const stato = (document.getElementById('editSocioStato')?.value || 'Attivo').trim();

    try {
      await chiamaBackend({
        action: 'aggiornaSocio',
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

  function estraiListaSondaggi(overview) {
    if (!overview) return [];
    if (Array.isArray(overview.sondaggi)) return overview.sondaggi;
    if (overview.data && Array.isArray(overview.data.sondaggi)) return overview.data.sondaggi;
    if (Array.isArray(window.sondaggiCache)) return window.sondaggiCache;
    return [];
  }

  window.renderStaffSondaggi = function(lista) {
    const container = document.getElementById('staffSondaggiLista');
    if (!container) return;

    const items = Array.isArray(lista) ? lista : estraiListaSondaggi(window.staffOverviewData);
    window.sondaggiCache = items;

    if (!items.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun sondaggio presente al momento.</p>';
      return;
    }

    container.innerHTML = items.map((s, idx) => {
      const id = s.id ?? s.ID ?? s.riga ?? (idx + 1);
      const titolo = s.titolo || s.domanda || s.title || ('Sondaggio #' + id);
      const statoRaw = String(s.stato || s.status || (s.attivo === false ? 'chiuso' : 'attivo')).toLowerCase();
      const isChiuso = statoRaw.includes('chius') || statoRaw === 'no' || statoRaw === 'false';
      const nuovoStato = isChiuso ? 'Attivo' : 'Chiuso';
      const opzioni = [s.opz1 || s.opzione1, s.opz2 || s.opzione2, s.opz3 || s.opzione3, s.opz4 || s.opzione4]
        .filter(Boolean);

      return `
        <div class="p-3.5 border border-amber-200/80 bg-amber-50/30 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-black text-slate-900">${titolo}</span>
              <span class="px-2 py-0.5 text-[10px] font-black rounded ${isChiuso ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-800'}">
                ${isChiuso ? 'CHIUSO' : 'ATTIVO'}
              </span>
            </div>
            ${opzioni.length ? `<p class="text-[11px] text-slate-600">Opzioni: ${opzioni.join(' • ')}</p>` : ''}
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" onclick="toggleStatoSondaggioStaff('${String(id).replace(/'/g, "\\'")}', '${nuovoStato}')" class="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-950 text-white font-bold text-[11px]">
              ${isChiuso ? 'Riapri' : 'Chiudi'}
            </button>
            <button type="button" onclick="eliminaSondaggioStaff('${String(id).replace(/'/g, "\\'")}', '${String(titolo).replace(/'/g, "\\'")}')" class="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px]">
              Elimina
            </button>
          </div>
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
      const endpoint = getStaffEndpoint();
      if (!endpoint) {
        window.renderStaffSondaggi([]);
        return;
      }
      const res = await fetch(endpoint + (endpoint.includes('?') ? '&' : '?') + 'action=getSondaggi');
      const data = await res.json();
      const lista = Array.isArray(data) ? data : (data.sondaggi || data.items || []);
      window.renderStaffSondaggi(lista);
    } catch (_) {
      window.renderStaffSondaggi();
    }
  };

  window.gestisciCreaSondaggio = async function(event) {
    if (event) event.preventDefault();
    const titolo = (document.getElementById('sondaggioTitolo')?.value || '').trim();
    const opz1 = (document.getElementById('sondaggioOpz1')?.value || '').trim();
    const opz2 = (document.getElementById('sondaggioOpz2')?.value || '').trim();
    const opz3 = (document.getElementById('sondaggioOpz3')?.value || '').trim();
    const opz4 = (document.getElementById('sondaggioOpz4')?.value || '').trim();
    const sfondo = (document.getElementById('sondaggioSfondo')?.value || '').trim();
    const trasparenza = (document.getElementById('sondaggioTrasparenza')?.value || '').trim();

    if (!titolo || !opz1 || !opz2) return;

    try {
      await chiamaBackend({
        action: 'creaSondaggio',
        titolo: titolo,
        opz1: opz1,
        opz2: opz2,
        opz3: opz3,
        opz4: opz4,
        sfondo: sfondo,
        trasparenza: trasparenza
      });
      mostraFeedback('Sondaggio pubblicato con successo.', false);
      if (event.target) event.target.reset();
      await window.caricaSondaggiStaff();
      if (typeof window.caricaSondaggiHome === 'function') window.caricaSondaggiHome();
    } catch (err) {
      mostraFeedback('Errore creazione sondaggio: ' + err.message, true);
    }
  };

  window.toggleStatoSondaggioStaff = async function(id, nuovoStato) {
    try {
      await chiamaBackend({
        action: 'aggiornaStatoSondaggio',
        id: id,
        stato: nuovoStato
      });
      mostraFeedback('Stato sondaggio aggiornato a: ' + nuovoStato, false);
      await window.caricaSondaggiStaff();
      if (typeof window.caricaSondaggiHome === 'function') window.caricaSondaggiHome();
    } catch (err) {
      mostraFeedback('Errore aggiornamento sondaggio: ' + err.message, true);
    }
  };

  window.eliminaSondaggioStaff = async function(id, titolo) {
    if (!confirm('Vuoi eliminare il sondaggio "' + titolo + '"?')) return;
    try {
      await chiamaBackend({
        action: 'eliminaSondaggio',
        id: id
      });
      mostraFeedback('Sondaggio eliminato.', false);
      await window.caricaSondaggiStaff();
      if (typeof window.caricaSondaggiHome === 'function') window.caricaSondaggiHome();
    } catch (err) {
      mostraFeedback('Errore eliminazione sondaggio: ' + err.message, true);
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
      foto: (document.getElementById('eventoFoto')?.value || '').trim(),
      altreFoto: (document.getElementById('eventoAltreFoto')?.value || '').trim(),
      galleria: Boolean(document.getElementById('eventoGalleria')?.checked)
    };
    try {
      await chiamaBackend(payload);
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
    const payload = {
      action: 'salvaGioco',
      titoloOriginale: (document.getElementById('giocoModificaTitoloOriginale')?.value || '').trim(),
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
      await chiamaBackend(payload);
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
    const giochi = Array.isArray(window.giochiData) ? window.giochiData : (Array.isArray(window.giochiCatalogo) ? window.giochiCatalogo : []);
    const filtro = (document.getElementById('staffFiltroGiochiInput')?.value || '').toLowerCase().trim();
    const filtrati = giochi.filter(g => !filtro || String(g.titolo || g.nome || '').toLowerCase().includes(filtro));

    if (!filtrati.length) {
      container.innerHTML = '<p class="text-slate-400 py-2">Nessun gioco in elenco.</p>';
      return;
    }

    container.innerHTML = filtrati.slice(0, 60).map(g => {
      const titolo = g.titolo || g.nome || '';
      const disp = g.disponibile === false || String(g.disponibile).toUpperCase() === 'NO' ? 'NO' : 'SI';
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
    const giochi = Array.isArray(window.giochiData) ? window.giochiData : (Array.isArray(window.giochiCatalogo) ? window.giochiCatalogo : []);
    const g = giochi.find(item => (item.titolo || item.nome) === titolo);
    if (!g) return;
    document.getElementById('giocoModificaTitoloOriginale').value = g.titolo || g.nome || '';
    document.getElementById('giocoTitolo').value = g.titolo || g.nome || '';
    document.getElementById('giocoTipo').value = g.tipo || g.genere || '';
    document.getElementById('giocoPersone').value = g.persone || g.giocatori || '';
    document.getElementById('giocoTempo').value = g.tempo || g.durata || '';
    document.getElementById('giocoDifficolta').value = g.difficolta || '';
    document.getElementById('giocoEta').value = g.eta || '';
    document.getElementById('giocoVoto').value = g.voto || '';
    document.getElementById('giocoPeso').value = g.peso || '';
    document.getElementById('giocoFoto').value = g.foto || g.immagine || '';
    document.getElementById('giocoTutorial').value = g.tutorial || '';
    document.getElementById('giocoDescrizione').value = g.descrizione || '';
    document.getElementById('titoloFormGiocoStaff').textContent = 'Modifica Gioco: ' + (g.titolo || g.nome);
  };

  window.gestisciAggiornaDisponibilita = async function(event) {
    if (event) event.preventDefault();
    const titolo = (document.getElementById('dispGiocoTitolo')?.value || '').trim();
    const disponibile = document.getElementById('dispNuovoStato')?.value === 'true';
    if (!titolo) return;

    try {
      await chiamaBackend({
        action: 'aggiornaDisponibilita',
        titolo: titolo,
        disponibile: disponibile ? 'SI' : 'NO'
      });
      mostraFeedback('Disponibilità aggiornata per "' + titolo + '".', false);
      if (event.target) event.target.reset();
      await window.caricaStaffOverview();
    } catch (err) {
      mostraFeedback('Errore aggiornamento disponibilità: ' + err.message, true);
    }
  };

  function aggiornaUiDaOverview() {
    const overview = window.staffOverviewData || { soci: [], noleggi: [], prestiti: [], sondaggi: [] };
    const nSoci = Array.isArray(overview.soci) ? overview.soci.length : 0;
    const nNoleggi = Array.isArray(overview.noleggi) ? overview.noleggi.length : (Array.isArray(overview.prestiti) ? overview.prestiti.length : 0);
    const nSondaggi = Array.isArray(overview.sondaggi) ? overview.sondaggi.length : 0;

    const summaryEl = document.getElementById('staffStatsSummary');
    if (summaryEl) {
      summaryEl.textContent = 'Soci: ' + nSoci + ' • Prestiti: ' + nNoleggi + ' • Sondaggi: ' + nSondaggi;
    }

    const dlSoci = document.getElementById('listaSociSuggest');
    if (dlSoci && Array.isArray(overview.soci)) {
      dlSoci.innerHTML = overview.soci
        .map(s => `<option value="${s.email || s.nome || ''}"></option>`)
        .join('');
    }

    const dlGiochi = document.getElementById('listaGiochiSuggest');
    const giochi = Array.isArray(window.giochiData) ? window.giochiData : (Array.isArray(window.giochiCatalogo) ? window.giochiCatalogo : []);
    if (dlGiochi && giochi.length) {
      dlGiochi.innerHTML = giochi
        .map(g => `<option value="${g.titolo || g.nome || ''}"></option>`)
        .join('');
    }

    window.renderStaffNoleggi();
    window.renderStaffSoci();
    window.renderStaffSondaggi(overview.sondaggi);
    window.renderStaffGiochiLista();
  }

  window.caricaStaffOverview = async function() {
    aggiornaVistaLoginStaff();
    if (!getStaffToken()) return;

    const azioniOverview = ['staffOverview', 'getStaffOverview', 'caricaStaffOverview', 'getStaffData', 'overview'];
    let trovata = null;
    let ultimoErrore = null;

    for (const act of azioniOverview) {
      try {
        const res = await chiamaBackendRaw({ action: act });
        if (res && (res.success === false || res.ok === false || res.error)) {
          ultimoErrore = new Error(res.error || res.message || 'Errore overview');
          continue;
        }
        const norm = normalizzaOverview(res);
        trovata = norm;
        if (norm.soci.length > 0 || norm.noleggi.length > 0 || norm.sondaggi.length > 0) {
          break;
        }
      } catch (err) {
        ultimoErrore = err;
      }
    }

    if (trovata) {
      window.staffOverviewData = trovata;
      aggiornaUiDaOverview();
    } else if (ultimoErrore) {
      mostraFeedback('Errore caricamento dati staff: ' + ultimoErrore.message, true);
      window.caricaSondaggiStaff();
    }
  };

  window.aggiornaVistaStaff = window.caricaStaffOverview;

  window.addEventListener('load', function() {
    aggiornaVistaLoginStaff();
    if (getStaffToken()) {
      window.caricaStaffOverview();
    }
  });
})();
