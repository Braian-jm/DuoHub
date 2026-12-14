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

  // Auto-join via ?sala=CODIGO (aguarda PeerJS da CDN carregar)
  window.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('sala');
    if (invite) {
      inputJoinCode.value = invite.toUpperCase();
      let tries = 0;
      const waitPeer = setInterval(() => {
        tries += 1;
        if (typeof window.Peer !== 'undefined') {
          clearInterval(waitPeer);
          DuoNet.joinRoom(invite);
        } else if (tries >= 25) {
          clearInterval(waitPeer);
          DuoNet.showToast('Erro ao carregar PeerJS. Verifique sua conexão e recarregue.');
        }
      }, 200);
    }
  });

  window.DuoHub = {
    getCurrentTab: () => currentTab,
    switchTab,
    openRoomModal
  };
})();
