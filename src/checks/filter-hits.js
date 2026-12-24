import {
  api,
  format_date,
  get_date_range_bounds,
  user_name,
} from "../shared.js";

const FILTER_IDS = [893, 1325, 1346, 1369, 1057, 1045];
const COLUMNS = [
  { id: "title", label: "Page diff/log" },
  { id: "filter", label: "Filter" },
  { id: "timestamp", label: "Date" },
];

export async function check_filter_hits(range) {
  const bounds = get_date_range_bounds(range);

  const res = await api.get({
    action: "query",
    list: "abuselog",
    afluser: user_name,
    aflfilter: FILTER_IDS.join("|"),
    aflprop: "ids|filter|title|action|result|timestamp",
    afllimit: 50,
    ...(bounds.end_iso ? { aflstart: bounds.end_iso } : {}),
    ...(bounds.start_iso ? { aflend: bounds.start_iso } : {}),
  });
  const filter_hits = res.query.abuselog;

  const rows = filter_hits.map((hit) => {
    const filter = `${hit.filter_id}${hit.filter ? ` (${hit.filter})` : ""}`;
    return {
      title: hit.title,
      title_wikitext: `[[Special:AbuseLog/${hit.id}|${hit.title}]]`,
      url: mw.util.getUrl(`Special:AbuseLog/${hit.id}`),
      timestamp: format_date(hit.timestamp),
      filter,
      filter_url: mw.util.getUrl(`Special:AbuseFilter/${hit.filter_id}`),
      filter_wikitext: `[[Special:AbuseFilter/${hit.filter_id}|${filter}]]`,
    };
  });

  return {
    label: "LLM filter hits",
    count: filter_hits.length,
    columns: COLUMNS,
    rows,
  };
}
