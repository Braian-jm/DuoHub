(() => {
  'use strict';

  const PEER_PREFIX = 'duohub-kel-v2-';

  const listeners = new Map(); // channel -> Set<fn>

  const state = {
    peer: null,
    dataConn: null,
    outgoingCall: null,
    incomingCall: null,
    roomCode: null,
    isHost: false,
    connected: false,
    myPeerId: null,
    remotePeerId: null,
    myNickname: localStorage.getItem('duohub_nickname') || 'Jogador 1',
    friendNickname: 'Amigo',
    localScreenStream: null,
    remoteScreenStream: null
  };

  function emit(channel, payload) {
    const set = listeners.get(channel);
    if (set) {
      set.forEach((fn) => {
        try {
          fn(payload);
        } catch (err) {
          console.error(`[DuoNet:${channel}]`, err);
        }
      });
    }
  }

  function on(channel, handler) {
    if (!listeners.has(channel)) listeners.set(channel, new Set());
    listeners.get(channel).add(handler);
    return () => listeners.get(channel).delete(handler);
  }

  function showToast(message, duration = 3200) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, duration);
  }

  function generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    return code;
  }

  function setNickname(name) {
    const clean = (name || '').trim().slice(0, 20) || 'Jogador';
    state.myNickname = clean;
    localStorage.setItem('duohub_nickname', clean);
    send('sys', { type: 'nick', nickname: clean });
    emit('status', getStatus());
  }

  function getStatus() {
    return {
      roomCode: state.roomCode,
      isHost: state.isHost,
      connected: state.connected,
      myNickname: state.myNickname,
      friendNickname: state.friendNickname,
      hasRemoteStream: Boolean(state.remoteScreenStream)
    };
  }

  // Envio seguro com fragmentação automática para mensagens grandes (ex: fotos das cartas de RPG)
  const incomingChunks = new Map();

  function send(channel, payload) {
    if (!state.dataConn || !state.dataConn.open) return false;
    try {
      const raw = JSON.stringify({ ch: channel, data: payload });
      const MAX_CHUNK = 48000;
      if (raw.length <= MAX_CHUNK) {
        state.dataConn.send(raw);
      } else {
        const msgId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        const total = Math.ceil(raw.length / MAX_CHUNK);
        for (let i = 0; i < total; i++) {
          state.dataConn.send(
            JSON.stringify({
              __chunk: true,
              id: msgId,
              idx: i,
              total,
              part: raw.slice(i * MAX_CHUNK, (i + 1) * MAX_CHUNK)
            })
          );
        }
      }
      return true;
    } catch (err) {
      console.error('Erro ao enviar P2P:', err);
      return false;
    }
  }

  function handleRawIncoming(rawMsg) {
    let parsed = rawMsg;
    if (typeof rawMsg === 'string') {
      try {
        parsed = JSON.parse(rawMsg);
      } catch {
        return;
      }
    }
    if (!parsed || typeof parsed !== 'object') return;

    if (parsed.__chunk) {
      let entry = incomingChunks.get(parsed.id);
      if (!entry) {
        entry = { parts: new Array(parsed.total), received: 0 };
        incomingChunks.set(parsed.id, entry);
      }
      if (entry.parts[parsed.idx] === undefined) {
        entry.parts[parsed.idx] = parsed.part;
        entry.received += 1;
      }
      if (entry.received === parsed.total) {
        incomingChunks.delete(parsed.id);
        const fullJson = entry.parts.join('');
        handleRawIncoming(fullJson);
      }
      return;
    }

    const { ch, data } = parsed;
    if (ch === 'sys') {
      if (data.type === 'hello') {
        state.friendNickname = data.nickname || 'Amigo';
        emit('status', getStatus());
        emit('peer-ready', getStatus());
        showToast(`${state.friendNickname} está conectado com você!`);
      } else if (data.type === 'nick') {
        state.friendNickname = data.nickname || 'Amigo';
        emit('status', getStatus());
      } else if (data.type === 'stream-stopped') {
        state.remoteScreenStream = null;
        emit('remote-stream', null);
      }
      return;
    }

    if (ch) {
      emit(ch, data);
    }
  }

  function createPeerInstance(customId = undefined) {
    if (typeof window.Peer === 'undefined') {
      showToast('Aguardando biblioteca PeerJS carregar...');
      return null;
    }
    return new window.Peer(customId, {
      debug: 1,
      config: {
        iceCandidatePoolSize: 10,
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:stun.relay.metered.ca:80' },
          {
            urls: 'turn:standard.relay.metered.ca:80',
            username: 'e8dd65b92f6dde64e52452f0',
            credential: 'uWdWNmkhvyqTWB2a'
          },
          {
            urls: 'turn:standard.relay.metered.ca:80?transport=tcp',
            username: 'e8dd65b92f6dde64e52452f0',
            credential: 'uWdWNmkhvyqTWB2a'
          },
          {
            urls: 'turn:standard.relay.metered.ca:443',
            username: 'e8dd65b92f6dde64e52452f0',
            credential: 'uWdWNmkhvyqTWB2a'
          },
          {
            urls: 'turns:standard.relay.metered.ca:443?transport=tcp',
            username: 'e8dd65b92f6dde64e52452f0',
            credential: 'uWdWNmkhvyqTWB2a'
          }
        ]
      }
    });
  }

  function attachPeerMediaAndErrors(p) {
    p.on('disconnected', () => {
      if (!p.destroyed) {
        emit('conn-message', 'Reconectando ao servidor de sinalização...');
        try { p.reconnect(); } catch {}
      }
    });

    p.on('call', (call) => {
      if (state.incomingCall && state.incomingCall !== call) {
        try { state.incomingCall.close(); } catch {}
      }
      state.incomingCall = call;
      state.remotePeerId = call.peer;
      call.answer();

      call.on('stream', (remoteStream) => {
        state.remoteScreenStream = remoteStream;
        emit('remote-stream', remoteStream);
        showToast(`Recebendo transmissão de tela de ${state.friendNickname}!`);
      });

      call.on('close', () => {
        state.remoteScreenStream = null;
        emit('remote-stream', null);
      });
    });

    p.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        showToast('Código ocupado, gerando novo código...');
        createRoom();
      } else if (err.type === 'peer-unavailable') {
        showToast('Sala não encontrada! Confira se seu amigo está com a aba aberta.');
        disconnect(true);
        emit('conn-message', 'Sala não encontrada. Peça para seu amigo criar uma nova sala.');
      } else if (err.type === 'network' || err.type === 'server-error' || err.type === 'socket-error') {
        emit('conn-message', 'Erro de rede com o servidor PeerJS. Tente novamente.');
        showToast('Falha na rede ao falar com o servidor de salas.');
      } else {
        emit('conn-message', `Erro de conexão: ${err.type || err.message}`);
        showToast('Aviso de rede: ' + (err.type || err.message));
      }
    });
  }

  let connectTimeoutId = null;

  function clearConnectTimeout() {
    if (connectTimeoutId) {
      clearTimeout(connectTimeoutId);
      connectTimeoutId = null;
    }
  }

  function bindDataConn(conn) {
    if (state.dataConn && state.dataConn !== conn) {
      try { state.dataConn.close(); } catch {}
    }
    state.dataConn = conn;
    state.remotePeerId = conn.peer;

    clearConnectTimeout();
    connectTimeoutId = setTimeout(() => {
      if (!state.connected && state.dataConn === conn) {
        emit('conn-message', 'Tempo esgotado no túnel P2P (NAT/Firewall). Tente inverter quem cria a sala ou reconectar.');
        showToast('Conexão demorou demais (bloqueio de rede/NAT). Tente inverter quem cria a sala!');
      }
    }, 15000);

    if (conn.peerConnection) {
      conn.peerConnection.addEventListener('iceconnectionstatechange', () => {
        const iceState = conn.peerConnection.iceConnectionState;
        if (iceState === 'checking') {
          emit('conn-message', 'Negociando conexão direta / TURN com seu amigo...');
        } else if (iceState === 'failed') {
          clearConnectTimeout();
          emit('conn-message', 'Falha no túnel WebRTC (NAT restrito). Tente inverter quem cria a sala.');
          showToast('Falha no túnel de rede (NAT). Tentem inverter quem cria a sala!');
        }
      });
    }

    conn.on('open', () => {
      clearConnectTimeout();
      state.connected = true;
      send('sys', {
        type: 'hello',
        nickname: state.myNickname,
        peerId: state.peer ? state.peer.id : null
      });
      emit('status', getStatus());
      emit('conn-message', `Conectado na sala ${state.roomCode} com ${state.friendNickname}!`);

      if (state.localScreenStream) {
        setTimeout(() => publishScreenStream(state.localScreenStream), 300);
      }
    });

    conn.on('data', handleRawIncoming);

    conn.on('error', (err) => {
      clearConnectTimeout();
      emit('conn-message', `Erro no canal de dados: ${err && err.message ? err.message : 'desconhecido'}`);
    });

    conn.on('close', () => {
      clearConnectTimeout();
      state.connected = false;
      state.remotePeerId = null;
      state.remoteScreenStream = null;
      emit('remote-stream', null);
      emit('peer-left', getStatus());
      emit('status', getStatus());
      if (state.isHost && state.peer && !state.peer.destroyed) {
        emit('conn-message', `${state.friendNickname} desconectou. Aguardando retorno na sala ${state.roomCode}...`);
        showToast(`${state.friendNickname} saiu da sala.`);
      } else {
        emit('conn-message', 'Conexão encerrada.');
      }
    });
  }

  function createRoom() {
    disconnect(true);
    const code = generateRoomCode();
    state.roomCode = code;
    state.isHost = true;

    emit('status', getStatus());
    emit('conn-message', 'Criando sala P2P...');

    const p = createPeerInstance(`${PEER_PREFIX}${code}`);
    if (!p) return;
    state.peer = p;
    attachPeerMediaAndErrors(p);

    p.on('open', (id) => {
      state.myPeerId = id;
      emit('status', getStatus());
      emit('room-created', code);
      emit('conn-message', `Sala ${code} ativa! Envie o código ou link ao seu amigo.`);
      showToast(`Sala ${code} criada!`);
    });

    p.on('connection', (conn) => {
      bindDataConn(conn);
    });
  }

  function joinRoom(rawCode) {
    const code = (rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) {
      showToast('Digite um código de sala válido.');
      return;
    }

    disconnect(true);
    state.roomCode = code;
    state.isHost = false;

    emit('status', getStatus());
    emit('conn-message', `Conectando à sala ${code}...`);

    const p = createPeerInstance();
    if (!p) return;
    state.peer = p;
    attachPeerMediaAndErrors(p);

    p.on('open', (id) => {
      state.myPeerId = id;
      const conn = p.connect(`${PEER_PREFIX}${code}`, { reliable: true });
      bindDataConn(conn);
    });
  }

  function disconnect(silent = false) {
    clearConnectTimeout();
    if (state.outgoingCall) {
      try { state.outgoingCall.close(); } catch {}
      state.outgoingCall = null;
    }
    if (state.incomingCall) {
      try { state.incomingCall.close(); } catch {}
      state.incomingCall = null;
    }
    if (state.dataConn) {
      try { state.dataConn.close(); } catch {}
      state.dataConn = null;
    }
    if (state.peer) {
      try { state.peer.destroy(); } catch {}
      state.peer = null;
    }
    state.connected = false;
    state.roomCode = null;
    state.isHost = false;
    state.remotePeerId = null;
    state.remoteScreenStream = null;
    emit('remote-stream', null);
    emit('status', getStatus());
    if (!silent) {
      emit('conn-message', 'Nenhuma sala conectada no momento.');
      showToast('Desconectado da sala.');
    }
  }

  function publishScreenStream(stream) {
    state.localScreenStream = stream;
    if (!stream) {
      if (state.outgoingCall) {
        try { state.outgoingCall.close(); } catch {}
        state.outgoingCall = null;
      }
      send('sys', { type: 'stream-stopped' });
      return;
    }
    if (state.peer && state.remotePeerId && state.connected) {
      if (state.outgoingCall) {
        try { state.outgoingCall.close(); } catch {}
      }
      state.outgoingCall = state.peer.call(state.remotePeerId, stream);
    }
  }

  function getInviteLink() {
    const url = new URL(window.location.href);
    if (state.roomCode) {
      url.searchParams.set('sala', state.roomCode);
    }
    return url.toString();
  }

  // Utilidade global para redimensionar imagens enviadas pelo usuário (cartas RPG / capas Gameboxd)
  function resizeImageFile(file, maxDim = 400, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  window.DuoNet = {
    on,
    send,
    createRoom,
    joinRoom,
    disconnect,
    setNickname,
    getStatus,
    publishScreenStream,
    getInviteLink,
    showToast,
    resizeImageFile
  };
})();
