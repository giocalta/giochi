const EMAIL_ASSOCIAZIONE_GIOCALTA = 'info@giocalta.it'; // Sostituisci con l'email ufficiale dell'associazione
let captchaRisultatoCorretto = 0;
let votoInCorso = false;

window.gestisciClickAreaSoci = function() {
  window.cambiaSezione('registrazione');
};

function aggiornaContatorePreferiti() {
  const badge = document.getElementById('prefCounterBadge');
  const countArea = document.getElementById('countPrefArea');
  if (badge) {
    badge.textContent = window.preferitiIds.length;
    badge.classList.toggle('hidden', window.preferitiIds.length === 0);
  }
  if (countArea) countArea.textContent = window.preferitiIds.length;
}

window.togglePreferito = function(idGioco, event) {
  if (event) event.stopPropagation();
  const socioLoggato = localStorage.getItem('giocalta_socio_corrente');
  if (!socioLoggato) {
    alert('Accedi all\'Area Soci per salvare o rimuovere i giochi dai preferiti.');
    window.cambiaSezione('registrazione');
    return;
  }
  const socio = JSON.parse(socioLoggato);
  const exists = window.preferitiIds.includes(idGioco);
  const azione = exists ? 'rimuovi' : 'aggiungi';

  if (exists) {
    window.preferitiIds = window.preferitiIds.filter(id => id !== idGioco);
    window.preferitiGlobaliMap[idGioco] = Math.max(0, (window.preferitiGlobaliMap[idGioco] || 1) - 1);
  } else {
    window.preferitiIds.push(idGioco);
    window.preferitiGlobaliMap[idGioco] = (window.preferitiGlobaliMap[idGioco] || 0) + 1;
  }
  localStorage.setItem('giocalta_preferiti', JSON.stringify(window.preferitiIds));
  aggiornaContatorePreferiti();

  if (!document.getElementById('viewCatalogo')?.classList.contains('hidden')) applicaFiltri();
  if (!document.getElementById('viewPreferiti')?.classList.contains('hidden')) renderPreferiti();
  if (!document.getElementById('viewHome')?.classList.contains('hidden')) renderHomeContenuti();
  if (!document.getElementById('viewRegistrazione')?.classList.contains('hidden')) renderPreferitiAreaPersonale();
  if (!document.getElementById('viewGioco')?.classList.contains('hidden')) mostraDettaglioGioco(idGioco, false);

  chiamaAppsScript({ action: 'votaPreferito', emailSocio: socio.email, idGioco, tipo: azione })
    .then(() => caricaPreferitiGlobali())
    .catch(() => {});
};

function caricaPreferitiGlobali() {
  fetch(APPS_SCRIPT_URL + '?action=getPreferiti')
    .then(r => r.json())
    .then(rows => {
      const map = {};
      if (Array.isArray(rows) && rows.length > 1) {
        for (let i = 1; i < rows.length; i++) {
          const idG = String(rows[i][0] || '').trim();
          const voti = parseInt(rows[i][1], 10) || 0;
          if (idG) map[idG] = voti;
        }
      }
      window.preferitiGlobaliMap = map;
      if (!document.getElementById('viewHome')?.classList.contains('hidden')) renderHomeContenuti();
      if (!document.getElementById('viewCatalogo')?.classList.contains('hidden')) applicaFiltri();
      if (!document.getElementById('viewPreferiti')?.classList.contains('hidden')) renderPreferiti();
    })
    .catch(() => {});
}

function renderPreferiti() {
  renderGrigliaGiochi(window.giochiData.filter(g => window.preferitiIds.includes(g.id)), 'preferitiGrid');
}

function renderPreferitiAreaPersonale() {
  const grid = document.getElementById('preferitiAreaGrid');
  if (!grid) return;
  grid.innerHTML = '';
  const lista = window.giochiData.filter(g => window.preferitiIds.includes(g.id)).slice(0, 4);
  if (!lista.length) {
    grid.innerHTML = '<p class="col-span-full text-xs text-slate-400 py-2">Nessun gioco preferito salvato.</p>';
    return;
  }
  lista.forEach(g => {
    const div = document.createElement('div');
    div.className = "bg-amber-50/60 p-2 border border-amber-200 rounded flex items-center gap-2 cursor-pointer hover:bg-amber-100";
    div.onclick = () => mostraDettaglioGioco(g.id, true);
    div.innerHTML = `<img src="${escapeHtml(g.foto)}" class="w-10 h-10 object-cover rounded shrink-0"><div class="min-w-0"><h4 class="font-bold text-slate-800 text-xs truncate">${escapeHtml(g.titolo)}</h4><span class="text-[10px] text-orange-600">${escapeHtml(g.tipo)}</span></div>`;
    grid.appendChild(div);
  });
}

function caricaSondaggi() {
  fetch(APPS_SCRIPT_URL + '?action=getSondaggi')
    .then(r => r.json())
    .then(data => {
      window.sondaggiData = Array.isArray(data) ? data : [];
      renderSondaggiHome();
      if (!document.getElementById('viewRegistrazione')?.classList.contains('hidden')) caricaSondaggiAreaPersonale();
    })
    .catch(() => {});
}

function renderSondaggiHome() {
  const box = document.getElementById('boxSondaggiLista');
  if (!box) return;
  if (!window.sondaggiData.length) {
    box.innerHTML = '<p class="text-slate-400 text-xs">Nessun sondaggio attivo al momento.</p>';
    return;
  }
  box.innerHTML = window.sondaggiData.map(s => {
    const tot = s.opzioni.reduce((acc, o) => acc + (parseInt(o.voti, 10) || 0), 0);
    const opzHtml = s.opzioni.map(opz => {
      const v = parseInt(opz.voti, 10) || 0;
      const perc = tot > 0 ? Math.round((v / tot) * 100) : 0;
      return `<div class="p-2.5 bg-white border border-amber-200 rounded mb-2"><div class="flex justify-between text-xs font-bold mb-1"><span>${escapeHtml(opz.testo)}</span><span class="text-orange-600">${perc}% (${v})</span></div><div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden"><div class="bg-orange-600 h-2" style="width:${perc}%"></div></div></div>`;
    }).join('');
    return `<div class="bg-amber-50/40 p-4 border border-amber-200/80 rounded"><h3 class="font-black text-slate-900 text-sm mb-3">${escapeHtml(s.titolo)}</h3>${opzHtml}</div>`;
  }).join('');
}

function caricaSondaggiAreaPersonale() {
  const container = document.getElementById('sondaggiSocioContainer');
  if (!container) return;
  if (!window.sondaggiData.length) {
    container.innerHTML = '<p class="text-xs text-slate-400">Nessun sondaggio attivo al momento.</p>';
    return;
  }
  container.innerHTML = window.sondaggiData.map(s => {
    const haVotato = window.votiUtenteMap[s.id] !== undefined;
    const scelta = window.votiUtenteMap[s.id];
    const opzHtml = s.opzioni.map((opz, idx) => {
      const sel = haVotato && scelta === idx;
      return `<button type="button" onclick="votaSondaggioSocio('${escapeHtml(s.id)}', ${idx})" class="w-full text-left p-2.5 border rounded mb-2 text-xs font-bold flex justify-between ${sel ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-800 border-amber-200 hover:bg-amber-50'}"><span>${escapeHtml(opz.testo)}</span><span>${sel ? '✓ Votato' : 'Vota'}</span></button>`;
    }).join('');
    return `<div class="bg-amber-50/40 p-4 border border-amber-200/80 rounded"><h4 class="font-black text-slate-900 text-xs md:text-sm mb-2">${escapeHtml(s.titolo)}</h4>${opzHtml}</div>`;
  }).join('');
}

window.votaSondaggioSocio = function(idSondaggio, opzioneIdx) {
  if (votoInCorso) return;
  const raw = localStorage.getItem('giocalta_socio_corrente');
  if (!raw) { alert('Accedi all\'Area Soci per votare.'); return; }
  if (window.votiUtenteMap[idSondaggio] !== undefined) { alert('Hai già votato questo sondaggio.'); return; }

  const socio = JSON.parse(raw);
  const sond = window.sondaggiData.find(x => x.id === idSondaggio);
  const idOpz = sond?.opzioni?.[opzioneIdx]?.id || ('OPZ-' + (opzioneIdx + 1));

  votoInCorso = true;
  chiamaAppsScript({ action: 'votaSondaggio', idSondaggio, idOpzione: idOpz, opzioneIdx, emailSocio: socio.email })
    .then(res => {
      votoInCorso = false;
      if (res && (res.status === 'success' || res.status === 'già_votato')) {
        window.votiUtenteMap[idSondaggio] = opzioneIdx;
        localStorage.setItem('giocalta_voti_sondaggi', JSON.stringify(window.votiUtenteMap));
        caricaSondaggi();
      }
    })
    .catch(() => { votoInCorso = false; });
};

function generaCaptcha() {
  const n1 = Math.floor(Math.random() * 9) + 1;
  const n2 = Math.floor(Math.random() * 9) + 1;
  captchaRisultatoCorretto = n1 + n2;
  const d = document.getElementById('captchaDomanda');
  if (d) d.textContent = `${n1} + ${n2}`;
  const inp = document.getElementById('regCaptchaRisposta');
  if (inp) inp.value = '';
}

window.mostraTabAuth = function(tab) {
  ['boxFormLogin', 'boxFormRegistrazione', 'boxFormRecupero'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
  const btnLogin = document.getElementById('tabLoginBtn');
  const btnReg = document.getElementById('tabRegBtn');
  if (btnLogin) btnLogin.className = "flex-1 py-3 text-xs md:text-sm font-bold text-slate-500 bg-slate-50";
  if (btnReg) btnReg.className = "flex-1 py-3 text-xs md:text-sm font-bold text-slate-500 bg-slate-50";

  if (tab === 'login') {
    document.getElementById('boxFormLogin')?.classList.remove('hidden');
    if (btnLogin) btnLogin.className = "flex-1 py-3 text-xs md:text-sm font-black text-orange-600 border-b-2 border-orange-600 bg-white";
  } else if (tab === 'registrazione') {
    document.getElementById('boxFormRegistrazione')?.classList.remove('hidden');
    if (btnReg) btnReg.className = "flex-1 py-3 text-xs md:text-sm font-black text-orange-600 border-b-2 border-orange-600 bg-white";
    generaCaptcha();
  } else if (tab === 'recupero') {
    document.getElementById('boxFormRecupero')?.classList.remove('hidden');
  }
};

function aggiornaBoxStatoIscrizione_() {
  const area = document.getElementById('boxAreaPersonale');
  const nol = document.getElementById('mieiNoleggiContainer');
  if (!area || !nol) return;

  let box = document.getElementById('boxDomandaLibroSoci');
  if (!box) {
    box = document.createElement('div');
    box.id = 'boxDomandaLibroSoci';
    nol.parentElement.parentNode.insertBefore(box, nol.parentElement);
  }

  const socio = JSON.parse(localStorage.getItem('giocalta_socio_corrente') || '{}');
  const st = String(socio.stato || '').trim().toLowerCase();
  const isReg = ['registrato', 'socio', 'tesserato'].includes(st);

  if (isReg) {
    box.className = 'bg-emerald-50 p-4 border border-emerald-300 rounded';
    box.innerHTML = '<p class="text-xs md:text-sm font-black text-emerald-700">✅ Risulti registrato come socio GIOCALTA</p>';
  } else {
    box.className = 'bg-amber-50 p-4 border border-orange-200 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3';
    box.innerHTML = `
      <div>
        <h3 class="text-xs font-extrabold text-slate-900">Domanda di Adesione Socio GIOCALTA</h3>
        <p class="text-xs text-slate-600">Account attivo: puoi votare i sondaggi e completare la domanda di iscrizione.</p>
      </div>
      <button type="button" onclick="inviaDomandaSocioEmailRapida()" class="bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs px-4 py-2 rounded shrink-0">Compila / Invia Domanda</button>
    `;
  }
}

window.inviaDomandaSocioEmailRapida = function() {
  const socio = JSON.parse(localStorage.getItem('giocalta_socio_corrente') || '{}');
  const oggetto = encodeURIComponent('DOMANDA DI AMMISSIONE SOCIO GIOCALTA - ' + (socio.nome || 'Socio'));
  const corpo = encodeURIComponent(`Richiesta di ammissione a socio GIOCALTA\nNome: ${socio.nome || ''}\nEmail: ${socio.email || ''}\nDichiaro di accettare Statuto, Regolamento e Informativa Privacy.`);
  window.location.href = `mailto:${EMAIL_ASSOCIAZIONE_GIOCALTA}?subject=${oggetto}&body=${corpo}`;
};

window.verificaStatoSessioneSocio = function() {
  const raw = localStorage.getItem('giocalta_socio_corrente');
  const boxAuth = document.getElementById('boxAuthContenitore');
  const boxArea = document.getElementById('boxAreaPersonale');
  const navText = document.getElementById('navAreaSociText');

  if (raw) {
    const socio = JSON.parse(raw);
    boxAuth?.classList.add('hidden');
    boxArea?.classList.remove('hidden');
    document.getElementById('socioNomeLabel').textContent = socio.nome || 'Socio';
    document.getElementById('profiloEmail').textContent = socio.email || '';
    if (navText) navText.textContent = 'Area Personale';
    aggiornaBoxStatoIscrizione_();
    renderPreferitiAreaPersonale();
    caricaNoleggiSocio();
    caricaSondaggiAreaPersonale();
  } else {
    boxAuth?.classList.remove('hidden');
    boxArea?.classList.add('hidden');
    if (navText) navText.textContent = 'Area Soci';
    window.mostraTabAuth('login');
  }
};

window.gestisciLogin = function(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value.trim();
  const msg = document.getElementById('loginMessaggio');
  msg.textContent = 'Verifica credenziali...';
  msg.className = 'text-center text-xs font-bold p-3 bg-blue-50 text-blue-700 border border-blue-200';
  msg.classList.remove('hidden');

  fetch(APPS_SCRIPT_URL + '?action=getSoci')
    .then(r => r.json())
    .then(data => {
      let trovato = null;
      if (Array.isArray(data) && data.length > 1) {
        for (let i = 1; i < data.length; i++) {
          const rowEmail = String(data[i][2] || '').trim();
          const rowPass = String(data[i][4] || '').trim();
          if (rowEmail.toLowerCase() === email.toLowerCase() && rowPass === pass) {
            trovato = { id: data[i][0], nome: data[i][1], email: rowEmail, password: rowPass, stato: String(data[i][6] || '').trim() };
            break;
          }
        }
      }
      if (!trovato) {
        msg.textContent = 'Email o password errati.';
        msg.className = 'text-center text-xs font-bold p-3 bg-red-50 text-red-700 border border-red-200';
        return;
      }
      const stLower = trovato.stato.toLowerCase();
      if (!['attivo', 'registrato', 'socio', 'tesserato'].includes(stLower)) {
        msg.textContent = 'Account in attesa di attivazione da parte dello staff.';
        msg.className = 'text-center text-xs font-bold p-3 bg-amber-50 text-amber-800 border border-amber-300';
        return;
      }
      localStorage.setItem('giocalta_socio_corrente', JSON.stringify(trovato));
      msg.textContent = 'Accesso effettuato!';
      msg.className = 'text-center text-xs font-bold p-3 bg-emerald-50 text-emerald-700 border border-emerald-200';
      setTimeout(window.verificaStatoSessioneSocio, 500);
    })
    .catch(() => {
      msg.textContent = 'Errore di connessione.';
      msg.className = 'text-center text-xs font-bold p-3 bg-red-50 text-red-700 border border-red-200';
    });
};

window.eseguiLogout = function() {
  localStorage.removeItem('giocalta_socio_corrente');
  window.verificaStatoSessioneSocio();
  window.cambiaSezione('home');
};

window.gestisciInvioReg = function(e) {
  e.preventDefault();
  const msg = document.getElementById('regMessaggio');
  const risp = parseInt(document.getElementById('regCaptchaRisposta').value, 10);
  if (risp !== captchaRisultatoCorretto) {
    msg.textContent = 'Verifica errata, riprova.';
    msg.className = 'text-center text-xs font-bold p-3 bg-red-50 text-red-700 border border-red-200';
    msg.classList.remove('hidden');
    generaCaptcha();
    return;
  }
  chiamaAppsScript({
    action: 'registratiSocio',
    nome: document.getElementById('regNome').value.trim(),
    email: document.getElementById('regEmail').value.trim(),
    telefono: document.getElementById('regTelefono').value.trim(),
    password: document.getElementById('regPassword').value.trim()
  }).then(res => {
    if (res && res.status === 'success') {
      msg.textContent = 'Richiesta inviata! Verrà verificata dallo staff.';
      msg.className = 'text-center text-xs font-bold p-3 bg-emerald-50 text-emerald-800 border border-emerald-200';
      document.getElementById('formRegistrazione').reset();
      generaCaptcha();
    } else {
      msg.textContent = res?.message || 'Errore durante la registrazione.';
      msg.className = 'text-center text-xs font-bold p-3 bg-red-50 text-red-700 border border-red-200';
    }
    msg.classList.remove('hidden');
  });
};

window.gestisciInvioRec = function(e) {
  e.preventDefault();
  const email = document.getElementById('recEmail').value.trim().toLowerCase();
  const msg = document.getElementById('recMessaggio');
  fetch(APPS_SCRIPT_URL + '?action=getSoci')
    .then(r => r.json())
    .then(rows => {
      const trovato = Array.isArray(rows) && rows.slice(1).some(r => String(r[2] || '').trim().toLowerCase() === email);
      msg.textContent = trovato ? 'Account trovato: accedi e aggiorna la password dalla tua Area Personale.' : 'Nessun account trovato con questa email.';
      msg.className = 'text-center text-xs font-bold p-3 bg-amber-50 text-amber-800 border border-amber-200';
      msg.classList.remove('hidden');
    });
};

window.togglePasswordInChiaro = function() {
  const span = document.getElementById('profiloPassword');
  const btn = document.getElementById('btnMostraPass');
  const socio = JSON.parse(localStorage.getItem('giocalta_socio_corrente') || '{}');
  if (span.innerText === '••••••••') { span.innerText = socio.password || ''; btn.innerText = 'Nascondi'; }
  else { span.innerText = '••••••••'; btn.innerText = 'Mostra'; }
};

window.cambiaPasswordSocio = function() {
  const pass = document.getElementById('nuovaPasswordInput').value.trim();
  const msg = document.getElementById('cambioPassMessaggio');
  const socio = JSON.parse(localStorage.getItem('giocalta_socio_corrente') || '{}');
  if (!pass || pass.length < 4) return;
  chiamaAppsScript({ action: 'cambiaPassword', email: socio.email, nuovaPassword: pass }).then(res => {
    if (res && res.status === 'success') {
      socio.password = pass;
      localStorage.setItem('giocalta_socio_corrente', JSON.stringify(socio));
      msg.textContent = 'Password aggiornata!';
      msg.className = 'text-xs font-bold p-2 text-center bg-emerald-50 text-emerald-700 border border-emerald-200';
      msg.classList.remove('hidden');
    }
  });
};

function caricaNoleggiSocio() {
  const raw = localStorage.getItem('giocalta_socio_corrente');
  if (!raw) return;
  const socio = JSON.parse(raw);
  fetch(APPS_SCRIPT_URL + '?action=getNoleggi')
    .then(r => r.json())
    .then(data => {
      const cont = document.getElementById('mieiNoleggiContainer');
      if (!cont) return;
      const attivi = [];
      if (Array.isArray(data) && data.length > 1) {
        for (let i = 1; i < data.length; i++) {
          const sCol = String(data[i][0] || '').trim().toLowerCase();
          const stCol = String(data[i][3] || 'In corso').trim();
          if ((sCol === socio.email.toLowerCase() || sCol === String(socio.id || '').toLowerCase()) && stCol.toLowerCase() !== 'restituito') {
            attivi.push({ gioco: data[i][1], data: formattaDataItaliana(data[i][2]), stato: stCol });
          }
        }
      }
      cont.innerHTML = attivi.length
        ? attivi.map(n => `<div class="bg-white p-3 border border-amber-200 flex justify-between mb-2"><strong>🎲 ${escapeHtml(n.gioco)}</strong><span>${escapeHtml(n.data)} • ${escapeHtml(n.stato)}</span></div>`).join('')
        : '<p class="text-xs text-slate-600">Nessun prestito attivo in questo momento.</p>';
    });
}
