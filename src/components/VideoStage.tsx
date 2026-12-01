import {
  Camera,
  CameraOff,
  Circle,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Square,
  Video,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SessionTelemetry } from "../hooks/useScopeSession";
import type { SessionPhase } from "../types/scope";

interface VideoStageProps {
  phase: SessionPhase;
  statusMessage: string;
  progressPercent: number | null;
  errorMessage: string | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  cameraError: string | null;
  characterPreviewUrl: string | null;
  telemetry: SessionTelemetry;
  isPaused: boolean;
  isRecording: boolean;
  recordingSeconds: number;
  onStartCameraPreview: () => void;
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
  characterPreviewUrl,
  telemetry,
  isPaused,
  isRecording,
  recordingSeconds,
  onStartCameraPreview,
  onTogglePause,
  onResetCache,
  onToggleRecording,
  onSnapshotSaved,
}: VideoStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const idleLocalVideoRef = useRef<HTMLVideoElement | null>(null);

  const [showPip, setShowPip] = useState(true);
  const [mirrorCam, setMirrorCam] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isBusy =
    phase === "checking-server" ||
    phase === "uploading-photo" ||
    phase === "downloading-models" ||
    phase === "loading-pipeline" ||
    phase === "connecting-webrtc";

  const isLive = phase === "live" && Boolean(remoteStream);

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

  // Bind local PiP & idle camera preview
  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
      if (localStream) localVideoRef.current.play().catch(() => {});
    }
    if (idleLocalVideoRef.current) {
      idleLocalVideoRef.current.srcObject = localStream;
      if (localStream) idleLocalVideoRef.current.play().catch(() => {});
    }
  }, [localStream, isLive, showPip]);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const handleToggleFullscreen = async () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      await stageRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const handleSnapshot = () => {
    const video = remoteVideoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const link = document.createElement("a");
    link.download = `personalive-snap-${Date.now()}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    onSnapshotSaved();
  };

  return (
    <div
      ref={stageRef}
      className="relative flex min-h-[420px] flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D0F16] shadow-2xl lg:min-h-0"
    >
      {/* AI Output Video (shown when live) */}
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        muted
        className={`h-full w-full bg-black object-contain transition-opacity duration-300 ${
          isLive ? "opacity-100" : "pointer-events-none absolute inset-0 opacity-0"
        }`}
      />

      {/* Idle / Preview State (before AI stream starts) */}
      {!isLive && (
        <div className="relative flex h-full w-full flex-1 flex-col items-center justify-center p-6">
          {/* Subtle live self-camera backdrop if camera is already active */}
          {localStream && (
            <video
              ref={idleLocalVideoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 h-full w-full object-cover opacity-35 blur-[2px] ${
                mirrorCam ? "-scale-x-100" : ""
              }`}
            />
          )}

          {/* Subtle dark vignette */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090A0F] via-[#090A0F]/45 to-[#090A0F]/65" />

          {/* Center status card */}
          {isBusy ? (
            <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-[#11131A]/90 p-6 text-center shadow-2xl backdrop-blur-xl">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
              <h3 className="font-display text-base font-semibold text-white">
                Preparing Your AI Character
              </h3>
              <p className="mt-1.5 text-xs text-zinc-300">{statusMessage}</p>

              {progressPercent !== null && (
                <div className="mt-4">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] tabular-nums text-zinc-400">
                    {progressPercent}% downloaded
                  </p>
                </div>
              )}

              <p className="mt-4 text-[11px] text-zinc-500">
                First run downloads &amp; warms up models on the GPU. Subsequent
                starts connect in seconds.
              </p>
            </div>
          ) : (
            <div className="relative z-10 flex max-w-md flex-col items-center text-center">
              {/* Visual Character + Camera preview badge */}
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/[0.04] shadow-lg">
                  {localStream ? (
                    <Video className="h-6 w-6 text-emerald-400" />
                  ) : (
                    <Camera className="h-6 w-6 text-zinc-400" />
                  )}
                </div>
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 ring-1 ring-amber-500/30">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/[0.04] shadow-lg">
                  {characterPreviewUrl ? (
                    <img
                      src={characterPreviewUrl}
                      alt="Selected character"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                      Face
                    </span>
                  )}
                </div>
              </div>

              <h2 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Ready for Live AI Transformation
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400 sm:text-sm">
                Upload a character portrait on the right, allow your webcam, and
                press <span className="font-medium text-amber-300">Go Live</span>{" "}
                — your real-time movements will drive the character directly here.
              </p>

              {!localStream && (
                <button
                  type="button"
                  onClick={onStartCameraPreview}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-white/25 hover:bg-white/[0.12]"
                >
                  <Camera className="h-3.5 w-3.5 text-amber-400" />
                  Preview My Camera First
                </button>
              )}

              {(errorMessage || cameraError) && (
                <div className="mt-5 w-full rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-left text-xs text-rose-200">
                  <p className="font-semibold text-rose-100">Connection Notice</p>
                  <p className="mt-0.5 text-rose-200/85">
                    {errorMessage || cameraError}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Top-left Live Telemetry Pills */}
      {isLive && (
        <div className="pointer-events-none absolute left-4 top-4 z-20 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-black/65 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-300 backdrop-blur-md">
            <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
            {isPaused ? "Paused" : "Live"}
          </div>

          {telemetry.fps !== null && (
            <div className="rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] font-medium tabular-nums text-zinc-200 backdrop-blur-md">
              {telemetry.fps} FPS
            </div>
          )}

          <div className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/65 px-2.5 py-1 text-[11px] font-medium text-emerald-300 backdrop-blur-md">
            <Shield className="h-3 w-3" />
            {telemetry.transportMode}
          </div>

          {isRecording && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-600/80 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white backdrop-blur-md">
              <Circle className="h-2.5 w-2.5 fill-white" />
              REC {formatDuration(recordingSeconds)}
            </div>
          )}
        </div>
      )}

      {/* Picture-in-Picture Local Webcam Preview */}
      {isLive && showPip && localStream && (
        <div className="absolute bottom-20 right-4 z-20 h-28 w-36 overflow-hidden rounded-xl border border-white/20 bg-black shadow-2xl sm:h-32 sm:w-44">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`h-full w-full object-cover ${
              mirrorCam ? "-scale-x-100" : ""
            }`}
          />
          <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
            You
          </span>
        </div>
      )}

      {/* Bottom Floating Studio Toolbar (when live) */}
      {isLive && (
        <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl border border-white/15 bg-[#11131A]/85 p-1.5 shadow-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={onTogglePause}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            title={isPaused ? "Resume stream" : "Pause stream"}
          >
            {isPaused ? (
              <Play className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Pause className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {isPaused ? "Resume" : "Pause"}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetCache}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            title="Reset AI temporal cache to clear visual drift"
          >
            <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">Reset Cache</span>
          </button>

          <div className="mx-0.5 h-5 w-px bg-white/10" />

          <button
            type="button"
            onClick={handleSnapshot}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
            title="Save PNG snapshot"
          >
            <Camera className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Snapshot</span>
          </button>

          <button
            type="button"
            onClick={onToggleRecording}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
              isRecording
                ? "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                : "text-zinc-200 hover:bg-white/10"
            }`}
            title={isRecording ? "Stop & download recording" : "Record video"}
          >
            {isRecording ? (
              <Square className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
            ) : (
              <Circle className="h-3.5 w-3.5 text-rose-400" />
            )}
            <span className="hidden md:inline">
              {isRecording ? "Stop Rec" : "Record"}
            </span>
          </button>

          <div className="mx-0.5 h-5 w-px bg-white/10" />

          <button
            type="button"
            onClick={() => setShowPip((v) => !v)}
            className="rounded-xl p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
            title={showPip ? "Hide self camera" : "Show self camera"}
          >
            {showPip ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setMirrorCam((v) => !v)}
            className={`rounded-xl p-2 transition hover:bg-white/10 ${
              mirrorCam ? "text-amber-300" : "text-zinc-400"
            }`}
            title="Mirror self camera preview"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="rounded-xl p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      )}

      {/* Camera error subtle footer pill */}
      {!isLive && cameraError && (
        <div className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-2.5 py-1.5 text-[11px] text-rose-300">
          <CameraOff className="h-3.5 w-3.5" />
          <span>Camera unavailable</span>
        </div>
      )}
    </div>
  );
}
