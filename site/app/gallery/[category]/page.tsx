import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { galleryCategories, isGalleryCategory } from "../catalog";
import { Collection } from "../collection";

export const dynamic = "force-dynamic";

type CategoryProps = { params: Promise<{ category: string }> };

export async function generateMetadata({ params }: CategoryProps): Promise<Metadata> {
  const { category } = await params;
  return isGalleryCategory(category) ? { title: galleryCategories[category] } : {};
}

export default async function CategoryPage({ params }: CategoryProps) {
  const { category } = await params;
  if (!isGalleryCategory(category)) notFound();
  return <Collection category={category} />;
}
