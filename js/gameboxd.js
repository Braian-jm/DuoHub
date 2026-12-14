(() => {
  'use strict';

  const STORAGE_KEY = 'duohub_gameboxd_v1';
  const UID_KEY = 'duohub_user_uid';

  let myUid = localStorage.getItem(UID_KEY);
  if (!myUid) {
    myUid = 'u_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem(UID_KEY, myUid);
  }

  const gbxGrid = document.getElementById('gbxGrid');
  const gbxStats = document.getElementById('gbxStats');
  const gbxFilterGroup = document.getElementById('gbxFilterGroup');
  const gbxSearch = document.getElementById('gbxSearch');
  const gbxSort = document.getElementById('gbxSort');
  const btnAddGameModal = document.getElementById('btnAddGameModal');

  // Modal
  const gbxModalBackdrop = document.getElementById('gbxModalBackdrop');
  const gbxModalTitle = document.getElementById('gbxModalTitle');
  const btnCloseGbxModal = document.getElementById('btnCloseGbxModal');
  const btnCancelGbxModal = document.getElementById('btnCancelGbxModal');
  const btnDeleteGbxGame = document.getElementById('btnDeleteGbxGame');
  const gbxForm = document.getElementById('gbxForm');

  const gbxEditId = document.getElementById('gbxEditId');
  const gbxTitleInput = document.getElementById('gbxTitleInput');
  const gbxStatusInput = document.getElementById('gbxStatusInput');
  const gbxGenreInput = document.getElementById('gbxGenreInput');
  const gbxCoverUrlInput = document.getElementById('gbxCoverUrlInput');
  const gbxCoverFileInput = document.getElementById('gbxCoverFileInput');
  const gbxReviewerName = document.getElementById('gbxReviewerName');
  const gbxMyRating = document.getElementById('gbxMyRating');
  const gbxMyRatingVal = document.getElementById('gbxMyRatingVal');
  const gbxMyFav = document.getElementById('gbxMyFav');
  const gbxMyReview = document.getElementById('gbxMyReview');

  let currentFilter = 'all';
  let uploadedCoverDataUrl = null;

  const STATUS_META = {
    playing: { label: 'Jogando', cls: 'st-playing' },
    completed: { label: 'Zerado', cls: 'st-completed' },
    backlog: { label: 'Queremos Jogar', cls: 'st-backlog' },
    dropped: { label: 'Dropado', cls: 'st-dropped' }
  };

  function getStarterGames() {
    return [
      {
        id: 'starter_ittakestwo',
        title: 'It Takes Two',
        genre: 'Co-op Aventura • PC',
        status: 'completed',
        cover: '',
        createdAt: Date.now() - 86400000 * 3,
        updatedAt: Date.now() - 86400000 * 3,
        reviews: {}
      },
      {
        id: 'starter_bg3',
        title: "Baldur's Gate 3",
        genre: 'RPG Tático • Co-op',
        status: 'playing',
        cover: '',
        createdAt: Date.now() - 86400000 * 2,
        updatedAt: Date.now() - 86400000 * 2,
        reviews: {}
      },
      {
        id: 'starter_splitfiction',
        title: 'Split Fiction',
        genre: 'Co-op Ação • Backlog',
        status: 'backlog',
        cover: '',
        createdAt: Date.now() - 86400000,
        updatedAt: Date.now() - 86400000,
        reviews: {}
      }
    ];
  }

  let games = [];
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    games = saved ? JSON.parse(saved) : getStarterGames();
  } catch {
    games = getStarterGames();
  }

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(games));
  }

  function calcAvgRating(game) {
    const revs = Object.values(game.reviews || {}).filter((r) => typeof r.rating === 'number' && r.rating > 0);
    if (!revs.length) return 0;
    const sum = revs.reduce((acc, r) => acc + r.rating, 0);
    return sum / revs.length;
  }

  function formatStars(num) {
    if (!num || num <= 0) return 'Sem nota';
    const full = Math.floor(num);
    const half = num % 1 >= 0.5 ? '½' : '';
    return '★'.repeat(full) + half + ` (${num.toFixed(1)})`;
  }

  function coverGradientForTitle(title) {
    let hash = 0;
    for (let i = 0; i < title.length; i++) {
      hash = title.charCodeAt(i) + ((hash << 5) - hash);
    }
    const h1 = Math.abs(hash) % 360;
    const h2 = (h1 + 52) % 360;
    return `linear-gradient(145deg, hsl(${h1}, 62%, 28%), hsl(${h2}, 68%, 14%))`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function render() {
    // Estatísticas do topo
    const total = games.length;
    const completed = games.filter((g) => g.status === 'completed').length;
    const playing = games.filter((g) => g.status === 'playing').length;
    gbxStats.innerHTML = `
      <div class="gbx-stat-chip"><strong>${total}</strong><span>Jogos</span></div>
      <div class="gbx-stat-chip"><strong>${playing}</strong><span>Jogando</span></div>
      <div class="gbx-stat-chip"><strong>${completed}</strong><span>Zerados</span></div>
    `;

    const query = (gbxSearch.value || '').trim().toLowerCase();
    const sortBy = gbxSort.value;

    let list = games.filter((g) => {
      if (currentFilter !== 'all' && g.status !== currentFilter) return false;
      if (query && !g.title.toLowerCase().includes(query) && !(g.genre || '').toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'rating') return calcAvgRating(b) - calcAvgRating(a);
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'pt-BR');
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    if (!list.length) {
      gbxGrid.innerHTML = `
        <div class="gbx-empty">
          <h3>Nenhum jogo encontrado</h3>
          <p>Clique em "+ Adicionar Jogo" para registrar um jogo e dar a nota de vocês dois!</p>
        </div>
      `;
      return;
    }

    gbxGrid.innerHTML = list
      .map((game) => {
        const st = STATUS_META[game.status] || STATUS_META.backlog;
        const avg = calcAvgRating(game);
        const revEntries = Object.entries(game.reviews || {});
        const myRev = (game.reviews || {})[myUid];

        const coverBlock = game.cover
          ? `<img src="${escapeHtml(game.cover)}" alt="${escapeHtml(game.title)}" class="gbx-cover-img" loading="lazy" />`
          : `<div class="gbx-cover-fallback" style="background:${coverGradientForTitle(game.title)}">
               <span>${escapeHtml(game.title)}</span>
             </div>`;

        const reviewsHtml = revEntries.length
          ? revEntries
              .map(([uid, rev]) => {
                const isMe = uid === myUid;
                return `
                  <div class="gbx-rev-item ${isMe ? 'rev-me' : 'rev-friend'}">
                    <div class="gbx-rev-head">
                      <strong>${escapeHtml(rev.authorName || (isMe ? 'Você' : 'Amigo'))}</strong>
                      <span class="gbx-rev-stars">${formatStars(rev.rating)} ${rev.fav ? '<span class="heart-fav">♥</span>' : ''}</span>
                    </div>
                    ${rev.text ? `<p class="gbx-rev-text">“${escapeHtml(rev.text)}”</p>` : ''}
                  </div>
                `;
              })
              .join('')
          : `<p class="muted-hint">Nenhuma review escrita ainda. Seja o primeiro a avaliar!</p>`;

        return `
          <article class="gbx-card" data-id="${escapeHtml(game.id)}">
            <div class="gbx-card-poster">
              ${coverBlock}
              <span class="gbx-status-badge ${st.cls}">${st.label}</span>
              ${avg > 0 ? `<span class="gbx-avg-badge">★ ${avg.toFixed(1)}</span>` : ''}
            </div>
            <div class="gbx-card-body">
              <div class="gbx-card-title-row">
                <h3>${escapeHtml(game.title)}</h3>
                ${game.genre ? `<span class="gbx-genre">${escapeHtml(game.genre)}</span>` : ''}
              </div>
              <div class="gbx-reviews-stack">
                ${reviewsHtml}
              </div>
              <div class="gbx-card-footer">
                <button class="btn btn-secondary btn-sm btn-edit-gbx" data-id="${escapeHtml(game.id)}">
                  ${myRev ? '✎ Editar Minha Review / Jogo' : '★ Dar Minha Nota & Review'}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    gbxGrid.querySelectorAll('.btn-edit-gbx').forEach((btn) => {
      btn.addEventListener('click', () => openModalForGame(btn.dataset.id));
    });
  }

  // ==================== MODAL ADICIONAR / AVALIAR ====================
  function openModalForGame(gameId = null) {
    const netStatus = DuoNet.getStatus();
    gbxReviewerName.textContent = netStatus.myNickname;
    uploadedCoverDataUrl = null;
    gbxCoverFileInput.value = '';

    if (!gameId) {
      gbxModalTitle.textContent = 'Adicionar Jogo ao Gameboxd';
      gbxEditId.value = '';
      gbxTitleInput.value = '';
      gbxStatusInput.value = 'playing';
      gbxGenreInput.value = '';
      gbxCoverUrlInput.value = '';
      gbxMyRating.value = '0';
      gbxMyRatingVal.textContent = 'Sem nota';
      gbxMyFav.checked = false;
      gbxMyReview.value = '';
      btnDeleteGbxGame.classList.add('hidden');
    } else {
      const g = games.find((x) => x.id === gameId);
      if (!g) return;
      gbxModalTitle.textContent = `Avaliar / Editar: ${g.title}`;
      gbxEditId.value = g.id;
      gbxTitleInput.value = g.title;
      gbxStatusInput.value = g.status || 'playing';
      gbxGenreInput.value = g.genre || '';
      gbxCoverUrlInput.value = g.cover && !g.cover.startsWith('data:') ? g.cover : '';
      if (g.cover && g.cover.startsWith('data:')) {
        uploadedCoverDataUrl = g.cover;
      }

      const myRev = (g.reviews || {})[myUid];
      const ratingNum = myRev && typeof myRev.rating === 'number' ? myRev.rating : 4.5;
      gbxMyRating.value = String(ratingNum);
      gbxMyRatingVal.textContent = ratingNum > 0 ? `${ratingNum.toFixed(1)} ★` : 'Sem nota';
      gbxMyFav.checked = Boolean(myRev && myRev.fav);
      gbxMyReview.value = (myRev && myRev.text) || '';
      btnDeleteGbxGame.classList.remove('hidden');
    }

    gbxModalBackdrop.classList.remove('hidden');
  }

  function closeModal() {
    gbxModalBackdrop.classList.add('hidden');
  }

  gbxMyRating.addEventListener('input', () => {
    const v = Number(gbxMyRating.value);
    gbxMyRatingVal.textContent = v > 0 ? `${v.toFixed(1)} ★` : 'Sem nota';
  });

  gbxCoverFileInput.addEventListener('change', async () => {
    const file = gbxCoverFileInput.files && gbxCoverFileInput.files[0];
    if (!file) return;
    try {
      uploadedCoverDataUrl = await DuoNet.resizeImageFile(file, 360, 0.8);
      gbxCoverUrlInput.value = '';
      DuoNet.showToast('Capa carregada e otimizada para sincronização!');
    } catch {
      DuoNet.showToast('Não foi possível processar essa imagem.');
    }
  });

  gbxForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = gbxTitleInput.value.trim();
    if (!title) return;

    const now = Date.now();
    const editId = gbxEditId.value;
    let target = editId ? games.find((x) => x.id === editId) : null;

    if (!target) {
      target = {
        id: 'g_' + Math.random().toString(36).slice(2, 10) + now.toString(36),
        createdAt: now,
        reviews: {}
      };
      games.unshift(target);
    }

    target.title = title;
    target.status = gbxStatusInput.value;
    target.genre = gbxGenreInput.value.trim();
    const urlVal = gbxCoverUrlInput.value.trim();
    if (urlVal) {
      target.cover = urlVal;
    } else if (uploadedCoverDataUrl) {
      target.cover = uploadedCoverDataUrl;
    } else if (!editId) {
      target.cover = '';
    }
    target.updatedAt = now;

    const ratingNum = Number(gbxMyRating.value);
    const reviewText = gbxMyReview.value.trim();
    const fav = gbxMyFav.checked;

    if (ratingNum > 0 || reviewText || fav) {
      target.reviews = target.reviews || {};
      target.reviews[myUid] = {
        authorName: DuoNet.getStatus().myNickname,
        rating: ratingNum,
        fav,
        text: reviewText,
        updatedAt: now
      };
    }

    persist();
    render();
    closeModal();

    DuoNet.send('gbx', { type: 'upsert', game: target });
    DuoNet.showToast(`"${target.title}" salvo no Gameboxd!`);
  });

  btnDeleteGbxGame.addEventListener('click', () => {
    const id = gbxEditId.value;
    if (!id) return;
    games = games.filter((g) => g.id !== id);
    persist();
    render();
    closeModal();
    DuoNet.send('gbx', { type: 'delete', id });
    DuoNet.showToast('Jogo removido da lista.');
  });

  btnAddGameModal.addEventListener('click', () => openModalForGame(null));
  btnCloseGbxModal.addEventListener('click', closeModal);
  btnCancelGbxModal.addEventListener('click', closeModal);
  gbxModalBackdrop.addEventListener('click', (e) => {
    if (e.target === gbxModalBackdrop) closeModal();
  });

  gbxFilterGroup.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      gbxFilterGroup.querySelectorAll('.pill-btn').forEach((b) => b.classList.toggle('active', b === btn));
      render();
    });
  });

  gbxSearch.addEventListener('input', render);
  gbxSort.addEventListener('change', render);

  // ==================== SINCRONIZAÇÃO P2P AUTOMÁTICA ====================
  function mergeIncomingGame(inc) {
    if (!inc || !inc.id) return;
    const existing = games.find((g) => g.id === inc.id);
    if (!existing) {
      games.push(inc);
      return;
    }
    if ((inc.updatedAt || 0) >= (existing.updatedAt || 0)) {
      existing.title = inc.title;
      existing.status = inc.status;
      existing.genre = inc.genre;
      if (inc.cover) existing.cover = inc.cover;
      existing.updatedAt = inc.updatedAt;
    }
    existing.reviews = existing.reviews || {};
    Object.entries(inc.reviews || {}).forEach(([uid, rev]) => {
      const cur = existing.reviews[uid];
      if (!cur || (rev.updatedAt || 0) >= (cur.updatedAt || 0)) {
        existing.reviews[uid] = rev;
      }
    });
  }

  DuoNet.on('peer-ready', () => {
    DuoNet.send('gbx', { type: 'full-sync', games });
  });

  DuoNet.on('gbx', (msg) => {
    if (!msg) return;
    if (msg.type === 'full-sync' && Array.isArray(msg.games)) {
      msg.games.forEach(mergeIncomingGame);
      persist();
      render();
    } else if (msg.type === 'upsert' && msg.game) {
      mergeIncomingGame(msg.game);
      persist();
      render();
      DuoNet.showToast(`${DuoNet.getStatus().friendNickname} atualizou "${msg.game.title}" no Gameboxd!`);
    } else if (msg.type === 'delete' && msg.id) {
      games = games.filter((g) => g.id !== msg.id);
      persist();
      render();
    }
  });

  render();
})();
