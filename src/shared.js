import { createMwApp } from "vue";

export const APP_ID = "llm-signs";
export const api = new mw.Api();
export const user_name = mw.config.get("wgRelevantUserName");

export function rev_url(contrib) {
  return mw.util.getUrl(
    `${contrib.parentid ? "Special:Diff/" : "Special:PermaLink/"}${contrib.revid}`,
  );
}

export function format_date(ts) {
  return (
    new Date(ts).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    }) + " (UTC)"
  );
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

