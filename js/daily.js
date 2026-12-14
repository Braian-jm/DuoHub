(() => {
  'use strict';

  // ==================== ELEMENTOS GERAIS DA CORRIDA ====================
  const modeBtns = document.querySelectorAll('.daily-game-btn');
  const dailyRoundLabel = document.getElementById('dailyRoundLabel');
  const dailyTimerDisplay = document.getElementById('dailyTimerDisplay');
  const btnStartDailyRace = document.getElementById('btnStartDailyRace');
  const btnStartRandomRace = document.getElementById('btnStartRandomRace');
  const racerMeName = document.getElementById('racerMeName');
  const racerMeStatus = document.getElementById('racerMeStatus');
  const racerFriendName = document.getElementById('racerFriendName');
  const racerFriendStatus = document.getElementById('racerFriendStatus');
  const dailyWinnerBanner = document.getElementById('dailyWinnerBanner');
  const countdownOverlay = document.getElementById('dailyCountdownOverlay');
  const countdownNumber = document.getElementById('countdownNumber');

  const dailyTermoArea = document.getElementById('dailyTermoArea');
  const dailyContextoArea = document.getElementById('dailyContextoArea');

  // Termo DOM
  const termoBoard = document.getElementById('termoBoard');
  const termoKeyboard = document.getElementById('termoKeyboard');
  const termoRivalMiniBoard = document.getElementById('termoRivalMiniBoard');

  // Contexto DOM
  const contextoForm = document.getElementById('contextoForm');
  const contextoInput = document.getElementById('contextoInput');
  const btnContextoGuess = document.getElementById('btnContextoGuess');
  const btnContextoHint = document.getElementById('btnContextoHint');
  const contextoAttemptsLabel = document.getElementById('contextoAttemptsLabel');
  const contextoBestLabel = document.getElementById('contextoBestLabel');
  const contextoLastGuess = document.getElementById('contextoLastGuess');
  const contextoHistoryList = document.getElementById('contextoHistoryList');
  const ctxRivalTries = document.getElementById('ctxRivalTries');
  const ctxRivalBest = document.getElementById('ctxRivalBest');
  const ctxRivalBars = document.getElementById('ctxRivalBars');

  // ==================== UTILITÁRIOS DE TEXTO & SEED ====================
  function stripAccents(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z]/g, '');
  }

  function hashSeed(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h >>> 0);
  }

  function getTodaySeed() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `DAILY-${yyyy}-${mm}-${dd}`;
  }

  function formatMs(ms) {
    const totalTenths = Math.floor(ms / 100);
    const tenths = totalTenths % 10;
    const totalSec = Math.floor(totalTenths / 10);
    const sec = totalSec % 60;
    const min = Math.floor(totalSec / 60);
    return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
  }

  // ==================== BANCO DE PALAVRAS DO TERMO (5 LETRAS PT-BR) ====================
  const RAW_TERMO_SOLUTIONS = [
    'TERMO', 'JOGOS', 'SONHO', 'PEDRA', 'VENTO', 'FESTA', 'NOITE', 'PRAIA', 'CHUVA', 'LIVRO',
    'MUNDO', 'CARRO', 'FORÇA', 'IDEIA', 'HERÓI', 'MAGIA', 'TEMPO', 'TIGRE', 'FAROL', 'NUVEM',
    'PLANO', 'PORTA', 'VERDE', 'BRAVO', 'COROA', 'LANCE', 'FÚRIA', 'ÁGUIA', 'ÓTIMO', 'ÚNICO',
    'ÉPICO', 'FOGO', 'TROCA', 'PONTE', 'CHAVE', 'TRONO', 'NAVIO', 'RITMO', 'LUZES', 'CAMPO',
    'TORRE', 'SABER', 'PODER', 'VIVER', 'AMIGO', 'RISCO', 'SORTE', ' FOLHA', 'PEIXE', 'FLORA',
    'COFRE', 'LENTE', 'NORTE', 'SULCO', 'ATLAS', 'VAPOR', 'METAL', 'ROCHA', 'ARENA', 'BOLSA',
    'CARTA', 'DADOS', 'ELITE', 'FAIXA', 'GLOBO', 'HOTEL', 'ILHAS', 'Jovem', 'LIMÃO', 'MUSEU',
    'NOBRE', 'ONDAS', 'PISTA', 'QUASE', 'REINO', 'SELVA', 'TRILHA', 'ULTRA', 'VOZES', 'ZEBRA'
  ];

  // Garante matematicamente apenas palavras de exatas 5 letras!
  const TERMO_WORDS = RAW_TERMO_SOLUTIONS
    .map((w) => ({ display: w.trim().toUpperCase(), clean: stripAccents(w.trim()) }))
    .filter((item) => item.clean.length === 5);

  // ==================== BANCO SEMÂNTICO DO CONTEXTO (PT-BR) ====================
  const CONTEXTO_PUZZLES = [
    {
      secret: 'oceano',
      related: [
        'mar', 'agua', 'onda', 'praia', 'profundo', 'azul', 'peixe', 'baleia', 'tubarao', 'navio',
        'barco', 'ilha', 'areia', 'costa', 'mare', 'correnteza', 'mergulho', 'coral', 'algas', 'sal',
        'atlantico', 'pacifico', 'tempestade', 'marinheiro', 'ancora', 'farol', 'porto', 'golfinho', 'polvo', 'concha',
        'submarino', 'horizonte', 'litoral', 'espuma', 'vento', 'rio', 'lago', 'natureza', 'planeta', 'terra'
      ]
    },
    {
      secret: 'castelo',
      related: [
        'rei', 'rainha', 'torre', 'muralha', 'medieval', 'principe', 'princesa', 'trono', 'reino', 'fortaleza',
        'cavaleiro', 'espada', 'escudo', 'dragao', 'ponte', 'fosso', 'palacio', 'coroa', 'nobre', 'guarda',
        'armadura', 'pedra', 'historia', 'antigo', 'guerra', 'batalha', 'bandeira', 'salao', 'masmorra', 'fantasia',
        'lenda', 'magia', 'feudo', 'imperio', 'portao', 'arquitetura', 'monarca', 'corte', 'conde', 'duque'
      ]
    },
    {
      secret: 'fogueira',
      related: [
        'fogo', 'chama', 'calor', 'lenha', 'madeira', 'fumaca', 'acampamento', 'brasa', 'cinzas', 'queimar',
        'noite', 'floresta', 'quente', 'luz', 'faisca', 'barraca', 'inverno', 'frio', 'aquecer', 'carvao',
        'fosforo', 'isqueiro', 'incendio', 'tocha', 'vela', 'lampiao', 'festa', 'junina', 'milho', 'violao',
        'estrela', 'ceu', 'trilha', 'aventura', 'montanha', 'sobrevivencia', 'cozinhar', 'energia', 'sol', 'vermelho'
      ]
    },
    {
      secret: 'teclado',
      related: [
        'computador', 'digitar', 'mouse', 'tela', 'monitor', 'tecla', 'letra', 'escrita', 'notebook', 'gamer',
        'mecanico', 'usb', 'cabo', 'espaco', 'enter', 'atalho', 'programar', 'codigo', 'jogo', 'mesa',
        'escritorio', 'trabalho', 'tecnologia', 'eletronico', 'hardware', 'clique', 'cursor', 'internet', 'texto', 'piano',
        'musica', 'som', 'botao', 'painel', 'celular', 'sistema', 'rede', 'arquivo', 'janela', 'digital'
      ]
    },
    {
      secret: 'universo',
      related: [
        'espaco', 'estrela', 'galaxia', 'planeta', 'cosmos', 'astronomia', 'sol', 'lua', 'terra', 'infinito',
        'buraco', 'negro', 'nebulosa', 'cometa', 'meteoro', 'asteroide', 'orbita', 'gravidade', 'foguete', 'astronauta',
        'telescopio', 'luz', 'tempo', 'ciencia', 'fisica', 'ceu', 'noite', 'satelite', 'marte', 'jupiter',
        'saturno', 'via', 'lactea', 'energia', 'materia', 'origem', 'mundo', 'dimensao', 'alienigena', 'futuro'
      ]
    },
    {
      secret: 'cafeteria',
      related: [
        'cafe', 'xicara', 'expresso', 'leite', 'quente', 'bebida', 'manha', 'grao', 'aroma', 'acucar',
        'pao', 'bolo', 'croissant', 'mesa', 'cadeira', 'atendente', 'barista', 'cardapio', 'cha', 'chocolate',
        'cappuccino', 'encontro', 'conversa', 'leitura', 'livro', 'wifi', 'trabalho', 'cidade', 'rua', 'loja',
        'padaria', 'restaurante', 'lanche', 'doce', 'copo', 'torrado', 'energia', 'acordar', 'tarde', 'aconchego'
      ]
    },
    {
      secret: 'tempestade',
      related: [
        'chuva', 'raio', 'trovao', 'relampago', 'vento', 'nuvem', 'temporal', 'furacao', 'agua', 'ceu',
        'escuro', 'clima', 'tempo', 'frio', 'granizo', 'enchente', 'vendaval', 'guarda-chuva', 'abrigo', 'mar',
        'onda', 'eletricidade', 'barulho', 'natureza', 'inverno', 'neblina', 'umidade', 'gota', 'molhado', 'perigo',
        'energia', 'arvore', 'telhado', 'janela', 'noite', 'forca', 'atmosfera', 'ciclone', 'tornado', 'alerta'
      ]
    },
    {
      secret: 'biblioteca',
      related: [
        'livro', 'leitura', 'estante', 'silencio', 'estudo', 'pagina', 'historia', 'conhecimento', 'escola', 'universidade',
        'autor', 'escritor', 'romance', 'papel', 'mesa', 'cadeira', 'emprestimo', 'catalogo', 'arquivo', 'cultura',
        'revista', 'jornal', 'enciclopedia', 'dicionario', 'aprender', 'pesquisa', 'professor', 'aluno', 'letra', 'texto',
        'sabedoria', 'antigo', 'colecao', 'sala', 'lampada', 'oculos', 'calma', 'arte', 'poesia', 'literatura'
      ]
    }
  ];

  // ==================== ESTADO DA CORRIDA ====================
  const race = {
    mode: 'termo', // 'termo' | 'contexto'
    seed: getTodaySeed(),
    roundLabel: 'Desafio Diário',
    active: false,
    startTime: 0,
    timerRaf: null,
    myFinish: null,     // { won, elapsedMs, tries }
    friendFinish: null, // { won, elapsedMs, tries }

    // Estado Termo
    termoTarget: TERMO_WORDS[0],
    termoRows: [], // Array de { letters: string, evals: ('correct'|'present'|'absent')[] }
    termoCurrent: '',
    termoKeyStates: {},

    // Estado Contexto
    ctxPuzzle: CONTEXTO_PUZZLES[0],
    ctxGuesses: [] // Array de { word, clean, rank }
  };

  // ==================== CRONÔMETRO E PÓDIO ====================
  function updateRacerLabels() {
    const st = DuoNet.getStatus();
    racerMeName.textContent = st.myNickname || 'Você';
    racerFriendName.textContent = st.connected ? st.friendNickname : 'Amigo (Offline)';
  }

  function startStopwatch() {
    cancelAnimationFrame(race.timerRaf);
    race.startTime = performance.now();

    function tick() {
      if (!race.active) return;
      if (!race.myFinish) {
        const elapsed = performance.now() - race.startTime;
        dailyTimerDisplay.textContent = formatMs(elapsed);
      }
      race.timerRaf = requestAnimationFrame(tick);
    }
    race.timerRaf = requestAnimationFrame(tick);
  }

  function launchCountdownAndStart(mode, seed, label) {
    switchGameModeUI(mode, false);
    race.mode = mode;
    race.seed = seed;
    race.roundLabel = label;
    race.active = false;
    race.myFinish = null;
    race.friendFinish = null;

    dailyRoundLabel.textContent = label;
    dailyTimerDisplay.textContent = '00:00.0';
    dailyWinnerBanner.classList.add('hidden');
    updateRacerLabels();
    racerMeStatus.textContent = 'Preparando...';
    racerFriendStatus.textContent = DuoNet.getStatus().connected ? 'Preparando...' : 'Offline';

    prepareGameBySeed(mode, seed);

    // Contagem regressiva 3, 2, 1 simultânea!
    countdownOverlay.classList.remove('hidden');
    let count = 3;
    countdownNumber.textContent = String(count);

    const iv = setInterval(() => {
      count -= 1;
      if (count > 0) {
        countdownNumber.textContent = String(count);
      } else if (count === 0) {
        countdownNumber.textContent = 'JÁ!';
      } else {
        clearInterval(iv);
        countdownOverlay.classList.add('hidden');
        race.active = true;
        racerMeStatus.textContent = 'Jogando...';
        if (DuoNet.getStatus().connected) racerFriendStatus.textContent = 'Jogando...';

        if (race.mode === 'contexto') {
          contextoInput.disabled = false;
          btnContextoGuess.disabled = false;
          btnContextoHint.disabled = false;
          contextoInput.focus();
        }
        startStopwatch();
      }
    }, 750);
  }

  function recordMyFinish(won, tries) {
    if (race.myFinish) return;
    const elapsedMs = Math.max(100, Math.round(performance.now() - race.startTime));
    race.myFinish = { won, elapsedMs, tries };
    dailyTimerDisplay.textContent = formatMs(elapsedMs);

    racerMeStatus.textContent = won
      ? `✓ ${formatMs(elapsedMs)} (${tries} tent.)`
      : `✕ Não acertou (${tries}/6)`;

    if (race.mode === 'contexto') {
      contextoInput.disabled = true;
      btnContextoGuess.disabled = true;
      btnContextoHint.disabled = true;
    }

    DuoNet.send('daily', {
      type: 'player-finished',
      result: race.myFinish
    });

    evaluateWinnerBanner();
  }

  function evaluateWinnerBanner() {
    const st = DuoNet.getStatus();
    const myName = st.myNickname || 'Você';
    const frName = st.connected ? st.friendNickname : 'Amigo';
    const m = race.myFinish;
    const f = race.friendFinish;

    if (!m && !f) return;

    dailyWinnerBanner.classList.remove('hidden');

    // Caso apenas um tenha terminado até agora:
    if (m && !f) {
      if (m.won) {
        if (!st.connected) {
          dailyWinnerBanner.innerHTML = `🏆 <strong>Você venceu em ${formatMs(m.elapsedMs)}</strong> com ${m.tries} tentativas!`;
        } else {
          dailyWinnerBanner.innerHTML = `🏆 <strong>1º LUGAR PROVISÓRIO: ${myName}</strong> terminou em <strong>${formatMs(m.elapsedMs)}</strong>! Aguardando ${frName} concluir...`;
        }
      } else {
        dailyWinnerBanner.innerHTML = `⏳ Você usou todas as tentativas (Palavra: <strong>${race.termoTarget.display}</strong>). Aguardando ${frName}...`;
      }
      return;
    }

    if (!m && f) {
      if (f.won) {
        dailyWinnerBanner.innerHTML = `⚡ <strong>${frName} já acertou em ${formatMs(f.elapsedMs)}!</strong> Termine para registrar seu tempo!`;
      } else {
        dailyWinnerBanner.innerHTML = `😮 <strong>${frName} esgotou as tentativas!</strong> Se você acertar a palavra, vence a rodada!`;
      }
      return;
    }

    // Ambos terminaram: decide oficialmente quem terminou primeiro!
    if (m.won && f.won) {
      if (m.elapsedMs <= f.elapsedMs) {
        const diff = formatMs(f.elapsedMs - m.elapsedMs);
        dailyWinnerBanner.innerHTML = `🏆 <strong>1º LUGAR: ${myName} (${formatMs(m.elapsedMs)})</strong> venceu por ${diff} de vantagem! • 🥈 2º: ${frName} (${formatMs(f.elapsedMs)})`;
      } else {
        const diff = formatMs(m.elapsedMs - f.elapsedMs);
        dailyWinnerBanner.innerHTML = `🏆 <strong>1º LUGAR: ${frName} (${formatMs(f.elapsedMs)})</strong> terminou primeiro (+${diff})! • 🥈 2º: ${myName} (${formatMs(m.elapsedMs)})`;
      }
    } else if (m.won && !f.won) {
      dailyWinnerBanner.innerHTML = `🏆 <strong>1º LUGAR: ${myName} (${formatMs(m.elapsedMs)})!</strong> • ${frName} não acertou a palavra.`;
    } else if (!m.won && f.won) {
      dailyWinnerBanner.innerHTML = `🏆 <strong>1º LUGAR: ${frName} (${formatMs(f.elapsedMs)})!</strong> • Palavra era <strong>${race.termoTarget.display}</strong>.`;
    } else {
      dailyWinnerBanner.innerHTML = `🤝 Empate! Nenhum dos dois acertou. A palavra era <strong>${race.termoTarget.display}</strong>!`;
    }
  }

  function prepareGameBySeed(mode, seed) {
    const h = hashSeed(`${mode}:${seed}`);
    if (mode === 'termo') {
      race.termoTarget = TERMO_WORDS[h % TERMO_WORDS.length];
      race.termoRows = [];
      race.termoCurrent = '';
      race.termoKeyStates = {};
      renderTermoBoard();
      renderTermoKeyboard();
      renderTermoRivalMini([]);
    } else {
      race.ctxPuzzle = CONTEXTO_PUZZLES[h % CONTEXTO_PUZZLES.length];
      race.ctxGuesses = [];
      contextoInput.value = '';
      contextoLastGuess.classList.add('hidden');
      renderContextoList();
      ctxRivalTries.textContent = '0';
      ctxRivalBest.textContent = '—';
      ctxRivalBars.innerHTML = '';
    }
  }

  // ==================== LÓGICA DO TERMO ====================
  const KB_ROWS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', '⌫']
  ];

  function evaluateTermoGuess(guessClean, targetClean) {
    const res = Array(5).fill('absent');
    const targetArr = targetClean.split('');
    const used = Array(5).fill(false);

    // Passo 1: Verdes exatos
    for (let i = 0; i < 5; i++) {
      if (guessClean[i] === targetArr[i]) {
        res[i] = 'correct';
        used[i] = true;
      }
    }
    // Passo 2: Amarelos na frequência restante
    for (let i = 0; i < 5; i++) {
      if (res[i] === 'correct') continue;
      for (let j = 0; j < 5; j++) {
        if (!used[j] && guessClean[i] === targetArr[j]) {
          res[i] = 'present';
          used[j] = true;
          break;
        }
      }
    }
    return res;
  }

  function renderTermoBoard() {
    let html = '';
    for (let r = 0; r < 6; r++) {
      html += '<div class="termo-row">';
      const submitted = race.termoRows[r];
      const isCurrentRow = r === race.termoRows.length && !race.myFinish;

      for (let c = 0; c < 5; c++) {
        if (submitted) {
          const isWinRow = submitted.letters === race.termoTarget.clean;
          const ch = isWinRow ? race.termoTarget.display[c] : submitted.letters[c];
          html += `<div class="termo-tile ${submitted.evals[c]}">${ch}</div>`;
        } else if (isCurrentRow) {
          const ch = race.termoCurrent[c] || '';
          html += `<div class="termo-tile ${ch ? 'filled' : ''}">${ch}</div>`;
        } else {
          html += `<div class="termo-tile"></div>`;
        }
      }
      html += '</div>';
    }
    termoBoard.innerHTML = html;
  }

  function renderTermoKeyboard() {
    termoKeyboard.innerHTML = KB_ROWS.map(
      (row) => `
      <div class="kb-row">
        ${row
          .map((key) => {
            const st = race.termoKeyStates[key] || '';
            const wide = key === 'ENTER' || key === '⌫' ? 'kb-wide' : '';
            return `<button type="button" class="kb-key ${wide} ${st}" data-key="${key}">${key}</button>`;
          })
          .join('')}
      </div>
    `
    ).join('');

    termoKeyboard.querySelectorAll('.kb-key').forEach((btn) => {
      btn.addEventListener('click', () => handleTermoInput(btn.dataset.key));
    });
  }

  function handleTermoInput(key) {
    if (!race.active || race.mode !== 'termo' || race.myFinish) {
      if (!race.active && race.mode === 'termo') {
        DuoNet.showToast('Clique em "Iniciar Corrida do Dia Juntos" para valer o cronômetro!');
      }
      return;
    }

    if (key === '⌫' || key === 'BACKSPACE') {
      race.termoCurrent = race.termoCurrent.slice(0, -1);
      renderTermoBoard();
    } else if (key === 'ENTER') {
      if (race.termoCurrent.length < 5) {
        DuoNet.showToast('Digite uma palavra de 5 letras.');
        return;
      }
      submitTermoGuess(race.termoCurrent);
    } else if (/^[A-Z]$/.test(key) && race.termoCurrent.length < 5) {
      race.termoCurrent += key;
      renderTermoBoard();
    }
  }

  function submitTermoGuess(guess) {
    const evals = evaluateTermoGuess(guess, race.termoTarget.clean);
    race.termoRows.push({ letters: guess, evals });
    race.termoCurrent = '';

    const rankOrder = { absent: 1, present: 2, correct: 3 };
    for (let i = 0; i < 5; i++) {
      const ch = guess[i];
      const ev = evals[i];
      const prev = race.termoKeyStates[ch];
      if (!prev || rankOrder[ev] > rankOrder[prev]) {
        race.termoKeyStates[ch] = ev;
      }
    }

    renderTermoBoard();
    renderTermoKeyboard();

    // Envia apenas as cores (sem revelar letras!) para o amigo ver ao vivo
    DuoNet.send('daily', {
      type: 'termo-progress',
      evalRows: race.termoRows.map((r) => r.evals)
    });

    if (guess === race.termoTarget.clean) {
      DuoNet.showToast(`🎉 Acertou! A palavra era ${race.termoTarget.display}!`);
      recordMyFinish(true, race.termoRows.length);
    } else if (race.termoRows.length >= 6) {
      DuoNet.showToast(`Fim das tentativas! A palavra era ${race.termoTarget.display}.`);
      recordMyFinish(false, 6);
    }
  }

  function renderTermoRivalMini(evalRows) {
    let html = '';
    for (let r = 0; r < 6; r++) {
      html += '<div class="mini-row">';
      const row = evalRows[r];
      for (let c = 0; c < 5; c++) {
        const cls = row ? row[c] : '';
        html += `<div class="mini-tile ${cls}"></div>`;
      }
      html += '</div>';
    }
    termoRivalMiniBoard.innerHTML = html;
  }

  // ==================== LÓGICA DO CONTEXTO ====================
  function computeContextoRank(rawWord, puzzle) {
    const clean = stripAccents(rawWord).toLowerCase();
    const secretClean = stripAccents(puzzle.secret).toLowerCase();
    if (clean === secretClean) return 1;

    const idx = puzzle.related.findIndex((w) => stripAccents(w).toLowerCase() === clean);
    if (idx !== -1) {
      // Ranks #2 até #45 para palavras curadas do campo semântico
      return idx + 2;
    }

    // Cálculo determinístico de proximidade para qualquer outra palavra em português:
    // Combina similaridade de bigramas com palavras do cluster semântico + hash determinístico
    function bigrams(s) {
      const set = new Set();
      for (let i = 0; i < s.length - 1; i++) set.add(s.slice(i, i + 2));
      return set;
    }

    const gBi = bigrams(clean);
    let bestSim = 0;
    const allCluster = [secretClean, ...puzzle.related.map((w) => stripAccents(w).toLowerCase())];
    allCluster.forEach((cw, cIdx) => {
      const cBi = bigrams(cw);
      let inter = 0;
      gBi.forEach((b) => { if (cBi.has(b)) inter++; });
      const union = gBi.size + cBi.size - inter || 1;
      const weight = cIdx === 0 ? 1.25 : Math.max(0.55, 1 - cIdx * 0.01);
      const sim = (inter / union) * weight;
      if (sim > bestSim) bestSim = sim;
    });

    const jitter = hashSeed(`${secretClean}:${clean}`) % 420;
    const baseRank = Math.round(55 + (1 - Math.min(0.85, bestSim)) * 3800) + jitter;
    return Math.max(46, baseRank);
  }

  function rankClass(rank) {
    if (rank <= 30) return 'ctx-green';
    if (rank <= 250) return 'ctx-orange';
    return 'ctx-pink';
  }

  function rankFillPercent(rank) {
    if (rank === 1) return 100;
    if (rank <= 30) return Math.round(100 - ((rank - 1) / 30) * 32);
    if (rank <= 250) return Math.round(66 - ((rank - 30) / 220) * 36);
    return Math.max(6, Math.round(28 - Math.min(22, Math.log10(rank) * 5)));
  }

  function renderContextoRowHtml(item) {
    const cls = rankClass(item.rank);
    const pct = rankFillPercent(item.rank);
    return `
      <div class="ctx-item ${cls}">
        <div class="ctx-bar" style="width:${pct}%"></div>
        <span class="ctx-word">${item.word}</span>
        <strong class="ctx-rank">#${item.rank}</strong>
      </div>
    `;
  }

  function renderContextoList() {
    contextoAttemptsLabel.textContent = `Tentativas: ${race.ctxGuesses.length}`;
    const best = race.ctxGuesses.length
      ? Math.min(...race.ctxGuesses.map((g) => g.rank))
      : null;
    contextoBestLabel.textContent = best ? `Melhor posição: #${best}` : 'Melhor posição: —';

    const sorted = [...race.ctxGuesses].sort((a, b) => a.rank - b.rank);
    contextoHistoryList.innerHTML = sorted.map(renderContextoRowHtml).join('');
  }

  function submitContextoWord(rawWord) {
    if (!race.active || race.mode !== 'contexto' || race.myFinish) return;
    const word = rawWord.trim().toLowerCase();
    const clean = stripAccents(word).toLowerCase();
    if (clean.length < 2) return;

    const existing = race.ctxGuesses.find((g) => g.clean === clean);
    if (existing) {
      contextoLastGuess.classList.remove('hidden');
      contextoLastGuess.innerHTML = renderContextoRowHtml(existing);
      DuoNet.showToast(`Você já chutou "${existing.word}" (#${existing.rank})`);
      return;
    }

    const rank = computeContextoRank(word, race.ctxPuzzle);
    const entry = { word, clean, rank };
    race.ctxGuesses.push(entry);

    contextoLastGuess.classList.remove('hidden');
    contextoLastGuess.innerHTML = renderContextoRowHtml(entry);
    renderContextoList();

    // Envia estatísticas sem spoiler para o amigo
    const best = Math.min(...race.ctxGuesses.map((g) => g.rank));
    DuoNet.send('daily', {
      type: 'ctx-progress',
      tries: race.ctxGuesses.length,
      bestRank: best,
      recentRanks: race.ctxGuesses.slice(-8).map((g) => g.rank)
    });

    if (rank === 1) {
      DuoNet.showToast(`🎉 #1! Você descobriu a palavra "${race.ctxPuzzle.secret.toUpperCase()}"!`);
      recordMyFinish(true, race.ctxGuesses.length);
    }
  }

  contextoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = contextoInput.value;
    contextoInput.value = '';
    submitContextoWord(val);
  });

  btnContextoHint.addEventListener('click', () => {
    if (!race.active || race.myFinish) return;
    const guessedSet = new Set(race.ctxGuesses.map((g) => g.clean));
    // Procura uma palavra curada próxima ainda não descoberta (sem entregar #1 direto)
    const bestSoFar = race.ctxGuesses.length
      ? Math.min(...race.ctxGuesses.map((g) => g.rank))
      : 40;
    const targetMaxRank = Math.max(2, Math.floor(bestSoFar * 0.6));

    let chosen = null;
    for (let i = Math.min(race.ctxPuzzle.related.length - 1, targetMaxRank); i >= 0; i--) {
      const candidate = race.ctxPuzzle.related[i];
      const cl = stripAccents(candidate).toLowerCase();
      if (!guessedSet.has(cl)) {
        chosen = candidate;
        break;
      }
    }
    if (!chosen) {
      chosen = race.ctxPuzzle.related.find((w) => !guessedSet.has(stripAccents(w).toLowerCase()));
    }
    if (chosen) {
      submitContextoWord(chosen);
      DuoNet.showToast(`💡 Dica revelada: "${chosen}"`);
    } else {
      DuoNet.showToast('Você já revelou todas as dicas próximas! Tente a palavra #1!');
    }
  });

  // Teclado físico para o Termo
  window.addEventListener('keydown', (e) => {
    if (DuoHub.getCurrentTab() !== 'daily' || race.mode !== 'termo') return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === 'Backspace') {
      e.preventDefault();
      handleTermoInput('⌫');
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleTermoInput('ENTER');
    } else {
      const letter = stripAccents(e.key);
      if (letter.length === 1) {
        handleTermoInput(letter);
      }
    }
  });

  // Alternar entre Termo e Contexto
  function switchGameModeUI(mode, resetPreview = true) {
    race.mode = mode;
    modeBtns.forEach((b) => b.classList.toggle('active', b.dataset.dgame === mode));
    dailyTermoArea.classList.toggle('hidden', mode !== 'termo');
    dailyContextoArea.classList.toggle('hidden', mode !== 'contexto');
    if (resetPreview && !race.active) {
      prepareGameBySeed(mode, getTodaySeed());
    }
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (race.active && !race.myFinish) {
        cancelAnimationFrame(race.timerRaf);
        race.active = false;
      }
      switchGameModeUI(btn.dataset.dgame, true);
    });
  });

  // Botões de Iniciar Corrida Simultânea
  btnStartDailyRace.addEventListener('click', () => {
    const seed = getTodaySeed();
    const label = `Desafio Diário (${new Date().toLocaleDateString('pt-BR')})`;
    DuoNet.send('daily', { type: 'start-race', mode: race.mode, seed, label });
    launchCountdownAndStart(race.mode, seed, label);
  });

  btnStartRandomRace.addEventListener('click', () => {
    const rnd = Math.random().toString(36).slice(2, 8).toUpperCase();
    const seed = `EXTRA-${rnd}`;
    const label = `Rodada Extra #${rnd}`;
    DuoNet.send('daily', { type: 'start-race', mode: race.mode, seed, label });
    launchCountdownAndStart(race.mode, seed, label);
  });

  // ==================== REDE P2P DOS DAILY GAMES ====================
  DuoNet.on('status', updateRacerLabels);

  DuoNet.on('daily', (msg) => {
    if (!msg) return;
    const st = DuoNet.getStatus();

    if (msg.type === 'start-race') {
      DuoHub.switchTab('daily');
      DuoNet.showToast(`⏱ ${st.friendNickname} iniciou uma corrida de ${msg.mode.toUpperCase()}!`);
      launchCountdownAndStart(msg.mode, msg.seed, msg.label);
    } else if (msg.type === 'termo-progress') {
      renderTermoRivalMini(msg.evalRows || []);
    } else if (msg.type === 'ctx-progress') {
      ctxRivalTries.textContent = String(msg.tries || 0);
      ctxRivalBest.textContent = msg.bestRank ? `#${msg.bestRank}` : '—';
      ctxRivalBars.innerHTML = (msg.recentRanks || [])
        .map((rk) => `<div class="rival-heat-pill ${rankClass(rk)}">#${rk}</div>`)
        .join('');
    } else if (msg.type === 'player-finished' && msg.result) {
      race.friendFinish = msg.result;
      racerFriendStatus.textContent = msg.result.won
        ? `✓ ${formatMs(msg.result.elapsedMs)} (${msg.result.tries} tent.)`
        : `✕ Não acertou (${msg.result.tries}/6)`;
      evaluateWinnerBanner();
    }
  });

  // Estado visual inicial
  updateRacerLabels();
  prepareGameBySeed('termo', getTodaySeed());
})();
