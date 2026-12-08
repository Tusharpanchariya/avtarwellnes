import type { Metadata } from "next";
import { brand, siteUrl } from "./content";

export function pageMeta(title: string, description: string, path: string, image = "/media/hero.webp"): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title: path === "/" ? title : `${title} | ${brand}`, description, url: new URL(path, siteUrl), images: [{ url: image }] },
  };
}
