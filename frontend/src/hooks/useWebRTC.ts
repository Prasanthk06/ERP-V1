import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

interface WebRTCOptions {
  sessionId: string;
  guestToken: string;
}

interface PeerEntry {
  peer: RTCPeerConnection;
  audioSender: RTCRtpSender | null;
  videoSender: RTCRtpSender | null;
  candidates: RTCIceCandidateInit[];
  connected: boolean;
}

export function useWebRTC({ sessionId, guestToken }: WebRTCOptions) {
  const socketRef = useRef<Socket | null>(null);
  const peersRef = useRef<Map<string, PeerEntry>>(new Map());
  const micRef = useRef<MediaStream | null>(null);
  const screenRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const remoteAudioElMapRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const joinedRef = useRef(false);
  const mediaBusyRef = useRef(false);

  const [status, setStatus] = useState('Disconnected');
  const [joined, setJoined] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [callConnected, setCallConnected] = useState(false);
  const [superTechPresent, setSuperTechPresent] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function updateOverallCallConnected() {
    const anyConnected = Array.from(peersRef.current.values()).some(
      (entry) => entry.connected
    );
    setCallConnected(anyConnected);
  }

  function closePeer(roleKey: string) {
    const entry = peersRef.current.get(roleKey);
    if (!entry) return;
    peersRef.current.delete(roleKey);

    entry.peer.onconnectionstatechange = null;
    entry.peer.onicecandidate = null;
    entry.peer.ontrack = null;
    entry.peer.close();

    const extraAudio = remoteAudioElMapRef.current.get(roleKey);
    if (extraAudio) {
      extraAudio.srcObject = null;
      remoteAudioElMapRef.current.delete(roleKey);
    }

    updateOverallCallConnected();
  }

  function cleanup() {
    joinedRef.current = false;

    micRef.current?.getTracks().forEach((track) => track.stop());
    screenRef.current?.getTracks().forEach((track) => track.stop());
    micRef.current = null;
    screenRef.current = null;

    for (const key of Array.from(peersRef.current.keys())) {
      closePeer(key);
    }

    const socket = socketRef.current;
    socketRef.current = null;
    socket?.removeAllListeners();
    socket?.disconnect();

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    setJoined(false);
    setConnecting(false);
    setCallConnected(false);
    setSuperTechPresent(false);
    setMicEnabled(false);
    setMuted(false);
    setSharing(false);
    setStatus('Disconnected');
  }

  async function sendSignal(
    socket: Socket,
    event: string,
    targetRole: string,
    data: unknown
  ) {
    if (
      socketRef.current !== socket ||
      !socket.connected ||
      !joinedRef.current
    ) {
      throw new Error('Session is disconnected');
    }

    const response = await socket
      .timeout(5000)
      .emitWithAck(event, { targetRole, data });

    if (!response?.success) {
      throw new Error(response?.message || 'Signaling failed');
    }
  }

  async function handleOffer(
    socket: Socket,
    fromRole: string,
    offer: RTCSessionDescriptionInit
  ) {
    if (peersRef.current.has(fromRole)) {
      closePeer(fromRole);
    }

    const peer = new RTCPeerConnection({ iceServers: [] });
    const entry: PeerEntry = {
      peer,
      audioSender: null,
      videoSender: null,
      candidates: [],
      connected: false,
    };
    peersRef.current.set(fromRole, entry);

    peer.onicecandidate = (event) => {
      if (!event.candidate) return;
      void sendSignal(
        socket,
        'webrtc:ice-candidate',
        fromRole,
        event.candidate.toJSON()
      ).catch(() => {
        if (socketRef.current === socket) {
          setError('ICE signaling failed');
        }
      });
    };

    peer.ontrack = (event) => {
      if (event.track.kind !== 'audio') return;

      const stream = new MediaStream([event.track]);
      if (fromRole === 'AGENT' && remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = stream;
        remoteAudioRef.current.play().catch(() => {
          setStatus('Connected. Press Play to hear the employee.');
        });
      } else {
        let audioEl = remoteAudioElMapRef.current.get(fromRole);
        if (!audioEl) {
          audioEl = new Audio();
          audioEl.autoplay = true;
          remoteAudioElMapRef.current.set(fromRole, audioEl);
        }
        audioEl.srcObject = stream;
        audioEl.play().catch(() => {});
      }
    };

    peer.onconnectionstatechange = () => {
      if (peersRef.current.get(fromRole)?.peer !== peer) return;
      const state = peer.connectionState;
      entry.connected = state === 'connected';
      updateOverallCallConnected();

      if (state === 'connected') {
        setStatus(
          fromRole === 'SUPER_TECHNICIAN'
            ? 'Live call connected (with Super Technician)'
            : 'Live call connected'
        );
      } else if (state === 'failed') {
        closePeer(fromRole);
        setError('WebRTC connection failed');
      } else if (fromRole === 'AGENT') {
        setStatus(`WebRTC: ${state}`);
      }
    };

    await peer.setRemoteDescription(offer);
    if (peersRef.current.get(fromRole)?.peer !== peer) return;

    const audio = peer
      .getTransceivers()
      .find((item) => item.receiver.track.kind === 'audio');
    const video = peer
      .getTransceivers()
      .find((item) => item.receiver.track.kind === 'video');

    if (!audio || !video) {
      throw new Error('Required media channels are unavailable');
    }

    audio.direction = 'sendrecv';
    video.direction = 'sendonly';
    entry.audioSender = audio.sender;
    entry.videoSender = video.sender;

    const micTrack = micRef.current?.getAudioTracks()[0];
    if (micTrack) {
      await audio.sender.replaceTrack(micTrack);
    }

    const screenTrack = screenRef.current?.getVideoTracks()[0];
    if (screenTrack) {
      await video.sender.replaceTrack(screenTrack);
    }

    const candidates = entry.candidates;
    entry.candidates = [];
    for (const candidate of candidates) {
      await peer.addIceCandidate(candidate);
    }

    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);

    if (
      peersRef.current.get(fromRole)?.peer !== peer ||
      socketRef.current !== socket
    ) {
      return;
    }

    await sendSignal(
      socket,
      'webrtc:answer',
      fromRole,
      peer.localDescription?.toJSON()
    );
  }

  function connect() {
    if (socketRef.current) return;

    setError(null);
    setConnecting(true);
    setStatus('Connecting to support...');

    const socket = io(
      import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000',
      {
        auth: {
          token: guestToken,
          role: 'CUSTOMER',
          sessionId,
        },
        autoConnect: false,
        reconnection: false,
      }
    );

    socketRef.current = socket;

    socket.on('support:connected', (data) => {
      if (socketRef.current !== socket) return;
      joinedRef.current = true;
      setJoined(true);
      setConnecting(false);
      setSuperTechPresent(data?.superTechAvailable === true);
      setStatus('Waiting for employee to start call');
    });

    socket.on('support:peer-joined', (data) => {
      if (data?.role === 'SUPER_TECHNICIAN') {
        setSuperTechPresent(true);
        setStatus('Super Technician joined the support room');
      } else {
        setStatus('Employee joined the support room');
      }
    });

    socket.on('webrtc:offer', async ({ from, payload }) => {
      if (!joinedRef.current) return;
      const fromRole = from || 'AGENT';

      try {
        await handleOffer(socket, fromRole, payload);
      } catch (err) {
        if (socketRef.current !== socket) return;
        closePeer(fromRole);
        setError(err instanceof Error ? err.message : 'Unable to establish call');
      }
    });

    socket.on('webrtc:ice-candidate', async ({ from, payload }) => {
      if (socketRef.current !== socket) return;
      const fromRole = from || 'AGENT';
      const entry = peersRef.current.get(fromRole);
      if (!entry) return;

      try {
        if (!entry.peer.remoteDescription) {
          if (entry.candidates.length < 256) {
            entry.candidates.push(payload);
          }
          return;
        }
        await entry.peer.addIceCandidate(payload);
      } catch {
        setError('Unable to process ICE candidate');
      }
    });

    socket.on('support:call-ended', () => {
      cleanup();
      setStatus('Employee ended the call');
    });

    socket.on('support:peer-left', (data) => {
      const leftRole = data?.role || 'AGENT';
      if (leftRole === 'SUPER_TECHNICIAN') {
        closePeer('SUPER_TECHNICIAN');
        setSuperTechPresent(false);
        return;
      }
      cleanup();
      setStatus('Employee disconnected');
    });

    socket.on('support:error', (data) => {
      setError(data.message);
    });

    socket.on('connect_error', (err) => {
      if (socketRef.current !== socket) return;
      cleanup();
      setError(err.message);
    });

    socket.on('disconnect', () => {
      if (socketRef.current !== socket) return;
      cleanup();
      setStatus('Support connection disconnected');
    });

    socket.connect();
  }

  async function enableMicrophone() {
    if (!joinedRef.current || micRef.current || mediaBusyRef.current) return;

    const socket = socketRef.current;
    let stream: MediaStream | undefined;
    mediaBusyRef.current = true;
    setMediaBusy(true);
    setError(null);

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      if (socketRef.current !== socket || !joinedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      micRef.current = stream;
      const track = stream.getAudioTracks()[0];

      await Promise.all(
        Array.from(peersRef.current.values()).map((entry) =>
          entry.audioSender ? entry.audioSender.replaceTrack(track) : Promise.resolve()
        )
      );

      if (socketRef.current !== socket) return;
      setMicEnabled(true);
      setMuted(false);
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop());
      if (micRef.current === stream) {
        micRef.current = null;
      }
      setError(err instanceof Error ? err.message : 'Microphone access failed');
    } finally {
      mediaBusyRef.current = false;
      setMediaBusy(false);
    }
  }

  function toggleMute() {
    const track = micRef.current?.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }

  async function stopScreenSharing() {
    const stream = screenRef.current;
    screenRef.current = null;
    stream?.getTracks().forEach((track) => track.stop());

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    setSharing(false);

    try {
      await Promise.all(
        Array.from(peersRef.current.values()).map((entry) =>
          entry.videoSender ? entry.videoSender.replaceTrack(null) : Promise.resolve()
        )
      );
    } catch {
      setError('Unable to detach screen sharing track');
    }
  }

  async function shareScreen() {
    const hasConnectedPeer = Array.from(peersRef.current.values()).some(
      (entry) => entry.peer.connectionState === 'connected' && Boolean(entry.videoSender)
    );

    if (!hasConnectedPeer || screenRef.current || mediaBusyRef.current) {
      return;
    }

    let stream: MediaStream | undefined;
    mediaBusyRef.current = true;
    setMediaBusy(true);
    setError(null);

    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });

      if (!joinedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      screenRef.current = stream;
      const track = stream.getVideoTracks()[0];

      track.onended = () => {
        if (screenRef.current === stream) {
          void stopScreenSharing();
        }
      };

      await Promise.all(
        Array.from(peersRef.current.values()).map((entry) =>
          entry.videoSender ? entry.videoSender.replaceTrack(track) : Promise.resolve()
        )
      );

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      setSharing(true);
    } catch (err) {
      stream?.getTracks().forEach((track) => track.stop());
      if (screenRef.current === stream) {
        screenRef.current = null;
      }
      setError(err instanceof Error ? err.message : 'Screen sharing failed');
    } finally {
      mediaBusyRef.current = false;
      setMediaBusy(false);
    }
  }

  function endCall() {
    socketRef.current?.emit('support:end-call');
    cleanup();
    setStatus('Call ended');
  }

  useEffect(() => {
    window.addEventListener('pagehide', cleanup);
    return () => {
      window.removeEventListener('pagehide', cleanup);
      cleanup();
    };
  }, [sessionId, guestToken]);

  return {
    status,
    joined,
    connecting,
    callConnected,
    superTechPresent,
    micEnabled,
    muted,
    sharing,
    mediaBusy,
    error,
    localVideoRef,
    remoteAudioRef,
    connect,
    enableMicrophone,
    toggleMute,
    shareScreen,
    stopScreenSharing,
    endCall,
  };
}
