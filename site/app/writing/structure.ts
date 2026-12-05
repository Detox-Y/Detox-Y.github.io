export const sectionWritingFormat = "sections";

export type WritingBlock =
  | { kind: "prose"; text: string }
  | { kind: "section"; id: string; text: string };

export type WritingIndexEntry = { slug: string; title: string };

export type WritingKind = "single" | "chaptered";
export type WritingChapter = { id: string; title: string; body: string };
export type WritingContent =
  | { kind: "single"; body: string; format?: string }
  | { kind: "chaptered"; chapters: WritingChapter[] };

export function writingChapterPath(slug: string, chapterId: string) {
  return "/posts/" + encodeURIComponent(slug) + "/chapters/" + encodeURIComponent(chapterId);
}

export function normalizeWritingBody(value: string) {
  return value.replace(/\r\n?/g, "\n").replace(/^(?:[^\S\n]*\n)+|(?:\n[^\S\n]*)+$/g, "");
}

export function writingBlocks(body: string, format?: string): WritingBlock[] {
  const text = normalizeWritingBody(body);
  if (!text.trim()) return [];
  if (format !== sectionWritingFormat) return [{ kind: "prose", text }];

  const blocks: WritingBlock[] = [];
  let lines: string[] = [];
  let sectionNumber = 0;

  function appendProse() {
    const paragraph = normalizeWritingBody(lines.join("\n"));
    if (paragraph.trim()) blocks.push({ kind: "prose", text: paragraph });
    lines = [];
  }

  for (const line of text.split("\n")) {
    const heading = /^##[ \t]+(\S.*)$/.exec(line);
    if (heading) {
      appendProse();
      sectionNumber += 1;
      blocks.push({ kind: "section", id: "section-" + sectionNumber, text: heading[1].trimEnd() });
    } else {
      lines.push(line);
    }
  }
  appendProse();
  return blocks;
}

const dateInShanghai = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function writingDate(date: Date) {
  return dateInShanghai.format(date);
}
