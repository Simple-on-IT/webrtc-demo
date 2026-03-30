import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

const iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
if (import.meta.env.VITE_TURN_URL) {
  iceServers.push({
    urls: import.meta.env.VITE_TURN_URL,
    username: import.meta.env.VITE_TURN_USERNAME,
    credential: import.meta.env.VITE_TURN_CREDENTIAL,
  });
}
const ICE_SERVERS = { iceServers };
const SERVER_URL = window.location.origin;

function createFallbackStream(): MediaStream {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d')!;

  const draw = () => {
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(0, 0, 640, 480);
    ctx.fillStyle = '#a78bfa';
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Камера недоступна', 320, 230);
    ctx.fillStyle = '#666';
    ctx.font = '16px sans-serif';
    ctx.fillText('(используется другой вкладкой)', 320, 260);
    requestAnimationFrame(draw);
  };
  draw();

  return canvas.captureStream(15);
}

export interface WebRTCStats {
  iceState: string;
  connectionType: string;
  bytesSent: number;
  bytesReceived: number;
  bitrate: number;
  rtt: number;
}

export interface ChatMessage {
  text: string;
  own: boolean;
}

export function useWebRTC(roomId: string) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [connectionState, setConnectionState] = useState<string>('idle');
  const [stats, setStats] = useState<WebRTCStats | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const statsIntervalRef = useRef<number>(0);
  const prevBytesRef = useRef<{ bytes: number; time: number }>({ bytes: 0, time: 0 });
  const streamRef = useRef<MediaStream | null>(null);

  const resetPeer = useCallback(() => {
    if (statsIntervalRef.current) clearInterval(statsIntervalRef.current);
    dcRef.current?.close();
    pcRef.current?.close();
    pcRef.current = null;
    dcRef.current = null;
    setRemoteStream(null);
    setStats(null);
    setConnectionState('waiting');
    prevBytesRef.current = { bytes: 0, time: 0 };
  }, []);

  const cleanup = useCallback(() => {
    resetPeer();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLocalStream(null);
    setConnectionState('idle');
    setMessages([]);
  }, [resetPeer]);

  const pollStats = useCallback(() => {
    statsIntervalRef.current = window.setInterval(async () => {
      const pc = pcRef.current;
      if (!pc) return;

      const report = await pc.getStats();
      let bytesSent = 0;
      let bytesReceived = 0;
      let rtt = 0;
      let connectionType = '';

      report.forEach((r) => {
        if (r.type === 'candidate-pair' && r.nominated) {
          bytesSent = r.bytesSent ?? 0;
          bytesReceived = r.bytesReceived ?? 0;
          rtt = r.currentRoundTripTime ?? 0;
        }
        if (r.type === 'local-candidate' && r.candidateType) {
          connectionType = r.candidateType;
        }
      });

      const now = Date.now();
      const prev = prevBytesRef.current;
      const dtSec = (now - prev.time) / 1000;
      const totalBytes = bytesSent + bytesReceived;
      const bitrate = prev.time > 0 && dtSec > 0
        ? ((totalBytes - prev.bytes) * 8) / dtSec
        : 0;
      prevBytesRef.current = { bytes: totalBytes, time: now };

      setStats({
        iceState: pc.iceConnectionState,
        connectionType,
        bytesSent,
        bytesReceived,
        bitrate,
        rtt,
      });
    }, 1000);
  }, []);

  const setupDataChannel = useCallback((dc: RTCDataChannel) => {
    dcRef.current = dc;
    dc.onmessage = (e) => {
      setMessages((prev) => [...prev, { text: e.data, own: false }]);
    };
  }, []);

  const createPeerConnection = useCallback(
    (stream: MediaStream, socket: Socket) => {
      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;

      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      pc.ontrack = (e) => {
        if (e.streams[0]) setRemoteStream(e.streams[0]);
      };

      pc.onicecandidate = (e) => {
        if (e.candidate) {
          socket.emit('ice-candidate', { roomId, candidate: e.candidate.toJSON() });
        }
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        if (state === 'connected') setConnectionState('connected');
        else if (state === 'checking') setConnectionState('connecting');
        else if (state === 'disconnected' || state === 'failed') {
          setConnectionState('disconnected');
        }
      };

      pc.ondatachannel = (e) => setupDataChannel(e.channel);

      return pc;
    },
    [roomId, setupDataChannel],
  );

  const sendMessage = useCallback((text: string) => {
    const dc = dcRef.current;
    if (dc && dc.readyState === 'open') {
      dc.send(text);
      setMessages((prev) => [...prev, { text, own: true }]);
    }
  }, []);

  const startCall = useCallback(async () => {
    setConnectionState('waiting');

    // 1. Сначала получаем камеру (async, может занять время)
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
    } catch (err) {
      console.warn('[WebRTC] Camera unavailable, using fallback:', err);
      stream = createFallbackStream();
    }
    setLocalStream(stream);
    streamRef.current = stream;

    // 2. Только потом создаём сокет — обработчики регистрируем сразу
    const socket = io(SERVER_URL);
    socketRef.current = socket;

    // Сервер отправляет ready только первому клиенту — он создаёт offer
    socket.on('ready', async () => {
      const pc = createPeerConnection(stream, socket);
      const dc = pc.createDataChannel('chat');
      setupDataChannel(dc);

      setConnectionState('connecting');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('offer', { roomId, sdp: offer });

      pollStats();
    });

    // Второй клиент получает offer и отвечает answer
    socket.on('offer', async (sdp: RTCSessionDescriptionInit) => {
      const pc = createPeerConnection(stream, socket);
      setConnectionState('connecting');

      await pc.setRemoteDescription(new RTCSessionDescription(sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('answer', { roomId, sdp: answer });

      pollStats();
    });

    socket.on('answer', async (sdp: RTCSessionDescriptionInit) => {
      await pcRef.current?.setRemoteDescription(new RTCSessionDescription(sdp));
    });

    socket.on('ice-candidate', async (candidate: RTCIceCandidateInit) => {
      await pcRef.current?.addIceCandidate(new RTCIceCandidate(candidate));
    });

    socket.on('peer-left', () => {
      resetPeer();
    });

    socket.on('connect', () => {
      console.log('[WebRTC] Socket connected, joining room:', roomId);
      socket.emit('join-room', roomId);
    });

    socket.on('connect_error', (err) => {
      console.error('[WebRTC] Socket connect error:', err.message);
    });
  }, [roomId, createPeerConnection, setupDataChannel, resetPeer, pollStats]);

  const hangUp = useCallback(() => {
    socketRef.current?.disconnect();
    cleanup();
  }, [cleanup]);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
      if (statsIntervalRef.current) clearInterval(statsIntervalRef.current);
      pcRef.current?.close();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return {
    localStream,
    remoteStream,
    connectionState,
    stats,
    messages,
    sendMessage,
    startCall,
    hangUp,
  };
}
