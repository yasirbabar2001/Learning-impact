import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/programs", "/industries", "/book", "/certifications", "/regulatory", "/trainers", "/about", "/contact", "/free-learning", "/daily-challenge", "/career-assessment", "/30-day-challenge", "/community"].map((path) => ({
    url: `${SITE_URL}${path}`,
    changeFrequency: "weekly",
    priority: path === "" ? 1 : 0.8,
  }));
}
