import {
  format_contrib_check_details,
  format_date,
  get_revision_texts,
  rev_url,
} from "../shared.js";

const MAINTENANCE_TEMPLATES = [
  "unreferenced",
  "one source",
  "orphan",
  "underlinked",
  "deadend",
  "dead end",
  "cleanup",
  "notability",
  "notable",
  "multiple issues",
  "uncategori[sz]ed",
  "improve categories",
  "more citations needed( section|)",
  "refimprove",
  "primary sources",
  "no footnotes",
  "more footnotes needed",
  "citation style",
  "bare urls",
  "copy ?edit",
  "tone",
  "peacock",
  "advert",
  "coi",
  "essay-like",
  "original research",
  "lead too short",
  "lead too long",
  "expand section",
  "context",
  "technical",
  "unreliable sources",
];

const MAINTENANCE_REGEX = new RegExp(
  `\\{\\{\\s*(${MAINTENANCE_TEMPLATES.join("|")})\\s*(?=\\||\\}\\})`,
  "gi",
);

const COLUMNS = [
  { id: "title", label: "Page diff/log" },
  { id: "tags", label: "Tags" },
  { id: "timestamp", label: "Date" },
];

function extract_maintenance_tags(wikitext) {
  const found = new Set();
  for (const m of wikitext.matchAll(MAINTENANCE_REGEX)) {
    found.add(m[1].toLowerCase());
  }
  return [...found];
}

export async function check_maintenance_tags(contribs) {
  const texts = await get_revision_texts(contribs.map((c) => c.revid));

  const rows = [];
  let total = 0;
  for (const contrib of contribs) {
    const tags = extract_maintenance_tags(texts[contrib.revid] || "");
    if (!tags.length) continue;
    total += tags.length;
    rows.push({
      title: contrib.title,
      url: rev_url(contrib),
      tags: tags.join(", "),
      timestamp: format_date(contrib.timestamp),
    });
  }

  return {
    label: "Pre-placed maintenance tags in creations",
    details: format_contrib_check_details("creations", contribs.length),
    count: total,
    columns: COLUMNS,
    rows,
  };
}
