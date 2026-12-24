import {
  format_contrib_check_details,
  format_date,
  get_missing_titles,
  get_revision_texts,
  rev_url,
} from "../shared.js";

const COLUMNS = [
  { id: "title", label: "Page diff/log" },
  { id: "links", label: "Missing templates" },
  { id: "timestamp", label: "Date" },
];

function extract_templates(wikitext) {
  const found = new Set();
  for (const m of wikitext.matchAll(
    /\{\{\s*([^:{}|#<>[\]]+?)\s*(?=\||\}\})/g,
  )) {
    const name = m[1].trim();
    if (!name || /^[A-Z0-9_]+$/.test(name)) continue;
    found.add(`Template:${name}`);
  }
  return found;
}

export async function check_missing_templates(contribs, noun) {
  const revids = contribs.flatMap((c) =>
    c.parentid ? [c.revid, c.parentid] : [c.revid],
  );
  const texts = await get_revision_texts(revids);

  const added_by_contrib = contribs.map((c) => {
    const new_tpls = extract_templates(texts[c.revid] || "");
    const old_tpls = c.parentid
      ? extract_templates(texts[c.parentid] || "")
      : new Set();
    return {
      contrib: c,
      added: [...new_tpls].filter((t) => !old_tpls.has(t)),
    };
  });

  const missing = await get_missing_titles(
    added_by_contrib.flatMap((item) => item.added),
  );

  const rows = [];
  let total = 0;
  for (const { contrib, added } of added_by_contrib) {
    const missing_tpls = added.filter((t) => missing.has(t));
    if (!missing_tpls.length) continue;
    total += missing_tpls.length;
    rows.push({
      title: contrib.title,
      url: rev_url(contrib),
      links: missing_tpls.map((t) => ({
        text: t,
        url: mw.util.getUrl(t, { action: "edit", redlink: 1 }),
      })),
      links_wikitext: missing_tpls.map((t) => `[[${t}]]`).join(", "),
      timestamp: format_date(contrib.timestamp),
    });
  }

  return {
    label: `Missing templates in ${noun}`,
    details: format_contrib_check_details(noun, contribs.length),
    count: total,
    columns: COLUMNS,
    rows,
  };
}
