import { API_URL } from "@/lib/store/api/baseApi";

// Stored upload paths are relative (/public/files/…) so they survive a change
// of domain; the API's origin goes back in front of them when rendering.
const ORIGIN = API_URL.replace(/\/api\/v1\/?$/, "");

export const uploadedSrc = (path: string) =>
  path.startsWith("/public/") ? `${ORIGIN}${path}` : path;
