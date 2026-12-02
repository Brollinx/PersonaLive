import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HeaderBar, type TopNavTab } from "./components/HeaderBar";
import { ServerConnectModal } from "./components/ServerConnectModal";
import {
  StudioSidebar,
  type CharacterCardItem,
} from "./components/StudioSidebar";
import { VideoStage } from "./components/VideoStage";
import { useScopeSession } from "./hooks/useScopeSession";
import { normalizeBackendUrl } from "./lib/scopeApi";
import {
  buildEffectivePrompt,
  DEFAULT_PROMPT,
  DEFAULT_STUDIO_SETTINGS,
  DEFAULT_STYLE_ID,
  STYLE_PRESETS,
  type SpeedPresetId,
  type StudioSettings,
  type SubjectLock,
} from "./types/scope";

function getLoadSignature(s: StudioSettings): string {
  return `${s.width}x${s.height}|${s.backgroundMode}|${s.vaeType}|${s.stepPreset}|${s.useRife}`;
}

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
  const [activeTab, setActiveTab] = useState<TopNavTab>("cam");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [backendUrl, setBackendUrl] = useState<string>(getInitialBackendUrl);
  const [serverModalOpen, setServerModalOpen] = useState<boolean>(false);

  const [characters, setCharacters] = useState<CharacterCardItem[]>([]);
  const [selectedCharacterId, setSelectedCharacterId] = useState<string | null>(
    null
  );
  const [subjectLock, setSubjectLock] = useState<SubjectLock>("auto");
  const [selectedStyleId, setSelectedStyleId] =
    useState<string>(DEFAULT_STYLE_ID);
  const [customPrompt, setCustomPrompt] = useState<string>(DEFAULT_PROMPT);

  const [settings, setSettings] = useState<StudioSettings>(
    DEFAULT_STUDIO_SETTINGS
  );
  const [activeLoadSig, setActiveLoadSig] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);

  const charactersRef = useRef<CharacterCardItem[]>([]);
  useEffect(() => {
    charactersRef.current = characters;
  }, [characters]);

  useEffect(() => {
    return () => {
      charactersRef.current.forEach((c) => URL.revokeObjectURL(c.previewUrl));
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const session = useScopeSession(backendUrl);

  const activeStyle = useMemo(
    () =>
      STYLE_PRESETS.find((s) => s.id === selectedStyleId) ?? STYLE_PRESETS[0],
    [selectedStyleId]
  );

  const effectivePrompt = useMemo(
    () =>
      buildEffectivePrompt(
        subjectLock,
        activeStyle.styleDirective,
        customPrompt
      ),
    [subjectLock, activeStyle.styleDirective, customPrompt]
  );

  const needsReload =
    session.phase === "live" &&
    activeLoadSig !== "" &&
    activeLoadSig !== getLoadSignature(settings);

  // Auto-open live webcam preview immediately on load (Delulu Standby viewfinder!)
  const cameraBootedRef = useRef(false);
  useEffect(() => {
    if (cameraBootedRef.current) return;
    cameraBootedRef.current = true;
    void session.startCamera().catch(() => {
      // Browser may require a click if permissions weren't granted yet
    });
  }, [session.startCamera]);

  const selectedCharacter =
    characters.find((c) => c.id === selectedCharacterId) ?? null;

  const handleSaveBackendUrl = useCallback((nextUrl: string) => {
    const cleaned = normalizeBackendUrl(nextUrl);
    setBackendUrl(cleaned);
    if (cleaned) {
      window.localStorage.setItem(STORAGE_KEY_BACKEND, cleaned);
    } else {
      window.localStorage.removeItem(STORAGE_KEY_BACKEND);
    }
    const url = new URL(window.location.href);
    if (url.searchParams.has("backend")) {
      if (cleaned) url.searchParams.set("backend", cleaned);
      else url.searchParams.delete("backend");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const triggerCharacterActivation = useCallback(
    async (item: CharacterCardItem) => {
      if (session.phase === "live") {
        try {
          showToast(`Swapping to ${item.name}...`);
          const ok = await session.swapCharacterLive(item.file);
          if (ok) showToast(`Active character: ${item.name}`);
        } catch (err) {
          showToast(
            err instanceof Error ? err.message : "Could not swap character"
          );
        }
        return;
      }

      if (
        session.phase === "idle" &&
        session.serverHealth.state === "online" &&
        backendUrl
      ) {
        setActiveLoadSig(getLoadSignature(settings));
        void session.startLive({
          characterFile: item.file,
          prompt: effectivePrompt,
          settings,
        });
      }
    },
    [session, backendUrl, effectivePrompt, settings, showToast]
  );

  const handleAddCharacterFiles = useCallback(
    (incoming: FileList | File[]) => {
      const imageFiles = Array.from(incoming).filter((f) =>
        f.type.startsWith("image/")
      );
      if (imageFiles.length === 0) return;

      const created: CharacterCardItem[] = imageFiles.map((file) => ({
        id: crypto.randomUUID(),
        name: file.name.replace(/\.[^/.]+$/, ""),
        previewUrl: URL.createObjectURL(file),
        file,
      }));

      setCharacters((prev) => [...created, ...prev]);
      const first = created[0];
      setSelectedCharacterId(first.id);
      void triggerCharacterActivation(first);
    },
    [triggerCharacterActivation]
  );

  const handleSelectCharacter = useCallback(
    (id: string) => {
      setSelectedCharacterId(id);
      const found = charactersRef.current.find((c) => c.id === id);
      if (found) {
        void triggerCharacterActivation(found);
      }
    },
    [triggerCharacterActivation]
  );

  const handleRemoveCharacter = useCallback((id: string) => {
    setCharacters((prev) => {
      const target = prev.find((c) => c.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((c) => c.id !== id);
      setSelectedCharacterId((curr) =>
        curr === id ? next[0]?.id ?? null : curr
      );
      return next;
    });
  }, []);

  const pushPromptLive = useCallback(
    (text: string, label = "Updated live") => {
      if (session.phase !== "live") return;
      const ok = session.sendLiveParams({
        prompts: [{ text, weight: 1 }],
      });
      if (ok) showToast(label);
    },
    [session, showToast]
  );

  const handleSubjectLockChange = useCallback(
    (nextLock: SubjectLock) => {
      setSubjectLock(nextLock);
      setCustomPrompt("");
      const nextPrompt = buildEffectivePrompt(
        nextLock,
        activeStyle.styleDirective,
        ""
      );
      pushPromptLive(nextPrompt, `Identity Lock: ${nextLock.toUpperCase()}`);
    },
    [activeStyle.styleDirective, pushPromptLive]
  );

  const handleSelectStyle = useCallback(
    (styleId: string) => {
      setSelectedStyleId(styleId);
      setCustomPrompt("");
      const preset =
        STYLE_PRESETS.find((s) => s.id === styleId) ?? STYLE_PRESETS[0];
      const nextPrompt = buildEffectivePrompt(
        subjectLock,
        preset.styleDirective,
        ""
      );
      pushPromptLive(nextPrompt, `Style: ${preset.label}`);
    },
    [subjectLock, pushPromptLive]
  );

  const handleApplyPromptLive = useCallback(
    (overrideText?: string) => {
      const text =
        overrideText !== undefined
          ? buildEffectivePrompt(
              subjectLock,
              activeStyle.styleDirective,
              overrideText
            )
          : effectivePrompt;
      pushPromptLive(text, "Prompt synced live");
    },
    [subjectLock, activeStyle.styleDirective, effectivePrompt, pushPromptLive]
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

  const handleApplySpeedPreset = useCallback(
    (preset: SpeedPresetId) => {
      if (preset === "turbo") {
        setSettings((prev) => ({
          ...prev,
          width: 576,
          height: 320,
          stepPreset: "fast",
          vaeType: "lightvae",
        }));
        showToast("Turbo Speed Mode selected (576×320 · 2 Steps · LightVAE)");
      } else if (preset === "balanced") {
        setSettings((prev) => ({
          ...prev,
          width: 576,
          height: 320,
          stepPreset: "balanced",
          vaeType: "wan",
        }));
        showToast("Balanced Mode selected (576×320 · 3 Steps · Full Wan)");
      } else {
        setSettings((prev) => ({
          ...prev,
          width: 640,
          height: 384,
          stepPreset: "sharp",
          vaeType: "wan",
        }));
        showToast("Sharp HD Mode selected (640×384 · 4 Steps · Full Wan)");
      }
    },
    [showToast]
  );

  const handleToggleTurbo = useCallback(() => {
    const isTurbo =
      settings.stepPreset === "fast" && settings.vaeType === "lightvae";
    handleApplySpeedPreset(isTurbo ? "balanced" : "turbo");
  }, [settings.stepPreset, settings.vaeType, handleApplySpeedPreset]);

  const handleToggleBackgroundMode = useCallback(() => {
    setSettings((prev) => {
      const next = prev.backgroundMode === "picture" ? "room" : "picture";
      showToast(
        next === "room"
          ? "Switched to My Room BG (faster direct RGB)"
          : "Switched to Picture BG (full depth swap)"
      );
      return { ...prev, backgroundMode: next };
    });
  }, [showToast]);

  const handleResetCache = useCallback(() => {
    if (session.resetCache()) {
      showToast("AI temporal cache reset");
    }
  }, [session, showToast]);

  const handleExecute = useCallback(() => {
    setActiveLoadSig(getLoadSignature(settings));
    void session.startLive({
      characterFile: selectedCharacter?.file ?? null,
      prompt: effectivePrompt,
      settings,
    });
  }, [session, selectedCharacter, effectivePrompt, settings]);

  const handleTopTabChange = useCallback((tab: TopNavTab) => {
    setActiveTab(tab);
    if (tab === "settings") {
      setServerModalOpen(true);
      setActiveTab("cam");
    }
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#0E0E11] text-zinc-100 lg:h-screen lg:overflow-hidden">
      <HeaderBar
        activeTab={activeTab}
        onChangeTab={handleTopTabChange}
        backendUrl={backendUrl}
        serverHealth={session.serverHealth}
        isLive={session.phase === "live"}
        onOpenServerModal={() => setServerModalOpen(true)}
      />

      {/* Exact Delulu 2-Column Studio Layout: Left Controls/Faces + Right Hero Viewfinder */}
      <main className="flex min-h-0 flex-1 flex-col lg:flex-row lg:overflow-hidden">
        <StudioSidebar
          collapsed={sidebarCollapsed}
          onCollapse={() => setSidebarCollapsed(true)}
          phase={session.phase}
          serverHealth={session.serverHealth}
          characters={characters}
          selectedCharacterId={selectedCharacterId}
          subjectLock={subjectLock}
          selectedStyleId={selectedStyleId}
          customPrompt={customPrompt}
          effectivePrompt={effectivePrompt}
          settings={settings}
          needsReload={needsReload}
          onAddCharacterFiles={handleAddCharacterFiles}
          onSelectCharacter={handleSelectCharacter}
          onRemoveCharacter={handleRemoveCharacter}
          onSubjectLockChange={handleSubjectLockChange}
          onSelectStyle={handleSelectStyle}
          onCustomPromptChange={setCustomPrompt}
          onSettingsChange={handleSettingsChange}
          onApplySpeedPreset={handleApplySpeedPreset}
          onExecute={handleExecute}
          onStopLive={session.stopLive}
          onApplyPromptLive={handleApplyPromptLive}
          onResetCache={handleResetCache}
          onOpenServerModal={() => setServerModalOpen(true)}
        />

        <VideoStage
          phase={session.phase}
          statusMessage={session.statusMessage}
          progressPercent={session.progressPercent}
          errorMessage={session.errorMessage}
          localStream={session.localStream}
          remoteStream={session.remoteStream}
          cameraError={session.cameraError}
          cameraDevices={session.cameraDevices}
          selectedCameraId={session.selectedCameraId}
          settings={settings}
          telemetry={session.telemetry}
          isPaused={session.isPaused}
          isRecording={session.isRecording}
          recordingSeconds={session.recordingSeconds}
          sidebarCollapsed={sidebarCollapsed}
          needsReload={needsReload}
          onToggleSidebar={() => setSidebarCollapsed((v) => !v)}
          onStartCamera={(id) => {
            void session.startCamera(id).catch(() => {});
          }}
          onChangeResolution={(width, height) =>
            handleSettingsChange({ width, height })
          }
          onToggleBackgroundMode={handleToggleBackgroundMode}
          onToggleTurbo={handleToggleTurbo}
          onReloadLive={handleExecute}
          onTogglePause={session.togglePause}
          onResetCache={handleResetCache}
          onToggleRecording={session.toggleRecording}
          onSnapshotSaved={() => showToast("Snapshot saved as PNG")}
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

      {toast && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-50 rounded-xl border border-[#F472D0]/40 bg-[#18181F]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
