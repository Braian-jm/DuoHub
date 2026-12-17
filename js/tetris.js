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
  const tetSpinBanner = document.getElementById('tetSpinBanner');

  const tetrisOverlay = document.getElementById('tetrisOverlay');
  const tetOverlayTitle = document.getElementById('tetOverlayTitle');
  const tetOverlaySub = document.getElementById('tetOverlaySub');
  const btnStartTetrisCoop = document.getElementById('btnStartTetrisCoop');
  const btnStartTetrisLocal = document.getElementById('btnStartTetrisLocal');
  const btnTetSideLeft = document.getElementById('btnTetSideLeft');
  const btnTetSideRight = document.getElementById('btnTetSideRight');
  const btnResetTetris = document.getElementById('btnResetTetris');

  // Matrizes quadradas SRS (para rotação exata com pivô consistente)
  const SHAPES = {
    I: {
      m: [
        [0, 0, 0, 0],
        [1, 1, 1, 1],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
      ],
      color: '#22d3ee'
    },
    O: {
      m: [
        [1, 1],
        [1, 1]
      ],
      color: '#facc15'
    },
    T: {
      m: [
        [0, 1, 0],
        [1, 1, 1],
        [0, 0, 0]
      ],
      color: '#a855f7'
    },
    S: {
      m: [
        [0, 1, 1],
        [1, 1, 0],
        [0, 0, 0]
      ],
      color: '#4ade80'
    },
    Z: {
      m: [
        [1, 1, 0],
        [0, 1, 1],
        [0, 0, 0]
      ],
      color: '#f87171'
    },
    J: {
      m: [
        [1, 0, 0],
        [1, 1, 1],
        [0, 0, 0]
      ],
      color: '#60a5fa'
    },
    L: {
      m: [
        [0, 0, 1],
        [1, 1, 1],
        [0, 0, 0]
      ],
      color: '#fb923c'
    }
  };
  const PIECE_KEYS = Object.keys(SHAPES);

  // Tabelas SRS de Wall Kicks (dx, dy onde +y é para baixo)
  const SRS_JLSTZ = {
    '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    // Kicks de 180 graus (estilo TETR.IO / moderno)
    '0>2': [[0, 0], [0, -1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1]],
    '2>0': [[0, 0], [0, 1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1]],
    '1>3': [[0, 0], [1, 0], [1, -2], [1, -1], [0, -2], [0, -1]],
    '3>1': [[0, 0], [-1, 0], [-1, -2], [-1, -1], [0, -2], [0, -1]]
  };

  const SRS_I = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '0>2': [[0, 0], [0, -1], [1, 0], [-1, 0]],
    '2>0': [[0, 0], [0, 1], [-1, 0], [1, 0]],
    '1>3': [[0, 0], [1, 0], [0, -1], [0, 1]],
    '3>1': [[0, 0], [-1, 0], [0, -1], [0, 1]]
  };

  // Constantes de fluidez (DAS / ARR / Lock Delay)
  const DAS_MS = 135;
  const ARR_MS = 28;
  const SOFT_DROP_MS = 35;
  const LOCK_DELAY_MS = 500;
  const MAX_LOCK_RESETS = 15;

  function createEmptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function createPlayerState(minCol, maxCol) {
    return {
      minCol,
      maxCol,
      piece: null,
      bag: [],
      nextKey: null,
      dropAcc: 0,
      lockAcc: 0,
      lockResets: 0,
      lastActionRotate: false,
      lastKickIdx: 0,
      input: {
        left: false,
        right: false,
        down: false,
        horizDir: 0,
        dasAcc: 0,
        arrAcc: 0,
        softAcc: 0
      }
    };
  }

  const game = {
    running: false,
    mode: 'online', // 'online' | 'local'
    mySide: 'left',
    isCoordinator: true,
    grid: createEmptyGrid(),
    score: 0,
    lines: 0,
    level: 1,
    flashTimer: 0,
    spinBannerTimer: null,
    players: {
      left: createPlayerState(0, 9),
      right: createPlayerState(10, 19)
    }
  };

  function cloneMatrix(m) {
    return m.map((r) => [...r]);
  }

  // 7-Bag randomizer para sequência justa e fluida
  function drawFromBag(p) {
    if (!p.bag.length) {
      p.bag = [...PIECE_KEYS];
      for (let i = p.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [p.bag[i], p.bag[j]] = [p.bag[j], p.bag[i]];
      }
    }
    return p.bag.pop();
  }

  function rotateMatrixCW(mat) {
    const n = mat.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        res[c][n - 1 - r] = mat[r][c];
      }
    }
    return res;
  }

  function rotateMatrixSteps(mat, steps) {
    let out = cloneMatrix(mat);
    const s = ((steps % 4) + 4) % 4;
    for (let i = 0; i < s; i++) {
      out = rotateMatrixCW(out);
    }
    return out;
  }

  function spawnPieceForSide(side) {
    const p = game.players[side];
    const key = p.nextKey || drawFromBag(p);
    p.nextKey = drawFromBag(p);
    const def = SHAPES[key];
    const mat = cloneMatrix(def.m);
    const startX = p.minCol + Math.floor((10 - mat[0].length) / 2);
    const startY = key === 'I' ? -1 : 0;

    const piece = {
      key,
      rot: 0,
      matrix: mat,
      color: def.color,
      x: startX,
      y: startY
    };

    if (!isValidPos(piece.matrix, piece.x, piece.y, p.minCol, p.maxCol)) {
      triggerGameOver();
      return null;
    }

    p.piece = piece;
    p.dropAcc = 0;
    p.lockAcc = 0;
    p.lockResets = 0;
    p.lastActionRotate = false;
    p.lastKickIdx = 0;

    drawNextPreview(side);
    broadcastMyPieceIfNeeded(side);
    return piece;
  }

  function isCellBlocked(gx, gy, minCol, maxCol) {
    if (gx < minCol || gx > maxCol || gy >= ROWS) return true;
    if (gy < 0) return false;
    return game.grid[gy][gx] !== null;
  }

  function isValidPos(matrix, x, y, minCol, maxCol) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const gx = x + c;
        const gy = y + r;
        if (gx < minCol || gx > maxCol || gy >= ROWS) return false;
        if (gy >= 0 && game.grid[gy][gx] !== null) return false;
      }
    }
    return true;
  }

  function isGrounded(p) {
    if (!p.piece) return false;
    return !isValidPos(p.piece.matrix, p.piece.x, p.piece.y + 1, p.minCol, p.maxCol);
  }

  function resetLockIfGrounded(p) {
    if (isGrounded(p) && p.lockResets < MAX_LOCK_RESETS) {
      p.lockAcc = 0;
      p.lockResets += 1;
    }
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
      p.lastActionRotate = false;
      if (dy === 0) resetLockIfGrounded(p);
      else p.lockAcc = 0;
      broadcastMyPieceIfNeeded(side);
      return true;
    }
    return false;
  }

  // Rotação SRS: steps = 1 (Horário), -1 ou 3 (Anti-horário), 2 (180°)
  function rotateSidePiece(side, steps) {
    if (!game.running) return false;
    const p = game.players[side];
    if (!p.piece) return false;
    if (p.piece.key === 'O') return false;

    const normSteps = ((steps % 4) + 4) % 4;
    const oldRot = p.piece.rot;
    const newRot = (oldRot + normSteps) % 4;
    const rotated = rotateMatrixSteps(p.piece.matrix, normSteps);

    const table = p.piece.key === 'I' ? SRS_I : SRS_JLSTZ;
    const kicks = table[`${oldRot}>${newRot}`] || [[0, 0]];

    for (let i = 0; i < kicks.length; i++) {
      const [kx, ky] = kicks[i];
      if (isValidPos(rotated, p.piece.x + kx, p.piece.y + ky, p.minCol, p.maxCol)) {
        p.piece.matrix = rotated;
        p.piece.rot = newRot;
        p.piece.x += kx;
        p.piece.y += ky;
        p.lastActionRotate = true;
        p.lastKickIdx = i;
        resetLockIfGrounded(p);
        broadcastMyPieceIfNeeded(side);
        return true;
      }
    }
    return false;
  }

  function hardDropSidePiece(side) {
    if (!game.running) return;
    const p = game.players[side];
    if (!p.piece) return;
    const gy = getGhostY(p.piece, p.minCol, p.maxCol);
    if (gy !== p.piece.y) {
      p.piece.y = gy;
      p.lastActionRotate = false;
    }
    lockSidePiece(side);
  }

  // Detector de Spins para T, Z, S, L e J!
  function detectSpinType(p) {
    const piece = p.piece;
    if (!piece || !p.lastActionRotate) return null;
    if (!['T', 'Z', 'S', 'L', 'J'].includes(piece.key)) return null;

    // Regra clássica dos 3 cantos para T-Spin
    if (piece.key === 'T') {
      const cx = piece.x + 1;
      const cy = piece.y + 1;
      const corners = [
        [cx - 1, cy - 1],
        [cx + 1, cy - 1],
        [cx - 1, cy + 1],
        [cx + 1, cy + 1]
      ];
      let blocked = 0;
      corners.forEach(([x, y]) => {
        if (isCellBlocked(x, y, p.minCol, p.maxCol)) blocked += 1;
      });
      if (blocked >= 3) return 'T-SPIN';
    }

    // Regra All-Spin (Immobile): peça girada e travada num encaixe sem poder subir nem ir pros lados
    const cantUp = !isValidPos(piece.matrix, piece.x, piece.y - 1, p.minCol, p.maxCol);
    const cantLeft = !isValidPos(piece.matrix, piece.x - 1, piece.y, p.minCol, p.maxCol);
    const cantRight = !isValidPos(piece.matrix, piece.x + 1, piece.y, p.minCol, p.maxCol);

    if (cantUp && (cantLeft || cantRight || p.lastKickIdx > 0)) {
      return `${piece.key}-SPIN`;
    }
    return null;
  }

  function showSpinCallout(text) {
    tetSpinBanner.textContent = `🌀 ${text}!`;
    tetSpinBanner.classList.remove('hidden');
    tetSpinBanner.classList.remove('pop');
    void tetSpinBanner.offsetWidth;
    tetSpinBanner.classList.add('pop');
    clearTimeout(game.spinBannerTimer);
    game.spinBannerTimer = setTimeout(() => {
      tetSpinBanner.classList.add('hidden');
    }, 1500);
  }

  function lockSidePiece(side) {
    const p = game.players[side];
    const piece = p.piece;
    if (!piece) return;

    const spinType = detectSpinType(p);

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
    p.lockAcc = 0;

    if (spinType) {
      showSpinCallout(spinType);
    }

    if (game.mode === 'online' && !game.isCoordinator) {
      DuoNet.send('tetris', {
        type: 'guest-lock',
        cells,
        color: piece.color,
        spinType
      });
    } else {
      evaluate20WideLineClearsAndSync(spinType);
    }

    if (game.running) {
      spawnPieceForSide(side);
    }
  }

  function evaluate20WideLineClearsAndSync(spinType = null) {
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

    let gained = 0;
    if (fullRows.length > 0) {
      const newGrid = game.grid.filter((_, rIdx) => !fullRows.includes(rIdx));
      while (newGrid.length < ROWS) {
        newGrid.unshift(Array(COLS).fill(null));
      }
      game.grid = newGrid;

      const ptsTable = [0, 200, 500, 900, 1600];
      gained = (ptsTable[fullRows.length] || fullRows.length * 450) * game.level;
      if (spinType) gained *= 2;

      game.score += gained;
      game.lines += fullRows.length;
      game.level = Math.floor(game.lines / 5) + 1;
      game.flashTimer = 14;
      updateHud();
      DuoNet.showToast(
        spinType
          ? `🌀 ${spinType} + LINHA DE 20! (+${gained} pts)`
          : `🔥 LINHA DE 20 QUEBRADA! (+${gained} pts)`
      );
    } else if (spinType) {
      gained = 150 * game.level;
      game.score += gained;
      updateHud();
    }

    if (game.mode === 'online' && game.isCoordinator) {
      DuoNet.send('tetris', {
        type: 'board-sync',
        grid: game.grid,
        score: game.score,
        lines: game.lines,
        level: game.level,
        cleared: fullRows.length,
        spinType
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
      tetLeftPlayerName.textContent = 'Jogador 1 (WASD + Q/E)';
      tetRightPlayerName.textContent = 'Jogador 2 (Setas + Z/C)';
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

  function resetPlayerInputs(p) {
    p.input = { left: false, right: false, down: false, horizDir: 0, dasAcc: 0, arrAcc: 0, softAcc: 0 };
  }

  function startMatch(mode, initiatedLocally = true) {
    game.mode = mode;
    game.grid = createEmptyGrid();
    game.score = 0;
    game.lines = 0;
    game.level = 1;
    game.running = true;

    ['left', 'right'].forEach((s) => {
      const p = game.players[s];
      p.piece = null;
      p.bag = [];
      p.nextKey = drawFromBag(p);
      resetPlayerInputs(p);
    });

    const st = DuoNet.getStatus();
    if (mode === 'online') {
      game.isCoordinator = st.connected ? st.isHost : true;
      if (initiatedLocally && st.connected) {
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

  // ==================== RENDERIZAÇÃO ====================
  function drawCell(context, gx, gy, color, alpha = 1, size = CELL) {
    if (gy < 0) return;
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

    ctx.fillStyle = 'rgba(139, 92, 246, 0.045)';
    ctx.fillRect(0, 0, 10 * CELL, ROWS * CELL);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.045)';
    ctx.fillRect(10 * CELL, 0, 10 * CELL, ROWS * CELL);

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

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, ROWS * CELL); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(COLS * CELL, y * CELL); ctx.stroke();
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(10 * CELL, 0);
    ctx.lineTo(10 * CELL, ROWS * CELL);
    ctx.stroke();
    ctx.restore();

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (game.grid[r][c]) {
          drawCell(ctx, c, r, game.grid[r][c], 1);
        }
      }
    }

    ['left', 'right'].forEach((side) => {
      const p = game.players[side];
      if (!p.piece) return;
      const ghostY = getGhostY(p.piece, p.minCol, p.maxCol);

      for (let r = 0; r < p.piece.matrix.length; r++) {
        for (let c = 0; c < p.piece.matrix[r].length; c++) {
          if (!p.piece.matrix[r][c]) continue;
          drawCell(ctx, p.piece.x + c, ghostY + r, p.piece.color, 0.18);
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

  // ==================== LOOP FLUIDO (DAS/ARR + GRAVIDADE + LOCK DELAY) ====================
  function stepPlayerPhysics(side, dt, dropInterval) {
    const p = game.players[side];
    if (!p.piece) return;

    // 1. Movimento horizontal fluido (DAS + ARR)
    if (p.input.horizDir !== 0) {
      p.input.dasAcc += dt;
      if (p.input.dasAcc >= DAS_MS) {
        p.input.arrAcc += dt;
        while (p.input.arrAcc >= ARR_MS) {
          p.input.arrAcc -= ARR_MS;
          if (!moveSidePiece(side, p.input.horizDir, 0)) break;
        }
      }
    }

    // 2. Soft Drop fluido
    if (p.input.down) {
      p.input.softAcc += dt;
      while (p.input.softAcc >= SOFT_DROP_MS) {
        p.input.softAcc -= SOFT_DROP_MS;
        if (!moveSidePiece(side, 0, 1)) break;
      }
    }

    // 3. Gravidade + Lock Delay
    if (isGrounded(p)) {
      p.lockAcc += dt;
      if (p.lockAcc >= LOCK_DELAY_MS) {
        lockSidePiece(side);
      }
    } else {
      p.lockAcc = 0;
      p.dropAcc += dt;
      if (p.dropAcc >= dropInterval) {
        p.dropAcc -= dropInterval;
        moveSidePiece(side, 0, 1);
      }
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(50, now - lastTime);
    lastTime = now;

    if (game.running) {
      const dropInterval = Math.max(120, 820 - (game.level - 1) * 65);
      if (game.mode === 'local') {
        stepPlayerPhysics('left', dt, dropInterval);
        stepPlayerPhysics('right', dt, dropInterval);
      } else {
        stepPlayerPhysics(game.mySide, dt, dropInterval);
      }
    }

    if (DuoHub.getCurrentTab() === 'tetris') {
      renderBoard();
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // ==================== CONTROLES DE TECLADO (CW, CCW, 180°, DAS) ====================
  function setHorizPress(side, dir, isDown) {
    const p = game.players[side];
    if (dir === -1) p.input.left = isDown;
    if (dir === 1) p.input.right = isDown;

    if (isDown) {
      p.input.horizDir = dir;
      p.input.dasAcc = 0;
      p.input.arrAcc = 0;
      moveSidePiece(side, dir, 0);
    } else {
      if (p.input.left && !p.input.right) p.input.horizDir = -1;
      else if (p.input.right && !p.input.left) p.input.horizDir = 1;
      else p.input.horizDir = 0;
      p.input.dasAcc = 0;
      p.input.arrAcc = 0;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (DuoHub.getCurrentTab() !== 'tetris' || !game.running) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (e.repeat) {
      // Impede repetição nativa do SO de interferir no DAS/ARR nem girar múltiplas vezes
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'KeyA', 'KeyD', 'KeyS', 'KeyW', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyC', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      return;
    }

    if (game.mode === 'online') {
      const s = game.mySide;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); setHorizPress(s, -1, true); }
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); setHorizPress(s, 1, true); }
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); game.players[s].input.down = true; moveSidePiece(s, 0, 1); }
      else if (e.code === 'ArrowUp' || e.code === 'KeyX' || e.code === 'KeyW') { e.preventDefault(); rotateSidePiece(s, 1); }
      else if (e.code === 'KeyZ' || e.code === 'KeyQ') { e.preventDefault(); rotateSidePiece(s, -1); }
      else if (e.code === 'KeyC' || e.code === 'KeyE') { e.preventDefault(); rotateSidePiece(s, 2); }
      else if (e.code === 'Space') { e.preventDefault(); hardDropSidePiece(s); }
    } else {
      // Local 2 Jogadores
      if (e.code === 'KeyA') { e.preventDefault(); setHorizPress('left', -1, true); }
      else if (e.code === 'KeyD') { e.preventDefault(); setHorizPress('left', 1, true); }
      else if (e.code === 'KeyS') { e.preventDefault(); game.players.left.input.down = true; moveSidePiece('left', 0, 1); }
      else if (e.code === 'KeyW') { e.preventDefault(); rotateSidePiece('left', 1); }
      else if (e.code === 'KeyQ') { e.preventDefault(); rotateSidePiece('left', -1); }
      else if (e.code === 'KeyE') { e.preventDefault(); rotateSidePiece('left', 2); }
      else if (e.code === 'ShiftLeft') { e.preventDefault(); hardDropSidePiece('left'); }

      else if (e.code === 'ArrowLeft') { e.preventDefault(); setHorizPress('right', -1, true); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); setHorizPress('right', 1, true); }
      else if (e.code === 'ArrowDown') { e.preventDefault(); game.players.right.input.down = true; moveSidePiece('right', 0, 1); }
      else if (e.code === 'ArrowUp') { e.preventDefault(); rotateSidePiece('right', 1); }
      else if (e.code === 'KeyZ') { e.preventDefault(); rotateSidePiece('right', -1); }
      else if (e.code === 'KeyC') { e.preventDefault(); rotateSidePiece('right', 2); }
      else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hardDropSidePiece('right'); }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (game.mode === 'online') {
      const s = game.mySide;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') setHorizPress(s, -1, false);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') setHorizPress(s, 1, false);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') game.players[s].input.down = false;
    } else {
      if (e.code === 'KeyA') setHorizPress('left', -1, false);
      else if (e.code === 'KeyD') setHorizPress('left', 1, false);
      else if (e.code === 'KeyS') game.players.left.input.down = false;
      else if (e.code === 'ArrowLeft') setHorizPress('right', -1, false);
      else if (e.code === 'ArrowRight') setHorizPress('right', 1, false);
      else if (e.code === 'ArrowDown') game.players.right.input.down = false;
    }
  });

  window.addEventListener('blur', () => {
    resetPlayerInputs(game.players.left);
    resetPlayerInputs(game.players.right);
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
      if (msg.spinType) showSpinCallout(msg.spinType);
      evaluate20WideLineClearsAndSync(msg.spinType || null);
    } else if (msg.type === 'board-sync') {
      game.grid = msg.grid;
      game.score = msg.score;
      game.lines = msg.lines;
      game.level = msg.level;
      if (msg.spinType) showSpinCallout(msg.spinType);
      if (msg.cleared > 0) {
        game.flashTimer = 14;
        DuoNet.showToast(
          msg.spinType ? `🌀 ${msg.spinType} + LINHA DE 20!` : `🔥 LINHA DE 20 QUEBRADA EM DUPLA!`
        );
      }
      updateHud();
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
