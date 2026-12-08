import type { MetadataRoute } from "next";
import { PROCESSES, TERROIRS } from "@/data/catalog";

const BASE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ??
  "https://ragingbaby23.github.io/mind-the-terroir";

const LOCALES = ["en", "id"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of LOCALES) {
    entries.push(
      {
        url: `${BASE_URL}/${locale}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 1,
      },
      {
        url: `${BASE_URL}/${locale}/terroir`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.9,
      },
      {
        url: `${BASE_URL}/${locale}/varieties`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.9,
      },
      {
        url: `${BASE_URL}/${locale}/compare`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: 0.85,
      },
      {
        url: `${BASE_URL}/${locale}/about`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.75,
      },
    );

    for (const terroir of TERROIRS) {
      entries.push({
        url: `${BASE_URL}/${locale}/terroir/${terroir.id}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.8,
      });
    }

    for (const process of PROCESSES) {
      entries.push({
        url: `${BASE_URL}/${locale}/process/${process.id}`,
        lastModified: now,
        changeFrequency: "monthly",
        priority: 0.85,
      });
    }
  }

  return entries;
}
