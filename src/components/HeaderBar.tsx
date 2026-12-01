import { Check, Radio, Server, Share2, Sparkles } from "lucide-react";
import { useState } from "react";
import type { ServerHealthInfo } from "../types/scope";

export type TopNavTab = "cam" | "settings";

interface HeaderBarProps {
  activeTab: TopNavTab;
  onChangeTab: (tab: TopNavTab) => void;
  backendUrl: string;
  serverHealth: ServerHealthInfo;
  isLive: boolean;
  onOpenServerModal: () => void;
}

export function HeaderBar({
  activeTab,
  onChangeTab,
  backendUrl,
  serverHealth,
  isLive,
  onOpenServerModal,
}: HeaderBarProps) {
  const [copiedShare, setCopiedShare] = useState(false);

  const handleCopyShareLink = async () => {
    if (!backendUrl) {
      onOpenServerModal();
      return;
    }
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set("backend", backendUrl);
    try {
      await navigator.clipboard.writeText(shareUrl.toString());
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      window.prompt("Copy this link to share with anyone:", shareUrl.toString());
    }
  };

  const dotClass =
    serverHealth.state === "online"
      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
      : serverHealth.state === "checking"
      ? "bg-amber-400 animate-pulse"
      : serverHealth.state === "offline"
      ? "bg-rose-500"
      : "bg-zinc-500";

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between border-b border-white/[0.08] bg-[#0E0E11] px-4 sm:px-6">
      {/* Left: Brand + Tabs (Delulu-inspired clean top nav) */}
      <div className="flex h-full items-center gap-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F472D0] text-[#0E0E11] shadow-md shadow-pink-500/25">
            <Sparkles className="h-4 w-4 stroke-[2.5]" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            persona<span className="text-[#F472D0]">live</span>
          </span>
        </div>

        <nav className="flex h-full items-center gap-5">
          <button
            type="button"
            onClick={() => onChangeTab("cam")}
            className={`relative flex h-full items-center text-xs font-bold uppercase tracking-wider transition ${
              activeTab === "cam"
                ? "text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            CAM
            {activeTab === "cam" && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-[#F472D0]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeTab("settings")}
            className={`relative flex h-full items-center gap-1.5 text-xs font-bold uppercase tracking-wider transition ${
              activeTab === "settings"
                ? "text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            QUALITY
            <span className="rounded bg-[#FACC15] px-1.5 py-0.5 text-[9px] font-extrabold text-black">
              GPU
            </span>
            {activeTab === "settings" && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-[#F472D0]" />
            )}
          </button>
        </nav>
      </div>

      {/* Right: GPU Connection Pill + Share Link Pill */}
      <div className="flex items-center gap-2.5">
        {isLive && (
          <span className="hidden items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-rose-400 ring-1 ring-rose-500/35 sm:inline-flex">
            <Radio className="h-3 w-3 animate-pulse" />
            LIVE
          </span>
        )}

        <button
          type="button"
          onClick={handleCopyShareLink}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#F472D0] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-[#0E0E11] transition hover:brightness-110"
          title="Copy a pre-connected link for friends or your brother"
        >
          {copiedShare ? (
            <>
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>COPIED</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5 stroke-[2.5]" />
              <span className="hidden sm:inline">SHARE LINK</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenServerModal}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#18181F] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#F472D0]/50 hover:text-white"
          title="Connect your active RunPod GPU URL"
        >
          <span className={`h-2 w-2 rounded-full ${dotClass}`} />
          <Server className="h-3.5 w-3.5 text-zinc-400" />
          <span className="hidden sm:inline">
            {serverHealth.state === "online"
              ? "GPU READY"
              : serverHealth.state === "checking"
              ? "CHECKING..."
              : serverHealth.state === "offline"
              ? "GPU OFFLINE"
              : "CONNECT GPU"}
          </span>
        </button>
      </div>
    </header>
  );
}
