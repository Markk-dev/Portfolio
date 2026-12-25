import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/projects", "/experience", "/achievements"].map((path) => ({ url: site.url + path }));
}
