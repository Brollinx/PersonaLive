import { useCallback, useEffect, useRef, useState } from "react";
import {
  buildCharacterWorkflowPayloads,
  checkHealth,
  checkModelStatus,
  downloadPipelineModels,
  getIceServers,
  getPipelineStatus,
  loadPipeline,
  normalizeBackendUrl,
  sendIceCandidates,
  sendWebRTCOffer,
  uploadCharacterAsset,
} from "../lib/scopeApi";
import type {
  ServerHealthInfo,
  SessionPhase,
  StudioSettings,
} from "../types/scope";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getFileFingerprint(file: File): string {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export interface SessionTelemetry {
  fps: number | null;
  iceState: string;
  transportMode: "TURN Relay" | "Direct" | "Connecting";
}

export function useScopeSession(backendUrl: string) {
  const [phase, setPhase] = useState<SessionPhase>("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [progressPercent, setProgressPercent] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  const [serverHealth, setServerHealth] = useState<ServerHealthInfo>({
    state: backendUrl ? "checking" : "unconfigured",
  });

  // Camera state
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>("");
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Remote AI video stream
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [telemetry, setTelemetry] = useState<SessionTelemetry>({
    fps: null,
    iceState: "new",
    transportMode: "Connecting",
  });

  // Recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);

  // Refs for WebRTC & cancellation
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const queuedCandidatesRef = useRef<RTCIceCandidate[]>([]);
  const runIdRef = useRef<number>(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const uploadedAssetCacheRef = useRef<Map<string, string>>(new Map());
  const statsTimerRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  // Sync localStreamRef & remoteStreamRef
  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    remoteStreamRef.current = remoteStream;
  }, [remoteStream]);

  // Clear uploaded asset cache if backend URL changes (new RunPod pod = new /workspace)
  useEffect(() => {
    uploadedAssetCacheRef.current.clear();
  }, [backendUrl]);

  /** Probe server health + TURN readiness */
  const refreshServerHealth = useCallback(async (urlToCheck?: string) => {
    const target = normalizeBackendUrl(urlToCheck ?? backendUrl);
    if (!target) {
      setServerHealth({ state: "unconfigured" });
      return null;
    }

    setServerHealth({ state: "checking" });
    try {
      const [health, ice] = await Promise.all([
        checkHealth(target),
        getIceServers(target).catch(() => null),
      ]);
      const hasTurn = Boolean(
        ice?.iceServers?.some((srv) => {
          const urls = Array.isArray(srv.urls) ? srv.urls : [srv.urls];
          return urls.some((u) => u.startsWith("turn:") || u.startsWith("turns:"));
        })
      );
      const info: ServerHealthInfo = {
        state: "online",
        version: health.version,
        hasTurn,
      };
      setServerHealth(info);
      return info;
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Unable to reach GPU backend";
      const info: ServerHealthInfo = {
        state: "offline",
        error: msg,
      };
      setServerHealth(info);
      return info;
    }
  }, [backendUrl]);

  // Auto-check health whenever backendUrl changes
  useEffect(() => {
    void refreshServerHealth(backendUrl);
  }, [backendUrl, refreshServerHealth]);

  /** Acquire or switch local webcam */
  const startCamera = useCallback(async (deviceId?: string): Promise<MediaStream> => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg =
        "Camera access requires HTTPS (or localhost). Open this app over an https:// link.";
      setCameraError(msg);
      throw new Error(msg);
    }

    // Stop previous local stream if switching cameras
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
    }

    try {
      const videoConstraints: MediaTrackConstraints = {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30, max: 30 },
        ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: "user" }),
      };

      let stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: false,
      });

      // Enumerate available video inputs after permission is granted
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === "videoinput");
      setCameraDevices(videoInputs);

      // If no specific camera was requested and the browser picked a virtual camera
      // (like DroidCam / OBS Virtual / Snap), prefer a real physical webcam if present.
      if (!deviceId && videoInputs.length > 1) {
        const currentTrack = stream.getVideoTracks()[0];
        const currentLabel = currentTrack?.label ?? "";
        const isVirtual = /droidcam|obs virtual|virtual camera|iriun|epoccam/i.test(
          currentLabel
        );
        if (isVirtual) {
          const physical = videoInputs.find(
            (d) =>
              d.deviceId &&
              !/droidcam|obs virtual|virtual camera|iriun|epoccam/i.test(d.label)
          );
          if (physical) {
            try {
              stream.getTracks().forEach((t) => t.stop());
              stream = await navigator.mediaDevices.getUserMedia({
                video: {
                  width: { ideal: 640 },
                  height: { ideal: 480 },
                  frameRate: { ideal: 30, max: 30 },
                  deviceId: { exact: physical.deviceId },
                },
                audio: false,
              });
            } catch {
              // Fall back to default stream if switching fails
              stream = await navigator.mediaDevices.getUserMedia({
                video: videoConstraints,
                audio: false,
              });
            }
          }
        }
      }

      setLocalStream(stream);
      localStreamRef.current = stream;

      const activeTrack = stream.getVideoTracks()[0];
      const activeDeviceId = activeTrack?.getSettings().deviceId;
      if (activeDeviceId) {
        setSelectedCameraId(activeDeviceId);
      }

      // If already live, replace the WebRTC sender track seamlessly!
      if (pcRef.current && activeTrack) {
        const videoSender = pcRef.current
          .getSenders()
          .find((s) => s.track?.kind === "video");
        if (videoSender) {
          await videoSender.replaceTrack(activeTrack);
        }
      }

      return stream;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not access webcam. Check browser camera permissions.";
      setCameraError(msg);
      throw new Error(msg);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      setLocalStream(null);
    }
  }, []);

  /** Clean up WebRTC peer connection & stats polling */
  const teardownWebRTC = useCallback(() => {
    if (statsTimerRef.current !== null) {
      window.clearInterval(statsTimerRef.current);
      statsTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    if (dcRef.current) {
      try {
        dcRef.current.close();
      } catch {
        // ignore
      }
      dcRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    sessionIdRef.current = null;
    queuedCandidatesRef.current = [];
    setRemoteStream(null);
    remoteStreamRef.current = null;
    setIsPaused(false);
    setTelemetry({ fps: null, iceState: "closed", transportMode: "Connecting" });
  }, []);

  /** Stop active stream or cancel loading */
  const stopLive = useCallback(() => {
    runIdRef.current += 1;
    teardownWebRTC();
    setPhase("idle");
    setStatusMessage("");
    setProgressPercent(null);
  }, [teardownWebRTC]);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      teardownWebRTC();
      stopCamera();
    };
  }, [teardownWebRTC, stopCamera]);

  /** Send live parameter update over WebRTC DataChannel */
  const sendLiveParams = useCallback((params: Record<string, unknown>): boolean => {
    const dc = dcRef.current;
    if (!dc || dc.readyState !== "open") return false;
    try {
      dc.send(JSON.stringify(params));
      return true;
    } catch (err) {
      console.warn("DataChannel send failed:", err);
      return false;
    }
  }, []);

  /** Upload character photo (with per-pod fingerprint cache) */
  const ensureCharacterUploaded = useCallback(
    async (baseUrl: string, file: File): Promise<string> => {
      const fp = `${normalizeBackendUrl(baseUrl)}::${getFileFingerprint(file)}`;
      const cached = uploadedAssetCacheRef.current.get(fp);
      if (cached) return cached;

      const uploaded = await uploadCharacterAsset(baseUrl, file);
      if (!uploaded.path) {
        throw new Error("Server did not return uploaded asset path");
      }
      uploadedAssetCacheRef.current.set(fp, uploaded.path);
      return uploaded.path;
    },
    []
  );

  /** Swap character photo live while streaming */
  const swapCharacterLive = useCallback(
    async (file: File) => {
      const normalized = normalizeBackendUrl(backendUrl);
      if (!normalized || phase !== "live") return false;
      const remotePath = await ensureCharacterUploaded(normalized, file);
      return sendLiveParams({
        vace_ref_images: [remotePath],
        reset_cache: true,
      });
    },
    [backendUrl, phase, ensureCharacterUploaded, sendLiveParams]
  );

  /** Full one-click Go Live flow */
  const startLive = useCallback(
    async (options: {
      characterFile: File | null;
      prompt: string;
      settings: StudioSettings;
    }) => {
      const normalized = normalizeBackendUrl(backendUrl);
      if (!normalized) {
        setErrorMessage("Connect your RunPod GPU URL first.");
        setPhase("error");
        return;
      }

      // Cancel any previous attempt
      teardownWebRTC();
      const myRunId = runIdRef.current + 1;
      runIdRef.current = myRunId;
      const isCancelled = () => runIdRef.current !== myRunId;

      setErrorMessage(null);
      setProgressPercent(null);

      try {
        // Step 1: Ensure webcam is active + verify server health
        setPhase("checking-server");
        setStatusMessage("Checking GPU server & camera...");

        const [stream] = await Promise.all([
          localStreamRef.current?.active
            ? Promise.resolve(localStreamRef.current)
            : startCamera(selectedCameraId || undefined),
          checkHealth(normalized),
        ]);
        if (isCancelled()) return;

        // Step 2: Upload character portrait photo if provided
        let uploadedRefPath: string | null = null;
        if (options.characterFile) {
          setPhase("uploading-photo");
          setStatusMessage("Uploading character portrait to GPU...");
          uploadedRefPath = await ensureCharacterUploaded(
            normalized,
            options.characterFile
          );
          if (isCancelled()) return;
        }

        // Step 3: Build hidden workflow payloads & ensure models are downloaded
        const { requiredPipelines, loadRequest, initialParameters } =
          buildCharacterWorkflowPayloads(
            options.settings,
            uploadedRefPath,
            options.prompt
          );

        setPhase("downloading-models");
        for (const pipelineId of requiredPipelines) {
          if (isCancelled()) return;
          setStatusMessage(`Checking ${pipelineId} model weights...`);
          let modelStatus = await checkModelStatus(normalized, pipelineId);

          if (!modelStatus.downloaded) {
            const alreadyDownloading = Boolean(
              modelStatus.downloading || modelStatus.progress?.is_downloading
            );
            if (!alreadyDownloading) {
              setStatusMessage(`Starting download for ${pipelineId}...`);
              await downloadPipelineModels(normalized, pipelineId);
            }

            while (!modelStatus.downloaded) {
              if (isCancelled()) return;
              const dlErr = modelStatus.error || modelStatus.progress?.error;
              if (dlErr) {
                throw new Error(
                  `Model download failed (${pipelineId}): ${dlErr}`
                );
              }
              const pct = modelStatus.progress?.percentage;
              const artifact = modelStatus.progress?.current_artifact;
              if (typeof pct === "number") {
                setProgressPercent(Math.max(0, Math.min(100, Math.round(pct))));
              }
              setStatusMessage(
                `Downloading ${pipelineId}${
                  artifact ? ` (${artifact})` : ""
                }${typeof pct === "number" ? ` — ${Math.round(pct)}%` : "..."}`
              );
              await delay(2000);
              if (isCancelled()) return;
              modelStatus = await checkModelStatus(normalized, pipelineId);
            }
          }
        }
        setProgressPercent(null);

        // Step 4: Load pipelines silently (video-depth-anything + longlive + optional rife)
        setPhase("loading-pipeline");
        setStatusMessage("Loading AI models onto GPU...");
        await loadPipeline(normalized, loadRequest);
        if (isCancelled()) return;

        let loaded = false;
        for (let attempt = 0; attempt < 180; attempt++) {
          if (isCancelled()) return;
          const status = await getPipelineStatus(normalized);
          if (status.status === "loaded") {
            loaded = true;
            break;
          }
          if (status.status === "error") {
            throw new Error(status.error || "Pipeline failed to load on GPU");
          }
          setStatusMessage(
            status.loading_stage
              ? `Warming up GPU: ${status.loading_stage}`
              : "Warming up LongLive + VACE on GPU..."
          );
          await delay(1500);
        }
        if (!loaded) {
          throw new Error("Timed out waiting for GPU pipeline to finish loading.");
        }

        // Step 5: Connect WebRTC with Cloudflare TURN + VP8 + DataChannel
        setPhase("connecting-webrtc");
        setStatusMessage("Establishing low-latency WebRTC video stream...");

        const iceResp = await getIceServers(normalized);
        if (isCancelled()) return;

        const rtcIceServers: RTCIceServer[] = (iceResp.iceServers ?? []).map(
          (s) => ({
            urls: s.urls,
            ...(s.username ? { username: s.username } : {}),
            ...(s.credential ? { credential: s.credential } : {}),
          })
        );

        const pc = new RTCPeerConnection({
          iceServers:
            rtcIceServers.length > 0
              ? rtcIceServers
              : [{ urls: ["stun:stun.cloudflare.com:3478"] }],
        });
        pcRef.current = pc;
        queuedCandidatesRef.current = [];
        sessionIdRef.current = null;

        // DataChannel for live prompt, VACE, noise, and Reset Cache updates
        const dc = pc.createDataChannel("parameters", { ordered: true });
        dcRef.current = dc;
        dc.onmessage = (evt) => {
          try {
            const payload = JSON.parse(String(evt.data));
            if (payload?.type === "error" || payload?.error) {
              const msg =
                payload.message ||
                payload.error?.message ||
                String(payload.error);
              setErrorMessage(`GPU Stream Error: ${msg}`);
            }
          } catch {
            // non-JSON status message
          }
        };

        // Attach webcam video track
        const videoTrack = stream.getVideoTracks()[0];
        let videoTransceiver: RTCRtpTransceiver | undefined;
        if (videoTrack) {
          const sender = pc.addTrack(videoTrack, stream);
          videoTransceiver = pc.getTransceivers().find((t) => t.sender === sender);
        } else {
          videoTransceiver = pc.addTransceiver("video", { direction: "recvonly" });
        }

        // Include recvonly audio m-line as expected by Scope backend
        pc.addTransceiver("audio", { direction: "recvonly" });

        // Prefer VP8 codec (matches Daydream Scope aiortc best stability)
        if (
          videoTransceiver &&
          typeof videoTransceiver.setCodecPreferences === "function" &&
          typeof RTCRtpReceiver !== "undefined" &&
          typeof RTCRtpReceiver.getCapabilities === "function"
        ) {
          const caps = RTCRtpReceiver.getCapabilities("video");
          const vp8 = caps?.codecs.filter(
            (c) => c.mimeType.toLowerCase() === "video/vp8"
          );
          if (vp8 && vp8.length > 0) {
            try {
              videoTransceiver.setCodecPreferences(vp8);
            } catch {
              // ignore browser quirk
            }
          }
        }

        // Handle incoming AI video stream
        const incomingTracks: MediaStreamTrack[] = [];
        pc.ontrack = (evt) => {
          if (isCancelled()) return;
          if (!incomingTracks.some((t) => t.id === evt.track.id)) {
            incomingTracks.push(evt.track);
          }
          const nextStream = new MediaStream(incomingTracks);
          setRemoteStream(nextStream);
          remoteStreamRef.current = nextStream;
          if (evt.track.kind === "video") {
            setPhase("live");
            setStatusMessage("Live");
          }
        };

        pc.onicecandidate = async ({ candidate }) => {
          if (!candidate || isCancelled()) return;
          if (sessionIdRef.current) {
            await sendIceCandidates(normalized, sessionIdRef.current, [candidate]);
          } else {
            queuedCandidatesRef.current.push(candidate);
          }
        };

        pc.oniceconnectionstatechange = () => {
          if (isCancelled()) return;
          const st = pc.iceConnectionState;
          setTelemetry((prev) => ({ ...prev, iceState: st }));
          if (st === "failed" || st === "disconnected") {
            setStatusMessage(
              st === "failed"
                ? "WebRTC connection dropped — click Start to reconnect."
                : "Connection unstable, attempting recovery..."
            );
          }
        };

        // Offer / Answer exchange
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (isCancelled()) return;

        const answer = await sendWebRTCOffer(normalized, {
          sdp: pc.localDescription!.sdp,
          type: pc.localDescription!.type,
          initialParameters,
        });
        if (isCancelled()) return;

        sessionIdRef.current = answer.sessionId;
        if (queuedCandidatesRef.current.length > 0) {
          const toFlush = [...queuedCandidatesRef.current];
          queuedCandidatesRef.current = [];
          void sendIceCandidates(normalized, answer.sessionId, toFlush);
        }

        await pc.setRemoteDescription({
          sdp: answer.sdp,
          type: answer.type as RTCSdpType,
        });

        // Poll WebRTC inbound FPS & TURN relay status every second
        statsTimerRef.current = window.setInterval(async () => {
          const activePc = pcRef.current;
          if (!activePc) return;
          try {
            const stats = await activePc.getStats();
            let fps: number | null = null;
            let selectedPairId: string | null = null;
            const candidates = new Map<string, string>();

            stats.forEach((report) => {
              if (
                report.type === "inbound-rtp" &&
                report.kind === "video" &&
                typeof report.framesPerSecond === "number"
              ) {
                fps = Math.round(report.framesPerSecond);
              }
              if (report.type === "transport" && report.selectedCandidatePairId) {
                selectedPairId = report.selectedCandidatePairId as string;
              }
              if (report.type === "local-candidate" && report.candidateType) {
                candidates.set(report.id, report.candidateType as string);
              }
            });

            let transportMode: SessionTelemetry["transportMode"] = "Connecting";
            if (selectedPairId) {
              const pair = stats.get(selectedPairId) as
                | { localCandidateId?: string }
                | undefined;
              const localType = pair?.localCandidateId
                ? candidates.get(pair.localCandidateId)
                : undefined;
              if (localType === "relay") {
                transportMode = "TURN Relay";
              } else if (localType) {
                transportMode = "Direct";
              }
            }

            setTelemetry({
              fps,
              iceState: activePc.iceConnectionState,
              transportMode,
            });
          } catch {
            // ignore stats errors
          }
        }, 1000);
      } catch (err) {
        if (isCancelled()) return;
        teardownWebRTC();
        const message =
          err instanceof Error ? err.message : "Failed to start live session";
        setErrorMessage(message);
        setPhase("error");
        setStatusMessage("");
        setProgressPercent(null);
      }
    },
    [
      backendUrl,
      selectedCameraId,
      startCamera,
      teardownWebRTC,
      ensureCharacterUploaded,
    ]
  );

  /** Live Pause / Resume */
  const togglePause = useCallback(() => {
    const next = !isPaused;
    if (sendLiveParams({ paused: next })) {
      setIsPaused(next);
    }
  }, [isPaused, sendLiveParams]);

  /** Live Reset Cache */
  const resetCache = useCallback(() => {
    return sendLiveParams({ reset_cache: true });
  }, [sendLiveParams]);

  /** Start / Stop WebM recording of AI output stream */
  const toggleRecording = useCallback(() => {
    if (isRecording && recorderRef.current) {
      recorderRef.current.stop();
      return;
    }

    const stream = remoteStreamRef.current;
    if (!stream) return;

    recordedChunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
      ? "video/webm;codecs=vp8"
      : "video/webm";

    const recorder = new MediaRecorder(stream, { mimeType });
    recorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) recordedChunksRef.current.push(e.data);
    };

    recorder.onstop = () => {
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      setIsRecording(false);
      setRecordingSeconds(0);

      if (recordedChunksRef.current.length > 0) {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `personalive-${new Date().toISOString().replace(/[:.]/g, "-")}.webm`;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      }
    };

    recorder.start(500);
    setIsRecording(true);
    setRecordingSeconds(0);
    recordTimerRef.current = window.setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);
  }, [isRecording]);

  return {
    phase,
    statusMessage,
    progressPercent,
    errorMessage,
    isPaused,
    serverHealth,
    refreshServerHealth,
    cameraDevices,
    selectedCameraId,
    localStream,
    cameraError,
    startCamera,
    stopCamera,
    remoteStream,
    telemetry,
    isRecording,
    recordingSeconds,
    startLive,
    stopLive,
    sendLiveParams,
    swapCharacterLive,
    togglePause,
    resetCache,
    toggleRecording,
  };
}
