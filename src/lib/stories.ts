import { db } from "./db";

/** Fixed sections for the pile, in display order. The clustering agent must pick one of these. */
export const SECTIONS = [
  "AI",
  "Chips & hardware",
  "Dev & infrastructure",
  "Security",
  "Big tech & startups",
  "Markets & deals",
  "Policy & law",
  "India",
  "Science & space",
  "World",
] as const;
export type Section = (typeof SECTIONS)[number];

export type StoryArticle = { id: number; url: string; title: string; source: string; score: number | null; one_line: string | null; fetched_at: string };

export type Story = {
  id: number;
  headline: string;
  summary: string | null;
  section: Section;
  /** Best score among its articles. */
  score: number | null;
  articles: StoryArticle[];
  /** Distinct outlets covering it. */
  sources: string[];
  latest: string;
};

/**
 * Stories with at least one article fetched in the window, best first. Articles the clustering
 * agent hasn't reached yet appear as single-article stories in "World" so nothing goes missing.
 */
export function recentStories(hours = 36): Story[] {
  const rows = db
    .prepare(
      `SELECT a.id, a.url, a.title, a.source, a.score, a.one_line, a.fetched_at, a.story_id,
              s.headline, s.summary, s.section
       FROM articles a LEFT JOIN stories s ON s.id = a.story_id
       WHERE a.story_id IN (SELECT story_id FROM articles WHERE fetched_at > datetime('now', ?) AND story_id IS NOT NULL)
          OR (a.story_id IS NULL AND a.fetched_at > datetime('now', ?))
       ORDER BY (a.score IS NULL), a.score DESC, a.fetched_at DESC`,
    )
    .all(`-${hours} hours`, `-${hours} hours`) as (StoryArticle & { story_id: number | null; headline: string | null; summary: string | null; section: string | null })[];

  const byKey = new Map<string, Story>();
  for (const r of rows) {
    const key = r.story_id ? `s${r.story_id}` : `a${r.id}`;
    let s = byKey.get(key);
    if (!s) {
      s = {
        id: r.story_id ?? -r.id,
        headline: r.headline ?? r.title,
        summary: r.story_id ? r.summary : r.one_line,
        section: (SECTIONS as readonly string[]).includes(r.section ?? "") ? (r.section as Section) : "World",
        score: r.score,
        articles: [],
        sources: [],
        latest: r.fetched_at,
      };
      byKey.set(key, s);
    }
    s.articles.push({ id: r.id, url: r.url, title: r.title, source: r.source, score: r.score, one_line: r.one_line, fetched_at: r.fetched_at });
    if (!s.sources.includes(r.source)) s.sources.push(r.source);
    if (r.score != null && (s.score == null || r.score > s.score)) s.score = r.score;
    if (r.fetched_at > s.latest) s.latest = r.fetched_at;
  }
  return [...byKey.values()].sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.sources.length - a.sources.length || b.latest.localeCompare(a.latest));
}

export function getStory(id: number): Story | undefined {
  if (id < 0) {
    // An article not yet clustered (see recentStories).
    return recentStories(24 * 7).find((s) => s.id === id);
  }
  const s = db.prepare("SELECT id, headline, summary, section FROM stories WHERE id = ?").get(id) as Pick<Story, "id" | "headline" | "summary" | "section"> | undefined;
  if (!s) return undefined;
  const articles = db.prepare("SELECT id, url, title, source, score, one_line, fetched_at FROM articles WHERE story_id = ? ORDER BY (score IS NULL), score DESC").all(id) as StoryArticle[];
  return {
    ...s,
    articles,
    score: articles.reduce<number | null>((m, a) => (a.score != null && (m == null || a.score > m) ? a.score : m), null),
    sources: [...new Set(articles.map((a) => a.source))],
    latest: articles.reduce((m, a) => (a.fetched_at > m ? a.fetched_at : m), ""),
  };
}
