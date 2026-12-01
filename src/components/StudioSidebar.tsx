import {
  Bookmark,
  Check,
  ChevronLeft,
  Home,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  User,
  Wand2,
  Zap,
} from "lucide-react";
import { useRef, useState } from "react";
import type {
  BackgroundMode,
  ServerHealthInfo,
  SessionPhase,
  SpeedPresetId,
  StepPreset,
  StudioSettings,
  VaeOption,
} from "../types/scope";
import { RESOLUTION_PRESETS, STYLE_PRESETS } from "../types/scope";

export interface CharacterCardItem {
  id: string;
  name: string;
  previewUrl: string;
  file: File;
}

type LibraryTab = "characters" | "styles" | "tuning";

interface StudioSidebarProps {
  collapsed: boolean;
  onCollapse: () => void;
  phase: SessionPhase;
  serverHealth: ServerHealthInfo;
  characters: CharacterCardItem[];
  selectedCharacterId: string | null;
  prompt: string;
  settings: StudioSettings;
  needsReload: boolean;
  onAddCharacterFiles: (files: FileList | File[]) => void;
  onSelectCharacter: (id: string) => void;
  onRemoveCharacter: (id: string) => void;
  onPromptChange: (value: string) => void;
  onSettingsChange: (patch: Partial<StudioSettings>, liveSend?: boolean) => void;
  onApplySpeedPreset: (preset: SpeedPresetId) => void;
  onExecute: () => void;
  onStopLive: () => void;
  onApplyPromptLive: (value?: string) => void;
  onResetCache: () => void;
  onSavePromptBookmark: () => void;
  onOpenServerModal: () => void;
}

export function StudioSidebar({
  collapsed,
  onCollapse,
  phase,
  serverHealth,
  characters,
  selectedCharacterId,
  prompt,
  settings,
  needsReload,
  onAddCharacterFiles,
  onSelectCharacter,
  onRemoveCharacter,
  onPromptChange,
  onSettingsChange,
  onApplySpeedPreset,
  onExecute,
  onStopLive,
  onApplyPromptLive,
  onResetCache,
  onSavePromptBookmark,
  onOpenServerModal,
}: StudioSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<LibraryTab>("characters");
  const [isDragging, setIsDragging] = useState(false);

  if (collapsed) return null;

  const isLive = phase === "live";
  const isBusy =
    phase === "checking-server" ||
    phase === "uploading-photo" ||
    phase === "downloading-models" ||
    phase === "loading-pipeline" ||
    phase === "connecting-webrtc";

  const selectedChar =
    characters.find((c) => c.id === selectedCharacterId) ?? null;

  const handlePrimaryExecute = () => {
    if (isBusy) {
      onStopLive();
      return;
    }
    if (isLive) {
      // When already live, Execute pushes the current prompt live!
      onApplyPromptLive();
      return;
    }
    if (serverHealth.state === "unconfigured") {
      onOpenServerModal();
      return;
    }
    onExecute();
  };

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-white/[0.08] bg-[#141418] lg:h-full lg:w-[390px] lg:border-b-0 lg:border-r xl:w-[420px]">
      {/* Hidden multi-file uploader */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) {
            onAddCharacterFiles(e.target.files);
          }
          e.target.value = "";
        }}
      />

      {/* === TOP COMPOSER (Matches Delulu: Collapse Row + Prompt Box + Square Photo Picker + EXECUTE Bar) === */}
      <div className="border-b border-white/[0.08] px-4 pb-4 pt-2.5">
        <div className="mb-2 hidden items-center justify-between lg:flex">
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
            Studio Controls
          </span>
          <button
            type="button"
            onClick={onCollapse}
            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-400 transition hover:bg-white/10 hover:text-white"
            title="Hide control panel"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-stretch gap-2.5">
          {/* Prompt Box */}
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                e.preventDefault();
                handlePrimaryExecute();
              }
            }}
            placeholder="Enter custom prompt..."
            className="min-h-[82px] flex-1 resize-none rounded-xl border border-white/15 bg-[#0E0E11] px-3.5 py-2.5 text-xs leading-relaxed text-white placeholder-zinc-500 outline-none transition focus:border-[#F472D0]"
          />

          {/* Square Character Photo Picker Tile */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                onAddCharacterFiles(e.dataTransfer.files);
              }
            }}
            className={`group relative flex w-[82px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border transition ${
              isDragging
                ? "border-[#F472D0] bg-[#F472D0]/15"
                : selectedChar
                ? "border-[#F472D0] bg-[#0E0E11]"
                : "border-dashed border-white/20 bg-[#0E0E11] hover:border-[#F472D0]/70"
            }`}
            title="Upload or change character reference portrait"
          >
            {selectedChar ? (
              <>
                <img
                  src={selectedChar.previewUrl}
                  alt={selectedChar.name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition group-hover:opacity-100">
                  <ImagePlus className="h-5 w-5 text-white" />
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-1 text-zinc-400 group-hover:text-[#F472D0]">
                <ImagePlus className="h-5 w-5" />
                <span className="text-[9px] font-bold uppercase tracking-wider">
                  Photo
                </span>
              </div>
            )}
          </button>
        </div>

        {/* Bookmark + EXECUTE / STOP Action Row */}
        <div className="mt-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={onSavePromptBookmark}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#0E0E11] text-zinc-400 transition hover:border-[#F472D0]/60 hover:text-[#F472D0]"
            title="Bookmark current prompt"
          >
            <Bookmark className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handlePrimaryExecute}
            className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition ${
              isBusy
                ? "bg-white/10 text-zinc-200 hover:bg-white/15"
                : isLive
                ? "bg-[#935398] text-white hover:bg-[#a65eac]"
                : "bg-[#935398] text-white shadow-lg shadow-pink-500/15 hover:bg-[#F472D0] hover:text-[#0E0E11]"
            }`}
          >
            {isBusy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>CANCEL</span>
              </>
            ) : isLive ? (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>UPDATE LIVE</span>
              </>
            ) : serverHealth.state === "unconfigured" ? (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>CONNECT GPU &amp; EXECUTE</span>
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                <span>EXECUTE</span>
              </>
            )}
          </button>

          {isLive && (
            <button
              type="button"
              onClick={onStopLive}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-rose-500"
              title="Stop AI video stream and return to Standby"
            >
              <Square className="h-3 w-3 fill-white" />
              <span>STOP</span>
            </button>
          )}
        </div>

        {/* Switchable Background Mode Bar: Picture BG vs My Room BG */}
        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#0E0E11] p-1">
          {(
            [
              {
                id: "picture" as BackgroundMode,
                label: "Picture BG",
                icon: ImageIcon,
                title: "Full depth swap — uses character/prompt background",
              },
              {
                id: "room" as BackgroundMode,
                label: "My Room BG",
                icon: Home,
                title: "Faster direct RGB + VACE — keeps your real room & lighting",
              },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = settings.backgroundMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSettingsChange({ backgroundMode: mode.id })}
                title={mode.title}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-bold transition ${
                  active
                    ? "bg-[#F472D0] text-[#0E0E11] shadow"
                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5 stroke-[2.3]" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Apply & Reload banner when load-time settings change while Live */}
        {isLive && needsReload && (
          <button
            type="button"
            onClick={onExecute}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FACC15] py-2 text-xs font-extrabold uppercase tracking-wider text-black shadow-lg transition hover:brightness-105"
          >
            <RefreshCw className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>Apply Mode / Speed &amp; Reload</span>
          </button>
        )}
      </div>

      {/* === CATEGORY PILL TABS (Exact Delulu pill bar with pink active tab!) === */}
      <div className="px-4 pt-4">
        <div className="grid grid-cols-3 rounded-full border border-white/15 bg-[#0E0E11] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("characters")}
            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
              activeTab === "characters"
                ? "bg-[#F472D0] text-[#0E0E11]"
                : "text-zinc-400 hover:text-white"
            }`}
            title="Character Portraits"
          >
            <User className="h-3.5 w-3.5 stroke-[2.4]" />
            <span>Faces</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("styles")}
            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
              activeTab === "styles"
                ? "bg-[#F472D0] text-[#0E0E11]"
                : "text-zinc-400 hover:text-white"
            }`}
            title="Style Presets"
          >
            <Sparkles className="h-3.5 w-3.5 stroke-[2.4]" />
            <span>Styles</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("tuning")}
            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
              activeTab === "tuning"
                ? "bg-[#F472D0] text-[#0E0E11]"
                : "text-zinc-400 hover:text-white"
            }`}
            title="Strength & Quality Tuning"
          >
            <Sliders className="h-3.5 w-3.5 stroke-[2.4]" />
            <span>Tune</span>
          </button>
        </div>
      </div>

      {/* === TAB BODY === */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* TAB 1: CHARACTER FACE CARDS (2-column visual photo cards like Delulu!) */}
        {activeTab === "characters" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>
                Click any face card to select{" "}
                {isLive ? "& swap live instantly" : "for transformation"}
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="font-bold text-[#F472D0] hover:underline"
              >
                + Add Photo
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Upload New Character Card */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files?.length) {
                    onAddCharacterFiles(e.dataTransfer.files);
                  }
                }}
                className={`flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-3 text-center transition ${
                  isDragging
                    ? "border-[#F472D0] bg-[#F472D0]/15"
                    : "border-white/15 bg-[#0E0E11] hover:border-[#F472D0]/70 hover:bg-[#18181F]"
                }`}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F472D0]/15 text-[#F472D0]">
                  <Plus className="h-5 w-5" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wide text-zinc-200">
                  Upload Face
                </span>
                <span className="text-[10px] text-zinc-500">
                  JPG, PNG, WebP
                </span>
              </button>

              {/* Uploaded Character Portrait Cards */}
              {characters.map((char) => {
                const isSelected = char.id === selectedCharacterId;
                return (
                  <div
                    key={char.id}
                    className={`group relative aspect-[4/3] overflow-hidden rounded-xl border-2 bg-[#0E0E11] transition ${
                      isSelected
                        ? "border-[#F472D0] shadow-lg shadow-pink-500/20"
                        : "border-white/10 hover:border-white/30"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectCharacter(char.id)}
                      className="block h-full w-full text-left focus:outline-none"
                    >
                      <img
                        src={char.previewUrl}
                        alt={char.name}
                        className="h-full w-full object-cover transition duration-200 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2.5 pb-2 pt-6">
                        <p className="truncate text-[11px] font-semibold text-white">
                          {char.name}
                        </p>
                      </div>
                    </button>

                    {isSelected && (
                      <span className="pointer-events-none absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#F472D0] text-[#0E0E11] shadow">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => onRemoveCharacter(char.id)}
                      className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-zinc-300 opacity-0 transition hover:bg-rose-600 hover:text-white group-hover:opacity-100"
                      title="Remove character card"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {characters.length === 0 && (
              <p className="rounded-xl border border-white/[0.06] bg-[#0E0E11] p-3 text-[11px] leading-relaxed text-zinc-400">
                Upload one or more portrait photos here. As soon as you click{" "}
                <strong className="text-white">EXECUTE</strong> (or click a face
                while live), your webcam moves cleanly to the lower-third corner
                and the AI character fills the main screen.
              </p>
            )}
          </div>
        )}

        {/* TAB 2: VISUAL STYLE CARDS */}
        {activeTab === "styles" && (
          <div className="grid grid-cols-2 gap-2.5">
            {STYLE_PRESETS.map((preset) => {
              const active = prompt.trim() === preset.prompt.trim();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onPromptChange(preset.prompt);
                    if (isLive) onApplyPromptLive(preset.prompt);
                  }}
                  className={`flex flex-col items-start justify-between rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-[#F472D0] bg-[#F472D0]/15 text-white"
                      : "border-white/10 bg-[#0E0E11] text-zinc-300 hover:border-white/25 hover:bg-[#191921]"
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <Wand2
                      className={`h-4 w-4 ${
                        active ? "text-[#F472D0]" : "text-zinc-500"
                      }`}
                    />
                    {active && (
                      <span className="rounded-full bg-[#F472D0] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#0E0E11]">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="mt-2.5 text-xs font-bold">{preset.label}</p>
                  <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-zinc-400">
                    {preset.prompt}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {/* TAB 3: TUNING & QUALITY */}
        {activeTab === "tuning" && (
          <div className="space-y-4">
            {/* 1-Click Performance / Speed Presets */}
            <div className="rounded-xl border border-white/10 bg-[#0E0E11] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                  <Zap className="h-3.5 w-3.5 text-[#FACC15]" />
                  Speed &amp; Quality Mode
                </span>
                <span className="text-[10px] text-zinc-500">1-Click</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    {
                      id: "turbo" as SpeedPresetId,
                      label: "Turbo",
                      sub: "Max FPS",
                      active:
                        settings.stepPreset === "fast" &&
                        settings.vaeType === "lightvae",
                    },
                    {
                      id: "balanced" as SpeedPresetId,
                      label: "Balanced",
                      sub: "Best Mix",
                      active:
                        settings.stepPreset === "balanced" &&
                        settings.vaeType === "wan",
                    },
                    {
                      id: "sharp" as SpeedPresetId,
                      label: "Sharp",
                      sub: "HD Face",
                      active:
                        settings.stepPreset === "sharp" &&
                        settings.vaeType === "wan",
                    },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onApplySpeedPreset(p.id)}
                    className={`flex flex-col items-center rounded-lg border py-2 transition ${
                      p.active
                        ? "border-[#FACC15] bg-[#FACC15]/15 text-[#FACC15]"
                        : "border-white/10 bg-[#141418] text-zinc-300 hover:border-white/25"
                    }`}
                  >
                    <span className="text-[11px] font-extrabold uppercase">
                      {p.label}
                    </span>
                    <span className="text-[9px] opacity-75">{p.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4 rounded-xl border border-white/10 bg-[#0E0E11] p-3.5">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-200">
                    Character Likeness (VACE)
                  </span>
                  <span className="font-mono text-xs font-bold text-[#F472D0]">
                    {settings.vaceContextScale.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={settings.vaceContextScale}
                  onChange={(e) =>
                    onSettingsChange(
                      { vaceContextScale: parseFloat(e.target.value) },
                      true
                    )
                  }
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-200">
                    Creativity / Motion
                  </span>
                  <span className="font-mono text-xs font-bold text-[#F472D0]">
                    {settings.noiseScale.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.1}
                  max={1.0}
                  step={0.05}
                  value={settings.noiseScale}
                  onChange={(e) =>
                    onSettingsChange(
                      { noiseScale: parseFloat(e.target.value) },
                      true
                    )
                  }
                  className="studio-slider"
                />
              </div>

              {isLive && (
                <button
                  type="button"
                  onClick={onResetCache}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FACC15]/40 bg-[#FACC15]/10 py-2 text-xs font-bold uppercase tracking-wider text-[#FACC15] transition hover:bg-[#FACC15]/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset AI Cache
                </button>
              )}
            </div>

            <div className="space-y-3.5 rounded-xl border border-white/10 bg-[#0E0E11] p-3.5 text-xs">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Resolution &amp; Frame Shape
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {RESOLUTION_PRESETS.map((res) => {
                    const active =
                      settings.width === res.width &&
                      settings.height === res.height;
                    return (
                      <button
                        key={res.id}
                        type="button"
                        onClick={() =>
                          onSettingsChange({
                            width: res.width,
                            height: res.height,
                          })
                        }
                        className={`rounded-lg border px-2 py-1.5 text-[10px] font-bold transition ${
                          active
                            ? "border-[#F472D0] bg-[#F472D0]/15 text-[#F472D0]"
                            : "border-white/10 bg-[#141418] text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        {res.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Denoising Steps
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "fast", label: "2 · Fast" },
                      { id: "balanced", label: "3 · Balanced" },
                      { id: "sharp", label: "4 · Sharp" },
                    ] as { id: StepPreset; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSettingsChange({ stepPreset: opt.id })}
                      className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
                        settings.stepPreset === opt.id
                          ? "border-[#F472D0] bg-[#F472D0]/15 text-[#F472D0]"
                          : "border-white/10 bg-[#141418] text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Decoder Quality (VAE)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: "lightvae", label: "LightVAE (Fast)" },
                      { id: "wan", label: "Full Wan (Sharp)" },
                    ] as { id: VaeOption; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSettingsChange({ vaeType: opt.id })}
                      className={`rounded-lg border py-1.5 text-[11px] font-bold transition ${
                        settings.vaeType === opt.id
                          ? "border-[#F472D0] bg-[#F472D0]/15 text-[#F472D0]"
                          : "border-white/10 bg-[#141418] text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#141418] px-3 py-2.5">
                <div>
                  <p className="text-xs font-bold text-zinc-200">
                    Smooth FPS (RIFE)
                  </p>
                  <p className="text-[10px] text-zinc-500">
                    Interpolate frames for smoother motion
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.useRife}
                  onChange={(e) =>
                    onSettingsChange({ useRife: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#F472D0]"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
