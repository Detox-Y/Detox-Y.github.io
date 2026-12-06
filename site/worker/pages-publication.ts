import { isWorkId } from "../app/gallery/catalog";

const workflowUrl =
  "https://api.github.com/repos/Detox-Y/Detox-Y.github.io/actions/workflows/publish-archive.yml/dispatches";
const galleryWorkPrefix = "/api/gallery/";

export function isWorkPublication(request: Request) {
  const path = new URL(request.url).pathname;
  const action = request.headers.get("x-archive-action");
  if (path === "/api/writing" && action === "writing") {
    return request.method === "POST" || request.method === "PUT" || request.method === "DELETE";
  }
  if (action !== "gallery") return false;
  return (path === "/api/gallery" && request.method === "POST")
    || (path.startsWith(galleryWorkPrefix) && isWorkId(path.slice(galleryWorkPrefix.length))
      && request.method === "DELETE");
}

export async function dispatchPagesPublication(token: string) {
  try {
    const result = await fetch(workflowUrl, {
      method: "POST",
      redirect: "error",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        "User-Agent": "Ey-Works-Archive",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({ ref: "main" }),
      signal: AbortSignal.timeout(10_000),
    });
    await result.body?.cancel();
    if (!result.ok) console.error("GitHub Pages publication request failed", result.status);
  } catch {
    console.error("GitHub Pages publication request could not reach GitHub.");
  }
}
