# aaPanel File Storage Setup Guide

To store all uploaded 3D models (`.glb`/`.gltf`), generated/uploaded voiceovers (`.wav`/`.mp3`), sound effects, thumbnails, and exported videos (`.webm`/`.mp4`) directly on your **aaPanel** VPS:

## 1. Upload the Storage Microservice to aaPanel
1. Upload `server/aapanel-storage.mjs` to your aaPanel server, e.g. `/www/wwwroot/videostudio-storage/aapanel-storage.mjs`.
2. Create a storage folder on aaPanel: `/www/wwwroot/videostudio-storage/data`.

## 2. Run it with aaPanel Node Project / PM2
In aaPanel **Website -> Node Project -> Add Node Project**:
- **Path**: `/www/wwwroot/videostudio-storage`
- **Start Command**: `node aapanel-storage.mjs`
- **Port**: `8787`
- **Environment Variables**:
  ```env
  PORT=8787
  STORAGE_ROOT=/www/wwwroot/videostudio-storage/data
  AAPANEL_STORAGE_TOKEN=choose-a-strong-secret-token
  CORS_ORIGIN=*
  ```

## 3. Enable HTTPS Reverse Proxy in aaPanel
1. Bind a subdomain (e.g. `storage.yourdomain.com`) in aaPanel and enable **Let's Encrypt SSL**.
2. Set Reverse Proxy target to `http://127.0.0.1:8787` and increase `client_max_body_size 250M;` in Nginx config.

## 4. Connect in Admin Panel
1. Open `/admin` in your web app (`Admin` / `Amadarkguy123456789`).
2. Enter your **aaPanel Storage URL** (`https://storage.yourdomain.com`) and **Storage Token** in Section 3, then click **Test & Save aaPanel Storage**.

## 5. Folder Structure
- **Exported Videos**: `<STORAGE_ROOT>/exported/<userId>/<filename>` (served at `/exported/<userId>/<filename>`, downloadable from **My Videos**).
- **Models, Audio & Thumbnails**: `<STORAGE_ROOT>/<userId>/{models,audio,thumbnails}/<filename>` (served at `/files/<userId>/<folder>/<filename>`).

## 6. Optional Self-Hosted Kokoro TTS on aaPanel
Run Kokoro-FastAPI (CPU or GPU) via aaPanel Docker Manager:
```bash
docker run -d --name kokoro-tts -p 8880:8880 ghcr.io/remsky/kokoro-fastapi-cpu:latest
```
Proxy `https://tts.yourdomain.com` -> `http://127.0.0.1:8880` and paste `https://tts.yourdomain.com/v1/audio/speech` into **Voice Studio -> Self-Hosted Kokoro Endpoint**.
