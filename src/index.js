import { create_app, user_name } from "./shared.js";
import styles from "./stylesheets/llm-signs.css?inline";
import LlmSignsApp from "./apps/llm-signs-app.vue";

if (
  mw.config.get("wgCanonicalSpecialPageName") === "Contributions" &&
  user_name
) {
  mw.util.addCSS(styles);
  const content = document.getElementById("mw-content-text");
  if (content) {
    create_app(LlmSignsApp, content);
  }
}

