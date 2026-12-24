import { api, user_name } from "../shared.js";

const AINB_PAGE = "Wikipedia:AI noticeboard";
const AINB_LIMIT = 10;
const COLUMNS = [
  { id: "title", label: "Page" },
  { id: "snippet", label: "Snippet" },
];

const strip_html = (s) => $("<span>").html(s).text();

function parse_snippet(html) {
  const root = $("<span>").html(html || "")[0];
  return [...root.childNodes].map((node) => ({
    text: node.textContent || "",
    match:
      node.nodeType === 1 &&
      node.classList &&
      node.classList.contains("searchmatch"),
  }));
}

export async function check_ainb_mentions() {
  const res = await api.get({
    action: "query",
    list: "search",
    srsearch: `"${user_name}" prefix:"${AINB_PAGE}"`,
    srnamespace: 4,
    srlimit: AINB_LIMIT,
    srprop: "snippet",
    formatversion: 2,
  });
  const ainb_hits = res.query.search;

  return {
    label: "AI Cleanup noticeboard mentions",
    copyable: false,
    count: ainb_hits.length,
    columns: COLUMNS,
    rows: ainb_hits.map((h) => ({
      title: h.title,
      url: mw.util.getUrl(h.title),
      snippet: strip_html(h.snippet || ""),
      snippet_parts: parse_snippet(h.snippet),
    })),
  };
}
