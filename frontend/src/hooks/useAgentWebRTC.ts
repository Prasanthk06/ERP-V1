
import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  io,
  type Socket,
} from 'socket.io-client';

interface AgentWebRTCOptions {
  sessionId: string;
  employeeToken: string;
}

export function useAgentWebRTC({
  sessionId,
  employeeToken,
}: AgentWebRTCOptions) {

  const socketRef = useRef<Socket | null>(null);

  const peerRef = useRef<RTCPeerConnection | null>(null);

  const microphoneRef = useRef<MediaStream | null>(null);

  const audioSenderRef = useRef<RTCRtpSender | null>(null);

  const candidatesRef = useRef<RTCIceCandidateInit[]>([]);

  const joinedRef = useRef(false);

  const mediaBusyRef = useRef(false);

  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  const [status, setStatus] = useState('Disconnected');

  const [joined, setJoined] = useState(false);

  const [connecting, setConnecting] = useState(false);

  const [customerAvailable, setCustomerAvailable] =
    useState(false);

  const [callConnected, setCallConnected] =
    useState(false);

  const [startingCall, setStartingCall] =
    useState(false);

  const [micEnabled, setMicEnabled] =
    useState(false);

  const [muted, setMuted] = useState(false);

  const [mediaBusy, setMediaBusy] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  // ==================== CLEANUP ====================

  function cleanup() {

    joinedRef.current = false;

    microphoneRef.current?.getTracks().forEach(
      track => track.stop()
    );

    microphoneRef.current = null;

    audioSenderRef.current = null;

    const peer = peerRef.current;

    peerRef.current = null;

    if (peer) {

      peer.onconnectionstatechange = null;

      peer.onicecandidate = null;

      peer.ontrack = null;

      peer.close();

    }

    const socket = socketRef.current;

    socketRef.current = null;

    socket?.removeAllListeners();

    socket?.disconnect();

    candidatesRef.current = [];

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    setJoined(false);

    setConnecting(false);

    setCustomerAvailable(false);

    setCallConnected(false);

    setStartingCall(false);

    setMicEnabled(false);

    setMuted(false);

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

      throw new Error('Support session disconnected');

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

  // ==================== JOIN SESSION ====================

  function connect() {

    if (socketRef.current) return;

    if (!employeeToken) {

      setError('Employee authentication required');

      return;

    }

    setError(null);

    setConnecting(true);

    setStatus('Connecting to support session...');

    const socket = io(
      import.meta.env.VITE_SOCKET_URL ||
      'http://localhost:5000',
      {

        auth: {
          token: employeeToken,
          role: 'AGENT',
          sessionId,
        },

        autoConnect: false,

        reconnection: false,

      }
    );

    socketRef.current = socket;

    socket.on('support:connected', data => {

      if (socketRef.current !== socket) return;

      joinedRef.current = true;

      setJoined(true);

      setConnecting(false);

      const customerPresent =
        data.customerAvailable === true;

      setCustomerAvailable(customerPresent);

      setStatus(
        customerPresent
          ? 'Customer ready. You can start the call.'
          : 'Waiting for customer to join'
      );

    });

    socket.on('support:peer-joined', data => {

      if (data.role === 'CUSTOMER') {

        setCustomerAvailable(true);

        setStatus(
          'Customer ready. You can start the call.'
        );

      }

    });

    // ==================== RECEIVE ANSWER ====================

    socket.on('webrtc:answer', async ({ payload }) => {

      const peer = peerRef.current;

      if (!peer || socketRef.current !== socket) return;

      try {

        await peer.setRemoteDescription(payload);

        if (peerRef.current !== peer) return;

        const candidates = candidatesRef.current;

        candidatesRef.current = [];

        for (const candidate of candidates) {

          await peer.addIceCandidate(candidate);

        }

        setStatus('Establishing media connection...');

      } catch (err) {

        if (socketRef.current !== socket) return;

        cleanup();

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to process customer answer'
        );

      }

    });

    // ==================== ICE CANDIDATES ====================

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

      setStatus('Customer ended the call');

    });

    socket.on('support:peer-left', () => {

      cleanup();

      setStatus('Customer disconnected');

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
      microphoneRef.current ||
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

        stream.getTracks().forEach(
          track => track.stop()
        );

        return;

      }

      microphoneRef.current = stream;

      if (audioSenderRef.current) {

        await audioSenderRef.current.replaceTrack(
          stream.getAudioTracks()[0]
        );

      }

      if (socketRef.current !== socket) return;

      setMicEnabled(true);

      setMuted(false);

    } catch (err) {

      stream?.getTracks().forEach(
        track => track.stop()
      );

      if (microphoneRef.current === stream) {

        microphoneRef.current = null;

      }

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to access microphone'
      );

    } finally {

      mediaBusyRef.current = false;

      setMediaBusy(false);

    }

  }

  // ==================== MUTE ====================

  function toggleMute() {

    const track =
      microphoneRef.current?.getAudioTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;

    setMuted(!track.enabled);

  }

  // ==================== START CALL ====================

  async function startCall() {

    const socket = socketRef.current;

    if (
      !socket ||
      !joinedRef.current ||
      !customerAvailable ||
      peerRef.current ||
      startingCall
    ) return;

    setStartingCall(true);

    setError(null);

    try {

      const peer = new RTCPeerConnection({

        iceServers: [],

      });

      peerRef.current = peer;

      // Receive and transmit voice.

      audioSenderRef.current = peer.addTransceiver(
        'audio',
        {
          direction: 'sendrecv',
        }
      ).sender;

      // Receive customer screen.

      peer.addTransceiver(
        'video',
        {
          direction: 'recvonly',
        }
      );

      // Attach microphone if already enabled.

      const micTrack =
        microphoneRef.current?.getAudioTracks()[0];

      if (micTrack) {

        await audioSenderRef.current.replaceTrack(
          micTrack
        );

      }

      // ==================== RECEIVE MEDIA ====================

      peer.ontrack = event => {

        if (peerRef.current !== peer) return;

        const stream = new MediaStream([
          event.track,
        ]);

        if (
          event.track.kind === 'audio' &&
          remoteAudioRef.current
        ) {

          remoteAudioRef.current.srcObject = stream;

          remoteAudioRef.current.play().catch(() => {

            setStatus(
              'Connected. Press Play to hear customer.'
            );

          });

        }

        if (
          event.track.kind === 'video' &&
          remoteVideoRef.current
        ) {

          remoteVideoRef.current.srcObject = stream;

          remoteVideoRef.current.play().catch(() => {});

        }

      };

      // ==================== SEND ICE ====================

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

      // ==================== CONNECTION STATE ====================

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

      // ==================== CREATE OFFER ====================

      const offer = await peer.createOffer();

      await peer.setLocalDescription(offer);

      if (
        peerRef.current !== peer ||
        socketRef.current !== socket
      ) return;

      await sendSignal(
        socket,
        'webrtc:offer',
        peer.localDescription?.toJSON()
      );

      if (peer.connectionState !== 'connected') {

        setStatus('Waiting for customer response...');

      }

    } catch (err) {

      if (socketRef.current !== socket) return;

      cleanup();

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to start call'
      );

    } finally {

      setStartingCall(false);

    }

  }

  // ==================== END CALL ====================

  function endCall() {

    socketRef.current?.emit('support:end-call');

    cleanup();

    setStatus('Call ended');

  }

  // ==================== UNMOUNT ====================

  useEffect(() => {

    window.addEventListener('pagehide', cleanup);

    return () => {

      window.removeEventListener('pagehide', cleanup);

      cleanup();

    };

  }, [sessionId, employeeToken]);

  return {

    status,

    joined,

    connecting,

    customerAvailable,

    callConnected,

    startingCall,

    micEnabled,

    muted,

    mediaBusy,

    error,

    remoteVideoRef,

    remoteAudioRef,

    connect,

    enableMicrophone,

    toggleMute,

    startCall,

    endCall,

  };

}
