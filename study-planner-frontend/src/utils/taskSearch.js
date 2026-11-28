// Pure helpers for keyword search: which tasks match, and which parts of a text to highlight.
// Filtering and highlighting share one matcher, so anything highlighted really is a match.

// The fields a search looks in. Tags are joined into one string so a word can match any tag.
const SEARCH_FIELDS = [
  ["title", (task) => task.title],
  ["module", (task) => task.module],
  ["description", (task) => task.description],
  ["tags", (task) => (task.tags ?? []).join(", ")],
  ["notes", (task) => task.notes],
];

// Fields the task card does not show; a match there is explained with a snippet.
const HIDDEN_FIELDS = new Set(["description", "tags", "notes"]);

export const SNIPPET_LABELS = { description: "Description", tags: "Tags", notes: "Notes" };

// Characters with a meaning in a regular expression are escaped, so "c++" or "(a)" are
// searched for literally and can never make an invalid or slow pattern.
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "i" ignores case and "u" makes that work for non-English letters too.
const matcher = (token, flags = "iu") => new RegExp(escapeRegExp(token), flags);

// "  Lab   REPORT " -> ["Lab", "REPORT"]. Every word has to match (case is ignored later).
export const searchTokens = (query = "") => query.trim().split(/\s+/).filter(Boolean);

const fieldText = (task, read) => {
  const value = read(task);
  return typeof value === "string" ? value : "";
};

// True when every word appears in at least one field. The words may match different
// fields: "report chemistry" matches a "Lab report" in the "Chemistry" module.
export const matchesSearch = (task, tokens) => {
  if (tokens.length === 0) return true;
  const texts = SEARCH_FIELDS.map(([, read]) => fieldText(task, read));
  return tokens.every((token) => {
    const pattern = matcher(token);
    return texts.some((text) => pattern.test(text));
  });
};

// Every [start, end) range where a word occurs, merged where they overlap or touch, so
// "ess essay" highlights all of "essay" once.
const matchRanges = (text, tokens) => {
  const ranges = [];
  for (const token of tokens) {
    const pattern = matcher(token, "giu");
    for (const match of text.matchAll(pattern)) {
      ranges.push([match.index, match.index + match[0].length]);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);

  const merged = [];
  for (const [start, end] of ranges) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
};

// Splits text into [{ text, match }] pieces for <Highlight>, which wraps the matching ones
// in <mark>. Plain data, not HTML: React escapes every piece when it renders it.
export const highlightSegments = (text = "", tokens = []) => {
  if (!text) return [];
  const segments = [];
  let position = 0;
  for (const [start, end] of matchRanges(text, tokens)) {
    if (start > position) segments.push({ text: text.slice(position, start), match: false });
    segments.push({ text: text.slice(start, end), match: true });
    position = end;
  }
  if (position < text.length) segments.push({ text: text.slice(position), match: false });
  return segments;
};

const SNIPPET_RADIUS = 40;

// Up to SNIPPET_RADIUS characters either side of the first match, with "…" where cut.
const snippetAround = (text, token) => {
  const index = text.search(matcher(token));
  const start = Math.max(0, index - SNIPPET_RADIUS);
  const end = Math.min(text.length, index + token.length + SNIPPET_RADIUS);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
};

// Why a task matched when the reason is not visible on its card: the first word that is
// not in the title or module, and the first hidden field it is in. Null when every word
// can already be seen highlighted on the card.
export const matchSnippet = (task, tokens) => {
  const visible = SEARCH_FIELDS.filter(([field]) => !HIDDEN_FIELDS.has(field)).map(([, read]) =>
    fieldText(task, read)
  );
  for (const token of tokens) {
    const pattern = matcher(token);
    if (visible.some((text) => pattern.test(text))) continue;
    for (const [field, read] of SEARCH_FIELDS) {
      if (!HIDDEN_FIELDS.has(field)) continue;
      const text = fieldText(task, read);
      if (pattern.test(text)) return { field, label: SNIPPET_LABELS[field], text: snippetAround(text, token) };
    }
  }
  return null;
};
