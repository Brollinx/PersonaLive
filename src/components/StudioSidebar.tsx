import {
  Camera,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Play,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import type {
  ServerHealthInfo,
  SessionPhase,
  StepPreset,
  StudioSettings,
  VaeOption,
} from "../types/scope";
import { STYLE_PRESETS } from "../types/scope";

interface StudioSidebarProps {
  phase: SessionPhase;
  serverHealth: ServerHealthInfo;
  characterFile: File | null;
  characterPreviewUrl: string | null;
  prompt: string;
  settings: StudioSettings;
  cameraDevices: MediaDeviceInfo[];
  selectedCameraId: string;
  onSelectCharacterFile: (file: File | null) => void;
  onPromptChange: (value: string) => void;
  onApplyPromptLive: (value?: string) => void;
  onSettingsChange: (patch: Partial<StudioSettings>, liveSend?: boolean) => void;
  onCameraChange: (deviceId: string) => void;
  onStartLive: () => void;
  onStopLive: () => void;
  onResetCache: () => void;
  onOpenServerModal: () => void;
}

export function StudioSidebar({
  phase,
  serverHealth,
  characterFile,
  characterPreviewUrl,
  prompt,
  settings,
  cameraDevices,
  selectedCameraId,
  onSelectCharacterFile,
  onPromptChange,
  onApplyPromptLive,
  onSettingsChange,
  onCameraChange,
  onStartLive,
  onStopLive,
  onResetCache,
  onOpenServerModal,
}: StudioSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const isLive = phase === "live";
  const isBusy =
    phase === "checking-server" ||
    phase === "uploading-photo" ||
    phase === "downloading-models" ||
    phase === "loading-pipeline" ||
    phase === "connecting-webrtc";

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return;
    onSelectCharacterFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFilePicked(e.dataTransfer.files?.[0]);
  };

  const handlePrimaryAction = () => {
    if (isLive || isBusy) {
      onStopLive();
      return;
    }
    if (serverHealth.state === "unconfigured") {
      onOpenServerModal();
      return;
    }
    onStartLive();
  };

  return (
    <aside className="flex w-full shrink-0 flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#11131A]/90 p-4 backdrop-blur-xl lg:w-[370px] lg:overflow-y-auto xl:w-[395px]">
      {/* Primary CTA Button */}
      <button
        type="button"
        onClick={handlePrimaryAction}
        className={`flex w-full items-center justify-center gap-2.5 rounded-xl px-4 py-3.5 text-sm font-semibold transition ${
          isLive
            ? "bg-rose-600 text-white shadow-lg shadow-rose-600/25 hover:bg-rose-500"
            : isBusy
            ? "border border-white/15 bg-white/10 text-zinc-200 hover:bg-white/15"
            : "bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/25 hover:brightness-110"
        }`}
      >
        {isLive ? (
          <>
            <Square className="h-4 w-4 fill-white" />
            <span>Stop Live Stream</span>
          </>
        ) : isBusy ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Cancel Startup</span>
          </>
        ) : serverHealth.state === "unconfigured" ? (
          <>
            <Sparkles className="h-4 w-4" />
            <span>Connect GPU Pod to Go Live</span>
          </>
        ) : (
          <>
            <Play className="h-4 w-4 fill-white" />
            <span>Go Live</span>
          </>
        )}
      </button>

      {/* 1. Character Portrait Card */}
      <section className="rounded-xl border border-white/[0.07] bg-[#0B0D13] p-3.5">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImagePlus className="h-4 w-4 text-amber-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
              Character Portrait
            </h3>
          </div>
          {characterFile && (
            <button
              type="button"
              onClick={() => onSelectCharacterFile(null)}
              className="inline-flex items-center gap-1 text-[11px] text-zinc-500 transition hover:text-rose-400"
              title="Remove character photo"
            >
              <Trash2 className="h-3 w-3" />
              Remove
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            handleFilePicked(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        {characterPreviewUrl ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`group relative flex items-center gap-3.5 rounded-xl border p-2.5 transition ${
              isDragging
                ? "border-amber-500 bg-amber-500/10"
                : "border-white/10 bg-white/[0.03]"
            }`}
          >
            <img
              src={characterPreviewUrl}
              alt="Character reference"
              className="h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-white/15"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-white">
                {characterFile?.name ?? "Character Portrait"}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-400">
                {isLive
                  ? "Active on live stream — drop new photo to swap"
                  : "Ready for VACE character lock"}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:bg-white/[0.12]"
              >
                <Upload className="h-3 w-3" />
                Change Photo
              </button>
            </div>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition ${
              isDragging
                ? "border-amber-400 bg-amber-500/10"
                : "border-white/15 bg-white/[0.02] hover:border-amber-500/45 hover:bg-white/[0.04]"
            }`}
          >
            <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-amber-400">
              <Upload className="h-4 w-4" />
            </div>
            <p className="text-xs font-medium text-zinc-200">
              Drop a character photo or click to upload
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Clear front-facing portrait works best (JPG, PNG, WebP)
            </p>
          </div>
        )}
      </section>

      {/* 2. Prompt & Style Presets */}
      <section className="rounded-xl border border-white/[0.07] bg-[#0B0D13] p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
              Look &amp; Style Prompt
            </h3>
          </div>
          {isLive && (
            <span className="text-[10px] font-medium text-emerald-400">
              Instant Live Update
            </span>
          )}
        </div>

        {/* Style preset chips */}
        <div className="mb-2.5 flex flex-wrap gap-1.5">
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
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-500/40"
                    : "bg-white/[0.05] text-zinc-400 hover:bg-white/[0.1] hover:text-zinc-200"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <textarea
          rows={3}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && isLive) {
              e.preventDefault();
              onApplyPromptLive();
            }
          }}
          placeholder="Describe your character's lighting, look, and style..."
          className="w-full resize-none rounded-xl border border-white/10 bg-[#11131A] p-3 text-xs leading-relaxed text-white placeholder-zinc-500 outline-none transition focus:border-amber-500/50 focus:ring-2 focus:ring-amber-500/15"
        />

        {isLive && (
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[10px] text-zinc-500">
              Press Ctrl+Enter to apply
            </span>
            <button
              type="button"
              onClick={() => onApplyPromptLive()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-amber-500 hover:text-white"
            >
              <Send className="h-3 w-3" />
              Update Live
            </button>
          </div>
        )}
      </section>

      {/* 3. Live Controls (Character Strength + Motion + Reset Cache) */}
      <section className="space-y-4 rounded-xl border border-white/[0.07] bg-[#0B0D13] p-3.5">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-200">
              Character Likeness (VACE)
            </span>
            <span className="font-mono text-[11px] tabular-nums text-amber-300">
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
          <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
            <span>Loose</span>
            <span>Balanced (1.0)</span>
            <span>Strict Lock</span>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-200">
              Creativity / Motion
            </span>
            <span className="font-mono text-[11px] tabular-nums text-amber-300">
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
              onSettingsChange({ noiseScale: parseFloat(e.target.value) }, true)
            }
            className="studio-slider"
          />
          <div className="mt-1 flex justify-between text-[10px] text-zinc-500">
            <span>Subtle</span>
            <span>Natural (0.7)</span>
            <span>Dramatic</span>
          </div>
        </div>

        {isLive && (
          <button
            type="button"
            onClick={onResetCache}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset AI Temporal Cache
          </button>
        )}
      </section>

      {/* 4. Collapsible Quality & Camera Settings */}
      <section className="rounded-xl border border-white/[0.07] bg-[#0B0D13]">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="flex w-full items-center justify-between px-3.5 py-3 text-xs font-semibold text-zinc-300 transition hover:text-white"
        >
          <span className="inline-flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-400" />
            Quality &amp; Camera Settings
          </span>
          {showAdvanced ? (
            <ChevronUp className="h-4 w-4 text-zinc-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-500" />
          )}
        </button>

        {showAdvanced && (
          <div className="space-y-3.5 border-t border-white/[0.06] px-3.5 pb-4 pt-3 text-xs">
            {/* Camera device selector */}
            {cameraDevices.length > 0 && (
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                  <Camera className="h-3 w-3" />
                  Webcam Source
                </label>
                <select
                  value={selectedCameraId}
                  onChange={(e) => onCameraChange(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#11131A] px-2.5 py-2 text-xs text-zinc-100 outline-none focus:border-amber-500/50"
                >
                  {cameraDevices.map((d, idx) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Resolution */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-zinc-400">
                Resolution
              </label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "448 × 448 (Fast)", size: 448 },
                  { label: "512 × 512 (Sharp)", size: 512 },
                ].map((opt) => (
                  <button
                    key={opt.size}
                    type="button"
                    onClick={() =>
                      onSettingsChange({ width: opt.size, height: opt.size })
                    }
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                      settings.width === opt.size
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                        : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Denoising steps */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-zinc-400">
                Speed vs. Detail (Denoising Steps)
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
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                      settings.stepPreset === opt.id
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                        : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* VAE Quality */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-zinc-400">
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
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                      settings.vaeType === opt.id
                        ? "border-amber-500/50 bg-amber-500/15 text-amber-200"
                        : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Smooth FPS (RIFE) */}
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2">
              <div>
                <p className="text-xs font-medium text-zinc-200">
                  Smooth FPS (RIFE)
                </p>
                <p className="text-[10px] text-zinc-500">
                  Interpolates extra frames for fluid motion
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.useRife}
                onChange={(e) => onSettingsChange({ useRife: e.target.checked })}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            {isLive && (
              <p className="text-[10px] text-zinc-500">
                Resolution, VAE, steps, and RIFE changes take effect next time
                you click Go Live.
              </p>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
