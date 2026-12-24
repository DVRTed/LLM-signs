import {
  api,
  format_contrib_check_details,
  format_date,
  get_revision_texts,
  rev_url,
} from "../shared.js";

const SLOPPY_WORDS_PAGE = "User:DVRTed/llm-signs/sloppy-words";
const SLOPPY_WORDS_AUTHOR = "DVRTed";
const SNIPPET_CONTEXT = 45;

const COLUMNS = [
  { id: "title", label: "Page diff/log" },
  { id: "words", label: "Matches" },
  { id: "timestamp", label: "Date" },
];

let regex_promise = null;

function parse_words(wikitext) {
  const m = wikitext?.match(
    /<syntaxhighlight[^>]*>([\s\S]*?)<\/syntaxhighlight>/i,
  );
  if (!m) return [];
  return [
    ...new Set(
      m[1]
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
    ),
  ];
}

function get_slop_regex() {
  if (!regex_promise) {
    regex_promise = api
      .get({
        action: "query",
        prop: "revisions",
        titles: SLOPPY_WORDS_PAGE,
        rvprop: "content",
        rvslots: "main",
        rvuser: SLOPPY_WORDS_AUTHOR,
        rvlimit: 1,
        formatversion: 2,
      })
      .then((res) => {
        const content =
          res.query.pages?.[0]?.revisions?.[0]?.slots?.main?.content;
        const words = parse_words(content);
        return new RegExp(`\\b(${words.join("|")})\\b`, "gi");
      });
  }
  return regex_promise;
}

function find_watched_words(new_text, old_text, slop_regex) {
  const by_word = {};
  const clean = (t) => t.replace(/\s+/g, " ");

  for (const m of new_text.matchAll(slop_regex)) {
    const start = Math.max(0, m.index - SNIPPET_CONTEXT);
    const end = Math.min(
      new_text.length,
      m.index + m[0].length + SNIPPET_CONTEXT,
    );
    if (old_text && old_text.includes(new_text.slice(start, end))) continue;

    const word = m[1].toLowerCase();
    by_word[word] ??= {
      word,
      count: 0,
      snippet: {
        before:
          (start > 0 ? "..." : "") + clean(new_text.slice(start, m.index)),
        match: m[0],
        after:
          clean(new_text.slice(m.index + m[0].length, end)) +
          (end < new_text.length ? "..." : ""),
      },
    };
    by_word[word].count++;
  }

  return Object.values(by_word).sort((a, b) => b.count - a.count);
}

export async function check_sloppy_words(contribs, noun) {
  const revids = contribs.flatMap((c) =>
    c.parentid ? [c.revid, c.parentid] : [c.revid],
  );
  const [texts, slop_regex] = await Promise.all([
    get_revision_texts(revids),
    get_slop_regex(),
  ]);

  const rows = [];
  let total = 0;
  for (const contrib of contribs) {
    const hits = find_watched_words(
      texts[contrib.revid] || "",
      contrib.parentid ? texts[contrib.parentid] || "" : "",
      slop_regex,
    );
    if (!hits.length) continue;

    total += hits.reduce((sum, w) => sum + w.count, 0);
    rows.push({
      title: contrib.title,
      url: rev_url(contrib),
      words: hits,
      timestamp: format_date(contrib.timestamp),
    });
  }

  return {
    label: `Sloppy words in ${noun}`,
    details: format_contrib_check_details(noun, contribs.length),
    copyable: false,
    note: {
      prefix: "You can help improve the matches here: ",
      link_text: SLOPPY_WORDS_PAGE,
      url: mw.util.getUrl(SLOPPY_WORDS_PAGE),
    },
    count: total,
    columns: COLUMNS,
    rows,
  };
}
