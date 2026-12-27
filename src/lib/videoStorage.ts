import { isSupabaseConfigured, supabase } from "./supabase";
import type { ClipMediaType } from "../types";

export const TABLE_CLIPS_BUCKET = "table-clips";

const PLACEHOLDER_URIS = new Set([
  "local-table-cam-clip",
  "uploaded-dorm-clip",
]);

export function isPlayableClipUri(uri?: string | null): boolean {
  if (!uri) return false;
  if (PLACEHOLDER_URIS.has(uri)) return false;
  return (
    uri.startsWith("http://") ||
    uri.startsWith("https://") ||
    uri.startsWith("file://") ||
    uri.startsWith("content://") ||
    uri.startsWith("blob:") ||
    uri.startsWith("data:")
  );
}

export function inferClipMediaType(
  uri?: string | null,
  mimeType?: string | null,
): ClipMediaType {
  if (mimeType) {
    if (mimeType.toLowerCase().startsWith("image/")) return "image";
    if (mimeType.toLowerCase().startsWith("video/")) return "video";
  }
  if (!uri) return "video";
  const lower = uri.toLowerCase().split("?")[0] ?? "";
  if (
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".heic") ||
    lower.endsWith(".webp") ||
    lower.startsWith("data:image/")
  ) {
    return "image";
  }
  return "video";
}

function resolveExtensionAndMime(
  localUri: string,
  mimeType?: string,
): { ext: string; contentType: string; mediaType: ClipMediaType } {
  const lowerMime = (mimeType ?? "").toLowerCase();
  if (lowerMime === "video/quicktime") {
    return { ext: "mov", contentType: "video/quicktime", mediaType: "video" };
  }
  if (lowerMime === "video/webm") {
    return { ext: "webm", contentType: "video/webm", mediaType: "video" };
  }
  if (lowerMime === "video/mp4") {
    return { ext: "mp4", contentType: "video/mp4", mediaType: "video" };
  }
  if (lowerMime === "image/png") {
    return { ext: "png", contentType: "image/png", mediaType: "image" };
  }
  if (lowerMime === "image/jpeg" || lowerMime === "image/jpg") {
    return { ext: "jpg", contentType: "image/jpeg", mediaType: "image" };
  }

  const cleanUri = localUri.toLowerCase().split("?")[0] ?? "";
  if (cleanUri.endsWith(".mov")) {
    return { ext: "mov", contentType: "video/quicktime", mediaType: "video" };
  }
  if (cleanUri.endsWith(".webm")) {
    return { ext: "webm", contentType: "video/webm", mediaType: "video" };
  }
  if (cleanUri.endsWith(".png")) {
    return { ext: "png", contentType: "image/png", mediaType: "image" };
  }
  if (cleanUri.endsWith(".jpg") || cleanUri.endsWith(".jpeg")) {
    return { ext: "jpg", contentType: "image/jpeg", mediaType: "image" };
  }
  return { ext: "mp4", contentType: "video/mp4", mediaType: "video" };
}

export interface UploadClipResult {
  publicUrl: string;
  mediaType: ClipMediaType;
  uploadedToCloud: boolean;
  storagePath?: string;
}

export async function uploadTableClip(params: {
  localUri: string;
  sessionId: string;
  handId: string;
  mimeType?: string;
}): Promise<UploadClipResult> {
  const { localUri, sessionId, handId, mimeType } = params;
  const { ext, contentType, mediaType } = resolveExtensionAndMime(
    localUri,
    mimeType,
  );

  // If already a remote URL or placeholder, return directly
  if (
    !isPlayableClipUri(localUri) ||
    localUri.startsWith("https://") ||
    localUri.startsWith("http://")
  ) {
    return {
      publicUrl: localUri,
      mediaType,
      uploadedToCloud: localUri.includes(`/storage/v1/object/public/${TABLE_CLIPS_BUCKET}/`),
    };
  }

  // Local Demo mode or unconfigured Supabase: keep local device URI so playback works offline
  if (!isSupabaseConfigured || !supabase) {
    return {
      publicUrl: localUri,
      mediaType,
      uploadedToCloud: false,
    };
  }

  try {
    // Storage INSERT requires authenticated session; fall back to local URI if guest
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      return {
        publicUrl: localUri,
        mediaType,
        uploadedToCloud: false,
      };
    }

    const response = await fetch(localUri);
    const arrayBuffer = await response.arrayBuffer();
    const safeSession = sessionId.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeHand = handId.replace(/[^a-zA-Z0-9_-]/g, "");
    const storagePath = `${safeSession}/${safeHand}.${ext}`;

    const { error } = await supabase.storage
      .from(TABLE_CLIPS_BUCKET)
      .upload(storagePath, arrayBuffer, {
        contentType,
        upsert: true,
        cacheControl: "3600",
      });

    if (error) {
      return {
        publicUrl: localUri,
        mediaType,
        uploadedToCloud: false,
      };
    }

    const { data: urlData } = supabase.storage
      .from(TABLE_CLIPS_BUCKET)
      .getPublicUrl(storagePath);

    return {
      publicUrl: urlData.publicUrl,
      mediaType,
      uploadedToCloud: true,
      storagePath,
    };
  } catch {
    return {
      publicUrl: localUri,
      mediaType,
      uploadedToCloud: false,
    };
  }
}
