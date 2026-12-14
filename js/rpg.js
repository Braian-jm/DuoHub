(() => {
  'use strict';

  const rpgPhaseBadge = document.getElementById('rpgPhaseBadge');
  const btnRpgReset = document.getElementById('btnRpgReset');
  const rpgPresenceInfo = document.getElementById('rpgPresenceInfo');
  const btnRpgStartSession = document.getElementById('btnRpgStartSession');

  const stageLobby = document.getElementById('rpgStageLobby');
  const stageSetup = document.getElementById('rpgStageSetup');
  const stagePlay = document.getElementById('rpgStagePlay');

  // Setup elements
  const rpgMyD6Value = document.getElementById('rpgMyD6Value');
  const rpgMyCardQuota = document.getElementById('rpgMyCardQuota');
  const rpgFriendD6Label = document.getElementById('rpgFriendD6Label');
  const rpgFriendD6Value = document.getElementById('rpgFriendD6Value');
  const rpgFriendReadyStatus = document.getElementById('rpgFriendReadyStatus');
  const rpgCharName = document.getElementById('rpgCharName');
  const rpgCharHp = document.getElementById('rpgCharHp');
  const rpgCardsBuilderGrid = document.getElementById('rpgCardsBuilderGrid');
  const btnRpgConfirmReady = document.getElementById('btnRpgConfirmReady');

  // Play elements
  const playMyCharName = document.getElementById('playMyCharName');
  const playMyCardsCount = document.getElementById('playMyCardsCount');
  const playMyHp = document.getElementById('playMyHp');
  const btnHpMinus = document.getElementById('btnHpMinus');
  const btnHpPlus = document.getElementById('btnHpPlus');

  const playFriendTag = document.getElementById('playFriendTag');
  const playFriendCharName = document.getElementById('playFriendCharName');
  const playFriendCardsCount = document.getElementById('playFriendCardsCount');
  const playFriendHp = document.getElementById('playFriendHp');

  const btnRollD20 = document.getElementById('btnRollD20');
  const lastD20Display = document.getElementById('lastD20Display');
  const rpgMyHandGrid = document.getElementById('rpgMyHandGrid');
  const rpgSpotlight = document.getElementById('rpgSpotlight');
  const rpgEventFeed = document.getElementById('rpgEventFeed');
  const rpgChatForm = document.getElementById('rpgChatForm');
  const rpgActionInput = document.getElementById('rpgActionInput');

  const rpg = {
    phase: 'lobby', // 'lobby' | 'setup' | 'play'
    myInTab: false,
    friendInTab: false,
    myD6: 0,
    friendD6: 0,
    myReady: false,
    friendReady: false,
    myChar: {
      name: '',
      hp: 20,
      cards: [] // { id, title, desc, photo, used }
    },
    friendChar: {
      name: 'Aventureiro',
      hp: 20,
      totalCards: 0,
      remainingCards: 0
    },
    events: []
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function setPhase(phase) {
    rpg.phase = phase;
    stageLobby.classList.toggle('hidden', phase !== 'lobby');
    stageSetup.classList.toggle('hidden', phase !== 'setup');
    stagePlay.classList.toggle('hidden', phase !== 'play');

    if (phase === 'lobby') rpgPhaseBadge.textContent = 'Aguardando os Dois Entrarem';
    else if (phase === 'setup') rpgPhaseBadge.textContent = 'Criação de Personagem & Cartas';
    else if (phase === 'play') rpgPhaseBadge.textContent = 'Partida em Andamento';
  }

  function updateLobbyPresenceUI() {
    const st = DuoNet.getStatus();
    if (!st.connected) {
      rpgPresenceInfo.innerHTML = `
        <span class="presence-pill warn">Modo Offline / Teste Solo</span>
        <p class="muted-hint">Conecte-se com seu amigo no topo para que o D6 role automaticamente quando os dois entrarem aqui!</p>
      `;
      return;
    }
    rpgPresenceInfo.innerHTML = `
      <div class="presence-list">
        <span class="presence-pill ok">✓ Você (${escapeHtml(st.myNickname)}) está na sala</span>
        <span class="presence-pill ${rpg.friendInTab ? 'ok' : 'warn'}">
          ${rpg.friendInTab ? `✓ ${escapeHtml(st.friendNickname)} entrou na aba RPG!` : `⏳ Aguardando ${escapeHtml(st.friendNickname)} abrir a aba RPG...`}
        </span>
      </div>
    `;
  }

  // Verifica se ambos acabaram de entrar na aba RPG para rolar 1d6 automaticamente!
  function checkAutoStartOnBothPresent() {
    const st = DuoNet.getStatus();
    if (st.connected && rpg.phase === 'lobby' && rpg.myInTab && rpg.friendInTab) {
      // Apenas o Host dispara a semente do D6 para não duplicar
      if (st.isHost) {
        triggerD6RollForBoth();
      }
    }
  }

  function roll1d6() {
    return Math.floor(Math.random() * 6) + 1;
  }

  function triggerD6RollForBoth() {
    const st = DuoNet.getStatus();
    const d6A = roll1d6();
    const d6B = roll1d6();

    if (st.connected) {
      DuoNet.send('rpg', {
        type: 'start-d6',
        senderD6: d6A,
        receiverD6: d6B
      });
    }
    beginSetupWithRolls(d6A, st.connected ? d6B : 0);
  }

  function beginSetupWithRolls(myRoll, friendRoll) {
    rpg.myD6 = myRoll;
    rpg.friendD6 = friendRoll;
    rpg.myReady = false;
    rpg.friendReady = false;
    rpg.events = [];
    rpgEventFeed.innerHTML = '';
    rpgSpotlight.classList.add('hidden');

    // Cria os slots de cartas conforme o D6!
    rpg.myChar.cards = Array.from({ length: myRoll }, (_, idx) => ({
      id: `card_${idx + 1}_${Date.now()}`,
      title: '',
      desc: '',
      photo: '',
      used: false
    }));

    setPhase('setup');
    btnRpgConfirmReady.disabled = false;
    btnRpgConfirmReady.textContent = 'Confirmar Personagem e Cartas — Estou Pronto!';

    // Pequena animação de rolagem do D6
    const st = DuoNet.getStatus();
    rpgFriendD6Label.textContent = st.connected ? `D6 de ${st.friendNickname}:` : 'Modo Solo:';

    let ticks = 0;
    const anim = setInterval(() => {
      ticks += 1;
      rpgMyD6Value.textContent = String(roll1d6());
      rpgFriendD6Value.textContent = friendRoll ? String(roll1d6()) : '—';
      if (ticks >= 10) {
        clearInterval(anim);
        rpgMyD6Value.textContent = String(myRoll);
        rpgMyCardQuota.textContent = `Você recebeu ${myRoll} ${myRoll === 1 ? 'carta' : 'cartas'}!`;
        rpgFriendD6Value.textContent = friendRoll ? String(friendRoll) : '—';
        rpgFriendReadyStatus.textContent = friendRoll
          ? `Recebeu ${friendRoll} ${friendRoll === 1 ? 'carta' : 'cartas'} • Criando...`
          : 'Jogando sem parceiro conectado';
      }
    }, 55);

    renderCardsBuilder();
    DuoNet.showToast(`🎲 Seu D6 deu ${myRoll}! Crie seu personagem e suas ${myRoll} cartas.`);
  }

  function renderCardsBuilder() {
    rpgCardsBuilderGrid.innerHTML = rpg.myChar.cards
      .map(
        (c, idx) => `
        <div class="rpg-card-editor" data-idx="${idx}">
          <div class="card-editor-top">
            <span class="card-num-badge">Carta #${idx + 1}</span>
            <label class="btn btn-secondary btn-sm file-btn">
              📷 Foto
              <input type="file" accept="image/*" class="card-photo-input" data-idx="${idx}" hidden />
            </label>
          </div>

          <div class="card-editor-preview ${c.photo ? '' : 'empty'}" id="cardPrev_${idx}">
            ${
              c.photo
                ? `<img src="${escapeHtml(c.photo)}" alt="Foto da carta" />
                   <button type="button" class="remove-photo-btn" data-idx="${idx}" title="Remover foto">✕</button>`
                : `<span>Sem foto (opcional)</span>`
            }
          </div>

          <input
            type="text"
            class="input-dark card-title-input"
            data-idx="${idx}"
            maxlength="45"
            placeholder="Nome da carta (ex: Espada Solar)"
            value="${escapeHtml(c.title)}"
          />
          <textarea
            rows="3"
            class="input-dark card-desc-input"
            data-idx="${idx}"
            maxlength="280"
            placeholder="Escreva o que tem nesta carta / efeito / história..."
          >${escapeHtml(c.desc)}</textarea>
        </div>
      `
      )
      .join('');

    // Listeners dos inputs das cartas
    rpgCardsBuilderGrid.querySelectorAll('.card-title-input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.idx);
        if (rpg.myChar.cards[i]) rpg.myChar.cards[i].title = inp.value;
      });
    });

    rpgCardsBuilderGrid.querySelectorAll('.card-desc-input').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.dataset.idx);
        if (rpg.myChar.cards[i]) rpg.myChar.cards[i].desc = inp.value;
      });
    });

    rpgCardsBuilderGrid.querySelectorAll('.card-photo-input').forEach((inp) => {
      inp.addEventListener('change', async () => {
        const i = Number(inp.dataset.idx);
        const file = inp.files && inp.files[0];
        if (!file || !rpg.myChar.cards[i]) return;
        try {
          const dataUrl = await DuoNet.resizeImageFile(file, 340, 0.78);
          rpg.myChar.cards[i].photo = dataUrl;
          renderCardsBuilder();
        } catch {
          DuoNet.showToast('Erro ao carregar foto da carta.');
        }
      });
    });

    rpgCardsBuilderGrid.querySelectorAll('.remove-photo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.idx);
        if (rpg.myChar.cards[i]) {
          rpg.myChar.cards[i].photo = '';
          renderCardsBuilder();
        }
      });
    });
  }

  btnRpgConfirmReady.addEventListener('click', () => {
    const charName = rpgCharName.value.trim();
    if (!charName) {
      DuoNet.showToast('Escreva o nome do seu personagem antes de confirmar!');
      rpgCharName.focus();
      return;
    }

    // Preenche título padrão caso alguma carta tenha texto mas sem título
    rpg.myChar.cards.forEach((c, idx) => {
      c.title = c.title.trim() || `Carta #${idx + 1}`;
      c.desc = c.desc.trim() || 'Carta misteriosa';
    });

    rpg.myChar.name = charName;
    rpg.myChar.hp = Math.max(1, Number(rpgCharHp.value) || 20);
    rpg.myReady = true;

    btnRpgConfirmReady.disabled = true;
    btnRpgConfirmReady.textContent = '✓ Pronto! Aguardando seu amigo terminar...';

    const st = DuoNet.getStatus();
    if (st.connected) {
      DuoNet.send('rpg', {
        type: 'player-ready',
        charName: rpg.myChar.name,
        hp: rpg.myChar.hp,
        totalCards: rpg.myChar.cards.length
      });

      if (rpg.friendReady) {
        enterPlayStage();
      }
    } else {
      // Modo solo
      rpg.friendChar = { name: 'Mesa Solo', hp: 20, totalCards: 0, remainingCards: 0 };
      enterPlayStage();
    }
  });

  function enterPlayStage() {
    setPhase('play');
    updatePlayHud();
    renderMyHand();
    pushEvent({
      kind: 'system',
      text: `⚔️ A partida começou! ${rpg.myChar.name} e ${rpg.friendChar.name} entraram na aventura.`
    });
  }

  function updatePlayHud() {
    const st = DuoNet.getStatus();
    const myRem = rpg.myChar.cards.filter((c) => !c.used).length;
    playMyCharName.textContent = rpg.myChar.name || 'Herói';
    playMyHp.textContent = String(rpg.myChar.hp);
    playMyCardsCount.textContent = `${myRem}/${rpg.myChar.cards.length} cartas disponíveis`;

    playFriendTag.textContent = st.connected ? `Personagem de ${st.friendNickname}` : 'Parceiro';
    playFriendCharName.textContent = rpg.friendChar.name || 'Aguardando...';
    playFriendHp.textContent = String(rpg.friendChar.hp);
    playFriendCardsCount.textContent = `${rpg.friendChar.remainingCards}/${rpg.friendChar.totalCards} cartas disponíveis`;
  }

  function renderMyHand() {
    rpgMyHandGrid.innerHTML = rpg.myChar.cards
      .map(
        (c, idx) => `
        <div class="rpg-play-card ${c.used ? 'is-used' : ''}">
          ${
            c.photo
              ? `<div class="rpg-play-card-img"><img src="${escapeHtml(c.photo)}" alt="${escapeHtml(c.title)}" /></div>`
              : `<div class="rpg-play-card-img fallback-pattern"><span>✦</span></div>`
          }
          <div class="rpg-play-card-body">
            <div class="rpg-play-card-head">
              <strong>${escapeHtml(c.title)}</strong>
              ${c.used ? `<span class="used-tag">Usada</span>` : ''}
            </div>
            <p>${escapeHtml(c.desc)}</p>
            <div class="rpg-play-card-actions">
              ${
                !c.used
                  ? `<button class="btn btn-friend btn-sm full-width btn-use-card" data-idx="${idx}">🃏 Usar Carta na Mesa</button>`
                  : `<button class="btn btn-ghost btn-sm full-width btn-restore-card" data-idx="${idx}">↺ Recuperar Carta</button>`
              }
            </div>
          </div>
        </div>
      `
      )
      .join('');

    rpgMyHandGrid.querySelectorAll('.btn-use-card').forEach((btn) => {
      btn.addEventListener('click', () => useCard(Number(btn.dataset.idx)));
    });

    rpgMyHandGrid.querySelectorAll('.btn-restore-card').forEach((btn) => {
      btn.addEventListener('click', () => restoreCard(Number(btn.dataset.idx)));
    });
  }

  function useCard(idx) {
    const card = rpg.myChar.cards[idx];
    if (!card || card.used) return;
    card.used = true;

    const myRem = rpg.myChar.cards.filter((c) => !c.used).length;
    updatePlayHud();
    renderMyHand();

    const ev = {
      kind: 'card',
      actor: rpg.myChar.name,
      playerNick: DuoNet.getStatus().myNickname,
      card: { title: card.title, desc: card.desc, photo: card.photo },
      remainingCards: myRem
    };

    showSpotlightCard(ev);
    pushEvent(ev);
    DuoNet.send('rpg', { type: 'play-card', event: ev });
  }

  function restoreCard(idx) {
    const card = rpg.myChar.cards[idx];
    if (!card) return;
    card.used = false;
    const myRem = rpg.myChar.cards.filter((c) => !c.used).length;
    updatePlayHud();
    renderMyHand();
    DuoNet.send('rpg', {
      type: 'restore-card',
      actor: rpg.myChar.name,
      cardTitle: card.title,
      remainingCards: myRem
    });
    pushEvent({ kind: 'system', text: `↺ ${rpg.myChar.name} recuperou a carta "${card.title}".` });
  }

  function showSpotlightCard(ev) {
    rpgSpotlight.classList.remove('hidden');
    rpgSpotlight.innerHTML = `
      <div class="spotlight-inner">
        ${ev.card.photo ? `<img src="${escapeHtml(ev.card.photo)}" class="spotlight-img" alt="Carta" />` : ''}
        <div class="spotlight-content">
          <span class="spotlight-eyebrow">🃏 ${escapeHtml(ev.actor)} usou uma carta!</span>
          <h4>${escapeHtml(ev.card.title)}</h4>
          <p>${escapeHtml(ev.card.desc)}</p>
        </div>
      </div>
    `;
  }

  function showSpotlightD20(actor, value) {
    const isCrit = value === 20;
    const isFail = value === 1;
    rpgSpotlight.classList.remove('hidden');
    rpgSpotlight.innerHTML = `
      <div class="spotlight-inner d20-spot ${isCrit ? 'crit-20' : ''} ${isFail ? 'crit-1' : ''}">
        <div class="spot-d20-badge">${value}</div>
        <div class="spotlight-content">
          <span class="spotlight-eyebrow">🎲 Rolagem de D20</span>
          <h4>${escapeHtml(actor)} tirou ${value}! ${isCrit ? '🔥 SUCESSO CRÍTICO!' : isFail ? '💀 FALHA CRÍTICA!' : ''}</h4>
        </div>
      </div>
    `;
  }

  function pushEvent(ev) {
    const item = document.createElement('div');
    const time = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    if (ev.kind === 'card') {
      item.className = 'feed-item feed-card';
      item.innerHTML = `
        <div class="feed-head">
          <strong>🃏 ${escapeHtml(ev.actor)} usou <em>${escapeHtml(ev.card.title)}</em></strong>
          <span class="feed-time">${time}</span>
        </div>
        <p>${escapeHtml(ev.card.desc)}</p>
        ${ev.card.photo ? `<img src="${escapeHtml(ev.card.photo)}" class="feed-card-thumb" alt="Carta" />` : ''}
      `;
    } else if (ev.kind === 'd20') {
      const cls = ev.value === 20 ? 'crit-win' : ev.value === 1 ? 'crit-fail' : '';
      item.className = `feed-item feed-d20 ${cls}`;
      item.innerHTML = `
        <div class="feed-head">
          <strong>🎲 ${escapeHtml(ev.actor)} rolou D20 → <span class="d20-inline-val">${ev.value}</span>
          ${ev.value === 20 ? ' (CRÍTICO!)' : ev.value === 1 ? ' (FALHA CRÍTICA!)' : ''}</strong>
          <span class="feed-time">${time}</span>
        </div>
      `;
    } else if (ev.kind === 'chat') {
      item.className = 'feed-item feed-chat';
      item.innerHTML = `
        <div class="feed-head">
          <strong>💬 ${escapeHtml(ev.actor)}</strong>
          <span class="feed-time">${time}</span>
        </div>
        <p>${escapeHtml(ev.text)}</p>
      `;
    } else {
      item.className = 'feed-item feed-sys';
      item.innerHTML = `<span>${escapeHtml(ev.text)}</span>`;
    }

    rpgEventFeed.prepend(item);
  }

  // Rolagem de D20 a qualquer momento
  let rollingD20 = false;
  btnRollD20.addEventListener('click', () => {
    if (rollingD20) return;
    rollingD20 = true;
    const finalVal = Math.floor(Math.random() * 20) + 1;
    const poly = btnRollD20.querySelector('.d20-poly');

    let step = 0;
    const timer = setInterval(() => {
      step += 1;
      poly.textContent = String(Math.floor(Math.random() * 20) + 1);
      if (step >= 9) {
        clearInterval(timer);
        rollingD20 = false;
        poly.textContent = String(finalVal);
        const actor = rpg.myChar.name || DuoNet.getStatus().myNickname;
        lastD20Display.textContent = `Último D20 (${actor}): ${finalVal}`;
        showSpotlightD20(actor, finalVal);
        const ev = { kind: 'd20', actor, value: finalVal };
        pushEvent(ev);
        DuoNet.send('rpg', { type: 'roll-d20', event: ev });
      }
    }, 45);
  });

  // HP +/-
  function changeMyHp(delta) {
    rpg.myChar.hp = Math.max(0, rpg.myChar.hp + delta);
    updatePlayHud();
    DuoNet.send('rpg', { type: 'hp-update', hp: rpg.myChar.hp });
  }
  btnHpMinus.addEventListener('click', () => changeMyHp(-1));
  btnHpPlus.addEventListener('click', () => changeMyHp(1));

  // Chat / Ação narrativa
  rpgChatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = rpgActionInput.value.trim();
    if (!txt) return;
    rpgActionInput.value = '';
    const actor = rpg.myChar.name || DuoNet.getStatus().myNickname;
    const ev = { kind: 'chat', actor, text: txt };
    pushEvent(ev);
    DuoNet.send('rpg', { type: 'chat', event: ev });
  });

  // Botões Iniciar / Resetar Sessão
  btnRpgStartSession.addEventListener('click', triggerD6RollForBoth);
  btnRpgReset.addEventListener('click', triggerD6RollForBoth);

  // ==================== EVENTOS DE REDE & PRESENÇA NA ABA ====================
  window.addEventListener('duohub:tabchange', (e) => {
    const nowIn = e.detail.tab === 'rpg';
    if (rpg.myInTab !== nowIn) {
      rpg.myInTab = nowIn;
      DuoNet.send('rpg', { type: 'presence', inTab: rpg.myInTab });
      updateLobbyPresenceUI();
      checkAutoStartOnBothPresent();
    }
  });

  DuoNet.on('peer-ready', () => {
    updateLobbyPresenceUI();
    DuoNet.send('rpg', { type: 'presence', inTab: rpg.myInTab });
  });

  DuoNet.on('peer-left', () => {
    rpg.friendInTab = false;
    updateLobbyPresenceUI();
  });

  DuoNet.on('status', updateLobbyPresenceUI);

  DuoNet.on('rpg', (msg) => {
    if (!msg) return;
    const st = DuoNet.getStatus();

    if (msg.type === 'presence') {
      rpg.friendInTab = Boolean(msg.inTab);
      updateLobbyPresenceUI();
      checkAutoStartOnBothPresent();
    } else if (msg.type === 'start-d6') {
      beginSetupWithRolls(msg.receiverD6, msg.senderD6);
    } else if (msg.type === 'player-ready') {
      rpg.friendReady = true;
      rpg.friendChar = {
        name: msg.charName || st.friendNickname,
        hp: msg.hp || 20,
        totalCards: msg.totalCards || rpg.friendD6,
        remainingCards: msg.totalCards || rpg.friendD6
      };
      rpgFriendReadyStatus.textContent = `✓ ${rpg.friendChar.name} está pronto!`;
      DuoNet.showToast(`${rpg.friendChar.name} terminou suas cartas e está pronto!`);

      if (rpg.myReady && rpg.phase === 'setup') {
        enterPlayStage();
      }
    } else if (msg.type === 'play-card' && msg.event) {
      rpg.friendChar.remainingCards = msg.event.remainingCards;
      updatePlayHud();
      showSpotlightCard(msg.event);
      pushEvent(msg.event);
      DuoNet.showToast(`🃏 ${msg.event.actor} usou a carta "${msg.event.card.title}"!`);
    } else if (msg.type === 'restore-card') {
      rpg.friendChar.remainingCards = msg.remainingCards;
      updatePlayHud();
      pushEvent({ kind: 'system', text: `↺ ${msg.actor} recuperou a carta "${msg.cardTitle}".` });
    } else if (msg.type === 'roll-d20' && msg.event) {
      lastD20Display.textContent = `Último D20 (${msg.event.actor}): ${msg.event.value}`;
      showSpotlightD20(msg.event.actor, msg.event.value);
      pushEvent(msg.event);
    } else if (msg.type === 'hp-update') {
      rpg.friendChar.hp = msg.hp;
      updatePlayHud();
    } else if (msg.type === 'chat' && msg.event) {
      pushEvent(msg.event);
    }
  });

  updateLobbyPresenceUI();
})();
