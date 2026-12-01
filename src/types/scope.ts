export interface HealthResponse {
  status: string;
  timestamp: string;
  server_start_time?: number;
  version?: string;
  git_commit?: string;
}

export interface AssetFileInfo {
  path: string;
  name?: string;
  filename?: string;
  size?: number;
  type?: string;
}

export interface ModelDownloadProgress {
  is_downloading?: boolean;
  percentage?: number;
  downloaded_mb?: number;
  total_mb?: number;
  current_artifact?: string | null;
  status?: string;
  error?: string | null;
}

export interface ModelStatusResponse {
  downloaded: boolean;
  downloading?: boolean;
  error?: string | null;
  progress?: ModelDownloadProgress | null;
}

export interface PipelineStatusResponse {
  status: "not_loaded" | "loading" | "loaded" | "error";
  pipeline_id?: string | null;
  error?: string | null;
  loading_stage?: string | null;
  produces_video?: boolean;
  produces_audio?: boolean;
}

export interface IceServerConfig {
  urls: string | string[];
  username?: string | null;
  credential?: string | null;
}

export interface IceServersResponse {
  iceServers: IceServerConfig[];
}

export interface WebRTCOfferResponse {
  sdp: string;
  type: string;
  sessionId: string;
}

export interface GraphNode {
  id: string;
  type: "source" | "pipeline" | "sink" | "record" | "node";
  pipeline_id?: string;
  source_mode?: string;
  source_name?: string | null;
  source_flip_vertical?: boolean;
}

export interface GraphEdge {
  from: string;
  from_port: string;
  to_node: string;
  to_port: string;
  kind: "stream" | "parameter";
}

export interface GraphConfig {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface PipelineLoadItem {
  node_id: string;
  pipeline_id: string;
  load_params?: Record<string, unknown> | null;
}

export interface PipelineLoadRequest {
  pipelines: PipelineLoadItem[];
}

export type VaeOption = "lightvae" | "wan";
export type StepPreset = "fast" | "balanced" | "sharp";
export type BackgroundMode = "picture" | "room";
export type SpeedPresetId = "turbo" | "balanced" | "sharp";

export interface ResolutionPreset {
  id: string;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
}

export const RESOLUTION_PRESETS: ResolutionPreset[] = [
  {
    id: "576x320",
    label: "16:9 Wide · Fast (576×320)",
    shortLabel: "16:9 · FAST",
    width: 576,
    height: 320,
  },
  {
    id: "640x384",
    label: "16:9 Wide · Sharp (640×384)",
    shortLabel: "16:9 · SHARP",
    width: 640,
    height: 384,
  },
  {
    id: "448x448",
    label: "1:1 Square · Fast (448×448)",
    shortLabel: "448P · SQ",
    width: 448,
    height: 448,
  },
  {
    id: "512x512",
    label: "1:1 Square · Sharp (512×512)",
    shortLabel: "512P · SQ",
    width: 512,
    height: 512,
  },
];

export interface StudioSettings {
  width: number;
  height: number;
  backgroundMode: BackgroundMode;
  vaeType: VaeOption;
  stepPreset: StepPreset;
  vaceContextScale: number;
  noiseScale: number;
  noiseController: boolean;
  kvCacheAttentionBias: number;
  baseSeed: number;
  useRife: boolean;
}

export type SessionPhase =
  | "idle"
  | "checking-server"
  | "uploading-photo"
  | "downloading-models"
  | "loading-pipeline"
  | "connecting-webrtc"
  | "live"
  | "error";

export interface ServerHealthInfo {
  state: "unconfigured" | "checking" | "online" | "offline";
  version?: string;
  hasTurn?: boolean;
  error?: string;
}

export interface StylePreset {
  id: string;
  label: string;
  prompt: string;
}

export const STEP_PRESET_VALUES: Record<StepPreset, number[]> = {
  fast: [1000, 750],
  balanced: [1000, 750, 500],
  sharp: [1000, 750, 500, 250],
};

export const DEFAULT_PROMPT =
  "A photorealistic portrait of the character, natural lighting, high quality";

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  width: 576,
  height: 320,
  backgroundMode: "picture",
  vaeType: "wan",
  stepPreset: "balanced",
  vaceContextScale: 1.0,
  noiseScale: 0.7,
  noiseController: true,
  kvCacheAttentionBias: 0.3,
  baseSeed: 42,
  useRife: false,
};

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "photoreal",
    label: "Photorealistic",
    prompt:
      "A photorealistic portrait of the character, natural lighting, high quality",
  },
  {
    id: "cinematic",
    label: "Cinematic Film",
    prompt:
      "Cinematic 35mm film portrait of the character, dramatic soft rim lighting, shallow depth of field, ultra detailed",
  },
  {
    id: "studio-glow",
    label: "Studio Portrait",
    prompt:
      "High-fashion editorial studio portrait of the character, crisp softbox lighting, sharp focus, realistic skin texture",
  },
  {
    id: "cyberpunk",
    label: "Neon Cyber",
    prompt:
      "Photorealistic cyberpunk portrait of the character illuminated by neon cyan and amber city lights, moody reflections, high detail",
  },
  {
    id: "anime",
    label: "Anime Film",
    prompt:
      "High-budget animated feature film portrait of the character, expressive eyes, luminous lighting, cel-shaded detail",
  },
  {
    id: "oil-paint",
    label: "Fine Oil Paint",
    prompt:
      "Masterpiece classical oil painting portrait of the character, rich brushstrokes, warm gallery lighting, museum quality",
  },
];
