# Hebigat Radio Webapp

Official web player for **Hebigat Radio** (`https://radio.hebigat.com`) — *The Philippines' First & Only Lossless Stream*, broadcasting from Studio 18, Dublin, Ireland.

## Features
- **Live Lossless Audio**: Streams native FLAC (`/stream.flac`) and MP3 (`/stream.mp3`) with interactive vinyl sleeve turntable, progress waveform, and volume controls.
- **Subwave Server Integration**: Edge Cloudflare Worker proxy (`src/index.js`) connecting `/api/*` and `/persona-avatar/*` to `https://radio.didaskitchen.com` for:
  - Live Now Playing metadata & album art (`/api/cover/:id`)
  - Broadcast-buffered synced lyrics (`/api/lyrics/current`) with manual sync offset (`PUT /api/lyrics/offsets/:id`)
  - Weekly broadcast schedule (`/api/schedule`) with Dublin / Local time toggle
  - C-90 Listener Request Slip (`POST /api/request` + live queue polling)
  - Spin Log (`Up Next` & `Recently Spun` via `/api/state`) & AI DJ Booth Feed (`/api/session`)
  - Track Likes (`/api/like`)
- **Themes & Mobile App Pages**: Includes 8 switchable Subwave color themes (defaulting to Classic Light newsprint cream & vermilion), plus `/android` and `/ios` app pages.

## Deployment (Cloudflare Workers)
```bash
npx wrangler deploy
```
