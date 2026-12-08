import Link from "next/link";
import { AskButton, AskContext } from "@/components/AskPanel";
import { Markdown } from "@/components/Markdown";
import { RunButton } from "@/components/RunButton";
import { Time } from "@/components/Time";
import { db } from "@/lib/db";
import { recentStories, SECTIONS, type Story } from "@/lib/stories";

export const dynamic = "force-dynamic";

export default async function Wire({ searchParams }: { searchParams: Promise<{ b?: string; tab?: string; topic?: string }> }) {
  const { b, tab, topic } = await searchParams;
  const briefs = db.prepare("SELECT id, date, edition, headline, created_at FROM briefs ORDER BY created_at DESC LIMIT 30").all() as {
    id: number;
    date: string;
    edition: string;
    headline: string;
    created_at: string;
  }[];
  const selected = b ? (db.prepare("SELECT * FROM briefs WHERE id = ?").get(Number(b)) as { headline: string; markdown: string; created_at: string; edition: string } | undefined) : undefined;
  const showPile = tab === "pile" || (!selected && !b);
  const stories = recentStories(36);
  const articleCount = stories.reduce((n, s) => n + s.articles.filter((a) => a.fetched_at > cutoff(36)).length, 0);

  return (
    <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
      {selected && !showPile ? (
        <AskContext
          label={`${selected.edition === "morning" ? "Morning brief" : "Evening wrap"}: ${selected.headline}`}
          suggestions={["What's the one thing I should take away from this?", "Explain the jargon in this edition", "What did this edition get wrong or leave out?"]}
        />
      ) : (
        <AskContext label="The pile" suggestions={["What are the 3 stories here that actually matter?", "Which of these stories connect to each other?", "What's the theme running through today's pile?"]} />
      )}
      <aside>
        <div className="flex items-center justify-between mb-3">
          <div className="kicker">Editions</div>
        </div>
        <Link href="/wire?tab=pile" className={`block text-sm py-1.5 ${showPile ? "text-ink font-medium" : "text-muted hover:text-ink"}`}>
          The pile <span className="text-muted font-normal">· {stories.length} stories</span>
        </Link>
        <ul className="mt-2 border-t border-rule">
          {briefs.map((x) => (
            <li key={x.id} className="border-b border-rule">
              <Link href={`/wire?b=${x.id}`} className={`block py-2.5 ${String(x.id) === b ? "text-ink" : "text-ink-2 hover:text-ink"}`}>
                <div className="kicker">
                  {x.date} · {x.edition}
                </div>
                <div className="font-serif leading-snug mt-0.5">{x.headline}</div>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-col gap-2 items-start">
          <RunButton job="wire.refresh" label="Fetch & triage now" />
          <RunButton job="wire.evening" label="Write evening wrap" />
        </div>
      </aside>

      <section>
        {selected && !showPile ? (
          <>
            <div className="kicker mb-3">
              {selected.edition} · <Time utc={selected.created_at} mode="datetime" />
            </div>
            <Markdown className="prose-lg font-serif prose-h1:text-4xl prose-h2:border-t prose-h2:border-rule prose-h2:pt-6">{selected.markdown}</Markdown>
          </>
        ) : (
          <Pile stories={stories} topic={topic} articleCount={articleCount} />
        )}
      </section>
    </div>
  );
}

/** SQLite-style UTC timestamp for "now minus hours", comparable with fetched_at. */
function cutoff(hours: number) {
  return new Date(Date.now() - hours * 3600_000).toISOString().replace("T", " ").slice(0, 19);
}

const TOP = 8;
const KEEP = 5;

function Pile({ stories, topic, articleCount }: { stories: Story[]; topic?: string; articleCount: number }) {
  const sections = SECTIONS.map((name) => ({ name, stories: stories.filter((s) => s.section === name) })).filter((x) => x.stories.length > 0);
  const active = sections.find((x) => x.name === topic);
  const top = active ? [] : stories.filter((s) => (s.score ?? 0) >= TOP).slice(0, 8);
  const shown = new Set(top.map((s) => s.id));

  return (
    <>
      <h1 className="font-serif text-3xl mb-1">The pile</h1>
      <p className="text-sm text-muted mb-5">
        {articleCount} articles from the last 36 hours, folded into {stories.length} stories and ranked for you. Same event, many outlets: you see it once.
      </p>

      <nav className="flex flex-wrap gap-1.5 mb-8" aria-label="Topics">
        <Link href="/wire?tab=pile" className={`chip ${!active ? "chip-on" : ""}`}>
          All <span className="opacity-60">{stories.length}</span>
        </Link>
        {sections.map((x) => (
          <Link key={x.name} href={`/wire?tab=pile&topic=${encodeURIComponent(x.name)}`} className={`chip ${active?.name === x.name ? "chip-on" : ""}`}>
            {x.name} <span className="opacity-60">{x.stories.length}</span>
          </Link>
        ))}
      </nav>

      {top.length > 0 && (
        <section className="mb-10">
          <h2 className="kicker mb-3">Top stories</h2>
          <ol className="grid gap-x-8 md:grid-cols-2 border-t border-rule">
            {top.map((s) => (
              <li key={s.id} className="border-b border-rule py-4">
                <StoryItem story={s} lead />
              </li>
            ))}
          </ol>
        </section>
      )}

      {(active ? [active] : sections).map((x) => {
        const rest = x.stories.filter((s) => !shown.has(s.id));
        const main = active ? rest : rest.filter((s) => (s.score ?? 0) >= KEEP);
        const low = active ? [] : rest.filter((s) => (s.score ?? 0) < KEEP);
        if (main.length === 0 && low.length === 0) return null;
        return (
          <section key={x.name} id={x.name} className="mb-9">
            <div className="flex items-baseline justify-between border-b border-ink pb-1.5 mb-1">
              <h2 className="font-serif text-xl">{x.name}</h2>
              {!active && (
                <Link href={`/wire?tab=pile&topic=${encodeURIComponent(x.name)}`} className="text-xs text-muted hover:text-ink">
                  {x.stories.length} stories →
                </Link>
              )}
            </div>
            {main.length > 0 && (
              <ol className="divide-y divide-rule">
                {main.map((s) => (
                  <li key={s.id} className="py-3">
                    <StoryItem story={s} />
                  </li>
                ))}
              </ol>
            )}
            {low.length > 0 && (
              <details className="group mt-1">
                <summary className="cursor-pointer list-none text-sm text-muted hover:text-ink py-2">
                  <span className="group-open:hidden">+ {low.length} lower-relevance</span>
                  <span className="hidden group-open:inline">− hide lower-relevance</span>
                </summary>
                <ul className="text-sm space-y-1.5 pb-2">
                  {low.map((s) => (
                    <li key={s.id} className="flex gap-3">
                      <span className="font-mono text-muted w-4 shrink-0">{s.score?.toFixed(0) ?? "–"}</span>
                      <a href={s.articles[0].url} target="_blank" rel="noreferrer" className="text-ink-2 hover:text-ink hover:underline">
                        {s.headline}
                      </a>
                      {s.articles.length > 1 && <span className="text-muted shrink-0">· {s.sources.length}</span>}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>
        );
      })}

      {stories.length === 0 && <p className="text-muted mt-6">Nothing fetched yet. Hit “Fetch & triage now”.</p>}
    </>
  );
}

function StoryItem({ story: s, lead }: { story: Story; lead?: boolean }) {
  const hot = (s.score ?? 0) >= TOP;
  const names = s.sources.slice(0, 3).join(", ") + (s.sources.length > 3 ? ` +${s.sources.length - 3}` : "");
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-start">
      <div className="min-w-0">
        <div className="kicker mb-1">
          <span className={hot ? "text-accent" : ""}>{s.score?.toFixed(0) ?? "–"}</span>
          {lead && <> · {s.section}</>}
          {s.articles.length > 1 && <> · {s.articles.length} articles</>}
        </div>
        <a
          href={s.articles[0].url}
          target="_blank"
          rel="noreferrer"
          className={`font-serif leading-snug hover:underline decoration-1 underline-offset-4 ${lead ? "text-xl" : "text-lg"}`}
        >
          {s.headline}
        </a>
        {s.summary && <p className="text-sm text-ink-2 mt-1">{s.summary}</p>}
        {s.articles.length > 1 ? (
          <details className="mt-1.5 text-xs">
            <summary className="cursor-pointer text-muted hover:text-ink">{names}</summary>
            <ul className="mt-1.5 space-y-1 border-l border-rule pl-3">
              {s.articles.map((a) => (
                <li key={a.id}>
                  <a href={a.url} target="_blank" rel="noreferrer" className="text-ink-2 hover:text-ink hover:underline">
                    {a.title}
                  </a>{" "}
                  <span className="text-muted">· {a.source}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : (
          <div className="mt-1.5 text-xs text-muted">{s.sources[0]}</div>
        )}
      </div>
      <AskButton
        focus={{ story: s.id }}
        label={s.headline}
        prompt="Explain this story to me: what actually happened, how the underlying thing works, and why it matters."
      >
        Dig in
      </AskButton>
    </div>
  );
}
