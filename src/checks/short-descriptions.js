import {
  format_contrib_check_details,
  format_date,
  get_revision_texts,
  rev_url,
} from "../shared.js";

const SHORT_DESC_MAX_CHARS = 50;

const COLUMNS = [
  { id: "title", label: "Page diff/log" },
  { id: "length", label: "Length" },
  { id: "description", label: "Short description" },
  { id: "timestamp", label: "Date" },
];

function extract_short_description(wikitext) {
  const m = wikitext.match(
    /\{\{\s*short[ _]description\s*\|\s*(?:1\s*=\s*)?([^|}]*)/i,
  );
  return m ? m[1].trim() : null;
}

export async function check_short_descriptions(contribs, noun) {
  const revids = contribs.flatMap((c) =>
    c.parentid ? [c.revid, c.parentid] : [c.revid],
  );
  const texts = await get_revision_texts(revids);

  const rows = [];
  for (const contrib of contribs) {
    const new_desc = extract_short_description(texts[contrib.revid] || "");
    const old_desc = contrib.parentid
      ? extract_short_description(texts[contrib.parentid] || "")
      : null;

    if (
      new_desc &&
      new_desc !== old_desc &&
      new_desc.length > SHORT_DESC_MAX_CHARS
    ) {
      rows.push({
        title: contrib.title,
        url: rev_url(contrib),
        length: `${new_desc.length} chars`,
        description: new_desc,
        timestamp: format_date(contrib.timestamp),
      });
    }
  }

  return {
    label: `Short descriptions over ${SHORT_DESC_MAX_CHARS} chars in ${noun}`,
    details: format_contrib_check_details(noun, contribs.length),
    count: rows.length,
    columns: COLUMNS,
    rows,
  };
}
