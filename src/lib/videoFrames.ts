import { Platform } from "react-native";

/**
 * Extracts lightweight JPEG key frames (as base64 data URLs) from a local or
 * remote table clip so the analyze-hand Edge Function can run vision on them
 * (OpenAI/xAI frame path, or Gemini fallback when the video itself can't be fetched).
 *
 * - Web: HTML5 <video> + <canvas>, seeking to 15/35/55/75/92% of duration.
 * - Native (iOS/Android): expo-video-thumbnails, then expo-image-manipulator to
 *   resize/compress and read base64.
 *
 * Never throws: returns [] if extraction isn't possible (placeholder clips,
 * simulator, unsupported codec, CORS-tainted canvas, etc.).
 */

export const FRAME_POSITIONS = [0.15, 0.35, 0.55, 0.75, 0.92];
const MAX_WIDTH = 640;
const JPEG_QUALITY = 0.6;
const PLACEHOLDERS = new Set(["local-table-cam-clip", "uploaded-dorm-clip"]);

export interface ExtractFramesOptions {
  /** Clip duration in seconds, if known (used on native). */
  durationSec?: number;
  mimeType?: string;
  maxFrames?: number;
}

function isImageClip(uri: string, mimeType?: string): boolean {
  if (mimeType?.toLowerCase().startsWith("image/")) return true;
  const lower = uri.toLowerCase().split("?")[0] ?? "";
  return (
    lower.startsWith("data:image/") ||
    /\.(jpe?g|png|heic|webp)$/.test(lower)
  );
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(
      (v) => {
        clearTimeout(id);
        resolve(v);
      },
      (e) => {
        clearTimeout(id);
        reject(e);
      },
    );
  });
}

// ---------------------------------------------------------------------------
// Web
// ---------------------------------------------------------------------------

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function compressImageWeb(uri: string): Promise<string | null> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await withTimeout(
      new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("image load failed"));
        img.src = uri;
      }),
      8000,
    );
    const scale = Math.min(1, MAX_WIDTH / Math.max(1, img.naturalWidth));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
  } catch {
    return null;
  }
}

async function extractFramesWeb(uri: string, maxFrames: number): Promise<string[]> {
  if (typeof document === "undefined") return [];
  const video = document.createElement("video");
  video.crossOrigin = "anonymous";
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = uri;

  try {
    await withTimeout(
      new Promise<void>((resolve, reject) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error("video load failed"));
      }),
      10000,
    );
  } catch {
    return [];
  }

  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  if (!duration || !video.videoWidth) return [];

  const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return [];

  const frames: string[] = [];
  for (const pos of FRAME_POSITIONS.slice(0, maxFrames)) {
    try {
      const target = Math.min(Math.max(duration * pos, 0), Math.max(duration - 0.05, 0));
      await withTimeout(
        new Promise<void>((resolve, reject) => {
          video.onseeked = () => resolve();
          video.onerror = () => reject(new Error("seek failed"));
          video.currentTime = target;
        }),
        6000,
      );
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
      if (dataUrl.startsWith("data:image/jpeg")) frames.push(dataUrl);
    } catch {
      // Skip this frame; a tainted canvas (CORS) throws here too.
    }
  }
  video.removeAttribute("src");
  video.load();
  return frames;
}

// ---------------------------------------------------------------------------
// Native
// ---------------------------------------------------------------------------

async function compressNative(uri: string): Promise<string | null> {
  try {
    const manipulator = await import("expo-image-manipulator");
    const result = await manipulator.manipulateAsync(
      uri,
      [{ resize: { width: MAX_WIDTH } }],
      {
        compress: JPEG_QUALITY,
        format: manipulator.SaveFormat.JPEG,
        base64: true,
      },
    );
    if (result.base64) return `data:image/jpeg;base64,${result.base64}`;
    return null;
  } catch {
    return null;
  }
}

async function extractFramesNative(
  uri: string,
  durationSec: number | undefined,
  maxFrames: number,
): Promise<string[]> {
  let getThumbnailAsync:
    | ((src: string, opts?: { time?: number; quality?: number }) => Promise<{ uri: string }>)
    | null = null;
  try {
    const mod = await import("expo-video-thumbnails");
    getThumbnailAsync = mod.getThumbnailAsync;
  } catch {
    return [];
  }
  if (!getThumbnailAsync) return [];

  // Duration unknown: assume ~20s and sample absolute times.
  const durationMs = Math.max(1000, Math.round((durationSec && durationSec > 0 ? durationSec : 20) * 1000));
  const frames: string[] = [];
  for (const pos of FRAME_POSITIONS.slice(0, maxFrames)) {
    try {
      const time = Math.min(Math.round(durationMs * pos), durationMs - 50);
      const thumb = await withTimeout(getThumbnailAsync(uri, { time, quality: 0.7 }), 8000);
      const dataUrl = await compressNative(thumb.uri);
      if (dataUrl) frames.push(dataUrl);
    } catch {
      // ignore this timestamp
    }
  }
  return frames;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export async function extractVideoFrames(
  uri: string | undefined | null,
  options: ExtractFramesOptions = {},
): Promise<string[]> {
  if (!uri || PLACEHOLDERS.has(uri)) return [];
  const maxFrames = Math.min(Math.max(options.maxFrames ?? 5, 1), 6);
  try {
    if (isImageClip(uri, options.mimeType)) {
      if (Platform.OS === "web") {
        if (uri.startsWith("data:image/jpeg")) return [uri];
        const compressed = await compressImageWeb(uri);
        if (compressed) return [compressed];
        if (uri.startsWith("data:image/")) return [uri];
        try {
          const blob = await (await fetch(uri)).blob();
          return [await blobToDataUrl(blob)];
        } catch {
          return [];
        }
      }
      const compressed = await compressNative(uri);
      return compressed ? [compressed] : [];
    }

    if (Platform.OS === "web") {
      return await extractFramesWeb(uri, maxFrames);
    }
    return await extractFramesNative(uri, options.durationSec, maxFrames);
  } catch {
    return [];
  }
}
