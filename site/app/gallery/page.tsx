import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { galleryPath, isGalleryCategory } from "./catalog";
import { Collection } from "./collection";

export const metadata: Metadata = {
  title: "图片作品",
  description: "摄影、绘画与其他图像作品。",
};

export const dynamic = "force-dynamic";

type GalleryPageProps = {
  searchParams: Promise<{ category?: string | string[] }>;
};

export default async function GalleryPage({ searchParams }: GalleryPageProps) {
  const { category } = await searchParams;
  if (isGalleryCategory(category)) redirect(galleryPath(category));
  return <Collection />;
}
