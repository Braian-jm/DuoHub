(() => {
  'use strict';

  const navTabs = document.querySelectorAll('.nav-tab');
  const tabViews = document.querySelectorAll('.tab-view');
  const topbar = document.getElementById('topbar');
  const btnToggleTopbar = document.getElementById('btnToggleTopbar');
  const btnShowTopbar = document.getElementById('btnShowTopbar');
  const btnFullscreenApp = document.getElementById('btnFullscreenApp');

  const roomModalBackdrop = document.getElementById('roomModalBackdrop');
  const btnOpenRoomModal = document.getElementById('btnOpenRoomModal');
  const btnConnectFriendCard = document.getElementById('btnConnectFriendCard');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const inputNickname = document.getElementById('inputNickname');
  const btnCreateRoom = document.getElementById('btnCreateRoom');
  const createdRoomInfo = document.getElementById('createdRoomInfo');
  const modalRoomCode = document.getElementById('modalRoomCode');
  const btnCopyCodeModal = document.getElementById('btnCopyCodeModal');
  const btnCopyLinkModal = document.getElementById('btnCopyLinkModal');
  const inputJoinCode = document.getElementById('inputJoinCode');
  const btnJoinRoom = document.getElementById('btnJoinRoom');
  const btnDisconnectRoom = document.getElementById('btnDisconnectRoom');

  const roomStatusText = document.getElementById('roomStatusText');
  const peerBadge = document.getElementById('peerBadge');
  const quickCodeBox = document.getElementById('quickCodeBox');
  const activeRoomCode = document.getElementById('activeRoomCode');
  const btnCopyInvite = document.getElementById('btnCopyInvite');
  const modalStatusDot = document.getElementById('modalStatusDot');
  const modalStatusMsg = document.getElementById('modalStatusMsg');

  let currentTab = 'duoscreen';

  function switchTab(tabId) {
    currentTab = tabId;
    navTabs.forEach((b) => b.classList.toggle('active', b.dataset.tab === tabId));
    tabViews.forEach((v) => v.classList.toggle('active', v.id === `view-${tabId}`));
    window.dispatchEvent(new CustomEvent('duohub:tabchange', { detail: { tab: tabId } }));
  }

  navTabs.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Topbar ocultável e Tela Cheia
  btnToggleTopbar.addEventListener('click', () => {
    topbar.classList.add('collapsed');
    btnShowTopbar.classList.remove('hidden');
    setTimeout(() => window.dispatchEvent(new Event('resize')), 230);
  });

  btnShowTopbar.addEventListener('click', () => {
    topbar.classList.remove('collapsed');
    btnShowTopbar.classList.add('hidden');
    setTimeout(() => window.dispatchEvent(new Event('resize')), 230);
  });

  btnFullscreenApp.addEventListener('click', async () => {
    try {
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      else await document.exitFullscreen();
    } catch {
      DuoNet.showToast('Não foi possível alternar tela cheia.');
    }
  });

  // Modal de Conexão P2P
  function openRoomModal() {
    roomModalBackdrop.classList.remove('hidden');
  }
  function closeRoomModal() {
    roomModalBackdrop.classList.add('hidden');
  }

  btnOpenRoomModal.addEventListener('click', openRoomModal);
  if (btnConnectFriendCard) btnConnectFriendCard.addEventListener('click', openRoomModal);
  btnCloseModal.addEventListener('click', closeRoomModal);
  roomModalBackdrop.addEventListener('click', (e) => {
    if (e.target === roomModalBackdrop) closeRoomModal();
  });

  inputNickname.value = DuoNet.getStatus().myNickname;
  inputNickname.addEventListener('change', () => {
    DuoNet.setNickname(inputNickname.value);
  });

  btnCreateRoom.addEventListener('click', () => {
    DuoNet.setNickname(inputNickname.value);
    DuoNet.createRoom();
  });

  btnJoinRoom.addEventListener('click', () => {
    DuoNet.setNickname(inputNickname.value);
    DuoNet.joinRoom(inputJoinCode.value);
  });

  inputJoinCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      DuoNet.setNickname(inputNickname.value);
      DuoNet.joinRoom(inputJoinCode.value);
    }
  });

  btnDisconnectRoom.addEventListener('click', () => {
    DuoNet.disconnect();
  });

  async function copyToClipboard(text, msg) {
    try {
      await navigator.clipboard.writeText(text);
      DuoNet.showToast(msg);
    } catch {
      DuoNet.showToast('Copie: ' + text);
    }
  }

  btnCopyCodeModal.addEventListener('click', () => {
    const st = DuoNet.getStatus();
    if (st.roomCode) copyToClipboard(st.roomCode, `Código ${st.roomCode} copiado!`);
  });

  btnCopyLinkModal.addEventListener('click', () => {
    copyToClipboard(DuoNet.getInviteLink(), 'Link de convite copiado!');
  });

  btnCopyInvite.addEventListener('click', () => {
    copyToClipboard(DuoNet.getInviteLink(), 'Link de convite copiado!');
  });

  // Escuta status global da sala
  DuoNet.on('room-created', (code) => {
    modalRoomCode.textContent = code;
    createdRoomInfo.classList.remove('hidden');
  });

  DuoNet.on('conn-message', (msg) => {
    modalStatusMsg.textContent = msg;
  });

  DuoNet.on('status', (st) => {
    if (st.connected) {
      peerBadge.className = 'status-pill online';
      peerBadge.textContent = 'Conectado';
      modalStatusDot.className = 'dot-status online';
      roomStatusText.textContent = `Com ${st.friendNickname}`;
      activeRoomCode.textContent = st.roomCode || 'P2P';
      quickCodeBox.classList.remove('hidden');
      btnDisconnectRoom.classList.remove('hidden');
    } else if (st.roomCode) {
      peerBadge.className = 'status-pill waiting';
      peerBadge.textContent = 'Aguardando';
      modalStatusDot.className = 'dot-status waiting';
      roomStatusText.textContent = 'Aguardando amigo';
      activeRoomCode.textContent = st.roomCode;
      quickCodeBox.classList.remove('hidden');
      btnDisconnectRoom.classList.remove('hidden');
    } else {
      peerBadge.className = 'status-pill offline';
      peerBadge.textContent = 'Offline';
      modalStatusDot.className = 'dot-status';
      roomStatusText.textContent = 'Conectar com Amigo';
      quickCodeBox.classList.add('hidden');
      btnDisconnectRoom.classList.add('hidden');
      createdRoomInfo.classList.add('hidden');
    }
  });

  // Auto-join via ?sala=CODIGO (aguarda biblioteca MQTT carregar)
  window.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('sala');
    if (invite) {
      inputJoinCode.value = invite.toUpperCase();
      let tries = 0;
      const waitLib = setInterval(() => {
        tries += 1;
        if (typeof window.mqtt !== 'undefined') {
          clearInterval(waitLib);
          DuoNet.joinRoom(invite);
        } else if (tries >= 25) {
          clearInterval(waitLib);
          DuoNet.showToast('Erro ao carregar rede. Verifique sua conexão e recarregue.');
        }
      }, 200);
    }
  });

  // ==================== TEMA & PLANO DE FUNDO ====================
  const THEME_STORAGE_KEY = 'duohub_theme_v1';
  const btnOpenThemeModal = document.getElementById('btnOpenThemeModal');
  const themeModalBackdrop = document.getElementById('themeModalBackdrop');
  const btnCloseThemeModal = document.getElementById('btnCloseThemeModal');
  const btnCloseThemeDone = document.getElementById('btnCloseThemeDone');
  const btnResetTheme = document.getElementById('btnResetTheme');

  const themeColorPrimary = document.getElementById('themeColorPrimary');
  const themeColorPrimaryHex = document.getElementById('themeColorPrimaryHex');
  const themeColorSecondary = document.getElementById('themeColorSecondary');
  const themeColorSecondaryHex = document.getElementById('themeColorSecondaryHex');
  const themePresetBtns = document.querySelectorAll('#themePresetsGrid .theme-preset-btn');
  const bgPresetBtns = document.querySelectorAll('#bgPresetsGrid .pill-btn');

  const bgSolidRow = document.getElementById('bgSolidRow');
  const themeBgSolidColor = document.getElementById('themeBgSolidColor');
  const bgImageRow = document.getElementById('bgImageRow');
  const themeBgImageUrl = document.getElementById('themeBgImageUrl');
  const themeBgImageFile = document.getElementById('themeBgImageFile');
  const themeBgDim = document.getElementById('themeBgDim');
  const themeBgDimVal = document.getElementById('themeBgDimVal');

  const THEME_PRESETS = {
    indigo: { primary: '#3b82f6', secondary: '#8b5cf6' },
    emerald: { primary: '#06b6d4', secondary: '#10b981' },
    crimson: { primary: '#ef4444', secondary: '#f97316' },
    synth: { primary: '#ec4899', secondary: '#8b5cf6' },
    amber: { primary: '#f59e0b', secondary: '#eab308' }
  };

  const DEFAULT_THEME = {
    primary: '#3b82f6',
    secondary: '#8b5cf6',
    bgMode: 'grid',
    solidColor: '#090b10',
    imageUrl: '',
    imageDim: 55
  };

  let themeCfg = { ...DEFAULT_THEME };
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    if (savedTheme) themeCfg = { ...DEFAULT_THEME, ...JSON.parse(savedTheme) };
  } catch {}

  function hexToRgba(hex, alpha) {
    const clean = (hex || '#3b82f6').replace('#', '');
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const n = parseInt(full, 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function applyTheme(save = true) {
    const root = document.documentElement;
    root.style.setProperty('--accent-me', themeCfg.primary);
    root.style.setProperty('--accent-me-glow', hexToRgba(themeCfg.primary, 0.28));
    root.style.setProperty('--accent-friend', themeCfg.secondary);
    root.style.setProperty('--accent-friend-glow', hexToRgba(themeCfg.secondary, 0.28));
    root.style.setProperty('--border-active', hexToRgba(themeCfg.primary, 0.58));

    const body = document.body;
    body.style.backgroundColor = themeCfg.bgMode === 'solid' ? themeCfg.solidColor : '#090b10';

    if (themeCfg.bgMode === 'grid') {
      body.style.backgroundImage = `
        radial-gradient(circle at 15% 20%, ${hexToRgba(themeCfg.secondary, 0.11)} 0%, transparent 45%),
        radial-gradient(circle at 85% 80%, ${hexToRgba(themeCfg.primary, 0.11)} 0%, transparent 45%),
        linear-gradient(rgba(255, 255, 255, 0.018) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255, 255, 255, 0.018) 1px, transparent 1px)
      `;
      body.style.backgroundSize = '100% 100%, 100% 100%, 36px 36px, 36px 36px';
      body.style.backgroundPosition = 'center';
    } else if (themeCfg.bgMode === 'aurora') {
      body.style.backgroundImage = `
        radial-gradient(ellipse at 20% 10%, ${hexToRgba(themeCfg.secondary, 0.34)} 0%, transparent 55%),
        radial-gradient(ellipse at 80% 90%, ${hexToRgba(themeCfg.primary, 0.34)} 0%, transparent 55%),
        radial-gradient(circle at 50% 50%, rgba(15, 23, 42, 0.9) 0%, #05070c 100%)
      `;
      body.style.backgroundSize = 'cover';
    } else if (themeCfg.bgMode === 'sunset') {
      body.style.backgroundImage = `
        linear-gradient(155deg, ${hexToRgba(themeCfg.secondary, 0.32)} 0%, #110b22 48%, ${hexToRgba(themeCfg.primary, 0.28)} 100%)
      `;
      body.style.backgroundSize = 'cover';
    } else if (themeCfg.bgMode === 'solid') {
      body.style.backgroundImage = 'none';
    } else if (themeCfg.bgMode === 'image') {
      if (themeCfg.imageUrl) {
        const dim = (Number(themeCfg.imageDim) || 55) / 100;
        body.style.backgroundImage = `linear-gradient(rgba(5, 7, 12, ${dim}), rgba(5, 7, 12, ${dim})), url("${themeCfg.imageUrl}")`;
        body.style.backgroundSize = 'cover';
        body.style.backgroundPosition = 'center';
      } else {
        body.style.backgroundImage = 'none';
      }
    }

    // Sincroniza controles do modal
    themeColorPrimary.value = themeCfg.primary;
    themeColorPrimaryHex.textContent = themeCfg.primary;
    themeColorSecondary.value = themeCfg.secondary;
    themeColorSecondaryHex.textContent = themeCfg.secondary;
    themeBgSolidColor.value = themeCfg.solidColor;
    themeBgDim.value = String(themeCfg.imageDim);
    themeBgDimVal.textContent = `${themeCfg.imageDim}%`;
    if (themeCfg.imageUrl && !themeCfg.imageUrl.startsWith('data:')) {
      themeBgImageUrl.value = themeCfg.imageUrl;
    }

    bgPresetBtns.forEach((b) => b.classList.toggle('active', b.dataset.bg === themeCfg.bgMode));
    bgSolidRow.classList.toggle('hidden', themeCfg.bgMode !== 'solid');
    bgImageRow.classList.toggle('hidden', themeCfg.bgMode !== 'image');

    if (save) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(themeCfg));
      } catch {
        DuoNet.showToast('Imagem muito grande para salvar no cache local, mas está aplicada agora!');
      }
    }
  }

  btnOpenThemeModal.addEventListener('click', () => themeModalBackdrop.classList.remove('hidden'));
  btnCloseThemeModal.addEventListener('click', () => themeModalBackdrop.classList.add('hidden'));
  btnCloseThemeDone.addEventListener('click', () => themeModalBackdrop.classList.add('hidden'));
  themeModalBackdrop.addEventListener('click', (e) => {
    if (e.target === themeModalBackdrop) themeModalBackdrop.classList.add('hidden');
  });

  themePresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = THEME_PRESETS[btn.dataset.preset];
      if (!p) return;
      themeCfg.primary = p.primary;
      themeCfg.secondary = p.secondary;
      applyTheme(true);
    });
  });

  themeColorPrimary.addEventListener('input', () => {
    themeCfg.primary = themeColorPrimary.value;
    applyTheme(true);
  });

  themeColorSecondary.addEventListener('input', () => {
    themeCfg.secondary = themeColorSecondary.value;
    applyTheme(true);
  });

  bgPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      themeCfg.bgMode = btn.dataset.bg;
      applyTheme(true);
    });
  });

  themeBgSolidColor.addEventListener('input', () => {
    themeCfg.solidColor = themeBgSolidColor.value;
    themeCfg.bgMode = 'solid';
    applyTheme(true);
  });

  themeBgImageUrl.addEventListener('change', () => {
    themeCfg.imageUrl = themeBgImageUrl.value.trim();
    themeCfg.bgMode = 'image';
    applyTheme(true);
  });

  themeBgImageFile.addEventListener('change', async () => {
    const file = themeBgImageFile.files && themeBgImageFile.files[0];
    if (!file) return;
    try {
      themeCfg.imageUrl = await DuoNet.resizeImageFile(file, 1440, 0.82);
      themeCfg.bgMode = 'image';
      themeBgImageUrl.value = '';
      applyTheme(true);
      DuoNet.showToast('Plano de fundo aplicado!');
    } catch {
      DuoNet.showToast('Erro ao carregar imagem de fundo.');
    }
  });

  themeBgDim.addEventListener('input', () => {
    themeCfg.imageDim = Number(themeBgDim.value);
    applyTheme(true);
  });

  btnResetTheme.addEventListener('click', () => {
    themeCfg = { ...DEFAULT_THEME };
    themeBgImageUrl.value = '';
    applyTheme(true);
    DuoNet.showToast('Tema restaurado para o padrão.');
  });

  applyTheme(false);

  window.DuoHub = {
    getCurrentTab: () => currentTab,
    switchTab,
    openRoomModal
  };
})();
