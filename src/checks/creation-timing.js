import {
  format_contrib_check_details,
  format_date,
  format_seconds,
  get_recent_creations,
  rev_url,
} from "../shared.js";

const CREATIONS_TOO_CLOSE_SECONDS = 10 * 60;

const COLUMNS = [
  { id: "title", label: "First page" },
  { id: "title2", label: "Next page" },
  { id: "gap", label: "Gap" },
  { id: "timestamp", label: "Date" },
];

function format_bytes(bytes) {
  return new Intl.NumberFormat("en").format(bytes);
}

export async function check_creation_timing(range) {
  const creations = await get_recent_creations(range);

  const rows = [];
  for (let i = 0; i < creations.length - 1; i++) {
    const later = creations[i];
    const earlier = creations[i + 1];
    const seconds =
      (new Date(later.timestamp) - new Date(earlier.timestamp)) / 1000;
    if (seconds < CREATIONS_TOO_CLOSE_SECONDS) {
      rows.push({
        title: earlier.title,
        url: rev_url(earlier),
        size: format_bytes(earlier.sizediff),
        title2: later.title,
        url2: rev_url(later),
        size2: format_bytes(later.sizediff),
        gap: format_seconds(seconds),
        timestamp: format_date(earlier.timestamp),
      });
    }
  }

  return {
    label: "Page creations too close together",
    count: rows.length,
    details: format_contrib_check_details("creations", creations.length),
    columns: COLUMNS,
    rows,
  };
}
