
import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

interface WebRTCOptions {
  sessionId: string;
  guestToken: string;
}

export function useWebRTC({
  sessionId,
  guestToken,
}: WebRTCOptions) {

  const socketRef = useRef<Socket | null>(null);

  const peerRef = useRef<RTCPeerConnection | null>(null);

  const micRef = useRef<MediaStream | null>(null);

  const screenRef = useRef<MediaStream | null>(null);

  const audioSenderRef = useRef<RTCRtpSender | null>(null);

  const videoSenderRef = useRef<RTCRtpSender | null>(null);

  const candidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const localVideoRef = useRef<HTMLVideoElement>(null);

  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  const joinedRef = useRef(false);

  const mediaBusyRef = useRef(false);

  const [status, setStatus] = useState('Disconnected');

  const [joined, setJoined] = useState(false);

  const [connecting, setConnecting] = useState(false);

  const [callConnected, setCallConnected] = useState(false);

  const [micEnabled, setMicEnabled] = useState(false);

  const [muted, setMuted] = useState(false);

  const [sharing, setSharing] = useState(false);

  const [mediaBusy, setMediaBusy] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // ==================== CLEANUP ====================

  function cleanup() {

    joinedRef.current = false;

    micRef.current?.getTracks().forEach(
      track => track.stop()
    );

    screenRef.current?.getTracks().forEach(
      track => track.stop()
    );

    micRef.current = null;

    screenRef.current = null;

    const peer = peerRef.current;

    peerRef.current = null;

    if (peer) {

      peer.onconnectionstatechange = null;

      peer.onicecandidate = null;

      peer.ontrack = null;

      peer.close();

    }

    audioSenderRef.current = null;

    videoSenderRef.current = null;

    candidatesRef.current = [];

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

    setMicEnabled(false);

    setMuted(false);

    setSharing(false);

    setStatus('Disconnected');

  }

  // ==================== SIGNALING ====================

  async function sendSignal(
    socket: Socket,
    event: string,
    payload: unknown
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
      .emitWithAck(event, payload);

    if (!response?.success) {

      throw new Error(
        response?.message || 'Signaling failed'
      );

    }

  }

  // ==================== HANDLE EMPLOYEE OFFER ====================

  async function handleOffer(
    socket: Socket,
    offer: RTCSessionDescriptionInit
  ) {

    if (peerRef.current) return;

    const peer = new RTCPeerConnection({
      iceServers: [],
    });

    peerRef.current = peer;

    peer.onicecandidate = event => {

      if (!event.candidate) return;

      void sendSignal(
        socket,
        'webrtc:ice-candidate',
        event.candidate.toJSON()
      ).catch(() => {

        if (socketRef.current === socket) {

          setError('ICE signaling failed');

        }

      });

    };

    peer.ontrack = event => {

      if (
        event.track.kind === 'audio' &&
        remoteAudioRef.current
      ) {

        remoteAudioRef.current.srcObject =
          new MediaStream([event.track]);

        remoteAudioRef.current.play().catch(() => {

          setStatus(
            'Connected. Press Play to hear the employee.'
          );

        });

      }

    };

    peer.onconnectionstatechange = () => {

      if (peerRef.current !== peer) return;

      const state = peer.connectionState;

      setCallConnected(state === 'connected');

      if (state === 'connected') {

        setStatus('Live call connected');

      } else if (state === 'failed') {

        cleanup();

        setError('WebRTC connection failed');

      } else {

        setStatus(`WebRTC: ${state}`);

      }

    };

    await peer.setRemoteDescription(offer);

    if (peerRef.current !== peer) return;

    const audio = peer.getTransceivers().find(

      item => item.receiver.track.kind === 'audio'

    );

    const video = peer.getTransceivers().find(

      item => item.receiver.track.kind === 'video'

    );

    if (!audio || !video) {

      throw new Error(
        'Required media channels are unavailable'
      );

    }

    audio.direction = 'sendrecv';

    video.direction = 'sendonly';

    audioSenderRef.current = audio.sender;

    videoSenderRef.current = video.sender;

    const micTrack = micRef.current?.getAudioTracks()[0];

    if (micTrack) {

      await audio.sender.replaceTrack(micTrack);

    }

    const candidates = candidatesRef.current;

    candidatesRef.current = [];

    for (const candidate of candidates) {

      await peer.addIceCandidate(candidate);

    }

    const answer = await peer.createAnswer();

    await peer.setLocalDescription(answer);

    if (
      peerRef.current !== peer ||
      socketRef.current !== socket
    ) return;

    await sendSignal(
      socket,
      'webrtc:answer',
      peer.localDescription?.toJSON()
    );

  }

  // ==================== CONNECT ====================

  function connect() {

    if (socketRef.current) return;

    setError(null);

    setConnecting(true);

    setStatus('Connecting to support...');

    const socket = io(
      import.meta.env.VITE_SOCKET_URL ||
      'http://localhost:5000',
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

    socket.on('support:connected', () => {

      if (socketRef.current !== socket) return;

      joinedRef.current = true;

      setJoined(true);

      setConnecting(false);

      setStatus('Waiting for employee to start call');

    });

    socket.on('support:peer-joined', () => {

      setStatus('Employee joined the support room');

    });

    socket.on('webrtc:offer', async ({ payload }) => {

      if (!joinedRef.current) return;

      try {

        await handleOffer(socket, payload);

      } catch (err) {

        if (socketRef.current !== socket) return;

        cleanup();

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to establish call'
        );

      }

    });

    socket.on(
      'webrtc:ice-candidate',
      async ({ payload }) => {

        if (socketRef.current !== socket) return;

        try {

          const peer = peerRef.current;

          if (!peer?.remoteDescription) {

            if (candidatesRef.current.length < 256) {

              candidatesRef.current.push(payload);

            }

            return;

          }

          await peer.addIceCandidate(payload);

        } catch {

          setError('Unable to process ICE candidate');

        }

      }
    );

    socket.on('support:call-ended', () => {

      cleanup();

      setStatus('Employee ended the call');

    });

    socket.on('support:peer-left', () => {

      cleanup();

      setStatus('Employee disconnected');

    });

    socket.on('support:error', data => {

      setError(data.message);

    });

    socket.on('connect_error', err => {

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

  // ==================== MICROPHONE ====================

  async function enableMicrophone() {

    if (
      !joinedRef.current ||
      micRef.current ||
      mediaBusyRef.current
    ) return;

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

      if (
        socketRef.current !== socket ||
        !joinedRef.current
      ) {

        stream.getTracks().forEach(track => track.stop());

        return;

      }

      micRef.current = stream;

      if (audioSenderRef.current) {

        await audioSenderRef.current.replaceTrack(
          stream.getAudioTracks()[0]
        );

      }

      if (socketRef.current !== socket) return;

      setMicEnabled(true);

      setMuted(false);

    } catch (err) {

      stream?.getTracks().forEach(track => track.stop());

      if (micRef.current === stream) {

        micRef.current = null;

      }

      setError(
        err instanceof Error
          ? err.message
          : 'Microphone access failed'
      );

    } finally {

      mediaBusyRef.current = false;

      setMediaBusy(false);

    }

  }

  // ==================== MUTE ====================

  function toggleMute() {

    const track = micRef.current?.getAudioTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;

    setMuted(!track.enabled);

  }

  // ==================== STOP SCREEN SHARING ====================

  async function stopScreenSharing() {

    const stream = screenRef.current;

    screenRef.current = null;

    stream?.getTracks().forEach(track => track.stop());

    if (localVideoRef.current) {

      localVideoRef.current.srcObject = null;

    }

    setSharing(false);

    try {

      await videoSenderRef.current?.replaceTrack(null);

    } catch {

      setError('Unable to detach screen sharing track');

    }

  }

  // ==================== SCREEN SHARING ====================

  async function shareScreen() {

    const peer = peerRef.current;

    if (
      peer?.connectionState !== 'connected' ||
      !videoSenderRef.current ||
      screenRef.current ||
      mediaBusyRef.current
    ) return;

    let stream: MediaStream | undefined;

    mediaBusyRef.current = true;

    setMediaBusy(true);

    setError(null);

    try {

      stream = await navigator.mediaDevices.getDisplayMedia({

        video: true,

        audio: false,

      });

      if (
        peerRef.current !== peer ||
        !joinedRef.current
      ) {

        stream.getTracks().forEach(track => track.stop());

        return;

      }

      screenRef.current = stream;

      const track = stream.getVideoTracks()[0];

      track.onended = () => {

        if (screenRef.current === stream) {

          void stopScreenSharing();

        }

      };

      await videoSenderRef.current.replaceTrack(track);

      if (peerRef.current !== peer) return;

      if (localVideoRef.current) {

        localVideoRef.current.srcObject = stream;

      }

      setSharing(true);

    } catch (err) {

      stream?.getTracks().forEach(track => track.stop());

      if (screenRef.current === stream) {

        screenRef.current = null;

      }

      setError(
        err instanceof Error
          ? err.message
          : 'Screen sharing failed'
      );

    } finally {

      mediaBusyRef.current = false;

      setMediaBusy(false);

    }

  }

  // ==================== END CALL ====================

  function endCall() {

    socketRef.current?.emit('support:end-call');

    cleanup();

    setStatus('Call ended');

  }

  // ==================== UNMOUNT CLEANUP ====================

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
