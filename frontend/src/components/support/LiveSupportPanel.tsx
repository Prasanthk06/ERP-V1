
import React from 'react';

import {
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PhoneOff,
  Headphones,
  AlertCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';

import { useWebRTC } from '@/hooks/useWebRTC';

import type {
  SupportMode,
} from '@/services/onboarding.service';

interface LiveSupportPanelProps {

  sessionId: string;

  guestToken: string;

  agentName: string;

  mode: SupportMode;

}

export const LiveSupportPanel: React.FC<
  LiveSupportPanelProps
> = ({
  sessionId,
  guestToken,
  agentName,
  mode,
}) => {

  const rtc = useWebRTC({

    sessionId,

    guestToken,

  });

  const screenAllowed =

    mode === 'SCREEN_SHARE' ||

    mode === 'REMOTE_ACCESS';

  return (

    <div className="space-y-5 border border-slate-200 bg-white p-5 shadow-card">

      {/* HEADER */}

      <div className="flex items-center gap-3">

        <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-navy-900 text-white">

          <Headphones className="h-5 w-5" />

        </div>

        <div>

          <h2 className="font-display text-lg font-bold text-navy-900">

            Live Technical Assistance

          </h2>

          <p className="text-xs text-slate-500">
            Assigned employee: {agentName}
            {rtc.superTechPresent ? ' • Super Technician Connected' : ''}
          </p>

        </div>

      </div>

      {/* CONNECTION STATUS */}

      <div className="flex items-center gap-2 border border-slate-200 bg-slate-50 p-3 text-sm">

        <span

          className={`h-2.5 w-2.5 rounded-full ${
            rtc.callConnected
              ? 'bg-emerald-500'
              : 'bg-amber-500'
          }`}

        />

        <span className="font-medium text-navy-900">

          {rtc.status}

        </span>

      </div>

      {/* CONNECT BUTTON */}

      {!rtc.joined && (

        <Button

          type="button"

          onClick={rtc.connect}

          disabled={rtc.connecting}

          isLoading={rtc.connecting}

        >

          <Headphones className="h-4 w-4" />

          Join Live Support

        </Button>

      )}

      {/* SCREEN PREVIEW */}

      {screenAllowed && (

        <div>

          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">

            Your Shared Screen

          </p>

          <div className="relative overflow-hidden rounded-sm bg-slate-900">

            <video

              ref={rtc.localVideoRef}

              autoPlay

              playsInline

              muted

              className="aspect-video w-full object-contain"

            />

            {!rtc.sharing && (

              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-400">

                <Monitor className="h-10 w-10" />

                <p className="text-xs">

                  Screen sharing is inactive

                </p>

              </div>

            )}

          </div>

        </div>

      )}

      {/* EMPLOYEE AUDIO */}

      <audio

        ref={rtc.remoteAudioRef}

        autoPlay

        controls

        className="w-full"

      />

      {/* MEDIA CONTROLS */}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

        {!rtc.micEnabled ? (

          <Button

            type="button"

            disabled={!rtc.joined || rtc.mediaBusy}

            onClick={rtc.enableMicrophone}

          >

            <Mic className="h-4 w-4" />

            Enable Microphone

          </Button>

        ) : (

          <Button

            type="button"

            variant="outline"

            onClick={rtc.toggleMute}

          >

            {rtc.muted ? (

              <MicOff className="h-4 w-4" />

            ) : (

              <Mic className="h-4 w-4" />

            )}

            {rtc.muted
              ? 'Unmute Microphone'
              : 'Mute Microphone'}

          </Button>

        )}

        {screenAllowed && (

          rtc.sharing ? (

            <Button

              type="button"

              variant="outline"

              onClick={rtc.stopScreenSharing}

            >

              <MonitorOff className="h-4 w-4" />

              Stop Sharing

            </Button>

          ) : (

            <Button

              type="button"

              disabled={
                !rtc.callConnected || rtc.mediaBusy
              }

              onClick={rtc.shareScreen}

            >

              <Monitor className="h-4 w-4" />

              Share Screen

            </Button>

          )

        )}

        <Button

          type="button"

          variant="danger"

          disabled={!rtc.joined && !rtc.connecting}

          onClick={rtc.endCall}

        >

          <PhoneOff className="h-4 w-4" />

          End Call

        </Button>

      </div>

      {/* REMOTE CONTROL NOTICE */}

      {mode === 'REMOTE_ACCESS' && (

        <div className="border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">

          Remote desktop control requires an approved
          assistance application and your separate
          consent. Screen sharing alone does not grant
          keyboard or mouse access.

        </div>

      )}

      {/* ERROR MESSAGE */}

      {rtc.error && (

        <div

          role="alert"

          className="flex items-center gap-2 border border-red-200 bg-red-50 p-3 text-sm text-red-700"

        >

          <AlertCircle className="h-4 w-4 shrink-0" />

          {rtc.error}

        </div>

      )}

      {/* PRIVACY INFORMATION */}

      <p className="text-xs leading-relaxed text-slate-500">

        Your microphone and screen are accessed only
        after you grant permission. You can stop sharing
        or end the call at any time.

      </p>

    </div>

  );

};
