import { api, user_name } from "../shared.js";

const TALK_SIGN_REGEX =
  /uw-ai[\w-]*|uw-llm[\w-]*|\bG15\b|\bLLM\b|large language model|AI[- ]generated|ChatGPT/i;

const COLUMNS = [
  { id: "title", label: "Match" },
  { id: "line", label: "Context" },
];

export async function check_talk_signs() {
  const talk_title = `User talk:${user_name}`;
  const res = await api.get({
    action: "query",
    prop: "revisions",
    titles: talk_title,
    rvprop: "content",
    rvslots: "main",
    formatversion: 2,
  });

  const page = res.query.pages && res.query.pages[0];
  const wikitext =
    !page || page.missing || !page.revisions
      ? ""
      : page.revisions[0].slots.main.content;

  const talk_url = mw.util.getUrl(talk_title);
  const rows = [];
  for (const raw_line of wikitext.split("\n")) {
    const clean = raw_line.replace(/\s+/g, " ").trim();
    const m = clean.match(TALK_SIGN_REGEX);
    if (!m) continue;

    const match = m[0];
    const start = m.index;
    const end = start + match.length;
    const max_len = 140;
    let slice_start = 0;
    let slice_end = clean.length;
    if (clean.length > max_len) {
      slice_start = Math.max(0, Math.min(start - 50, clean.length - max_len));
      slice_end = Math.min(clean.length, slice_start + max_len);
    }

    const before =
      (slice_start > 0 ? "..." : "") + clean.slice(slice_start, start);
    const after =
      clean.slice(end, slice_end) + (slice_end < clean.length ? "..." : "");

    rows.push({
      title: match,
      url: talk_url,
      line: `${before}${match}${after}`,
      line_parts: { before, match, after },
    });
  }

  return {
    label: "AI-related discussion on user's talk page",
    copyable: false,
    count: rows.length,
    columns: COLUMNS,
    rows,
  };
}
