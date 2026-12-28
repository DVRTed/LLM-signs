import {
  api,
  format_date,
  format_seconds,
  get_date_range_bounds,
  rev_url,
  user_name,
} from "../shared.js";

const TIMING_LOOKUP_LIMIT = 50;
const EDIT_TIMING_MIN_BYTES = 200;
const MAX_BYTES_PER_MINUTE = 500;

const COLUMNS = [
  { id: "title", label: "First edit" },
  { id: "title2", label: "Next edit" },
  { id: "gap", label: "Gap" },
  { id: "timestamp", label: "Date" },
];

export async function check_edit_timing(range) {
  const bounds = get_date_range_bounds(range);
  const res = await api.get({
    action: "query",
    list: "usercontribs",
    ucuser: user_name,
    uclimit: TIMING_LOOKUP_LIMIT,
    ucprop: "title|timestamp|ids|sizediff",
    ...(bounds.end_iso ? { ucstart: bounds.end_iso } : {}),
    ...(bounds.start_iso ? { ucend: bounds.start_iso } : {}),
    formatversion: 2,
  });

  const timing_edits = res.query.usercontribs.filter(
    (c) => c.sizediff >= EDIT_TIMING_MIN_BYTES,
  );

  const rows = [];
  for (let i = 0; i < timing_edits.length - 1; i++) {
    const later = timing_edits[i];
    const earlier = timing_edits[i + 1];
    const seconds =
      (new Date(later.timestamp) - new Date(earlier.timestamp)) / 1000;

    const bytes_per_minute = later.sizediff / (Math.max(seconds, 1) / 60);
    if (bytes_per_minute >= MAX_BYTES_PER_MINUTE) {
      rows.push({
        title: earlier.title,
        url: rev_url(earlier),
        size: new Intl.NumberFormat("en").format(earlier.sizediff),
        title2: later.title,
        url2: rev_url(later),
        size2: new Intl.NumberFormat("en").format(later.sizediff),
        gap: format_seconds(seconds),
        timestamp: format_date(earlier.timestamp),
      });
    }
  }

  return {
    label: "Big edits in short period of time",
    details: `Checked ${timing_edits.length} edits of at least ${EDIT_TIMING_MIN_BYTES} bytes (limit: ${TIMING_LOOKUP_LIMIT} recent edits).`,
    count: rows.length,
    columns: COLUMNS,
    rows,
  };
}
