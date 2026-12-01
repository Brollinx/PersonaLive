import { useCallback, useEffect, useState } from "react";
import { HeaderBar } from "./components/HeaderBar";
import { ServerConnectModal } from "./components/ServerConnectModal";
import { StudioSidebar } from "./components/StudioSidebar";
import { VideoStage } from "./components/VideoStage";
import { useScopeSession } from "./hooks/useScopeSession";
import { normalizeBackendUrl } from "./lib/scopeApi";
import {
  DEFAULT_PROMPT,
  DEFAULT_STUDIO_SETTINGS,
  type StudioSettings,
} from "./types/scope";

const STORAGE_KEY_BACKEND = "personalive_backend_url";

function getInitialBackendUrl(): string {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = params.get("backend");
  if (fromQuery) {
    const clean = normalizeBackendUrl(fromQuery);
    if (clean) {
      window.localStorage.setItem(STORAGE_KEY_BACKEND, clean);
      return clean;
    }
  }
  const saved = window.localStorage.getItem(STORAGE_KEY_BACKEND);
  if (saved) return normalizeBackendUrl(saved);

  const envDefault = import.meta.env.VITE_DEFAULT_BACKEND_URL as
    | string
    | undefined;
  return envDefault ? normalizeBackendUrl(envDefault) : "";
}

export function App() {
  const [backendUrl, setBackendUrl] = useState<string>(getInitialBackendUrl);
  const [serverModalOpen, setServerModalOpen] = useState<boolean>(false);

  const [characterFile, setCharacterFile] = useState<File | null>(null);
  const [characterPreviewUrl, setCharacterPreviewUrl] = useState<string | null>(
    null
  );
  const [prompt, setPrompt] = useState<string>(DEFAULT_PROMPT);
  const [settings, setSettings] = useState<StudioSettings>(
    DEFAULT_STUDIO_SETTINGS
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const session = useScopeSession(backendUrl);

  // Clean up local Object URL for selected portrait
  useEffect(() => {
    if (!characterFile) {
      setCharacterPreviewUrl(null);
      return;
    }
    const objUrl = URL.createObjectURL(characterFile);
    setCharacterPreviewUrl(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [characterFile]);

  const handleSaveBackendUrl = useCallback(
    (nextUrl: string) => {
      const cleaned = normalizeBackendUrl(nextUrl);
      setBackendUrl(cleaned);
      if (cleaned) {
        window.localStorage.setItem(STORAGE_KEY_BACKEND, cleaned);
      } else {
        window.localStorage.removeItem(STORAGE_KEY_BACKEND);
      }
      // Keep browser URL query clean or synced if ?backend= was already used
      const url = new URL(window.location.href);
      if (url.searchParams.has("backend")) {
        if (cleaned) url.searchParams.set("backend", cleaned);
        else url.searchParams.delete("backend");
        window.history.replaceState({}, "", url.toString());
      }
    },
    []
  );

  const handleSelectCharacterFile = useCallback(
    async (file: File | null) => {
      setCharacterFile(file);
      if (file && session.phase === "live") {
        try {
          showToast("Uploading new character photo...");
          const ok = await session.swapCharacterLive(file);
          if (ok) showToast("Character updated live!");
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : "Could not swap character"
          );
        }
      }
    },
    [session, showToast]
  );

  const handleApplyPromptLive = useCallback(
    (overrideText?: string) => {
      const text = (overrideText ?? prompt).trim();
      if (!text) return;
      const ok = session.sendLiveParams({
        prompts: [{ text, weight: 1 }],
      });
      if (ok) showToast("Prompt updated live");
    },
    [prompt, session, showToast]
  );

  const handleSettingsChange = useCallback(
    (patch: Partial<StudioSettings>, liveSend = false) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      if (liveSend && session.phase === "live") {
        const livePayload: Record<string, unknown> = {};
        if (patch.vaceContextScale !== undefined) {
          livePayload.vace_context_scale = patch.vaceContextScale;
        }
        if (patch.noiseScale !== undefined) {
          livePayload.noise_scale = patch.noiseScale;
        }
        if (Object.keys(livePayload).length > 0) {
          session.sendLiveParams(livePayload);
        }
      }
    },
    [session]
  );

  const handleResetCache = useCallback(() => {
    if (session.resetCache()) {
      showToast("AI temporal cache reset");
    }
  }, [session, showToast]);

  const handleStartLive = useCallback(() => {
    void session.startLive({
      characterFile,
      prompt,
      settings,
    });
  }, [session, characterFile, prompt, settings]);

  return (
    <div className="studio-backdrop flex min-h-screen flex-col">
      <HeaderBar
        backendUrl={backendUrl}
        serverHealth={session.serverHealth}
        isLive={session.phase === "live"}
        onOpenServerModal={() => setServerModalOpen(true)}
      />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4 lg:h-[calc(100vh-3.5rem)] lg:flex-row lg:overflow-hidden lg:p-5">
        <VideoStage
          phase={session.phase}
          statusMessage={session.statusMessage}
          progressPercent={session.progressPercent}
          errorMessage={session.errorMessage}
          localStream={session.localStream}
          remoteStream={session.remoteStream}
          cameraError={session.cameraError}
          characterPreviewUrl={characterPreviewUrl}
          telemetry={session.telemetry}
          isPaused={session.isPaused}
          isRecording={session.isRecording}
          recordingSeconds={session.recordingSeconds}
          onStartCameraPreview={() => {
            void session.startCamera().catch(() => {});
          }}
          onTogglePause={session.togglePause}
          onResetCache={handleResetCache}
          onToggleRecording={session.toggleRecording}
          onSnapshotSaved={() => showToast("Snapshot saved as PNG")}
        />

        <StudioSidebar
          phase={session.phase}
          serverHealth={session.serverHealth}
          characterFile={characterFile}
          characterPreviewUrl={characterPreviewUrl}
          prompt={prompt}
          settings={settings}
          cameraDevices={session.cameraDevices}
          selectedCameraId={session.selectedCameraId}
          onSelectCharacterFile={(f) => {
            void handleSelectCharacterFile(f);
          }}
          onPromptChange={setPrompt}
          onApplyPromptLive={handleApplyPromptLive}
          onSettingsChange={handleSettingsChange}
          onCameraChange={(id) => {
            void session.startCamera(id).catch(() => {});
          }}
          onStartLive={handleStartLive}
          onStopLive={session.stopLive}
          onResetCache={handleResetCache}
          onOpenServerModal={() => setServerModalOpen(true)}
        />
      </main>

      <ServerConnectModal
        open={serverModalOpen}
        backendUrl={backendUrl}
        serverHealth={session.serverHealth}
        onClose={() => setServerModalOpen(false)}
        onSaveBackendUrl={handleSaveBackendUrl}
        onTestUrl={session.refreshServerHealth}
      />

      {/* Subtle floating toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-50 rounded-xl border border-white/15 bg-[#161923]/95 px-4 py-2.5 text-xs font-medium text-zinc-100 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
