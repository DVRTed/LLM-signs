import { api, format_date, rev_url, user_name } from "../shared.js";

const COLUMNS = [
  { id: "title", label: "Page" },
  { id: "tags", label: "Tags" },
  { id: "timestamp", label: "Date" },
];

const PASTE_CHECK_TAGS = [
  "editcheck-paste-shown",
  "editcheck-llm-paste",
  "editcheck-llm-paste-shown",
  "possible AI-generated citations",
];
const PASTE_CHECK_LIMIT = 50;

export async function check_paste_tags() {
  const results = await Promise.all(
    PASTE_CHECK_TAGS.map((tag) =>
      api.get({
        action: "query",
        list: "usercontribs",
        ucuser: user_name,
        uctag: tag,
        uclimit: PASTE_CHECK_LIMIT,
        ucprop: "title|timestamp|ids|sizediff|tags",
        formatversion: 2,
      }),
    ),
  );

  const by_revid = new Map();
  for (const res of results) {
    for (const c of res.query.usercontribs) {
      by_revid.set(c.revid, c);
    }
  }
  const paste_hits = [...by_revid.values()].sort(
    (a, b) => new Date(b.timestamp) - new Date(a.timestamp),
  );

  const rows = paste_hits.map((c) => {
    const tags = c.tags.filter((t) => PASTE_CHECK_TAGS.includes(t)).join(", ");

    return {
      title: c.title,
      url: rev_url(c),
      timestamp: format_date(c.timestamp),
      tags,
    };
  });

  return {
    label: "Edit Check paste and other slop tags",
    count: paste_hits.length,
    columns: COLUMNS,
    rows,
  };
}
