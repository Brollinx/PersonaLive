import { Check, Link2, Radio, Server, Share2, Sparkles } from "lucide-react";
import { useState } from "react";
import type { ServerHealthInfo } from "../types/scope";

interface HeaderBarProps {
  backendUrl: string;
  serverHealth: ServerHealthInfo;
  isLive: boolean;
  onOpenServerModal: () => void;
}

export function HeaderBar({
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

  const statusDotClass =
    serverHealth.state === "online"
      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]"
      : serverHealth.state === "checking"
      ? "bg-amber-400 animate-pulse"
      : serverHealth.state === "offline"
      ? "bg-rose-500"
      : "bg-zinc-500";

  const statusText =
    serverHealth.state === "online"
      ? `GPU Connected${serverHealth.version ? ` · v${serverHealth.version}` : ""}`
      : serverHealth.state === "checking"
      ? "Checking GPU..."
      : serverHealth.state === "offline"
      ? "GPU Offline"
      : "Connect GPU Pod";

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/[0.07] bg-[#090A0F]/85 px-4 backdrop-blur-xl sm:px-6">
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-orange-500/20">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-semibold tracking-tight text-white sm:text-base">
              PersonaLive
            </span>
            {isLive && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-rose-400 ring-1 ring-rose-500/30">
                <Radio className="h-2.5 w-2.5 animate-pulse" />
                Live
              </span>
            )}
          </div>
          <p className="hidden text-[11px] text-zinc-500 sm:block">
            Real-Time AI Character Camera Studio
          </p>
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenServerModal}
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[0.08]"
          title="Configure RunPod / Scope GPU Backend URL"
        >
          <span className={`h-2 w-2 rounded-full ${statusDotClass}`} />
          <Server className="h-3.5 w-3.5 text-zinc-400" />
          <span className="max-w-[135px] truncate sm:max-w-[200px]">
            {statusText}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopyShareLink}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:border-amber-500/40 hover:bg-amber-500/20"
          title="Copy one-click link pre-connected to your active GPU pod"
        >
          {copiedShare ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>Link Copied!</span>
            </>
          ) : (
            <>
              {backendUrl ? (
                <Share2 className="h-3.5 w-3.5" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">Share Link</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
}
