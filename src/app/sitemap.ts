import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/** Public pages only: the app pages sit behind sign-in and are kept out of search. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/icpc`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/auth`, changeFrequency: "yearly", priority: 0.4 },
  ];
}
