import { api, format_date, user_name } from "../shared.js";

const FILTER_IDS = [893, 1030, 1325, 1346, 1369];
const COLUMNS = [
  { id: "title", label: "Page" },
  { id: "filter", label: "Filter" },
  { id: "timestamp", label: "Date" },
];

export async function check_filter_hits() {
  const res = await api.get({
    action: "query",
    list: "abuselog",
    afluser: user_name,
    aflfilter: FILTER_IDS.join("|"),
    aflprop: "ids|filter|title|action|result|timestamp",
    afllimit: 50,
    formatversion: 2,
  });
  const filter_hits = res.query.abuselog;

  const rows = filter_hits.map((hit) => ({
    title: hit.title,
    url: mw.util.getUrl(hit.title),
    timestamp: format_date(hit.timestamp),
    filter: `${hit.filter_id}${hit.filter ? ` (${hit.filter})` : ""}`,
    filter_url: mw.util.getUrl(`Special:AbuseLog/${hit.id}`),
  }));

  return {
    label: "LLM filter hits",
    count: filter_hits.length,
    columns: COLUMNS,
    rows,
  };
}
