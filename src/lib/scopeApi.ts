import type {
  AssetFileInfo,
  GraphConfig,
  HealthResponse,
  IceServersResponse,
  ModelStatusResponse,
  PipelineLoadRequest,
  PipelineStatusResponse,
  StudioSettings,
  WebRTCOfferResponse,
} from "../types/scope";
import { STEP_PRESET_VALUES } from "../types/scope";

/** Normalize user-pasted backend URLs (trim whitespace, remove trailing slashes). */
export function normalizeBackendUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withProto.replace(/\/+$/, "");
}

async function handleJsonResponse<T>(res: Response, label: string): Promise<T> {
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${label} failed (${res.status}): ${text || res.statusText}`);
  }
  return (await res.json()) as T;
}

export async function checkHealth(baseUrl: string): Promise<HealthResponse> {
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(`${url}/health`, {
    method: "GET",
    signal: AbortSignal.timeout(12000),
  });
  return handleJsonResponse<HealthResponse>(res, "Server health check");
}

export async function getIceServers(baseUrl: string): Promise<IceServersResponse> {
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(`${url}/api/v1/webrtc/ice-servers`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  return handleJsonResponse<IceServersResponse>(res, "Fetch ICE servers");
}

/**
 * Daydream Scope v0.2.5 accepts raw binary asset uploads at:
 * POST /api/v1/assets?filename=<encodedName>
 * Content-Type: application/octet-stream
 */
const ALLOWED_IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp", ".bmp"]);

function ensureImageFilename(file: File): string {
  const raw = (file.name || "").trim();
  const dotIdx = raw.lastIndexOf(".");
  const ext = dotIdx >= 0 ? raw.slice(dotIdx).toLowerCase() : "";
  if (raw && ALLOWED_IMAGE_EXTS.has(ext)) {
    return raw;
  }
  const mimeExt =
    file.type === "image/png"
      ? ".png"
      : file.type === "image/webp"
      ? ".webp"
      : file.type === "image/bmp"
      ? ".bmp"
      : ".jpg";
  const base = raw ? raw.replace(/\.[^/.]+$/, "") : `character-${Date.now()}`;
  return `${base}${mimeExt}`;
}

export async function uploadCharacterAsset(
  baseUrl: string,
  file: File
): Promise<AssetFileInfo> {
  const url = normalizeBackendUrl(baseUrl);
  const bytes = await file.arrayBuffer();
  const safeName = encodeURIComponent(ensureImageFilename(file));

  const res = await fetch(`${url}/api/v1/assets?filename=${safeName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
    },
    body: bytes,
  });

  return handleJsonResponse<AssetFileInfo>(res, "Character photo upload");
}

export async function checkModelStatus(
  baseUrl: string,
  pipelineId: string
): Promise<ModelStatusResponse> {
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(
    `${url}/api/v1/models/status?pipeline_id=${encodeURIComponent(pipelineId)}`,
    {
      method: "GET",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(20000),
    }
  );
  return handleJsonResponse<ModelStatusResponse>(
    res,
    `Model status (${pipelineId})`
  );
}

export async function downloadPipelineModels(
  baseUrl: string,
  pipelineId: string
): Promise<{ message: string; alreadyInProgress?: boolean }> {
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(`${url}/api/v1/models/download`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pipeline_id: pipelineId }),
  });
  // Scope returns HTTP 409 when this pipeline's model download is already running
  if (res.status === 409) {
    return { message: "Download already in progress", alreadyInProgress: true };
  }
  return handleJsonResponse<{ message: string }>(
    res,
    `Start model download (${pipelineId})`
  );
}

export async function loadPipeline(
  baseUrl: string,
  payload: PipelineLoadRequest
): Promise<{ message: string }> {
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(`${url}/api/v1/pipeline/load`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return handleJsonResponse<{ message: string }>(res, "Load AI pipeline");
}

export async function getPipelineStatus(
  baseUrl: string
): Promise<PipelineStatusResponse> {
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(`${url}/api/v1/pipeline/status`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  return handleJsonResponse<PipelineStatusResponse>(res, "Pipeline status");
}

export async function sendWebRTCOffer(
  baseUrl: string,
  data: {
    sdp: string;
    type: string;
    initialParameters: Record<string, unknown>;
  }
): Promise<WebRTCOfferResponse> {
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(`${url}/api/v1/webrtc/offer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return handleJsonResponse<WebRTCOfferResponse>(res, "WebRTC offer");
}

export async function sendIceCandidates(
  baseUrl: string,
  sessionId: string,
  candidates: RTCIceCandidate[]
): Promise<void> {
  if (candidates.length === 0) return;
  const url = normalizeBackendUrl(baseUrl);
  const res = await fetch(
    `${url}/api/v1/webrtc/offer/${encodeURIComponent(sessionId)}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        candidates: candidates.map((c) => ({
          candidate: c.candidate,
          sdpMid: c.sdpMid,
          sdpMLineIndex: c.sdpMLineIndex,
        })),
      }),
    }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.warn(`ICE trickle warning (${res.status}): ${text}`);
  }
}

/**
 * Builds the hidden Daydream Scope workflow graph & load request:
 * - backgroundMode === "picture":
 *     Camera -> video-depth-anything -> longlive (vace_input_frames + ref_image) -> [rife] -> Sink
 * - backgroundMode === "room" (faster + preserves your real room & lighting):
 *     Camera -> longlive (video + VACE ref_image) -> [rife] -> Sink
 */
export function buildCharacterWorkflowPayloads(
  settings: StudioSettings,
  uploadedRefImagePath: string | null,
  promptText: string
): {
  requiredPipelines: string[];
  loadRequest: PipelineLoadRequest;
  initialParameters: Record<string, unknown>;
} {
  const steps = STEP_PRESET_VALUES[settings.stepPreset];
  const useDepth = settings.backgroundMode === "picture";

  const requiredPipelines: string[] = [
    ...(useDepth ? ["video-depth-anything"] : []),
    "longlive",
    ...(settings.useRife ? ["rife"] : []),
  ];

  const longliveLoadParams: Record<string, unknown> = {
    width: settings.width,
    height: settings.height,
    base_seed: settings.baseSeed,
    manage_cache: false,
    vae_type: settings.vaeType,
    quantization: null,
    vace_enabled: true,
    vace_context_scale: settings.vaceContextScale,
    denoising_steps: steps,
    ...(uploadedRefImagePath ? { ref_images: [uploadedRefImagePath] } : {}),
  };

  const loadRequest: PipelineLoadRequest = {
    pipelines: [
      ...(useDepth
        ? [
            {
              node_id: "video-depth-anything",
              pipeline_id: "video-depth-anything",
              load_params: {},
            },
          ]
        : []),
      {
        node_id: "longlive",
        pipeline_id: "longlive",
        load_params: longliveLoadParams,
      },
      ...(settings.useRife
        ? [
            {
              node_id: "rife",
              pipeline_id: "rife",
              load_params: {},
            },
          ]
        : []),
    ],
  };

  const graph: GraphConfig = {
    nodes: [
      {
        id: "input",
        type: "source",
        source_mode: "camera",
        source_name: null,
        source_flip_vertical: false,
      },
      ...(useDepth
        ? [
            {
              id: "video-depth-anything",
              type: "pipeline" as const,
              pipeline_id: "video-depth-anything",
            },
          ]
        : []),
      {
        id: "longlive",
        type: "pipeline",
        pipeline_id: "longlive",
      },
      ...(settings.useRife
        ? [
            {
              id: "rife",
              type: "pipeline" as const,
              pipeline_id: "rife",
            },
          ]
        : []),
      {
        id: "output",
        type: "sink",
      },
    ],
    edges: [
      ...(useDepth
        ? [
            {
              from: "input",
              from_port: "video",
              to_node: "video-depth-anything",
              to_port: "video",
              kind: "stream" as const,
            },
            {
              from: "video-depth-anything",
              from_port: "video",
              to_node: "longlive",
              to_port: "vace_input_frames",
              kind: "stream" as const,
            },
          ]
        : [
            {
              from: "input",
              from_port: "video",
              to_node: "longlive",
              to_port: "video",
              kind: "stream" as const,
            },
          ]),
      ...(settings.useRife
        ? [
            {
              from: "longlive",
              from_port: "video",
              to_node: "rife",
              to_port: "video",
              kind: "stream" as const,
            },
            {
              from: "rife",
              from_port: "video",
              to_node: "output",
              to_port: "video",
              kind: "stream" as const,
            },
          ]
        : [
            {
              from: "longlive",
              from_port: "video",
              to_node: "output",
              to_port: "video",
              kind: "stream" as const,
            },
          ]),
    ],
  };

  const initialParameters: Record<string, unknown> = {
    pipeline_ids: requiredPipelines,
    input_mode: "video",
    prompts: [{ text: promptText.trim() || "A photorealistic portrait", weight: 1 }],
    prompt_interpolation_method: "slerp",
    denoising_step_list: steps,
    noise_scale: settings.noiseScale,
    noise_controller: settings.noiseController,
    manage_cache: false,
    kv_cache_attention_bias: settings.kvCacheAttentionBias,
    vace_enabled: true,
    vace_use_input_video: useDepth,
    vace_context_scale: settings.vaceContextScale,
    ...(uploadedRefImagePath ? { vace_ref_images: [uploadedRefImagePath] } : {}),
    graph,
  };

  return { requiredPipelines, loadRequest, initialParameters };
}
