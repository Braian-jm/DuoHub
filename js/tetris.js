(() => {
  'use strict';

  const COLS = 20;
  const ROWS = 20;
  const CELL = 26; // 20 * 26 = 520px

  const canvas = document.getElementById('tetrisCanvas');
  const ctx = canvas.getContext('2d');
  const nextLeftCanvas = document.getElementById('tetNextLeft');
  const nextRightCanvas = document.getElementById('tetNextRight');
  const ctxNextL = nextLeftCanvas.getContext('2d');
  const ctxNextR = nextRightCanvas.getContext('2d');

  const tetScoreEl = document.getElementById('tetScore');
  const tetLinesEl = document.getElementById('tetLines');
  const tetLevelEl = document.getElementById('tetLevel');
  const tetLeftPlayerName = document.getElementById('tetLeftPlayerName');
  const tetRightPlayerName = document.getElementById('tetRightPlayerName');

  const tetrisOverlay = document.getElementById('tetrisOverlay');
  const tetOverlayTitle = document.getElementById('tetOverlayTitle');
  const tetOverlaySub = document.getElementById('tetOverlaySub');
  const btnStartTetrisCoop = document.getElementById('btnStartTetrisCoop');
  const btnStartTetrisLocal = document.getElementById('btnStartTetrisLocal');
  const btnTetSideLeft = document.getElementById('btnTetSideLeft');
  const btnTetSideRight = document.getElementById('btnTetSideRight');
  const btnResetTetris = document.getElementById('btnResetTetris');

  const SHAPES = {
    I: { m: [[1, 1, 1, 1]], color: '#22d3ee' },
    O: { m: [[1, 1], [1, 1]], color: '#facc15' },
    T: { m: [[0, 1, 0], [1, 1, 1]], color: '#a855f7' },
    S: { m: [[0, 1, 1], [1, 1, 0]], color: '#4ade80' },
    Z: { m: [[1, 1, 0], [0, 1, 1]], color: '#f87171' },
    J: { m: [[1, 0, 0], [1, 1, 1]], color: '#60a5fa' },
    L: { m: [[0, 0, 1], [1, 1, 1]], color: '#fb923c' }
  };
  const PIECE_KEYS = Object.keys(SHAPES);

  function createEmptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  const game = {
    running: false,
    mode: 'online', // 'online' | 'local'
    mySide: 'left', // 'left' (0..9) | 'right' (10..19)
    isCoordinator: true, // Host (ou solo) valida e limpa linhas de 20
    grid: createEmptyGrid(),
    score: 0,
    lines: 0,
    level: 1,
    flashRows: [],
    flashTimer: 0,
    players: {
      left: { minCol: 0, maxCol: 9, piece: null, nextKey: null, dropAcc: 0 },
      right: { minCol: 10, maxCol: 19, piece: null, nextKey: null, dropAcc: 0 }
    }
  };

  function randomPieceKey() {
    return PIECE_KEYS[Math.floor(Math.random() * PIECE_KEYS.length)];
  }

  function cloneMatrix(m) {
    return m.map((r) => [...r]);
  }

  function rotateMatrixCW(mat) {
    const rows = mat.length;
    const cols = mat[0].length;
    const res = Array.from({ length: cols }, () => Array(rows).fill(0));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        res[c][rows - 1 - r] = mat[r][c];
      }
    }
    return res;
  }

  function spawnPieceForSide(side) {
    const p = game.players[side];
    const key = p.nextKey || randomPieceKey();
    p.nextKey = randomPieceKey();
    const def = SHAPES[key];
    const mat = cloneMatrix(def.m);
    const startX = p.minCol + Math.floor((10 - mat[0].length) / 2);
    const piece = {
      key,
      matrix: mat,
      color: def.color,
      x: startX,
      y: 0
    };

    if (!isValidPos(piece.matrix, piece.x, piece.y, p.minCol, p.maxCol)) {
      triggerGameOver();
      return null;
    }

    p.piece = piece;
    drawNextPreview(side);
    broadcastMyPieceIfNeeded(side);
    return piece;
  }

  function isValidPos(matrix, x, y, minCol, maxCol) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const gx = x + c;
        const gy = y + r;
        // Estritamente dentro das 10 colunas deste jogador!
        if (gx < minCol || gx > maxCol || gy >= ROWS) return false;
        if (gy >= 0 && game.grid[gy][gx] !== null) return false;
      }
    }
    return true;
  }

  function getGhostY(piece, minCol, maxCol) {
    if (!piece) return 0;
    let gy = piece.y;
    while (isValidPos(piece.matrix, piece.x, gy + 1, minCol, maxCol)) {
      gy += 1;
    }
    return gy;
  }

  function moveSidePiece(side, dx, dy) {
    if (!game.running) return false;
    const p = game.players[side];
    if (!p.piece) return false;

    if (isValidPos(p.piece.matrix, p.piece.x + dx, p.piece.y + dy, p.minCol, p.maxCol)) {
      p.piece.x += dx;
      p.piece.y += dy;
      broadcastMyPieceIfNeeded(side);
      return true;
    }
    if (dy > 0) {
      lockSidePiece(side);
    }
    return false;
  }

  function rotateSidePiece(side) {
    if (!game.running) return;
    const p = game.players[side];
    if (!p.piece) return;
    const rotated = rotateMatrixCW(p.piece.matrix);
    // Tenta wall-kicks dentro das 10 colunas do jogador
    const kicks = [0, -1, 1, -2, 2];
    for (const k of kicks) {
      if (isValidPos(rotated, p.piece.x + k, p.piece.y, p.minCol, p.maxCol)) {
        p.piece.matrix = rotated;
        p.piece.x += k;
        broadcastMyPieceIfNeeded(side);
        return;
      }
    }
  }

  function hardDropSidePiece(side) {
    if (!game.running) return;
    const p = game.players[side];
    if (!p.piece) return;
    p.piece.y = getGhostY(p.piece, p.minCol, p.maxCol);
    lockSidePiece(side);
  }

  function lockSidePiece(side) {
    const p = game.players[side];
    const piece = p.piece;
    if (!piece) return;

    const cells = [];
    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[r].length; c++) {
        if (!piece.matrix[r][c]) continue;
        const gx = piece.x + c;
        const gy = piece.y + r;
        if (gy >= 0 && gy < ROWS && gx >= p.minCol && gx <= p.maxCol) {
          cells.push([gx, gy]);
          game.grid[gy][gx] = piece.color;
        }
      }
    }

    p.piece = null;
    p.dropAcc = 0;

    if (game.mode === 'online' && !game.isCoordinator) {
      // Envia células travadas para o Coordenador validar quebras nas 20 colunas
      DuoNet.send('tetris', {
        type: 'guest-lock',
        cells,
        color: piece.color
      });
    } else {
      evaluate20WideLineClearsAndSync();
    }

    if (game.running) {
      spawnPieceForSide(side);
    }
  }

  // Checa se alguma linha inteira de 20 espaços (0..19) foi completada!
  function evaluate20WideLineClearsAndSync() {
    const fullRows = [];
    for (let r = 0; r < ROWS; r++) {
      let complete20 = true;
      for (let c = 0; c < COLS; c++) {
        if (game.grid[r][c] === null) {
          complete20 = false;
          break;
        }
      }
      if (complete20) fullRows.push(r);
    }

    if (fullRows.length > 0) {
      const newGrid = game.grid.filter((_, rIdx) => !fullRows.includes(rIdx));
      while (newGrid.length < ROWS) {
        newGrid.unshift(Array(COLS).fill(null));
      }
      game.grid = newGrid;

      const ptsTable = [0, 200, 500, 900, 1600];
      const gained = (ptsTable[fullRows.length] || fullRows.length * 450) * game.level;
      game.score += gained;
      game.lines += fullRows.length;
      game.level = Math.floor(game.lines / 5) + 1;
      game.flashTimer = 14;
      updateHud();
      DuoNet.showToast(`🔥 LINHA DE 20 QUEBRADA! (+${gained} pts)`);
    }

    if (game.mode === 'online' && game.isCoordinator) {
      DuoNet.send('tetris', {
        type: 'board-sync',
        grid: game.grid,
        score: game.score,
        lines: game.lines,
        level: game.level,
        cleared: fullRows.length
      });
    }
  }

  function broadcastMyPieceIfNeeded(side) {
    if (game.mode !== 'online') return;
    if (side !== game.mySide) return;
    const p = game.players[side];
    DuoNet.send('tetris', {
      type: 'piece-sync',
      side,
      piece: p.piece,
      nextKey: p.nextKey
    });
  }

  function triggerGameOver(broadcast = true) {
    game.running = false;
    tetOverlayTitle.textContent = `Fim de Jogo! Pontos: ${game.score}`;
    tetOverlaySub.textContent = `Vocês quebraram ${game.lines} ${game.lines === 1 ? 'linha inteira' : 'linhas inteiras'} de 20 espaços!`;
    tetrisOverlay.classList.remove('hidden');
    if (broadcast && game.mode === 'online') {
      DuoNet.send('tetris', { type: 'gameover', score: game.score, lines: game.lines });
    }
  }

  function updateHud() {
    tetScoreEl.textContent = String(game.score);
    tetLinesEl.textContent = String(game.lines);
    tetLevelEl.textContent = String(game.level);

    const st = DuoNet.getStatus();
    if (game.mode === 'local') {
      tetLeftPlayerName.textContent = 'Jogador 1 (W A S D)';
      tetRightPlayerName.textContent = 'Jogador 2 (Setas)';
    } else if (st.connected) {
      if (game.mySide === 'left') {
        tetLeftPlayerName.textContent = `${st.myNickname} (Você)`;
        tetRightPlayerName.textContent = st.friendNickname;
      } else {
        tetLeftPlayerName.textContent = st.friendNickname;
        tetRightPlayerName.textContent = `${st.myNickname} (Você)`;
      }
    } else {
      tetLeftPlayerName.textContent = game.mySide === 'left' ? `${st.myNickname} (Você)` : 'Aguardando amigo';
      tetRightPlayerName.textContent = game.mySide === 'right' ? `${st.myNickname} (Você)` : 'Aguardando amigo';
    }
  }

  function startMatch(mode, initiatedLocally = true) {
    game.mode = mode;
    game.grid = createEmptyGrid();
    game.score = 0;
    game.lines = 0;
    game.level = 1;
    game.running = true;
    game.players.left.piece = null;
    game.players.right.piece = null;
    game.players.left.nextKey = randomPieceKey();
    game.players.right.nextKey = randomPieceKey();

    const st = DuoNet.getStatus();
    if (mode === 'online') {
      game.isCoordinator = st.connected ? st.isHost : true;
      if (initiatedLocally && st.connected) {
        // Se iniciei, o amigo assume o lado oposto automaticamente!
        const friendSide = game.mySide === 'left' ? 'right' : 'left';
        DuoNet.send('tetris', {
          type: 'start',
          assignedSide: friendSide,
          coordinatorIsSender: game.isCoordinator
        });
      }
      spawnPieceForSide(game.mySide);
    } else {
      game.isCoordinator = true;
      spawnPieceForSide('left');
      spawnPieceForSide('right');
    }

    tetrisOverlay.classList.add('hidden');
    updateHud();
    drawNextPreview('left');
    drawNextPreview('right');
  }

  // ==================== RENDERIZAÇÃO DO TABULEIRO 20×20 ====================
  function drawCell(context, gx, gy, color, alpha = 1, size = CELL) {
    const px = gx * size;
    const py = gy * size;
    context.save();
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.fillRect(px + 1, py + 1, size - 2, size - 2);
    context.fillStyle = 'rgba(255,255,255,0.22)';
    context.fillRect(px + 2, py + 2, size - 4, 4);
    context.restore();
  }

  function drawNextPreview(side) {
    const c = side === 'left' ? ctxNextL : ctxNextR;
    const cv = side === 'left' ? nextLeftCanvas : nextRightCanvas;
    c.clearRect(0, 0, cv.width, cv.height);
    const key = game.players[side].nextKey;
    if (!key || !SHAPES[key]) return;
    const def = SHAPES[key];
    const s = 18;
    const offsetX = Math.floor((cv.width - def.m[0].length * s) / 2);
    const offsetY = Math.floor((cv.height - def.m.length * s) / 2);

    for (let r = 0; r < def.m.length; r++) {
      for (let col = 0; col < def.m[r].length; col++) {
        if (!def.m[r][col]) continue;
        c.fillStyle = def.color;
        c.fillRect(offsetX + col * s + 1, offsetY + r * s + 1, s - 2, s - 2);
      }
    }
  }

  function renderBoard() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Fundo das duas metades (Esquerda 0..9 roxo suave, Direita 10..19 azul suave)
    ctx.fillStyle = 'rgba(139, 92, 246, 0.045)';
    ctx.fillRect(0, 0, 10 * CELL, ROWS * CELL);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.045)';
    ctx.fillRect(10 * CELL, 0, 10 * CELL, ROWS * CELL);

    // Destaca linhas onde uma metade de 10 já está completa esperando o parceiro!
    for (let r = 0; r < ROWS; r++) {
      let leftCount = 0;
      let rightCount = 0;
      for (let c = 0; c < 10; c++) if (game.grid[r][c]) leftCount++;
      for (let c = 10; c < 20; c++) if (game.grid[r][c]) rightCount++;
      if ((leftCount === 10 && rightCount < 10) || (rightCount === 10 && leftCount < 10)) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.09)';
        ctx.fillRect(0, r * CELL, COLS * CELL, CELL);
      }
    }

    // Grade de 20x20
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL, 0);
      ctx.lineTo(x * CELL, ROWS * CELL);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL);
      ctx.lineTo(COLS * CELL, y * CELL);
      ctx.stroke();
    }

    // Linha divisória central na coluna 10!
    ctx.save();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(10 * CELL, 0);
    ctx.lineTo(10 * CELL, ROWS * CELL);
    ctx.stroke();
    ctx.restore();

    // Blocos travados no tabuleiro
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (game.grid[r][c]) {
          drawCell(ctx, c, r, game.grid[r][c], 1);
        }
      }
    }

    // Peças ativas + sombra (ghost) dos dois lados
    ['left', 'right'].forEach((side) => {
      const p = game.players[side];
      if (!p.piece) return;
      const ghostY = getGhostY(p.piece, p.minCol, p.maxCol);

      for (let r = 0; r < p.piece.matrix.length; r++) {
        for (let c = 0; c < p.piece.matrix[r].length; c++) {
          if (!p.piece.matrix[r][c]) continue;
          // Ghost
          drawCell(ctx, p.piece.x + c, ghostY + r, p.piece.color, 0.18);
          // Peça ativa
          drawCell(ctx, p.piece.x + c, p.piece.y + r, p.piece.color, 1);
        }
      }
    });

    if (game.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${game.flashTimer * 0.025})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      game.flashTimer -= 1;
    }
  }

  // Loop de jogo a 60fps
  let lastTime = performance.now();
  function loop(now) {
    const dt = now - lastTime;
    lastTime = now;

    if (game.running) {
      const dropInterval = Math.max(130, 820 - (game.level - 1) * 65);

      if (game.mode === 'local') {
        ['left', 'right'].forEach((side) => {
          const p = game.players[side];
          p.dropAcc += dt;
          if (p.dropAcc >= dropInterval) {
            p.dropAcc = 0;
            moveSidePiece(side, 0, 1);
          }
        });
      } else {
        const myP = game.players[game.mySide];
        myP.dropAcc += dt;
        if (myP.dropAcc >= dropInterval) {
          myP.dropAcc = 0;
          moveSidePiece(game.mySide, 0, 1);
        }
      }
    }

    if (DuoHub.getCurrentTab() === 'tetris') {
      renderBoard();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ==================== CONTROLES DE TECLADO ====================
  window.addEventListener('keydown', (e) => {
    if (DuoHub.getCurrentTab() !== 'tetris' || !game.running) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (game.mode === 'online') {
      const s = game.mySide;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault(); moveSidePiece(s, -1, 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault(); moveSidePiece(s, 1, 0);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault(); moveSidePiece(s, 0, 1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault(); rotateSidePiece(s);
      } else if (e.code === 'Space') {
        e.preventDefault(); hardDropSidePiece(s);
      }
    } else {
      // Modo 2 Jogadores no mesmo PC: Esquerda = WASD + Q/Shift | Direita = Setas + Espaço
      if (e.code === 'KeyA') { e.preventDefault(); moveSidePiece('left', -1, 0); }
      else if (e.code === 'KeyD') { e.preventDefault(); moveSidePiece('left', 1, 0); }
      else if (e.code === 'KeyS') { e.preventDefault(); moveSidePiece('left', 0, 1); }
      else if (e.code === 'KeyW') { e.preventDefault(); rotateSidePiece('left'); }
      else if (e.code === 'ShiftLeft' || e.code === 'KeyQ') { e.preventDefault(); hardDropSidePiece('left'); }
      else if (e.code === 'ArrowLeft') { e.preventDefault(); moveSidePiece('right', -1, 0); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); moveSidePiece('right', 1, 0); }
      else if (e.code === 'ArrowDown') { e.preventDefault(); moveSidePiece('right', 0, 1); }
      else if (e.code === 'ArrowUp') { e.preventDefault(); rotateSidePiece('right'); }
      else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hardDropSidePiece('right'); }
    }
  });

  // Botões da UI
  btnTetSideLeft.addEventListener('click', () => {
    game.mySide = 'left';
    btnTetSideLeft.classList.add('active');
    btnTetSideRight.classList.remove('active');
    updateHud();
  });

  btnTetSideRight.addEventListener('click', () => {
    game.mySide = 'right';
    btnTetSideRight.classList.add('active');
    btnTetSideLeft.classList.remove('active');
    updateHud();
  });

  btnStartTetrisCoop.addEventListener('click', () => startMatch('online', true));
  btnStartTetrisLocal.addEventListener('click', () => startMatch('local', true));
  btnResetTetris.addEventListener('click', () => {
    game.running = false;
    tetOverlayTitle.textContent = 'Tetris Cooperativo 20×20';
    tetOverlaySub.textContent = '10 colunas para cada um • Quebrem linhas completas de 20 espaços!';
    tetrisOverlay.classList.remove('hidden');
  });

  // ==================== REDE P2P DO TETRIS ====================
  DuoNet.on('status', (st) => {
    if (st.connected && !game.running) {
      game.mySide = st.isHost ? 'left' : 'right';
      btnTetSideLeft.classList.toggle('active', game.mySide === 'left');
      btnTetSideRight.classList.toggle('active', game.mySide === 'right');
    }
    updateHud();
  });

  DuoNet.on('tetris', (msg) => {
    if (!msg) return;
    if (msg.type === 'start') {
      game.mySide = msg.assignedSide || 'right';
      game.isCoordinator = !msg.coordinatorIsSender;
      btnTetSideLeft.classList.toggle('active', game.mySide === 'left');
      btnTetSideRight.classList.toggle('active', game.mySide === 'right');
      startMatch('online', false);
      DuoNet.showToast(`🧱 Partida de Tetris 20 iniciada! Você controla o lado ${game.mySide === 'left' ? 'Esquerdo (1–10)' : 'Direito (11–20)'}.`);
    } else if (msg.type === 'piece-sync') {
      if (msg.side && msg.side !== game.mySide) {
        game.players[msg.side].piece = msg.piece;
        game.players[msg.side].nextKey = msg.nextKey;
        drawNextPreview(msg.side);
      }
    } else if (msg.type === 'guest-lock' && game.isCoordinator) {
      (msg.cells || []).forEach(([gx, gy]) => {
        if (gy >= 0 && gy < ROWS && gx >= 0 && gx < COLS) {
          game.grid[gy][gx] = msg.color;
        }
      });
      evaluate20WideLineClearsAndSync();
    } else if (msg.type === 'board-sync') {
      game.grid = msg.grid;
      game.score = msg.score;
      game.lines = msg.lines;
      game.level = msg.level;
      if (msg.cleared > 0) {
        game.flashTimer = 14;
        DuoNet.showToast(`🔥 LINHA DE 20 QUEBRADA EM DUPLA!`);
      }
      updateHud();
      // Se a nova grade empurrou algo, garante segurança da peça ativa
      const myP = game.players[game.mySide];
      if (myP.piece && !isValidPos(myP.piece.matrix, myP.piece.x, myP.piece.y, myP.minCol, myP.maxCol)) {
        if (myP.piece.y > 0) myP.piece.y -= 1;
      }
    } else if (msg.type === 'gameover') {
      game.score = msg.score;
      game.lines = msg.lines;
      updateHud();
      triggerGameOver(false);
    }
  });

  renderBoard();
})();
