import {
  Camera,
  ChevronRight,
  Circle,
  Columns2,
  FlipHorizontal2,
  Home,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Square,
  VideoOff,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SessionTelemetry } from "../hooks/useScopeSession";
import {
  RESOLUTION_PRESETS,
  type SessionPhase,
  type StudioSettings,
} from "../types/scope";

interface VideoStageProps {
  phase: SessionPhase;
  statusMessage: string;
  progressPercent: number | null;
  errorMessage: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  cameraError: string | null;
  cameraDevices: MediaDeviceInfo[];
  selectedCameraId: string;
  settings: StudioSettings;
  telemetry: SessionTelemetry;
  isPaused: boolean;
  isRecording: boolean;
  recordingSeconds: number;
  sidebarCollapsed: boolean;
  needsReload: boolean;
  onToggleSidebar: () => void;
  onStartCamera: (deviceId?: string) => void;
  onChangeResolution: (width: number, height: number) => void;
  onToggleBackgroundMode: () => void;
  onToggleTurbo: () => void;
  onReloadLive: () => void;
  onTogglePause: () => void;
  onResetCache: () => void;
  onToggleRecording: () => void;
  onSnapshotSaved: () => void;
}

function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, "0");
  const s = (totalSec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function VideoStage({
  phase,
  statusMessage,
  progressPercent,
  errorMessage,
  localStream,
  remoteStream,
  cameraError,
  cameraDevices,
  selectedCameraId,
  settings,
  telemetry,
  isPaused,
  isRecording,
  recordingSeconds,
  sidebarCollapsed,
  needsReload,
  onToggleSidebar,
  onStartCamera,
  onChangeResolution,
  onToggleBackgroundMode,
  onToggleTurbo,
  onReloadLive,
  onTogglePause,
  onResetCache,
  onToggleRecording,
  onSnapshotSaved,
}: VideoStageProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const mainLocalVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipLocalVideoRef = useRef<HTMLVideoElement | null>(null);
  const splitLocalVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const [mirrorCam, setMirrorCam] = useState(true);
  const [splitCompare, setSplitCompare] = useState(false);
  const [showLowerThirdCam, setShowLowerThirdCam] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isBusy =
    phase === "checking-server" ||
    phase === "uploading-photo" ||
    phase === "downloading-models" ||
    phase === "loading-pipeline" ||
    phase === "connecting-webrtc";

  // Once live OR busy starting up with AI output ready, the big stage switches to AI Output
  // and the user's real webcam moves neatly into the lower-third box!
  const showAiAsMain = phase === "live" && Boolean(remoteStream);
  const showLowerThird = (showAiAsMain || isBusy) && Boolean(localStream);

  // Bind remote AI stream
  useEffect(() => {
    const el = remoteVideoRef.current;
    if (!el) return;
    if (remoteStream) {
      el.srcObject = remoteStream;
      el.play().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [remoteStream]);

  // Bind local webcam stream to whichever viewport is currently visible
  useEffect(() => {
    if (mainLocalVideoRef.current) {
      mainLocalVideoRef.current.srcObject = localStream;
      if (localStream) mainLocalVideoRef.current.play().catch(() => {});
    }
    if (pipLocalVideoRef.current) {
      pipLocalVideoRef.current.srcObject = localStream;
      if (localStream) pipLocalVideoRef.current.play().catch(() => {});
    }
    if (splitLocalVideoRef.current) {
      splitLocalVideoRef.current.srcObject = localStream;
      if (localStream) splitLocalVideoRef.current.play().catch(() => {});
    }
  }, [localStream, showAiAsMain, showLowerThird, showLowerThirdCam, splitCompare]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const handleFullscreen = async () => {
    if (!frameRef.current) return;
    if (!document.fullscreenElement) {
      await frameRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const handleSnapshot = () => {
    const video = showAiAsMain ? remoteVideoRef.current : mainLocalVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const link = document.createElement("a");
    link.download = `personalive-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    onSnapshotSaved();
  };

  return (
    <section className="relative flex min-h-[420px] flex-1 flex-col items-center justify-between gap-3 bg-[#0E0E11] px-4 py-4 sm:px-6 lg:min-h-0">
      {/* Expand Sidebar Handle (only shown when sidebar is collapsed — zero bracket overlap!) */}
      {sidebarCollapsed && (
        <button
          type="button"
          onClick={onToggleSidebar}
          className="absolute left-3 top-1/2 z-30 hidden h-10 w-6 -translate-y-1/2 items-center justify-center rounded-r-xl border border-l-0 border-white/15 bg-[#18181F] text-zinc-300 shadow-lg transition hover:border-[#F472D0]/60 hover:text-[#F472D0] lg:flex"
          title="Show control panel"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}

      {/* HERO VIEWFINDER FRAME (Delulu-style crisp rounded video monitor with pink brackets) */}
      <div
        ref={frameRef}
        className="relative flex min-h-0 w-full max-w-[1040px] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-[#070709] shadow-2xl"
      >
        {/* Pink Viewfinder Corner Brackets */}
        <span className="pointer-events-none absolute left-3 top-3 z-20 h-6 w-6 rounded-tl-md border-l-2 border-t-2 border-[#F472D0]/85" />
        <span className="pointer-events-none absolute right-3 top-3 z-20 h-6 w-6 rounded-tr-md border-r-2 border-t-2 border-[#F472D0]/85" />
        <span className="pointer-events-none absolute bottom-3 left-3 z-20 h-6 w-6 rounded-bl-md border-b-2 border-l-2 border-[#F472D0]/85" />
        <span className="pointer-events-none absolute bottom-3 right-3 z-20 h-6 w-6 rounded-br-md border-b-2 border-r-2 border-[#F472D0]/85" />

        {/* === MAIN VIDEO LAYER === */}
        {/* 1) AI Generated Output (takes over the BIG main window immediately when Live!) */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          muted
          className={`h-full w-full bg-black object-contain transition-opacity duration-300 ${
            showAiAsMain && !splitCompare
              ? "opacity-100"
              : "pointer-events-none absolute inset-0 opacity-0"
          }`}
        />

        {/* 1b) Optional Side-by-Side Split Compare (Input vs AI Output) when toggled */}
        {showAiAsMain && splitCompare && (
          <div className="grid h-full w-full grid-cols-2 bg-black">
            <div className="relative h-full w-full overflow-hidden border-r border-[#F472D0]/50">
              <video
                ref={splitLocalVideoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover ${
                  mirrorCam ? "-scale-x-100" : ""
                }`}
              />
              <span className="absolute bottom-3 left-3 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
                Original Cam
              </span>
            </div>
            <div className="relative h-full w-full overflow-hidden">
              <video
                autoPlay
                playsInline
                muted
                ref={(el) => {
                  if (el && remoteStream) {
                    el.srcObject = remoteStream;
                    el.play().catch(() => {});
                  }
                }}
                className="h-full w-full object-contain"
              />
              <span className="absolute bottom-3 right-3 rounded-full bg-[#F472D0] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#0E0E11]">
                AI Output
              </span>
            </div>
          </div>
        )}

        {/* 2) STANDBY Mode: Crystal-clear full-size webcam with ZERO blur & ZERO text overlay! */}
        {!showAiAsMain && (
          <>
            {localStream ? (
              <video
                ref={mainLocalVideoRef}
                autoPlay
                playsInline
                muted
                className={`h-full w-full object-cover transition-opacity duration-300 ${
                  mirrorCam ? "-scale-x-100" : ""
                } ${isBusy ? "opacity-30" : "opacity-100"}`}
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#18181F] text-zinc-400">
                  {cameraError ? (
                    <VideoOff className="h-6 w-6 text-rose-400" />
                  ) : (
                    <Camera className="h-6 w-6 text-[#F472D0]" />
                  )}
                </div>
                <p className="text-sm font-medium text-zinc-200">
                  {cameraError ? "Camera permission blocked" : "Enable your webcam"}
                </p>
                {cameraError && (
                  <p className="max-w-xs text-xs text-rose-300/90">{cameraError}</p>
                )}
                <button
                  type="button"
                  onClick={() => onStartCamera()}
                  className="rounded-full bg-[#F472D0] px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#0E0E11] transition hover:brightness-110"
                >
                  Turn On Camera
                </button>
              </div>
            )}
          </>
        )}

        {/* === LOWER-THIRD SELF-CAMERA WINDOW ===
            Immediately when Execute starts or AI Output is Live, your real webcam shrinks
            into this crisp lower-third window inside the same viewfinder while the AI video
            takes over the major screen! */}
        {showLowerThird && showLowerThirdCam && !splitCompare && (
          <div className="absolute bottom-5 left-5 z-30 aspect-video w-40 overflow-hidden rounded-xl border-2 border-[#F472D0]/75 bg-black shadow-2xl sm:w-52">
            <video
              ref={pipLocalVideoRef}
              autoPlay
              playsInline
              muted
              className={`h-full w-full object-cover ${
                mirrorCam ? "-scale-x-100" : ""
              }`}
            />
            <span className="absolute left-2 top-2 rounded-full bg-black/75 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-200">
              YOU · INPUT
            </span>
          </div>
        )}

        {/* === TOP-LEFT STATUS PILL (Delulu STANDBY / LOADING / LIVE pill) === */}
        <div className="absolute left-6 top-6 z-30 flex flex-wrap items-center gap-2">
          {showAiAsMain ? (
            <>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/80 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white ring-1 ring-white/15 backdrop-blur-md">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
                {isPaused ? "PAUSED" : "LIVE AI"}
              </span>
              {telemetry.fps !== null && (
                <span className="rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-zinc-200 ring-1 ring-white/10 backdrop-blur-md">
                  {telemetry.fps} FPS
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-black/75 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 ring-1 ring-white/10 backdrop-blur-md">
                <Shield className="h-3 w-3" />
                {telemetry.transportMode}
              </span>
            </>
          ) : isBusy ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-black/85 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F472D0] ring-1 ring-[#F472D0]/40 backdrop-blur-md">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {statusMessage || "STARTING AI..."}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/80 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-200 ring-1 ring-white/15 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-zinc-400" />
              STANDBY
            </span>
          )}

          {isRecording && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold tabular-nums text-white shadow-lg">
              <Circle className="h-2.5 w-2.5 fill-white" />
              REC {formatDuration(recordingSeconds)}
            </span>
          )}
        </div>

        {/* === TOP-RIGHT BADGE (Delulu Yellow Action Pills) === */}
        <div className="absolute right-6 top-6 z-30 flex items-center gap-2">
          {showAiAsMain && needsReload && (
            <button
              type="button"
              onClick={onReloadLive}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F472D0] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0E0E11] shadow-lg transition hover:brightness-110"
              title="Apply updated background / speed settings"
            >
              <RefreshCw className="h-3.5 w-3.5 stroke-[2.5]" />
              APPLY &amp; RELOAD
            </button>
          )}
          {showAiAsMain && (
            <button
              type="button"
              onClick={onResetCache}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-black shadow-lg transition hover:brightness-105"
              title="Reset AI temporal cache to clear drift"
            >
              <RotateCcw className="h-3.5 w-3.5 stroke-[2.5]" />
              RESET CACHE
            </button>
          )}
        </div>

        {/* === CLEAN PROGRESS OVERLAY WHILE WARMING UP / DOWNLOADING === */}
        {isBusy && (
          <div className="absolute inset-x-0 bottom-6 z-20 mx-auto flex w-full max-w-md flex-col items-center px-4">
            <div className="w-full rounded-xl border border-white/15 bg-black/80 px-4 py-3 backdrop-blur-xl">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-100">{statusMessage}</span>
                {progressPercent !== null && (
                  <span className="font-mono font-bold text-[#F472D0]">
                    {progressPercent}%
                  </span>
                )}
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full rounded-full bg-[#F472D0] transition-all duration-300 ${
                    progressPercent === null ? "w-2/3 animate-pulse" : ""
                  }`}
                  style={
                    progressPercent !== null
                      ? { width: `${progressPercent}%` }
                      : undefined
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* === COMPACT ERROR BANNER (non-intrusive bottom toast inside frame) === */}
        {errorMessage && !isBusy && !showAiAsMain && (
          <div className="absolute bottom-5 left-1/2 z-30 w-[90%] max-w-md -translate-x-1/2 rounded-xl border border-rose-500/40 bg-black/85 px-4 py-2.5 text-center text-xs text-rose-200 backdrop-blur-md">
            {errorMessage}
          </div>
        )}
      </div>

      {/* === BOTTOM CONTROL PILL DOCK (Exact Delulu bottom bar style!) === */}
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#15151B] px-3 py-2 shadow-xl">
        {/* Resolution pill (16:9 widescreen + 1:1 square) */}
        <select
          value={`${settings.width}x${settings.height}`}
          onChange={(e) => {
            const preset = RESOLUTION_PRESETS.find((p) => p.id === e.target.value);
            if (preset) onChangeResolution(preset.width, preset.height);
          }}
          className="rounded-xl border border-white/10 bg-[#0E0E11] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-zinc-200 outline-none focus:border-[#F472D0]"
          title="AI Output Resolution"
        >
          {RESOLUTION_PRESETS.map((p) => (
            <option key={p.id} value={p.id} className="bg-[#0E0E11]">
              {p.shortLabel}
            </option>
          ))}
        </select>

        {/* Quick Background Switch Pill (Picture BG <-> My Room BG) */}
        <button
          type="button"
          onClick={onToggleBackgroundMode}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide transition ${
            settings.backgroundMode === "room"
              ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
              : "border-white/10 bg-[#0E0E11] text-zinc-200 hover:border-[#F472D0]/50"
          }`}
          title="Switch between Picture Background (Depth) and My Room Background (Faster Direct RGB)"
        >
          {settings.backgroundMode === "room" ? (
            <>
              <Home className="h-3.5 w-3.5" />
              <span>MY ROOM</span>
            </>
          ) : (
            <>
              <ImageIcon className="h-3.5 w-3.5" />
              <span>PIC BG</span>
            </>
          )}
        </button>

        {/* Quick Turbo Speed Boost Toggle */}
        <button
          type="button"
          onClick={onToggleTurbo}
          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide transition ${
            settings.stepPreset === "fast" && settings.vaeType === "lightvae"
              ? "border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]"
              : "border-white/10 bg-[#0E0E11] text-zinc-400 hover:border-white/25 hover:text-zinc-200"
          }`}
          title="Toggle Turbo Speed Mode (2 steps + LightVAE + 576x320 for fastest FPS)"
        >
          <Zap className="h-3.5 w-3.5" />
          <span>TURBO</span>
        </button>

        <span className="hidden h-5 w-px bg-white/10 sm:block" />

        {/* Webcam selector pill */}
        <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#0E0E11] px-2.5 py-1.5">
          <Camera className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
          <select
            value={selectedCameraId}
            onChange={(e) => onStartCamera(e.target.value)}
            className="max-w-[165px] truncate bg-transparent text-xs font-semibold uppercase text-zinc-200 outline-none"
            title="Select Webcam Input"
          >
            {cameraDevices.length === 0 ? (
              <option value="">DEFAULT WEBCAM</option>
            ) : (
              cameraDevices.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId} className="bg-[#0E0E11]">
                  {d.label || `CAMERA ${i + 1}`}
                </option>
              ))
            )}
          </select>
        </div>

        {/* Pink Split-Compare button (matches Delulu pink [|] button!) */}
        <button
          type="button"
          onClick={() => {
            if (showAiAsMain) {
              setSplitCompare((v) => !v);
            } else {
              setMirrorCam((v) => !v);
            }
          }}
          className={`flex h-8 w-8 items-center justify-center rounded-xl transition ${
            splitCompare
              ? "bg-[#FACC15] text-black"
              : "bg-[#F472D0] text-[#0E0E11] hover:brightness-110"
          }`}
          title={
            showAiAsMain
              ? "Toggle Side-by-Side Split Compare (Original | AI)"
              : "Mirror Webcam"
          }
        >
          {showAiAsMain ? (
            <Columns2 className="h-4 w-4 stroke-[2.2]" />
          ) : (
            <FlipHorizontal2 className="h-4 w-4 stroke-[2.2]" />
          )}
        </button>

        {/* Live-only quick controls */}
        {showAiAsMain && (
          <>
            <span className="h-5 w-px bg-white/10" />

            <button
              type="button"
              onClick={onTogglePause}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0E0E11] text-zinc-200 transition hover:border-white/25 hover:text-white"
              title={isPaused ? "Resume AI Stream" : "Pause AI Stream"}
            >
              {isPaused ? (
                <Play className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Pause className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowLowerThirdCam((v) => !v)}
              className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide transition ${
                showLowerThirdCam
                  ? "border-[#F472D0]/50 bg-[#F472D0]/15 text-[#F472D0]"
                  : "border-white/10 bg-[#0E0E11] text-zinc-400"
              }`}
              title="Toggle lower-third self camera box"
            >
              CAM PIP
            </button>

            <button
              type="button"
              onClick={onToggleRecording}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wide transition ${
                isRecording
                  ? "border-rose-500 bg-rose-500/20 text-rose-300"
                  : "border-white/10 bg-[#0E0E11] text-zinc-200 hover:border-white/25"
              }`}
              title={isRecording ? "Stop & download video" : "Record AI video"}
            >
              {isRecording ? (
                <Square className="h-3 w-3 fill-rose-400 text-rose-400" />
              ) : (
                <Circle className="h-3 w-3 text-rose-400" />
              )}
              <span>{isRecording ? "STOP" : "REC"}</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={handleSnapshot}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0E0E11] text-zinc-300 transition hover:border-white/25 hover:text-white"
          title="Save PNG Snapshot"
        >
          <Camera className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={handleFullscreen}
          className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-[#0E0E11] text-zinc-300 transition hover:border-white/25 hover:text-white"
          title="Toggle Fullscreen"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </section>
  );
}
