(() => {
  'use strict';

  const TOPIC_PREFIX = 'duohub-kel-v3/room/';
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ];

  const ICE_CONFIG = {
    iceCandidatePoolSize: 8,
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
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
  };

  const listeners = new Map();
  const incomingChunks = new Map();

  const myClientId = 'dh_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  const state = {
    mqttClient: null,
    brokerIndex: 0,
    roomCode: null,
    isHost: false,
    connected: false,
    remotePeerId: null,
    myNickname: localStorage.getItem('duohub_nickname') || 'Jogador 1',
    friendNickname: 'Amigo',
    localScreenStream: null,
    remoteScreenStream: null,
    pcOut: null,
    pcIn: null,
    pendingIceOut: [],
    pendingIceIn: [],
    joinRetryTimer: null,
    joinTimeoutTimer: null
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

  function setNickname(name) {
    const clean = (name || '').trim().slice(0, 20) || 'Jogador';
    state.myNickname = clean;
    localStorage.setItem('duohub_nickname', clean);
    send('sys', { type: 'nick', nickname: clean });
    emit('status', getStatus());
  }

  function roomTopic() {
    return `${TOPIC_PREFIX}${state.roomCode}/msg`;
  }

  function publishRaw(obj) {
    if (!state.mqttClient || !state.mqttClient.connected || !state.roomCode) return false;
    try {
      state.mqttClient.publish(roomTopic(), JSON.stringify(obj), { qos: 0 });
      return true;
    } catch (err) {
      console.error('Erro ao publicar MQTT:', err);
      return false;
    }
  }

  // Envio com fragmentação automática (24 KB por pacote para passar liso em qualquer broker/rede)
  function send(channel, payload) {
    if (!state.mqttClient || !state.mqttClient.connected || !state.roomCode) return false;
    const envelope = JSON.stringify({ sender: myClientId, ch: channel, data: payload });
    const MAX_CHUNK = 24000;

    if (envelope.length <= MAX_CHUNK) {
      return publishRaw({ sender: myClientId, ch: channel, data: payload });
    }

    const msgId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const total = Math.ceil(envelope.length / MAX_CHUNK);
    for (let i = 0; i < total; i++) {
      publishRaw({
        sender: myClientId,
        __chunk: true,
        id: msgId,
        idx: i,
        total,
        part: envelope.slice(i * MAX_CHUNK, (i + 1) * MAX_CHUNK)
      });
    }
    return true;
  }

  function clearJoinTimers() {
    if (state.joinRetryTimer) {
      clearInterval(state.joinRetryTimer);
      state.joinRetryTimer = null;
    }
    if (state.joinTimeoutTimer) {
      clearTimeout(state.joinTimeoutTimer);
      state.joinTimeoutTimer = null;
    }
  }

  // ==================== WEBRTC NATIVO (PARA TELA DO AMIGO) ====================
  function closePeerConnections() {
    if (state.pcOut) {
      try { state.pcOut.close(); } catch {}
      state.pcOut = null;
    }
    if (state.pcIn) {
      try { state.pcIn.close(); } catch {}
      state.pcIn = null;
    }
    state.pendingIceOut = [];
    state.pendingIceIn = [];
    state.remoteScreenStream = null;
    emit('remote-stream', null);
  }

  async function flushIceQueue(pc, queue) {
    while (queue.length > 0) {
      const cand = queue.shift();
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch (err) {
        console.warn('Erro ao aplicar ICE da fila:', err);
      }
    }
  }

  async function publishScreenStream(stream) {
    state.localScreenStream = stream;
    if (state.pcOut) {
      try { state.pcOut.close(); } catch {}
      state.pcOut = null;
    }
    state.pendingIceOut = [];

    if (!stream) {
      send('sys', { type: 'stream-stopped' });
      return;
    }

    if (!state.connected) return;

    try {
      const pc = new RTCPeerConnection(ICE_CONFIG);
      state.pcOut = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          send('rtc', { type: 'ice-to-in', candidate: e.candidate });
        }
      };

      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed') {
          showToast('Falha no túnel de vídeo. Tentando reconectar transmissão...');
          publishScreenStream(state.localScreenStream);
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      send('rtc', { type: 'offer', sdp: pc.localDescription });
    } catch (err) {
      console.error('Erro ao iniciar oferta WebRTC:', err);
      showToast('Erro ao transmitir vídeo da tela.');
    }
  }

  function requestScreenOffer() {
    if (!state.connected) {
      showToast('Conecte-se em uma sala primeiro.');
      return;
    }
    send('rtc', { type: 'request-offer' });
    showToast('Solicitando reconexão de vídeo ao seu amigo...');
  }

  async function handleRtcMessage(data) {
    if (!data) return;
    try {
      if (data.type === 'request-offer') {
        if (state.localScreenStream) {
          publishScreenStream(state.localScreenStream);
        }
        return;
      }

      if (data.type === 'offer' && data.sdp) {
        if (state.pcIn) {
          try { state.pcIn.close(); } catch {}
        }
        state.pendingIceIn = [];
        const pc = new RTCPeerConnection(ICE_CONFIG);
        state.pcIn = pc;

        const inboundStream = new MediaStream();
        pc.ontrack = (ev) => {
          const track = ev.track;
          if (!inboundStream.getTracks().some((t) => t.id === track.id)) {
            inboundStream.addTrack(track);
          }
          state.remoteScreenStream = inboundStream;
          emit('remote-stream', inboundStream);

          track.addEventListener('unmute', () => {
            emit('remote-stream', inboundStream);
          });
        };

        pc.onicecandidate = (e) => {
          if (e.candidate) {
            send('rtc', { type: 'ice-to-out', candidate: e.candidate });
          }
        };

        pc.oniceconnectionstatechange = () => {
          emit('rtc-state', pc.iceConnectionState);
          if (pc.iceConnectionState === 'failed') {
            showToast('Conexão de vídeo falhou (NAT). Tentando reconectar...');
            send('rtc', { type: 'request-offer' });
          }
        };

        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        await flushIceQueue(pc, state.pendingIceIn);

        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        send('rtc', { type: 'answer', sdp: pc.localDescription });
        showToast(`Recebendo transmissão de tela de ${state.friendNickname}!`);
      } else if (data.type === 'answer' && data.sdp && state.pcOut) {
        await state.pcOut.setRemoteDescription(new RTCSessionDescription(data.sdp));
        await flushIceQueue(state.pcOut, state.pendingIceOut);
      } else if (data.type === 'ice-to-in' && data.candidate && state.pcIn) {
        if (state.pcIn.remoteDescription && state.pcIn.remoteDescription.type) {
          await state.pcIn.addIceCandidate(new RTCIceCandidate(data.candidate));
        } else {
          state.pendingIceIn.push(data.candidate);
        }
      } else if (data.type === 'ice-to-out' && data.candidate && state.pcOut) {
        if (state.pcOut.remoteDescription && state.pcOut.remoteDescription.type) {
          await state.pcOut.addIceCandidate(new RTCIceCandidate(data.candidate));
        } else {
          state.pendingIceOut.push(data.candidate);
        }
      }
    } catch (err) {
      console.warn('Aviso WebRTC vídeo:', err);
    }
  }

  // ==================== TRATAMENTO DE MENSAGENS RECEBIDAS ====================
  function handleIncomingObject(parsed) {
    if (!parsed || typeof parsed !== 'object') return;
    if (parsed.sender === myClientId) return;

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
        try {
          handleIncomingObject(JSON.parse(entry.parts.join('')));
        } catch {}
      }
      return;
    }

    const { ch, data, sender } = parsed;

    if (ch === 'rtc') {
      handleRtcMessage(data);
      return;
    }

    if (ch === 'sys') {
      if (data.type === 'join') {
        // Outro jogador entrou na sala!
        state.connected = true;
        state.remotePeerId = sender;
        state.friendNickname = data.nickname || 'Amigo';
        clearJoinTimers();

        send('sys', { type: 'welcome', nickname: state.myNickname });
        emit('status', getStatus());
        emit('peer-ready', getStatus());
        emit('conn-message', `Conectado na sala ${state.roomCode} com ${state.friendNickname}!`);
        showToast(`${state.friendNickname} entrou na sala!`);

        if (state.localScreenStream) {
          setTimeout(() => publishScreenStream(state.localScreenStream), 300);
        }
      } else if (data.type === 'welcome') {
        if (!state.connected) {
          state.connected = true;
          state.remotePeerId = sender;
          state.friendNickname = data.nickname || 'Amigo';
          clearJoinTimers();

          emit('status', getStatus());
          emit('peer-ready', getStatus());
          emit('conn-message', `Conectado na sala ${state.roomCode} com ${state.friendNickname}!`);
          showToast(`Conectado com ${state.friendNickname}!`);

          if (state.localScreenStream) {
            setTimeout(() => publishScreenStream(state.localScreenStream), 300);
          }
        }
      } else if (data.type === 'nick') {
        state.friendNickname = data.nickname || 'Amigo';
        emit('status', getStatus());
      } else if (data.type === 'stream-stopped') {
        if (state.pcIn) {
          try { state.pcIn.close(); } catch {}
          state.pcIn = null;
        }
        state.remoteScreenStream = null;
        emit('remote-stream', null);
      } else if (data.type === 'bye') {
        state.connected = false;
        state.remotePeerId = null;
        closePeerConnections();
        emit('peer-left', getStatus());
        emit('status', getStatus());
        emit('conn-message', `${state.friendNickname} saiu da sala ${state.roomCode}.`);
        showToast(`${state.friendNickname} desconectou.`);
      }
      return;
    }

    if (ch) {
      emit(ch, data);
    }
  }

  // ==================== CONEXÃO AO BROKER WEBSOCKET ====================
  function connectToBroker(onConnected) {
    if (typeof window.mqtt === 'undefined') {
      showToast('Aguardando biblioteca de rede carregar...');
      return;
    }

    const brokerUrl = BROKERS[state.brokerIndex % BROKERS.length];
    let settled = false;

    const client = window.mqtt.connect(brokerUrl, {
      clientId: myClientId,
      clean: true,
      connectTimeout: 6000,
      reconnectPeriod: 3000
    });
    state.mqttClient = client;

    const fallbackTimer = setTimeout(() => {
      if (!settled && state.mqttClient === client) {
        settled = true;
        try { client.end(true); } catch {}
        state.brokerIndex += 1;
        if (state.brokerIndex < BROKERS.length) {
          emit('conn-message', 'Tentando servidor alternativo...');
          connectToBroker(onConnected);
        } else {
          emit('conn-message', 'Não foi possível alcançar o servidor de salas. Verifique sua internet.');
          showToast('Sem resposta dos servidores WebSocket.');
        }
      }
    }, 6500);

    client.on('connect', () => {
      if (settled) return;
      settled = true;
      clearTimeout(fallbackTimer);

      client.subscribe(roomTopic(), { qos: 0 }, (err) => {
        if (err) {
          emit('conn-message', 'Erro ao entrar no canal da sala.');
          return;
        }
        onConnected();
      });
    });

    client.on('message', (_topic, payload) => {
      try {
        const text = typeof payload === 'string' ? payload : new TextDecoder().decode(payload);
        handleIncomingObject(JSON.parse(text));
      } catch {}
    });

    client.on('error', () => {
      // Fallback timer cuida de trocar de broker se falhar na conexão inicial
    });
  }

  function createRoom() {
    disconnect(true);
    state.brokerIndex = 0;
    const code = generateRoomCode();
    state.roomCode = code;
    state.isHost = true;

    emit('status', getStatus());
    emit('conn-message', 'Criando sala via WebSocket...');

    connectToBroker(() => {
      emit('status', getStatus());
      emit('room-created', code);
      emit('conn-message', `Sala ${code} ativa! Envie o código ou link para seu amigo.`);
      showToast(`Sala ${code} pronta!`);
    });
  }

  function joinRoom(rawCode) {
    const code = (rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 3) {
      showToast('Digite um código de sala válido.');
      return;
    }

    disconnect(true);
    state.brokerIndex = 0;
    state.roomCode = code;
    state.isHost = false;

    emit('status', getStatus());
    emit('conn-message', `Conectando à sala ${code}...`);

    connectToBroker(() => {
      const sendJoin = () => {
        send('sys', { type: 'join', nickname: state.myNickname });
      };
      sendJoin();
      state.joinRetryTimer = setInterval(() => {
        if (!state.connected) sendJoin();
      }, 1500);

      state.joinTimeoutTimer = setTimeout(() => {
        if (!state.connected) {
          clearJoinTimers();
          emit('conn-message', `Ninguém respondeu na sala ${code}. Confira se seu amigo está com a sala aberta!`);
          showToast('Sala não respondeu. Confira o código com seu amigo.');
        }
      }, 14000);
    });
  }

  function disconnect(silent = false) {
    clearJoinTimers();
    if (state.connected) {
      send('sys', { type: 'bye' });
    }
    closePeerConnections();

    if (state.mqttClient) {
      try { state.mqttClient.end(true); } catch {}
      state.mqttClient = null;
    }

    state.connected = false;
    state.roomCode = null;
    state.isHost = false;
    state.remotePeerId = null;

    emit('status', getStatus());
    if (!silent) {
      emit('conn-message', 'Nenhuma sala conectada no momento.');
      showToast('Desconectado da sala.');
    }
  }

  window.addEventListener('beforeunload', () => {
    if (state.connected) {
      send('sys', { type: 'bye' });
    }
  });

  function getInviteLink() {
    const url = new URL(window.location.href);
    if (state.roomCode) {
      url.searchParams.set('sala', state.roomCode);
    }
    return url.toString();
  }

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
    requestScreenOffer,
    getInviteLink,
    showToast,
    resizeImageFile
  };
})();
