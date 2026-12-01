import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Server,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { normalizeBackendUrl } from "../lib/scopeApi";
import type { ServerHealthInfo } from "../types/scope";

interface ServerConnectModalProps {
  open: boolean;
  backendUrl: string;
  serverHealth: ServerHealthInfo;
  onClose: () => void;
  onSaveBackendUrl: (url: string) => void;
  onTestUrl: (url: string) => Promise<ServerHealthInfo | null>;
}

export function ServerConnectModal({
  open,
  backendUrl,
  serverHealth,
  onClose,
  onSaveBackendUrl,
  onTestUrl,
}: ServerConnectModalProps) {
  const [draftUrl, setDraftUrl] = useState(backendUrl);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<ServerHealthInfo | null>(null);

  useEffect(() => {
    if (open) {
      setDraftUrl(backendUrl);
      setTestResult(serverHealth.state === "unconfigured" ? null : serverHealth);
    }
  }, [open, backendUrl, serverHealth]);

  if (!open) return null;

  const handleTestAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeBackendUrl(draftUrl);
    if (!cleaned) {
      onSaveBackendUrl("");
      onClose();
      return;
    }

    setTesting(true);
    const result = await onTestUrl(cleaned);
    setTesting(false);
    setTestResult(result);
    onSaveBackendUrl(cleaned);

    if (result?.state === "online") {
      window.setTimeout(() => onClose(), 500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#11131A] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/25">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Connect GPU Backend
              </h2>
              <p className="text-xs text-zinc-400">
                Paste your active RunPod Cloudflare Tunnel or Proxy HTTPS link
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleTestAndSave} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">
              Daydream Scope Server URL
            </label>
            <input
              type="text"
              value={draftUrl}
              onChange={(e) => setDraftUrl(e.target.value)}
              placeholder="https://your-tunnel.trycloudflare.com"
              className="w-full rounded-xl border border-white/10 bg-[#090A0F] px-3.5 py-2.5 text-sm text-white placeholder-zinc-600 outline-none transition focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/20"
              autoFocus
            />
            <p className="mt-1.5 text-[11px] text-zinc-500">
              Tip: Use the <span className="text-zinc-300">Share Link</span>{" "}
              button in the header to send a URL with{" "}
              <code className="rounded bg-white/5 px-1 py-0.5 text-zinc-300">
                ?backend=...
              </code>{" "}
              so friends auto-connect without typing anything.
            </p>
          </div>

          {/* Live test feedback */}
          {testResult && testResult.state === "online" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div className="space-y-0.5">
                <p className="font-medium text-emerald-100">
                  Connected to Daydream Scope{" "}
                  {testResult.version ? `v${testResult.version}` : ""}
                </p>
                <p className="flex items-center gap-1 text-[11px] text-emerald-300/80">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {testResult.hasTurn
                    ? "Cloudflare TURN relay active — remote streaming ready."
                    : "STUN only detected (TURN relay not configured)."}
                </p>
              </div>
            </div>
          )}

          {testResult && testResult.state === "offline" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-200">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div>
                <p className="font-medium text-rose-100">
                  Could not reach server
                </p>
                <p className="mt-0.5 text-[11px] text-rose-300/80">
                  Make sure your RunPod pod is running and the URL uses HTTPS.{" "}
                  {testResult.error}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            {draftUrl.trim() ? (
              <a
                href={normalizeBackendUrl(draftUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-zinc-400 transition hover:text-zinc-200"
              >
                Open raw backend
                <ExternalLink className="h-3 w-3" />
              </a>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/10 px-3.5 py-2 text-xs font-medium text-zinc-300 transition hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={testing}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-orange-500/20 transition hover:brightness-110 disabled:opacity-60"
              >
                {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {testing ? "Testing..." : "Test & Connect"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
