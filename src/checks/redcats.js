import {
  format_contrib_check_details,
  format_date,
  get_missing_titles,
  get_revision_texts,
  rev_url,
} from "../shared.js";

const COLUMNS = [
  { id: "title", label: "Page diff/log" },
  { id: "links", label: "Missing categories" },
  { id: "timestamp", label: "Date" },
];

function extract_categories(wikitext) {
  const found = new Set();
  for (const m of wikitext.matchAll(/\[\[\s*Category\s*:\s*([^\]|]+)/gi)) {
    found.add(`Category:${m[1].trim()}`);
  }
  return found;
}

export async function check_redcats(contribs, noun) {
  const revids = contribs.flatMap((c) =>
    c.parentid ? [c.revid, c.parentid] : [c.revid],
  );
  const texts = await get_revision_texts(revids);

  const added_by_contrib = contribs.map((c) => {
    const new_cats = extract_categories(texts[c.revid] || "");
    const old_cats = c.parentid
      ? extract_categories(texts[c.parentid] || "")
      : new Set();
    return {
      contrib: c,
      added: [...new_cats].filter((t) => !old_cats.has(t)),
    };
  });

  const missing = await get_missing_titles(
    added_by_contrib.flatMap((item) => item.added),
  );

  const rows = [];
  let total = 0;
  for (const { contrib, added } of added_by_contrib) {
    const missing_cats = added.filter((t) => missing.has(t));
    if (!missing_cats.length) continue;
    total += missing_cats.length;
    rows.push({
      title: contrib.title,
      url: rev_url(contrib),
      links: missing_cats.map((t) => ({
        text: t,
        url: mw.util.getUrl(t, { action: "edit", redlink: 1 }),
      })),
      links_wikitext: missing_cats.map((t) => `[[:${t}]]`).join(", "),
      timestamp: format_date(contrib.timestamp),
    });
  }

  return {
    label: `REDCATs in ${noun}`,
    details: format_contrib_check_details(noun, contribs.length),
    count: total,
    columns: COLUMNS,
    rows,
  };
}
