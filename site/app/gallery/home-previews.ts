export const homePreviews = [
  { id: "studio", title: "紫光下的梦幻创意工作室", src: "/home-preview/studio.webp" },
  { id: "crimson", title: "象牙雾中的猩红残影", src: "/home-preview/crimson.webp" },
  { id: "veil", title: "白幕后的凝视", src: "/home-preview/veil.webp" },
] as const;

export function homePreviewPath(id: string) {
  return "/gallery/preview/" + id;
}
