
import React from 'react';

import {
  Headphones,
  Monitor,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  AlertCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/Button';

import {
  useAgentWebRTC,
  type StaffSocketRole,
} from '@/hooks/useAgentWebRTC';

interface AgentSupportPanelProps {
  sessionId: string;
  employeeToken: string;
  customerNumber: number;
  mode: string;
  portalRole?: StaffSocketRole;
  assignedAgentName?: string | null;
}

export const AgentSupportPanel: React.FC<
  AgentSupportPanelProps
> = ({
  sessionId,
  employeeToken,
  customerNumber,
  mode,
  portalRole = 'AGENT',
  assignedAgentName,
}) => {
  const rtc = useAgentWebRTC({
    sessionId,
    employeeToken,
    portalRole,
  });

  const screenAllowed =

    mode === 'SCREEN_SHARE' ||

    mode === 'REMOTE_ACCESS';

  return (

    <div className="space-y-5 border border-slate-200 bg-white p-5">

      {/* HEADER */}

      <div className="flex items-center gap-3">

        <div className="flex h-12 w-12 items-center justify-center bg-navy-900 text-white">

          <Headphones className="h-6 w-6" />

        </div>

        <div>
          <h2 className="font-display text-lg font-bold text-navy-900">
            {portalRole === 'SUPER_TECHNICIAN'
              ? 'Super Technician Multi-Party Call'
              : 'Live Customer Assistance'}
          </h2>
          <p className="text-sm text-slate-500">
            Customer #{customerNumber}
            {portalRole === 'SUPER_TECHNICIAN' && assignedAgentName
              ? ` • Assigned Employee: ${assignedAgentName}`
              : ''}
            {rtc.otherStaffAvailable
              ? portalRole === 'SUPER_TECHNICIAN'
                ? ' • Employee Connected'
                : ' • Super Technician Connected'
              : ''}
          </p>
        </div>

      </div>

      {/* STATUS */}

      <div className="flex items-center gap-2 border border-slate-200 bg-slate-50 p-3">

        <span

          className={`h-2.5 w-2.5 rounded-full ${
            rtc.callConnected
              ? 'bg-emerald-500'
              : 'bg-amber-500'
          }`}

        />

        <span className="text-sm font-medium">

          {rtc.status}

        </span>

      </div>

      {/* CUSTOMER SCREEN */}

      {screenAllowed && (

        <div>

          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">

            Customer's Shared Screen

          </p>

          <div className="relative overflow-hidden bg-slate-900">

            <video

              ref={rtc.remoteVideoRef}

              autoPlay

              playsInline

              muted

              className="aspect-video w-full object-contain"

            />

            {!rtc.callConnected && (

              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-slate-400">

                <Monitor className="h-12 w-12" />

                <p className="text-sm">

                  Waiting for live connection

                </p>

              </div>

            )}

          </div>

          <p className="mt-2 text-xs text-slate-500">

            The customer's screen will appear after
            they grant screen-sharing permission.

          </p>

        </div>

      )}

      {/* CUSTOMER AUDIO */}

      <audio

        ref={rtc.remoteAudioRef}

        autoPlay

        controls

        className="w-full"

      />

      {/* JOIN SESSION */}

      {!rtc.joined && (

        <Button

          type="button"

          onClick={rtc.connect}

          disabled={rtc.connecting}

          isLoading={rtc.connecting}

        >

          <Headphones className="h-4 w-4" />

          Join Support Session

        </Button>

      )}

      {/* CONTROLS */}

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

        <Button

          type="button"

          disabled={

            !rtc.joined ||

            !rtc.customerAvailable ||

            rtc.callConnected ||

            rtc.startingCall ||

            rtc.mediaBusy

          }

          isLoading={rtc.startingCall}

          onClick={rtc.startCall}

        >

          <Phone className="h-4 w-4" />

          Start Call

        </Button>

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

      {/* WAITING MESSAGE */}

      {rtc.joined && !rtc.customerAvailable && (

        <p className="text-sm text-slate-500">

          Waiting for the customer to click
          Join Live Support on their website.

        </p>

      )}

      {/* ERROR */}

      {rtc.error && (

        <div

          role="alert"

          className="flex items-center gap-2 border border-red-200 bg-red-50 p-3 text-sm text-red-700"

        >

          <AlertCircle className="h-4 w-4 shrink-0" />

          {rtc.error}

        </div>

      )}

      {/* REMOTE ACCESS NOTICE */}

      {mode === 'REMOTE_ACCESS' && (

        <div className="border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">

          Screen viewing is available. Remote
          keyboard and mouse control requires a
          separate approved assistance application.

        </div>

      )}

    </div>

  );

};
