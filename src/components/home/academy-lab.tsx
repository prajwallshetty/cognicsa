/**
 * Illustration of a learner team building a real application: an editor
 * with project code, the team's sprint board and a test run. Purely
 * illustrative — no people, names or results are implied.
 */
export function AcademyLab() {
  const code: [string, string][] = [
    ["kw", "from"],
    ["tx", " app.retrieval import VectorIndex"],
    ["nl", ""],
    ["kw", "def"],
    ["fn", " answer"],
    ["tx", "(question: str) -> Answer:"],
    ["nl", ""],
    ["tx", "    docs = index.search(question, k=4)"],
    ["nl", ""],
    ["tx", "    prompt = build_prompt(question, docs)"],
    ["nl", ""],
    ["kw", "    return"],
    ["tx", " llm.generate(prompt, cite=docs)"],
  ];
  const lines: [string, string][][] = [[]];
  for (const [k, t] of code) {
    if (k === "nl") lines.push([]);
    else lines[lines.length - 1].push([k, t]);
  }
  const colors: Record<string, string> = { kw: "text-[#8ea8ff]", fn: "text-sky", tx: "text-white/80" };

  const board = [
    { col: "In progress", cards: ["Vector index", "Auth API"] },
    { col: "Review", cards: ["Eval report"] },
    { col: "Done", cards: ["Data pipeline", "UI shell"] },
  ];

  return (
    <div className="relative" aria-hidden>
      {/* editor */}
      <div className="overflow-hidden rounded-[var(--radius-lg)] bg-navy-950 shadow-[0_40px_80px_-40px_rgb(16_27_53/0.55)] ring-1 ring-navy-900">
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="size-2.5 rounded-full bg-white/20" />
          <span className="ml-3 rounded-md bg-white/10 px-2.5 py-1 font-mono text-[0.6875rem] text-white/70">capstone / app / answer.py</span>
          <span className="ml-auto hidden font-mono text-[0.6875rem] text-white/40 sm:block">branch: feature/rag</span>
        </div>
        <div className="grid grid-cols-[9rem_1fr] max-sm:grid-cols-1">
          <ul className="border-r border-white/10 p-4 font-mono text-[0.6875rem] leading-6 text-white/45 max-sm:hidden">
            <li className="text-white/70">▾ app</li>
            <li className="pl-3">retrieval.py</li>
            <li className="pl-3 text-sky">answer.py</li>
            <li className="pl-3">api.py</li>
            <li>▸ tests</li>
            <li>▸ web</li>
            <li>README.md</li>
          </ul>
          <pre className="overflow-hidden p-4 font-mono text-[0.75rem] leading-6 sm:p-5">
            {lines.map((l, i) => (
              <div key={i} className="flex">
                <span className="mr-4 w-5 text-right text-white/25 select-none">{i + 1}</span>
                <span>
                  {l.map(([k, t], j) => (
                    <span key={j} className={colors[k]}>
                      {t}
                    </span>
                  ))}
                </span>
              </div>
            ))}
          </pre>
        </div>
        <div className="flex items-center gap-3 border-t border-white/10 bg-black/20 px-4 py-2.5 font-mono text-[0.6875rem]">
          <span className="text-emerald-400">✓ tests passed</span>
          <span className="text-white/30">·</span>
          <span className="text-white/50">pull request ready for review</span>
        </div>
      </div>

      {/* sprint board */}
      <div className="relative z-10 mx-4 -mt-10 rounded-[var(--radius-lg)] border border-line bg-white p-4 shadow-lift sm:absolute sm:right-[-1.5rem] sm:-bottom-12 sm:mx-0 sm:mt-0 sm:w-[21rem]">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[0.6875rem] tracking-wider text-subtle uppercase">Team board · Sprint 3</span>
          <span className="flex -space-x-1.5">
            {["bg-royal", "bg-sky", "bg-navy-800", "bg-electric"].map((c) => (
              <span key={c} className={`size-5 rounded-full ring-2 ring-white ${c}`} />
            ))}
          </span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {board.map((b) => (
            <div key={b.col} className="rounded-[8px] bg-mist p-2">
              <p className="text-[0.625rem] font-semibold text-muted">{b.col}</p>
              <ul className="mt-1.5 space-y-1.5">
                {b.cards.map((c) => (
                  <li key={c} className="rounded-[6px] border border-line bg-white px-2 py-1.5 text-[0.6875rem] leading-tight text-ink">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
