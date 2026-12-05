import type { Metadata } from "next";
import { requireArchiveOwner } from "../../archive/owner";
import { SiteFrame } from "../../site-frame";
import { readWritingIndex } from "../storage";
import { WritingForm } from "./writing-form";

export const metadata: Metadata = { title: "增加文字新作" };
export const dynamic = "force-dynamic";

export default async function NewWritingPage() {
  await requireArchiveOwner("/writing/new");
  return (
    <SiteFrame current="/writing">
      <WritingForm index={await readWritingIndex()} />
    </SiteFrame>
  );
}
