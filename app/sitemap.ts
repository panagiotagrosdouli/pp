import type { MetadataRoute } from "next";
import { publicRoutes } from "@/data/publicRoutes";
export const dynamic = "force-static";
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://panagiotagrosdouli.github.io/personalportfolio").replace(/\/$/, "");
export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map(route => ({url: siteUrl + route + "/"}));
}
