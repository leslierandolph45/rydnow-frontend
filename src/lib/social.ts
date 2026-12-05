/** Official Rydnow social profiles. Edit or remove entries here; the welcome and account screens read this list. */
export const SOCIAL_HANDLE = "rydnowgh";

export const SOCIAL_LINKS = [
  { key: "instagram", name: "Instagram", href: "https://instagram.com/rydnowgh", label: "Rydnow on Instagram" },
  { key: "tiktok", name: "TikTok", href: "https://www.tiktok.com/@rydnowgh", label: "Rydnow on TikTok" },
  { key: "facebook", name: "Facebook", href: "https://facebook.com/rydnowgh", label: "Rydnow on Facebook" },
  { key: "x", name: "X", href: "https://x.com/rydnowgh", label: "Rydnow on X" },
] as const;

export type SocialKey = (typeof SOCIAL_LINKS)[number]["key"];
