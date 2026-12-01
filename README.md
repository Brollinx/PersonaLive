# PersonaLive Studio

A clean, consumer-facing React frontend for real-time AI Character Camera streaming powered by **Daydream Scope** (`video-depth-anything` + `LongLive` + `VACE`).

Hides all node graphs and technical wiring behind a sleek studio UI: upload a character portrait, allow webcam access, click **Go Live**, and stream over WebRTC from any laptop anywhere.

## Features
- **Zero Spaghetti UI**: Automatically builds and sends the `Camera -> video-depth-anything -> LongLive (+ VACE ref image) -> Sink` workflow graph under the hood.
- **Auto Model Download & Warmup**: Detects missing models on fresh RunPod pods and displays download/load progress automatically.
- **One-Click Share Link**: Copies a `?backend=https://...` URL so anyone you invite connects to your active RunPod GPU pod immediately without configuring anything.
- **Live Controls**: Instant prompt updates, style presets, Character Likeness (VACE Scale), Creativity (Noise Scale), live Character Swap, Reset Cache, Snapshot (PNG), and Video Recording (WebM).

## Local Development

```bash
npm install
npm run dev
```

## Deploy to Vercel (Free)

1. Push this repository to GitHub.
2. Import the repository at [vercel.com/new](https://vercel.com/new) (Framework Preset: **Vite**).
3. *(Optional)* Set `VITE_DEFAULT_BACKEND_URL` in Vercel Environment Variables if you have a permanent Cloudflare Named Tunnel domain.
4. Click **Deploy** — you get an instant `https://*.vercel.app` link with valid HTTPS for webcam permissions.

## Connecting a RunPod Daydream Scope Pod

1. Start your RunPod Daydream Scope pod with our Cloudflare HTTPS Tunnel + TURN SSL fix.
2. Open your Vercel app, click **Connect GPU Pod**, and paste your `https://<tunnel>.trycloudflare.com` (or RunPod proxy) URL.
3. Click **Share Link** to send a pre-connected link to friends or teammates.
