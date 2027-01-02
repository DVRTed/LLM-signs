import { api, user_name } from "../shared.js";

const TALK_SIGN_REGEX =
  /uw-ai[\w-]*|uw-llm[\w-]*|\bG15\b|\bLLM\b|large language model|AI[- ]generated|ChatGPT/i;

const COLUMNS = [
  { id: "title", label: "Page" },
  { id: "line", label: "Context" },
];

const USER_TALK_NS = 3;
const BATCH_SIZE = 50;
const MAX_LEN = 140;

async function query_all(params, on_result) {
  let cont = {};
  do {
    const res = await api.get({
      action: "query",
      formatversion: 2,
      ...params,
      ...cont,
    });
    if (res.query) on_result(res.query);
    cont = res.continue;
  } while (cont);
}

async function get_talk_titles() {
  const titles = [`User talk:${user_name}`];
  await query_all(
    {
      list: "allpages",
      apnamespace: USER_TALK_NS,
      apprefix: `${user_name}/`,
      aplimit: "max",
    },
    (query) => titles.push(...query.allpages.map((p) => p.title)),
  );
  return titles;
}

async function get_pages(titles) {
  const pages = [];
  for (let i = 0; i < titles.length; i += BATCH_SIZE) {
    await query_all(
      {
        prop: "revisions",
        titles: titles.slice(i, i + BATCH_SIZE).join("|"),
        rvprop: "content",
        rvslots: "main",
      },
      (query) => {
        for (const page of query.pages) {
          const content = page.revisions?.[0]?.slots?.main?.content;
          if (content !== undefined) pages.push({ title: page.title, content });
        }
      },
    );
  }
  return pages;
}

function find_rows({ title, content }) {
  const url = mw.util.getUrl(title);
  const rows = [];

  for (const raw_line of content.split("\n")) {
    const clean = raw_line.replace(/\s+/g, " ").trim();
    const m = clean.match(TALK_SIGN_REGEX);
    if (!m) continue;

    const match = m[0];
    const start = m.index;
    const end = start + match.length;
    let slice_start = 0;
    let slice_end = clean.length;
    if (clean.length > MAX_LEN) {
      slice_start = Math.max(0, Math.min(start - 50, clean.length - MAX_LEN));
      slice_end = Math.min(clean.length, slice_start + MAX_LEN);
    }

    const before =
      (slice_start > 0 ? "..." : "") + clean.slice(slice_start, start);
    const after =
      clean.slice(end, slice_end) + (slice_end < clean.length ? "..." : "");

    rows.push({
      title,
      url,
      line: `${before}${match}${after}`,
      line_parts: { before, match, after },
    });
  }

  return rows;
}

export async function check_talk_signs() {
  const titles = await get_talk_titles();
  const pages = await get_pages(titles);

  pages.sort((a, b) =>
    a.title.localeCompare(b.title, undefined, { numeric: true }),
  );
  const rows = pages.flatMap(find_rows);

  return {
    label: "AI-related discussion on user's talk page",
    copyable: false,
    count: rows.length,
    columns: COLUMNS,
    rows,
  };
}
