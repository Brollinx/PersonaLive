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
export type SubjectLock = "auto" | "woman" | "man" | "character";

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
  description: string;
  styleDirective: string;
}

export const STEP_PRESET_VALUES: Record<StepPreset, number[]> = {
  fast: [1000, 750],
  balanced: [1000, 750, 500],
  sharp: [1000, 750, 500, 250],
};

export const SUBJECT_LOCK_OPTIONS: {
  id: SubjectLock;
  label: string;
  hint: string;
}[] = [
  { id: "auto", label: "Auto", hint: "Match reference image automatically" },
  { id: "woman", label: "Woman", hint: "Lock strongly to female reference" },
  { id: "man", label: "Man", hint: "Lock strongly to male reference" },
  { id: "character", label: "Stylized", hint: "Anime, 3D, or fictional character" },
];

export function buildEffectivePrompt(
  subjectLock: SubjectLock,
  styleDirective: string,
  customPromptOverride: string
): string {
  const custom = customPromptOverride.trim();
  if (custom) return custom;

  const identityCore: Record<SubjectLock, string> = {
    auto: "Exact likeness of the person shown in the reference image, faithfully preserving their exact face, gender, hairstyle, skin tone, and clothing, natural talking mouth movements, eye contact, and head gestures",
    woman:
      "Photorealistic portrait of the woman shown in the reference image, faithfully preserving her exact feminine face, hairstyle, skin tone, and clothing, natural talking mouth movements, eye contact, and head gestures",
    man: "Photorealistic portrait of the man shown in the reference image, faithfully preserving his exact masculine face, hairstyle, skin tone, and clothing, natural talking mouth movements, eye contact, and head gestures",
    character:
      "Exact likeness of the stylized character shown in the reference image, faithfully preserving their exact face, hair, colors, and outfit, expressive talking mouth movements and head gestures",
  };

  return `${identityCore[subjectLock]}, ${styleDirective}`;
}

export const DEFAULT_STYLE_ID = "photoreal";

export const DEFAULT_PROMPT = "";

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  width: 576,
  height: 320,
  backgroundMode: "picture",
  vaeType: "wan",
  stepPreset: "balanced",
  vaceContextScale: 1.15,
  noiseScale: 0.65,
  noiseController: true,
  kvCacheAttentionBias: 0.3,
  baseSeed: 42,
  useRife: false,
};

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "photoreal",
    label: "Photorealistic",
    description: "Natural realistic lighting & true skin detail",
    styleDirective: "soft natural lighting, photorealistic, high quality video",
  },
  {
    id: "cinematic",
    label: "Cinematic Film",
    description: "35mm movie lighting with shallow depth of field",
    styleDirective:
      "cinematic 35mm film lighting, subtle rim light, shallow depth of field, ultra detailed",
  },
  {
    id: "studio-glow",
    label: "Studio Portrait",
    description: "Crisp editorial softbox lighting",
    styleDirective:
      "editorial studio softbox lighting, crisp focus, realistic skin texture, high quality",
  },
  {
    id: "cyberpunk",
    label: "Neon Cyber",
    description: "Vibrant cyan & magenta night reflections",
    styleDirective:
      "illuminated by vibrant neon cyan and magenta city lights, moody reflections, ultra detailed",
  },
  {
    id: "anime",
    label: "Anime Film",
    description: "Luminous high-budget anime feature style",
    styleDirective:
      "high-budget animated anime film style, expressive eyes, luminous lighting, clean linework",
  },
  {
    id: "oil-paint",
    label: "Fine Oil Paint",
    description: "Rich classical gallery portrait brushstrokes",
    styleDirective:
      "classical fine oil painting portrait, rich visible brushstrokes, warm gallery lighting",
  },
];
