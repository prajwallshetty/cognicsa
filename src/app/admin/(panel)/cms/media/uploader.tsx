"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export function Uploader({ folder }: { folder: string }) {
  const router = useRouter(), ref = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<{ busy: boolean; msg: string; err: boolean }>({ busy: false, msg: "", err: false });
  async function go(files: FileList | null) {
    if (!files?.length) return;
    setState({ busy: true, msg: "", err: false });
    let ok = 0; const errs: string[] = [];
    for (const file of Array.from(files)) {
      const fd = new FormData(); fd.set("file", file); fd.set("folder", folder);
      const r = await fetch("/api/admin/cms/media", { method: "POST", body: fd });
      const j = await r.json().catch(() => ({}));
      if (r.ok) ok++; else errs.push(`${file.name}: ${j.error ?? "failed"}`);
    }
    setState({ busy: false, msg: `${ok} uploaded.${errs.length ? " " + errs.join(" ") : ""}`, err: errs.length > 0 });
    if (ref.current) ref.current.value = "";
    router.refresh();
  }
  return (
    <div>
      <label className="inline-flex h-9 cursor-pointer items-center rounded-full bg-royal px-5 text-sm text-white">{state.busy ? "Uploading…" : "Upload files"}<input ref={ref} type="file" multiple className="sr-only" disabled={state.busy} onChange={(e) => void go(e.target.files)} accept="image/*,video/mp4,video/webm,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" /></label>
      {state.msg && <p role={state.err ? "alert" : "status"} className={`mt-2 text-sm ${state.err ? "text-danger" : "text-green-800"}`}>{state.msg}</p>}
    </div>
  );
}
