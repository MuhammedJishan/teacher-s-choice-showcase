import { useCallback, useEffect, useRef, useState } from "react";
import {
  ShieldAlert,
  Volume2,
  VolumeX,
  X,
  PhoneCall,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Radio,
  Clock,
  Wifi,
  WifiOff,
  RefreshCw,
  Send,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useCampusSafety } from "@/lib/campus-safety-state";
import { useAuth } from "@/lib/auth-context";
import { DEFAULT_DEMO_INSTITUTION } from "@/lib/supabase";
import {
  dispatchOrQueueSos,
  flushPendingSosOutbox,
  inspectResQNetCapabilities,
  loadSosOutbox,
  type OnlineSosSender,
  type ResQNetNativeBridge,
  type SosMessageRecord,
} from "@/lib/resqnet-sos";

interface CampusSosModalProps {
  isOpen: boolean;
  onClose: () => void;
  buildingName?: string | undefined;
  floorName?: string | undefined;
  roomName?: string | undefined;
  onlineSender?: OnlineSosSender | undefined;
  nativeBridge?: ResQNetNativeBridge | null | undefined;
}

export function CampusSosModal({
  isOpen,
  onClose,
  buildingName,
  floorName,
  roomName,
  onlineSender,
  nativeBridge,
}: CampusSosModalProps) {
  const { user, profile, activeInstitution, activeCampus } = useAuth();
  const instName = activeInstitution?.name || DEFAULT_DEMO_INSTITUTION.name;
  const campusName = activeCampus?.name || "Central Campus";
  const studentName = profile?.full_name || user?.email || "Student Responder";
  const { activeScenario, setDrillActive } = useCampusSafety();
  const [countdown, setCountdown] = useState(5);
  const [sirenPlaying, setSirenPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [alertDispatched, setAlertDispatched] = useState(false);

  const [sosMessageText, setSosMessageText] = useState(
    "Need assistance at current campus location",
  );
  const [outbox, setOutbox] = useState<SosMessageRecord[]>(() => loadSosOutbox());
  const [transportStatus, setTransportStatus] = useState(() =>
    inspectResQNetCapabilities(undefined, nativeBridge),
  );
  const [isSendingSos, setIsSendingSos] = useState(false);

  const refreshTransportAndOutbox = useCallback(() => {
    setTransportStatus(inspectResQNetCapabilities(undefined, nativeBridge));
    setOutbox(loadSosOutbox());
  }, [nativeBridge]);

  useEffect(() => {
    if (!isOpen) return;
    refreshTransportAndOutbox();

    const handleOnline = () => {
      setTransportStatus(inspectResQNetCapabilities(true, nativeBridge));
      void flushPendingSosOutbox({ online: true, onlineSender, nativeBridge }).then((next) => {
        setOutbox(next);
      });
    };
    const handleOffline = () => {
      setTransportStatus(inspectResQNetCapabilities(false, nativeBridge));
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [isOpen, onlineSender, nativeBridge, refreshTransportAndOutbox]);

  const handleQueueOrSendSos = async () => {
    setIsSendingSos(true);
    try {
      await dispatchOrQueueSos(
        {
          studentId: user?.id ?? null,
          studentName,
          institutionId: activeInstitution?.id ?? DEFAULT_DEMO_INSTITUTION.id,
          institutionName: instName,
          campusId: activeCampus?.id ?? "central-campus",
          campusName,
          buildingName: buildingName ?? activeScenario.building,
          floorName: floorName ?? activeScenario.floor,
          roomName: roomName ?? activeScenario.location,
          message: sosMessageText,
        },
        { onlineSender, nativeBridge },
      );
      refreshTransportAndOutbox();
    } finally {
      setIsSendingSos(false);
    }
  };

  const handleRetryPending = async () => {
    setIsSendingSos(true);
    try {
      const updated = await flushPendingSosOutbox({ onlineSender, nativeBridge });
      setOutbox(updated);
      setTransportStatus(inspectResQNetCapabilities(undefined, nativeBridge));
    } finally {
      setIsSendingSos(false);
    }
  };

  const audioContextRef = useRef<AudioContext | null>(null);
  const oscillatorRef = useRef<OscillatorNode | null>(null);

  // Synthesize realistic safety alarm sound via Web Audio API
  const startSiren = () => {
    if (isMuted) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(700, ctx.currentTime);

      const now = ctx.currentTime;
      for (let i = 0; i < 20; i++) {
        osc.frequency.linearRampToValueAtTime(950, now + i * 0.7 + 0.35);
        osc.frequency.linearRampToValueAtTime(600, now + i * 0.7 + 0.7);
      }

      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      oscillatorRef.current = osc;
      setSirenPlaying(true);
    } catch (e) {
      console.warn("Audio Context init issue", e);
    }
  };

  const stopSiren = () => {
    try {
      if (oscillatorRef.current) {
        oscillatorRef.current.stop();
        oscillatorRef.current.disconnect();
        oscillatorRef.current = null;
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
    } catch (e) {
      console.warn("Audio cleanup issue", e);
    }
    setSirenPlaying(false);
  };

  // Start countdown & sound when modal opens
  useEffect(() => {
    if (isOpen) {
      setCountdown(5);
      setAlertDispatched(false);
      startSiren();
    } else {
      stopSiren();
    }
    return () => {
      stopSiren();
    };
  }, [isOpen]);

  // Countdown timer
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (isOpen && countdown > 0) {
      timer = setTimeout(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (isOpen && countdown === 0 && !alertDispatched) {
      setAlertDispatched(true);
      setDrillActive(true);
      toast.error("Simulated Campus Emergency Broadcast Dispatched!");
    }
    return () => clearTimeout(timer);
  }, [isOpen, countdown, alertDispatched]);

  const toggleMute = () => {
    if (sirenPlaying) {
      stopSiren();
      setIsMuted(true);
    } else {
      setIsMuted(false);
      startSiren();
    }
  };

  const handleDismiss = () => {
    stopSiren();
    onClose();
    toast.info("Simulated SOS test concluded. Normal campus monitoring resumed.");
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-red-500/40 bg-white text-slate-900 shadow-2xl">
        {/* Urgent Header Banner */}
        <div className="relative bg-gradient-to-r from-red-600 via-rose-600 to-red-700 px-6 py-5 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex size-3 rounded-full bg-white animate-ping" />
              <span className="text-xs font-black uppercase tracking-wider text-red-100">
                CAMPUS EMERGENCY DRILL BROADCAST (DEMONSTRATION)
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleMute}
                className="grid size-8 place-items-center rounded-lg bg-black/20 hover:bg-black/30 transition-colors"
                title={isMuted ? "Unmute siren" : "Mute siren"}
              >
                {isMuted ? (
                  <VolumeX className="size-4" />
                ) : (
                  <Volume2 className="size-4 animate-bounce" />
                )}
              </button>
              <button
                onClick={handleDismiss}
                className="grid size-8 place-items-center rounded-lg bg-black/20 hover:bg-black/30 transition-colors"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl bg-white/20 backdrop-blur-xs">
              <ShieldAlert className="size-7 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight">Simulated Fire Emergency</h2>
              <p className="text-xs text-red-100">
                {instName} – {campusName} · {activeScenario.location}
              </p>
            </div>
          </div>
        </div>

        {/* Modal Body */}
        <div className="space-y-4 p-6 max-h-[82vh] overflow-y-auto">
          {/* Explicit Academic Disclaimer */}
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle className="size-4 text-amber-600 shrink-0" />
              <span>EDUCATIONAL SIMULATION ONLY · NOT CONNECTED TO 112 / 101 / 108</span>
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-amber-800">
              ReadySphere is an educational disaster preparedness simulation system. It does NOT
              contact municipal emergency services (112 / 101 / 108), trigger physical campus
              alarms, or dispatch external first responders. All simulated events are demonstration
              drills confined to student learning within {instName} ({campusName}).
            </p>
          </div>

          {/* Countdown & Dispatch Notification */}
          <div className="text-center py-2">
            {!alertDispatched ? (
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                  Simulated Broadcast Dispatch In
                </p>
                <div className="my-2 font-display text-5xl font-black text-red-600 animate-pulse">
                  0{countdown}
                </div>
                <p className="text-xs text-slate-500">
                  Transmitting simulated alarm signal across campus corridor beacons...
                </p>
              </div>
            ) : (
              <div className="space-y-2 rounded-2xl bg-emerald-50 border border-emerald-200 p-3 text-emerald-900">
                <div className="flex items-center justify-center gap-1.5 text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="size-5 text-emerald-600" />
                  <span>Simulated Alert Broadcast Active</span>
                </div>
                <p className="text-xs text-emerald-700">
                  Simulated signals recorded for {instName} Campus Security, Health Centre, and
                  local emergency response teams (Educational Simulation).
                </p>
              </div>
            )}
          </div>

          {/* Simulated Dispatched Channels */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-slate-800">Simulated Campus Alert Targets:</p>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                SIMULATED DISPATCH
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <Radio className="size-4 text-blue-600 shrink-0" />
                <div>
                  <p className="font-bold text-slate-900">Campus Security</p>
                  <p className="text-[10px] text-slate-500">
                    Awaiting campus verification (Simulated: Ext. 99)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <PhoneCall className="size-4 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-bold text-slate-900">Campus Health Centre</p>
                  <p className="text-[10px] text-slate-500">
                    Awaiting campus verification (Simulated: Ext. 102)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <Flame className="size-4 text-orange-600 shrink-0" />
                <div>
                  <p className="font-bold text-slate-900">Anekal Fire Station</p>
                  <p className="text-[10px] text-slate-500">
                    Karnataka Fire Services (Simulated Link · 101/112)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                <Clock className="size-4 text-indigo-600 shrink-0" />
                <div>
                  <p className="font-bold text-slate-900">University Admin</p>
                  <p className="text-[10px] text-slate-500">
                    Awaiting campus verification (Simulated: Ext. 101)
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ResQNet-SOS Offline Queue & Web Dispatch Bridge */}
          <div
            className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5 text-xs"
            data-testid="resqnet-sos-panel"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                {transportStatus.isOnline ? (
                  <Wifi className="size-3.5 text-emerald-600" />
                ) : (
                  <WifiOff className="size-3.5 text-amber-600" />
                )}
                <span>Emergency SOS Dispatch &amp; Offline Outbox</span>
              </div>
              <span
                data-testid="sos-network-badge"
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  transportStatus.isOnline
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {transportStatus.isOnline ? "Network Online" : "Offline Mode"}
              </span>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed" data-testid="sos-transport-notice">
              {transportStatus.notice}
            </p>

            <div className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-[11px] text-slate-700">
              <b>Caller Context:</b> {studentName} · {instName} ({campusName}) ·{" "}
              {buildingName ?? activeScenario.building} · {roomName ?? activeScenario.location}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={sosMessageText}
                onChange={(e) => setSosMessageText(e.target.value)}
                aria-label="SOS Emergency Message"
                data-testid="sos-message-input"
                className="flex-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              <Button
                type="button"
                size="sm"
                disabled={isSendingSos}
                onClick={() => void handleQueueOrSendSos()}
                data-testid="sos-queue-submit-btn"
                className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold"
              >
                <Send className="size-3.5 mr-1" />
                Send / Queue
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isSendingSos || outbox.length === 0}
                onClick={() => void handleRetryPending()}
                data-testid="sos-retry-btn"
                className="text-xs"
              >
                <RefreshCw className="size-3.5 mr-1" />
                Retry Pending
              </Button>
            </div>

            {outbox.length > 0 && (
              <div className="space-y-1.5 max-h-32 overflow-y-auto" data-testid="sos-outbox-list">
                {outbox.map((rec) => (
                  <div
                    key={rec.id}
                    data-testid={`sos-record-${rec.status}`}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 truncate">{rec.message}</p>
                      <p className="text-[10px] text-slate-500">
                        {rec.institutionName} · {rec.campusName} · Attempts: {rec.attemptCount}
                        {rec.failureReason ? ` — ${rec.failureReason}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        rec.status === "delivered"
                          ? "bg-emerald-100 text-emerald-800"
                          : rec.status === "sending"
                            ? "bg-blue-100 text-blue-800"
                            : rec.status === "failed"
                              ? "bg-red-100 text-red-800"
                              : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {rec.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Immediate Action Checklist */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50 p-3.5 space-y-2">
            <p className="text-xs font-bold text-slate-900">R.A.C.E. Emergency Instructions:</p>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
              <li>
                <b>Rescue:</b> Guide classmates out of immediate smoke danger.
              </li>
              <li>
                <b>Alarm:</b> Pull the nearest corridor pull station and sound alert.
              </li>
              <li>
                <b>Contain:</b> Close lab doors behind you to starve oxygen.
              </li>
              <li>
                <b>Evacuate:</b> Walk promptly down stairwells to designated assembly point
                (Awaiting campus verification for verified muster zone). Never use elevators.
              </li>
            </ul>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-2">
            <Button
              onClick={handleDismiss}
              className="flex-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-xs font-bold text-white shadow-xs"
            >
              Reset & Conclude Drill
            </Button>
            <Button
              onClick={toggleMute}
              variant="outline"
              className="rounded-xl border-slate-200 text-xs font-semibold"
            >
              {isMuted ? "Unmute Siren" : "Mute Siren"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
