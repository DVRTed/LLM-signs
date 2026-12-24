import { createMwApp } from "vue";

export const APP_ID = "llm-signs";
export const api = new mw.Api();
export const user_name = mw.config.get("wgRelevantUserName");

const CHECK_NAMESPACES = [0, 118];
export const CREATION_LOOKUP_LIMIT = 40;
export const BIG_EDIT_LOOKUP_LIMIT = 200;
export const BIG_EDIT_LIMIT = 10;
const EDIT_MIN_BYTES = 400;

let creations_promise = null;
let creations_range_key = null;
let big_edits_promise = null;
let big_edits_range_key = null;
const rev_text_cache = new Map();

export function get_date_range_bounds(range = {}) {
  const start = range.start || "";
  const end = range.end || "";
  return {
    start,
    end,
    start_iso: start ? `${start}T00:00:00.000Z` : null,
    end_iso: end ? `${end}T23:59:59.999Z` : null,
  };
}

export function format_date_range(range = {}) {
  const bounds = get_date_range_bounds(range);
  if (!bounds.start && !bounds.end) return "";
  if (bounds.start && bounds.end) {
    return `Date range: ${bounds.start} to ${bounds.end} (UTC, inclusive)`;
  }
  if (bounds.start) return `Date range: from ${bounds.start} (UTC)`;
  return `Date range: through ${bounds.end} (UTC, inclusive)`;
}

export function reset_cache() {
  creations_promise = null;
  creations_range_key = null;
  big_edits_promise = null;
  big_edits_range_key = null;
  rev_text_cache.clear();
}

function range_key(range) {
  const validated = get_date_range_bounds(range);
  return `${validated.start || ""}|${validated.end || ""}`;
}

export function get_recent_creations(range) {
  const key = range_key(range);
  const validated = get_date_range_bounds(range);
  if (!creations_promise || creations_range_key !== key) {
    creations_range_key = key;
    creations_promise = api
      .get({
        action: "query",
        list: "usercontribs",
        ucuser: user_name,
        ucshow: "new",
        ucnamespace: CHECK_NAMESPACES.join("|"),
        uclimit: CREATION_LOOKUP_LIMIT,
        ucprop: "title|timestamp|ids|sizediff|tags",
        ...(validated.end_iso ? { ucstart: validated.end_iso } : {}),
        ...(validated.start_iso ? { ucend: validated.start_iso } : {}),
        formatversion: 2,
      })
      .then((res) =>
        res.query.usercontribs.filter(
          (c) => !c.tags.includes("mw-new-redirect"),
        ),
      );
  }
  return creations_promise;
}

export function get_recent_big_edits(range) {
  const key = range_key(range);
  const validated = get_date_range_bounds(range);
  if (!big_edits_promise || big_edits_range_key !== key) {
    big_edits_range_key = key;
    big_edits_promise = api
      .get({
        action: "query",
        list: "usercontribs",
        ucuser: user_name,
        ucshow: "!new",
        ucnamespace: CHECK_NAMESPACES.join("|"),
        uclimit: BIG_EDIT_LOOKUP_LIMIT,
        ucprop: "title|timestamp|ids|sizediff|tags",
        ...(validated.end_iso ? { ucstart: validated.end_iso } : {}),
        ...(validated.start_iso ? { ucend: validated.start_iso } : {}),
        formatversion: 2,
      })
      .then((res) =>
        res.query.usercontribs
          .filter(
            (c) =>
              c.sizediff > EDIT_MIN_BYTES &&
              !c.tags.some((t) =>
                ["mw-undo", "mw-rollback", "mw-manual-revert"].includes(t),
              ),
          )
          .slice(0, BIG_EDIT_LIMIT),
      );
  }
  return big_edits_promise;
}

export async function get_revision_texts(revids) {
  const unique = [...new Set(revids.filter(Boolean))];
  const uncached = unique.filter((id) => !rev_text_cache.has(id));

  if (uncached.length) {
    const chunks = [];
    for (let i = 0; i < uncached.length; i += 50) {
      chunks.push(uncached.slice(i, i + 50));
    }
    const batch_promise = Promise.all(
      chunks.map((chunk) =>
        api.get({
          action: "query",
          prop: "revisions",
          revids: chunk.join("|"),
          rvprop: "ids|content",
          rvslots: "main",
          formatversion: 2,
        }),
      ),
    ).then((results) => {
      const loaded = {};
      for (const res of results) {
        for (const page of res.query.pages || []) {
          for (const rev of page.revisions || []) {
            loaded[rev.revid] = rev.slots.main.content;
          }
        }
      }
      return loaded;
    });

    for (const id of uncached) {
      rev_text_cache.set(
        id,
        batch_promise.then((loaded) => loaded[id] || ""),
      );
    }
  }

  const entries = await Promise.all(
    unique.map(async (id) => [id, await rev_text_cache.get(id)]),
  );
  return Object.fromEntries(entries);
}

export async function get_missing_titles(titles) {
  const unique = [...new Set(titles)];
  if (!unique.length) return new Set();

  const chunks = [];
  for (let i = 0; i < unique.length; i += 50) {
    chunks.push(unique.slice(i, i + 50));
  }

  const results = await Promise.all(
    chunks.map((chunk) =>
      api.get({
        action: "query",
        titles: chunk.join("|"),
        formatversion: 2,
      }),
    ),
  );

  const normalized = new Map();
  const missing_normalized = new Set();
  for (const res of results) {
    for (const n of res.query.normalized || []) {
      normalized.set(n.from, n.to);
    }
    for (const page of res.query.pages || []) {
      if (page.missing && !page.invalid) {
        missing_normalized.add(page.title);
      }
    }
  }

  return new Set(
    unique.filter((t) => missing_normalized.has(normalized.get(t) || t)),
  );
}

export function rev_target(contrib) {
  return `${contrib.parentid ? "Special:Diff/" : "Special:PermaLink/"}${contrib.revid}`;
}

export function rev_url(contrib) {
  return mw.util.getUrl(rev_target(contrib));
}

export function table_to_wikitext(check) {
  const header = `! ${check.columns.map((col) => col.label).join(" !! ")}`;
  const rows = check.rows.map((row) => {
    const cells = check.columns.map((col) => {
      // if there's x_wikitext column
      // use that instead of the x column
      if (row[`${col.id}_wikitext`]) {
        return row[`${col.id}_wikitext`];
      }
      if (col.id === "title") {
        return `[[${row.title}]]`;
      }
      return row[col.id] ?? "";
    });
    return `|-\n| ${cells.join(" || ")}`;
  });

  return ['{| class="wikitable"', header, ...rows, "|}"].join("\n");
}

export function format_date(ts) {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(ts).getTime()) / 1000),
  );
  const units = [
    [31536000, "year"],
    [2592000, "month"],
    [86400, "day"],
    [3600, "hour"],
    [60, "minute"],
    [1, "second"],
  ];
  const [unit_seconds, unit] =
    units.find(([unit_seconds]) => seconds >= unit_seconds) || units.at(-1);
  const value = Math.floor(seconds / unit_seconds);
  const time_ago = `${value} ${unit}${value === 1 ? "" : "s"} ago`;

  return (
    new Date(ts).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }) + ` (UTC) (${time_ago})`
  );
}

export function format_contrib_check_details(noun, count) {
  if (noun === "big edits") {
    return `Checked ${count} edits (up to ${BIG_EDIT_LIMIT} selected from ${BIG_EDIT_LOOKUP_LIMIT} recent edits).`;
  }
  return `Checked ${count} pages (limit: ${CREATION_LOOKUP_LIMIT} recent creations).`;
}

export function format_seconds(seconds) {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
  return `${(seconds / 3600).toFixed(1)}h`;
}

export function create_app(App, mount_target) {
  const mount_point = document.createElement("div");
  mount_point.id = APP_ID;
  mount_target.prepend(mount_point);

  const app = createMwApp(App);
  app.config.idPrefix = APP_ID;
  app.mount(mount_point);
  return app;
}
