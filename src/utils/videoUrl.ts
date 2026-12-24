export type VideoPlatform = "youtube" | "facebook" | "instagram" | "other" | "none";

export interface ParsedVideoUrl {
  valid: boolean;
  normalizedUrl: string;
  platform: VideoPlatform;
  platformLabelHi: string;
  platformLabelEn: string;
  youtubeId?: string;
  embedUrl?: string;
  errorHi?: string;
  errorEn?: string;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
export const MAX_VIDEO_URL_LENGTH = 500;

function extractYouTubeId(parsed: URL): string | undefined {
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");

  if (host === "youtu.be") {
    const candidate = parsed.pathname.split("/").filter(Boolean)[0] || "";
    return YOUTUBE_ID_REGEX.test(candidate) ? candidate : undefined;
  }

  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const vParam = parsed.searchParams.get("v") || "";
    if (YOUTUBE_ID_REGEX.test(vParam)) return vParam;

    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && ["shorts", "embed", "live", "v"].includes(parts[0])) {
      const candidate = parts[1];
      return YOUTUBE_ID_REGEX.test(candidate) ? candidate : undefined;
    }
  }

  return undefined;
}

/**
 * Safely validates and parses an optional farmer video link (YouTube, Facebook, Instagram, or web URL).
 * Rejects non-http(s) schemes (e.g. javascript:, data:) and caps length at 500 chars to match Firestore rules.
 */
export function validateAndParseVideoUrl(raw: string | undefined | null): ParsedVideoUrl {
  const trimmed = String(raw ?? "").trim();

  if (!trimmed) {
    return {
      valid: true,
      normalizedUrl: "",
      platform: "none",
      platformLabelHi: "",
      platformLabelEn: "",
    };
  }

  if (trimmed.length > MAX_VIDEO_URL_LENGTH) {
    return {
      valid: false,
      normalizedUrl: "",
      platform: "none",
      platformLabelHi: "",
      platformLabelEn: "",
      errorHi: "वीडियो लिंक बहुत लंबा है (अधिकतम 500 अक्षर)।",
      errorEn: "Video link is too long (max 500 characters).",
    };
  }

  // Allow users to paste links like "youtube.com/watch?v=..." or "youtu.be/..." without https://
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      normalizedUrl: "",
      platform: "none",
      platformLabelHi: "",
      platformLabelEn: "",
      errorHi: "कृपया सही YouTube, Facebook या Instagram लिंक डालें।",
      errorEn: "Please enter a valid YouTube, Facebook, or Instagram link.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      normalizedUrl: "",
      platform: "none",
      platformLabelHi: "",
      platformLabelEn: "",
      errorHi: "केवल http:// या https:// वीडियो लिंक ही स्वीकार किए जाते हैं।",
      errorEn: "Only http:// or https:// video links are allowed.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host.includes(".")) {
    return {
      valid: false,
      normalizedUrl: "",
      platform: "none",
      platformLabelHi: "",
      platformLabelEn: "",
      errorHi: "कृपया पूरा वीडियो लिंक डालें (जैसे https://youtu.be/...)",
      errorEn: "Please enter a complete video URL (e.g. https://youtu.be/...)",
    };
  }

  const normalizedUrl = parsed.toString().slice(0, MAX_VIDEO_URL_LENGTH);

  const youtubeId = extractYouTubeId(parsed);
  if (
    youtubeId ||
    host === "youtube.com" ||
    host.endsWith(".youtube.com") ||
    host === "youtu.be" ||
    host === "youtube-nocookie.com" ||
    host.endsWith(".youtube-nocookie.com")
  ) {
    return {
      valid: true,
      normalizedUrl,
      platform: "youtube",
      platformLabelHi: "YouTube वीडियो",
      platformLabelEn: "YouTube Video",
      youtubeId,
      embedUrl: youtubeId ? `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0` : undefined,
    };
  }

  if (
    host === "facebook.com" ||
    host.endsWith(".facebook.com") ||
    host === "fb.watch" ||
    host.endsWith(".fb.watch") ||
    host === "fb.com" ||
    host.endsWith(".fb.com")
  ) {
    return {
      valid: true,
      normalizedUrl,
      platform: "facebook",
      platformLabelHi: "Facebook वीडियो",
      platformLabelEn: "Facebook Video",
    };
  }

  if (
    host === "instagram.com" ||
    host.endsWith(".instagram.com") ||
    host === "instagr.am" ||
    host.endsWith(".instagr.am")
  ) {
    return {
      valid: true,
      normalizedUrl,
      platform: "instagram",
      platformLabelHi: "Instagram वीडियो / रील",
      platformLabelEn: "Instagram Video / Reel",
    };
  }

  return {
    valid: true,
    normalizedUrl,
    platform: "other",
    platformLabelHi: "वीडियो लिंक",
    platformLabelEn: "Video Link",
  };
}

export function sanitizeVideoUrl(raw: string | undefined | null): string {
  const result = validateAndParseVideoUrl(raw);
  return result.valid ? result.normalizedUrl : "";
}
