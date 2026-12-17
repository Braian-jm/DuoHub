(() => {
  'use strict';

  const desktop = document.getElementById('desktop');
  const splitDivider = document.getElementById('splitDivider');
  const snapPreview = document.getElementById('snapPreview');
  const minimizedTray = document.getElementById('minimizedTray');

  const winFriendEl = document.getElementById('winFriend');
  const winMeEl = document.getElementById('winMe');
  const friendVideo = document.getElementById('friendVideo');
  const myVideo = document.getElementById('myVideo');
  const friendPlaceholder = document.getElementById('friendPlaceholder');
  const myPlaceholder = document.getElementById('myPlaceholder');
  const friendWinTitle = document.getElementById('friendWinTitle');
  const friendResBadge = document.getElementById('friendResBadge');
  const myResBadge = document.getElementById('myResBadge');

  const btnSelectMyScreenTop = document.getElementById('btnSelectMyScreenTop');
  const btnSelectMyScreenCard = document.getElementById('btnSelectMyScreenCard');
  const btnChangeMyScreen = document.getElementById('btnChangeMyScreen');
  const btnStopMyScreen = document.getElementById('btnStopMyScreen');
  const chkShareToFriend = document.getElementById('chkShareToFriend');

  const btnCaptureLocalFriend = document.getElementById('btnCaptureLocalFriend');
  const btnLocalFriendCard = document.getElementById('btnLocalFriendCard');
  const btnPipFriend = document.getElementById('btnPipFriend');
  const btnRefreshFriendVideo = document.getElementById('btnRefreshFriendVideo');
  const btnMuteFriend = document.getElementById('btnMuteFriend');
  const friendVolume = document.getElementById('friendVolume');
  const iconVolOn = document.getElementById('iconVolOn');
  const iconVolOff = document.getElementById('iconVolOff');

  const layoutBtns = document.querySelectorAll('#view-duoscreen .layout-btn');
  const btnSwapWindows = document.getElementById('btnSwapWindows');

  const GAP = 10;
  const MIN_W = 240;
  const MIN_H = 160;
  let topZ = 10;

  let myStream = null;
  let localFriendStream = null;

  const wm = {
    swapped: false,
    splitMode: true,
    splitRatio: 0.5,
    activeLayoutName: '50-50',
    windows: {
      friend: {
        id: 'friend',
        title: 'Tela do Amigo',
        el: winFriendEl,
        x: 10, y: 10, w: 480, h: 360, z: 10,
        minimized: false, maximized: false, prevRect: null
      },
      me: {
        id: 'me',
        title: 'Minha Tela',
        el: winMeEl,
        x: 500, y: 10, w: 480, h: 360, z: 11,
        minimized: false, maximized: false, prevRect: null
      }
    }
  };

  function getDesktopRect() {
    return desktop.getBoundingClientRect();
  }

  function focusWindow(winKey) {
    const target = wm.windows[winKey];
    if (!target) return;
    topZ += 1;
    target.z = topZ;
    Object.values(wm.windows).forEach((w) => {
      w.el.style.zIndex = String(w.z);
      w.el.classList.toggle('active-window', w.id === winKey);
    });
  }

  function renderWindow(winKey, animate = false) {
    const w = wm.windows[winKey];
    if (animate) {
      w.el.classList.add('smooth-layout');
      setTimeout(() => w.el.classList.remove('smooth-layout'), 240);
    }
    w.el.style.left = `${Math.round(w.x)}px`;
    w.el.style.top = `${Math.round(w.y)}px`;
    w.el.style.width = `${Math.round(w.w)}px`;
    w.el.style.height = `${Math.round(w.h)}px`;
    w.el.style.zIndex = String(w.z);
    w.el.classList.toggle('minimized', w.minimized);
  }

  function updateSplitDividerUI() {
    const bothVisible = !wm.windows.friend.minimized && !wm.windows.me.minimized;
    if (wm.splitMode && bothVisible) {
      const rect = getDesktopRect();
      splitDivider.style.left = `${Math.round(rect.width * wm.splitRatio)}px`;
      splitDivider.classList.remove('hidden');
    } else {
      splitDivider.classList.add('hidden');
    }
  }

  function setLayoutHighlight(name) {
    wm.activeLayoutName = name;
    layoutBtns.forEach((b) => b.classList.toggle('active', b.dataset.layout === name));
  }

  function updateMinimizedTray() {
    minimizedTray.innerHTML = '';
    Object.values(wm.windows).forEach((w) => {
      if (!w.minimized) return;
      const btn = document.createElement('button');
      btn.className = 'tray-restore-btn';
      btn.textContent = `Restaurar: ${w.title}`;
      btn.addEventListener('click', () => {
        w.minimized = false;
        renderWindow(w.id, true);
        focusWindow(w.id);
        updateMinimizedTray();
        updateSplitDividerUI();
      });
      minimizedTray.appendChild(btn);
    });
  }

  function applySplitLayout(ratio, animate = true, layoutName = null) {
    const rect = getDesktopRect();
    if (rect.width < 100 || rect.height < 100) return;

    wm.splitMode = true;
    wm.splitRatio = Math.min(0.84, Math.max(0.16, ratio));

    const leftKey = wm.swapped ? 'me' : 'friend';
    const rightKey = wm.swapped ? 'friend' : 'me';
    const leftWin = wm.windows[leftKey];
    const rightWin = wm.windows[rightKey];

    leftWin.minimized = false;
    rightWin.minimized = false;
    leftWin.maximized = false;
    rightWin.maximized = false;

    const splitX = Math.round(rect.width * wm.splitRatio);
    const innerH = Math.max(MIN_H, rect.height - GAP * 2);

    leftWin.x = GAP;
    leftWin.y = GAP;
    leftWin.w = Math.max(MIN_W, splitX - GAP - 6);
    leftWin.h = innerH;

    rightWin.x = splitX + 6;
    rightWin.y = GAP;
    rightWin.w = Math.max(MIN_W, rect.width - (splitX + 6) - GAP);
    rightWin.h = innerH;

    renderWindow(leftKey, animate);
    renderWindow(rightKey, animate);
    updateMinimizedTray();
    updateSplitDividerUI();
    if (layoutName !== null) setLayoutHighlight(layoutName);
  }

  function applyFloatingPipLayout(animate = true) {
    const rect = getDesktopRect();
    if (rect.width < 100) return;
    wm.splitMode = false;

    const meWin = wm.windows.me;
    const friendWin = wm.windows.friend;
    meWin.minimized = false;
    friendWin.minimized = false;
    meWin.maximized = false;
    friendWin.maximized = false;

    meWin.x = GAP;
    meWin.y = GAP;
    meWin.w = Math.max(MIN_W, rect.width - GAP * 2);
    meWin.h = Math.max(MIN_H, rect.height - GAP * 2);

    const pipW = Math.min(430, Math.max(270, Math.round(rect.width * 0.3)));
    const pipH = Math.min(270, Math.max(175, Math.round(pipW * 0.62)));
    friendWin.x = 24;
    friendWin.y = 24;
    friendWin.w = pipW;
    friendWin.h = pipH;

    focusWindow('me');
    focusWindow('friend');
    renderWindow('me', animate);
    renderWindow('friend', animate);
    updateMinimizedTray();
    updateSplitDividerUI();
    setLayoutHighlight('pip-left');
  }

  function showSnapPreview(x, y, w, h) {
    snapPreview.style.left = `${Math.round(x)}px`;
    snapPreview.style.top = `${Math.round(y)}px`;
    snapPreview.style.width = `${Math.round(w)}px`;
    snapPreview.style.height = `${Math.round(h)}px`;
    snapPreview.classList.remove('hidden');
  }

  function toggleMaximize(winKey, forceMax = false) {
    const w = wm.windows[winKey];
    const dRect = getDesktopRect();
    wm.splitMode = false;
    setLayoutHighlight('');
    updateSplitDividerUI();

    if (!w.maximized || forceMax) {
      w.prevRect = { x: w.x, y: w.y, w: w.w, h: w.h };
      w.x = GAP;
      w.y = GAP;
      w.w = dRect.width - GAP * 2;
      w.h = dRect.height - GAP * 2;
      w.maximized = true;
    } else if (w.prevRect) {
      w.x = w.prevRect.x;
      w.y = w.prevRect.y;
      w.w = w.prevRect.w;
      w.h = w.prevRect.h;
      w.maximized = false;
    }
    focusWindow(winKey);
    renderWindow(winKey, true);
  }

  function setupWindowInteractions(winKey) {
    const winObj = wm.windows[winKey];
    const el = winObj.el;
    const titlebar = el.querySelector('.win-titlebar');
    const resizeHandles = el.querySelectorAll('.resize-handle');

    el.addEventListener('pointerdown', () => focusWindow(winKey));

    titlebar.addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-no-drag]')) return;
      toggleMaximize(winKey);
    });

    titlebar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('[data-no-drag]')) return;
      e.preventDefault();
      focusWindow(winKey);

      const desktopRect = getDesktopRect();
      if (winObj.maximized) {
        const rw = winObj.prevRect ? winObj.prevRect.w : Math.round(desktopRect.width * 0.5);
        const rh = winObj.prevRect ? winObj.prevRect.h : Math.round(desktopRect.height * 0.75);
        winObj.w = rw;
        winObj.h = rh;
        winObj.x = Math.min(Math.max(0, e.clientX - desktopRect.left - rw / 2), desktopRect.width - rw);
        winObj.y = Math.max(0, e.clientY - desktopRect.top - 18);
        winObj.maximized = false;
        renderWindow(winKey, false);
      }

      const startMouseX = e.clientX;
      const startMouseY = e.clientY;
      const startX = winObj.x;
      const startY = winObj.y;
      let snapTarget = null;
      let moved = false;

      document.body.classList.add('is-interacting');
      titlebar.setPointerCapture(e.pointerId);

      function onMove(ev) {
        const dx = ev.clientX - startMouseX;
        const dy = ev.clientY - startMouseY;
        if (!moved && Math.hypot(dx, dy) > 4) {
          moved = true;
          wm.splitMode = false;
          setLayoutHighlight('');
          updateSplitDividerUI();
        }
        if (!moved) return;

        const dRect = getDesktopRect();
        winObj.x = Math.min(Math.max(-winObj.w + 90, startX + dx), dRect.width - 90);
        winObj.y = Math.min(Math.max(0, startY + dy), dRect.height - 38);
        renderWindow(winKey, false);

        const relX = ev.clientX - dRect.left;
        const relY = ev.clientY - dRect.top;
        if (relX <= 16) {
          snapTarget = 'left';
          showSnapPreview(GAP, GAP, dRect.width / 2 - GAP * 1.5, dRect.height - GAP * 2);
        } else if (relX >= dRect.width - 16) {
          snapTarget = 'right';
          showSnapPreview(dRect.width / 2 + GAP * 0.5, GAP, dRect.width / 2 - GAP * 1.5, dRect.height - GAP * 2);
        } else if (relY <= 10) {
          snapTarget = 'max';
          showSnapPreview(GAP, GAP, dRect.width - GAP * 2, dRect.height - GAP * 2);
        } else {
          snapTarget = null;
          snapPreview.classList.add('hidden');
        }
      }

      function onUp(ev) {
        document.body.classList.remove('is-interacting');
        snapPreview.classList.add('hidden');
        titlebar.releasePointerCapture(ev.pointerId);
        titlebar.removeEventListener('pointermove', onMove);
        titlebar.removeEventListener('pointerup', onUp);
        titlebar.removeEventListener('pointercancel', onUp);

        const dRect = getDesktopRect();
        if (snapTarget === 'left') {
          winObj.x = GAP;
          winObj.y = GAP;
          winObj.w = Math.round(dRect.width / 2 - GAP * 1.5);
          winObj.h = Math.round(dRect.height - GAP * 2);
          renderWindow(winKey, true);
        } else if (snapTarget === 'right') {
          winObj.x = Math.round(dRect.width / 2 + GAP * 0.5);
          winObj.y = GAP;
          winObj.w = Math.round(dRect.width / 2 - GAP * 1.5);
          winObj.h = Math.round(dRect.height - GAP * 2);
          renderWindow(winKey, true);
        } else if (snapTarget === 'max') {
          toggleMaximize(winKey, true);
        }
      }

      titlebar.addEventListener('pointermove', onMove);
      titlebar.addEventListener('pointerup', onUp);
      titlebar.addEventListener('pointercancel', onUp);
    });

    resizeHandles.forEach((handle) => {
      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();

        focusWindow(winKey);
        wm.splitMode = false;
        winObj.maximized = false;
        setLayoutHighlight('');
        updateSplitDividerUI();

        const dir = handle.dataset.dir;
        const startMouseX = e.clientX;
        const startMouseY = e.clientY;
        const sr = { x: winObj.x, y: winObj.y, w: winObj.w, h: winObj.h };

        document.body.classList.add('is-interacting');
        handle.setPointerCapture(e.pointerId);

        function onResizeMove(ev) {
          const dx = ev.clientX - startMouseX;
          const dy = ev.clientY - startMouseY;
          const dRect = getDesktopRect();

          let nx = sr.x, ny = sr.y, nw = sr.w, nh = sr.h;
          if (dir.includes('e')) nw = Math.max(MIN_W, Math.min(dRect.width - sr.x, sr.w + dx));
          if (dir.includes('s')) nh = Math.max(MIN_H, Math.min(dRect.height - sr.y, sr.h + dy));
          if (dir.includes('w')) {
            const clampedDx = Math.max(-sr.x, Math.min(sr.w - MIN_W, dx));
            nx = sr.x + clampedDx;
            nw = sr.w - clampedDx;
          }
          if (dir.includes('n')) {
            const clampedDy = Math.max(-sr.y, Math.min(sr.h - MIN_H, dy));
            ny = sr.y + clampedDy;
            nh = sr.h - clampedDy;
          }

          winObj.x = nx; winObj.y = ny; winObj.w = nw; winObj.h = nh;
          renderWindow(winKey, false);
        }

        function onResizeUp(ev) {
          document.body.classList.remove('is-interacting');
          handle.releasePointerCapture(ev.pointerId);
          handle.removeEventListener('pointermove', onResizeMove);
          handle.removeEventListener('pointerup', onResizeUp);
          handle.removeEventListener('pointercancel', onResizeUp);
        }

        handle.addEventListener('pointermove', onResizeMove);
        handle.addEventListener('pointerup', onResizeUp);
        handle.addEventListener('pointercancel', onResizeUp);
      });
    });
  }

  splitDivider.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    document.body.classList.add('is-interacting');
    splitDivider.classList.add('dragging');
    splitDivider.setPointerCapture(e.pointerId);
    setLayoutHighlight('');

    function onMove(ev) {
      const dRect = getDesktopRect();
      applySplitLayout((ev.clientX - dRect.left) / dRect.width, false, null);
    }
    function onUp(ev) {
      document.body.classList.remove('is-interacting');
      splitDivider.classList.remove('dragging');
      splitDivider.releasePointerCapture(ev.pointerId);
      splitDivider.removeEventListener('pointermove', onMove);
      splitDivider.removeEventListener('pointerup', onUp);
      splitDivider.removeEventListener('pointercancel', onUp);
    }
    splitDivider.addEventListener('pointermove', onMove);
    splitDivider.addEventListener('pointerup', onUp);
    splitDivider.addEventListener('pointercancel', onUp);
  });

  document.querySelectorAll('#view-duoscreen .btn-minimize').forEach((btn) => {
    btn.addEventListener('click', () => {
      wm.windows[btn.dataset.win].minimized = true;
      renderWindow(btn.dataset.win, false);
      updateMinimizedTray();
      updateSplitDividerUI();
    });
  });

  document.querySelectorAll('#view-duoscreen .btn-maximize').forEach((btn) => {
    btn.addEventListener('click', () => toggleMaximize(btn.dataset.win));
  });

  document.querySelectorAll('#view-duoscreen .btn-fit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const vid = document.getElementById(btn.dataset.target);
      const isCover = vid.classList.toggle('fit-cover');
      DuoNet.showToast(isCover ? 'Modo Preencher ativado' : 'Modo Ajustar proporção ativado', 1800);
    });
  });

  layoutBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const l = btn.dataset.layout;
      if (l === '50-50') applySplitLayout(0.5, true, '50-50');
      else if (l === '35-65') applySplitLayout(0.35, true, '35-65');
      else if (l === '25-75') applySplitLayout(0.25, true, '25-75');
      else if (l === 'pip-left') applyFloatingPipLayout(true);
    });
  });

  btnSwapWindows.addEventListener('click', () => {
    wm.swapped = !wm.swapped;
    if (wm.splitMode) {
      applySplitLayout(1 - wm.splitRatio, true, wm.activeLayoutName);
    } else {
      const f = wm.windows.friend, m = wm.windows.me;
      const tmp = { x: f.x, y: f.y, w: f.w, h: f.h };
      f.x = m.x; f.y = m.y; f.w = m.w; f.h = m.h;
      m.x = tmp.x; m.y = tmp.y; m.w = tmp.w; m.h = tmp.h;
      renderWindow('friend', true);
      renderWindow('me', true);
    }
  });

  function handleResize() {
    if (DuoHub.getCurrentTab() !== 'duoscreen') return;
    if (wm.splitMode) {
      applySplitLayout(wm.splitRatio, false, wm.activeLayoutName);
    } else {
      const dRect = getDesktopRect();
      if (dRect.width < 100) return;
      Object.values(wm.windows).forEach((w) => {
        if (w.maximized) {
          w.x = GAP; w.y = GAP;
          w.w = Math.max(MIN_W, dRect.width - GAP * 2);
          w.h = Math.max(MIN_H, dRect.height - GAP * 2);
        } else {
          w.w = Math.min(w.w, Math.max(MIN_W, dRect.width - GAP));
          w.h = Math.min(w.h, Math.max(MIN_H, dRect.height - GAP));
          w.x = Math.max(0, Math.min(w.x, dRect.width - 100));
          w.y = Math.max(0, Math.min(w.y, dRect.height - 42));
        }
        renderWindow(w.id, false);
      });
      updateSplitDividerUI();
    }
  }

  window.addEventListener('resize', handleResize);
  window.addEventListener('duohub:tabchange', (e) => {
    if (e.detail.tab === 'duoscreen') {
      requestAnimationFrame(handleResize);
    }
  });

  // ==================== CAPTURA DE TELA ====================
  async function selectMyScreen() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      DuoNet.showToast('Abra via http://localhost ou https:// para capturar a tela.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 60, max: 60 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      });

      if (myStream) myStream.getTracks().forEach((t) => t.stop());
      myStream = stream;
      myVideo.srcObject = stream;
      myPlaceholder.classList.add('hidden');
      btnStopMyScreen.classList.remove('hidden');

      const vt = stream.getVideoTracks()[0];
      const s = vt.getSettings();
      myResBadge.textContent = s.width && s.height
        ? `${s.width}×${s.height}${s.frameRate ? ' • ' + Math.round(s.frameRate) + 'fps' : ''}`
        : 'Ativo';
      myResBadge.classList.remove('hidden');

      vt.addEventListener('ended', () => stopMyScreen(true));

      if (chkShareToFriend.checked) {
        DuoNet.publishScreenStream(stream);
      }
      DuoNet.showToast('Sua tela está ativa na janela da direita!');
    } catch (err) {
      if (err && err.name !== 'NotAllowedError') {
        DuoNet.showToast('Erro ao capturar tela: ' + err.message);
      }
    }
  }

  function stopMyScreen(nativeEnded = false) {
    if (myStream) {
      myStream.getTracks().forEach((t) => t.stop());
      myStream = null;
    }
    myVideo.srcObject = null;
    myPlaceholder.classList.remove('hidden');
    btnStopMyScreen.classList.add('hidden');
    myResBadge.classList.add('hidden');
    DuoNet.publishScreenStream(null);
    if (!nativeEnded) DuoNet.showToast('Captura da sua tela encerrada.');
  }

  async function captureLocalFriendWindow() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      DuoNet.showToast('Abra via http://localhost ou https:// para capturar janelas.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 60, max: 60 } },
        audio: true
      });
      if (localFriendStream) localFriendStream.getTracks().forEach((t) => t.stop());
      localFriendStream = stream;
      setFriendVideoStream(stream, 'Janela Local');
      stream.getVideoTracks()[0].addEventListener('ended', () => {
        localFriendStream = null;
        if (!DuoNet.getStatus().hasRemoteStream) clearFriendVideoStream();
      });
    } catch (err) {
      if (err && err.name !== 'NotAllowedError') {
        DuoNet.showToast('Erro ao capturar janela local.');
      }
    }
  }

  function updateMuteIcons() {
    const isMuted = friendVideo.muted || friendVideo.volume === 0;
    iconVolOn.classList.toggle('hidden', isMuted);
    iconVolOff.classList.toggle('hidden', !isMuted);
  }

  function setFriendVideoStream(stream, label) {
    if (friendVideo.srcObject !== stream) {
      friendVideo.srcObject = stream;
    }
    friendPlaceholder.classList.add('hidden');
    friendResBadge.textContent = label;
    friendResBadge.classList.remove('hidden');

    const tryPlay = () => {
      const p = friendVideo.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          // Navegador bloqueou autoplay com som: muta temporariamente para o vídeo NUNCA ficar preto/pausado!
          friendVideo.muted = true;
          updateMuteIcons();
          friendVideo.play().catch(() => {});
          DuoNet.showToast('Vídeo iniciado no mudo (bloqueio do navegador). Clique no ícone de volume para ouvir!', 4200);
        });
      }
    };

    tryPlay();
  }

  friendVideo.addEventListener('loadedmetadata', () => {
    if (friendVideo.videoWidth > 0) {
      friendResBadge.textContent = `${friendVideo.videoWidth}×${friendVideo.videoHeight}`;
    }
  });

  function clearFriendVideoStream() {
    friendVideo.srcObject = null;
    friendPlaceholder.classList.remove('hidden');
    friendResBadge.classList.add('hidden');
  }

  // Integração com DuoNet
  DuoNet.on('remote-stream', (remoteStream) => {
    if (remoteStream) {
      setFriendVideoStream(remoteStream, 'Conectando vídeo...');
    } else if (!localFriendStream) {
      clearFriendVideoStream();
    }
  });

  DuoNet.on('rtc-state', (iceState) => {
    if (!DuoNet.getStatus().hasRemoteStream) return;
    if (iceState === 'connected' || iceState === 'completed') {
      friendResBadge.textContent = friendVideo.videoWidth > 0
        ? `${friendVideo.videoWidth}×${friendVideo.videoHeight}`
        : 'P2P Ao Vivo';
    } else if (iceState === 'checking') {
      friendResBadge.textContent = 'Conectando vídeo...';
    } else if (iceState === 'disconnected' || iceState === 'failed') {
      friendResBadge.textContent = 'Reconectando...';
    }
  });

  if (btnRefreshFriendVideo) {
    btnRefreshFriendVideo.addEventListener('click', () => {
      DuoNet.requestScreenOffer();
    });
  }

  DuoNet.on('status', (st) => {
    friendWinTitle.textContent = st.connected ? `Tela de ${st.friendNickname}` : 'Tela do Amigo';
    wm.windows.friend.title = friendWinTitle.textContent;
  });

  chkShareToFriend.addEventListener('change', () => {
    DuoNet.publishScreenStream(chkShareToFriend.checked ? myStream : null);
  });

  friendVolume.addEventListener('input', () => {
    const val = Number(friendVolume.value) / 100;
    friendVideo.volume = val;
    friendVideo.muted = val === 0;
    const isMuted = friendVideo.muted || friendVideo.volume === 0;
    iconVolOn.classList.toggle('hidden', isMuted);
    iconVolOff.classList.toggle('hidden', !isMuted);
  });

  btnMuteFriend.addEventListener('click', () => {
    friendVideo.muted = !friendVideo.muted;
    if (!friendVideo.muted && friendVideo.volume === 0) {
      friendVideo.volume = 0.8;
      friendVolume.value = '80';
    }
    const isMuted = friendVideo.muted || friendVideo.volume === 0;
    iconVolOn.classList.toggle('hidden', isMuted);
    iconVolOff.classList.toggle('hidden', !isMuted);
  });

  btnPipFriend.addEventListener('click', async () => {
    if (!friendVideo.srcObject) {
      DuoNet.showToast('Nenhum vídeo ativo na janela do amigo.');
      return;
    }
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await friendVideo.requestPictureInPicture();
    } catch {
      DuoNet.showToast('Picture-in-Picture indisponível.');
    }
  });

  btnSelectMyScreenTop.addEventListener('click', selectMyScreen);
  btnSelectMyScreenCard.addEventListener('click', selectMyScreen);
  btnChangeMyScreen.addEventListener('click', selectMyScreen);
  btnStopMyScreen.addEventListener('click', () => stopMyScreen(false));
  btnCaptureLocalFriend.addEventListener('click', captureLocalFriendWindow);
  btnLocalFriendCard.addEventListener('click', captureLocalFriendWindow);

  setupWindowInteractions('friend');
  setupWindowInteractions('me');
  requestAnimationFrame(() => {
    applySplitLayout(0.5, false, '50-50');
    focusWindow('me');
  });
})();
