<script>
import {
  CdxAccordion,
  CdxButton,
  CdxCheckbox,
  CdxInfoChip,
  CdxMessage,
  CdxProgressIndicator,
  CdxTable,
  CdxTextInput,
} from "@wikimedia/codex";
import { check_ainb_mentions } from "../checks/ainb-mentions.js";
import { check_creation_timing } from "../checks/creation-timing.js";
import { check_edit_timing } from "../checks/edit-timing.js";
import { check_filter_hits } from "../checks/filter-hits.js";
import { check_maintenance_tags } from "../checks/maintenance-tags.js";
import { check_missing_templates } from "../checks/missing-templates.js";
import { check_paste_tags } from "../checks/paste-check.js";
import { check_redcats } from "../checks/redcats.js";
import { check_short_descriptions } from "../checks/short-descriptions.js";
import { check_sloppy_words } from "../checks/sloppy-words.js";
import { check_talk_signs } from "../checks/talk-signs.js";
import {
  format_date_range,
  get_recent_big_edits,
  get_recent_creations,
  reset_cache,
  table_to_wikitext,
} from "../shared.js";

export default {
  components: {
    CdxAccordion,
    CdxButton,
    CdxCheckbox,
    CdxInfoChip,
    CdxMessage,
    CdxProgressIndicator,
    CdxTable,
    CdxTextInput,
  },

  data() {
    return {
      checks: null,
      copied_label: null,
      date_start: "",
      date_end: "",
      date_range_enabled: false,
    };
  },

  computed: {
    date_range_description() {
      if (!this.date_range_enabled) return "";
      return format_date_range({
        start: this.date_start,
        end: this.date_end,
      });
    },
    loading() {
      return this.checks ? this.checks.some((c) => c.loading) : false;
    },
    all_done() {
      return Boolean(this.checks && !this.loading);
    },
    found_count() {
      return this.found.length;
    },
    running() {
      return this.checks ? this.checks.filter((c) => c.loading) : [];
    },
    found() {
      return this.checks
        ? this.checks.filter((c) => !c.loading && c.count)
        : [];
    },
    not_found() {
      return this.checks
        ? this.checks.filter((c) => !c.loading && !c.count)
        : [];
    },
    summary() {
      return this.found_count
        ? `Potential signs found in ${this.found_count} of ${this.checks.length} checks.`
        : "No signs found.";
    },
  },

  methods: {
    clear_date_range() {
      this.date_start = "";
      this.date_end = "";
    },
    async copy_table(check) {
      await navigator.clipboard.writeText(table_to_wikitext(check));
      this.copied_label = check.label;
      setTimeout(() => {
        if (this.copied_label === check.label) {
          this.copied_label = null;
        }
      }, 2000);
    },
    async run_check() {
      const range = this.date_range_enabled
        ? { start: this.date_start, end: this.date_end }
        : {};
      reset_cache();
      const runners = [
        { label: "LLM filter hits", run: check_filter_hits },
        {
          label: "Edit Check paste and other slop tags",
          run: check_paste_tags,
        },
        { label: "AI Cleanup noticeboard mentions", run: check_ainb_mentions, rangeable: false },
        {
          label: "AI-related discussion on user's talk page",
          run: check_talk_signs,
          rangeable: false,
        },
        {
          label: "REDCATs in creations",
          run: async (selected_range) =>
            check_redcats(await get_recent_creations(selected_range), "creations"),
        },
        {
          label: "Missing templates in creations",
          run: async (selected_range) =>
            check_missing_templates(
              await get_recent_creations(selected_range),
              "creations",
            ),
        },
        {
          label: "Sloppy words in creations",
          run: async (selected_range) =>
            check_sloppy_words(
              await get_recent_creations(selected_range),
              "creations",
            ),
        },
        {
          label: "Short descriptions in creations",
          run: async (selected_range) =>
            check_short_descriptions(
              await get_recent_creations(selected_range),
              "creations",
            ),
        },
        {
          label: "Pre-placed maintenance tags in creations",
          run: async (selected_range) =>
            check_maintenance_tags(
              await get_recent_creations(selected_range),
            ),
        },
        {
          label: "Page creations too close together",
          run: (selected_range) => check_creation_timing(selected_range),
        },
        {
          label: "REDCATs in big edits",
          run: async (selected_range) =>
            check_redcats(await get_recent_big_edits(selected_range), "big edits"),
        },
        {
          label: "Missing templates in big edits",
          run: async (selected_range) =>
            check_missing_templates(
              await get_recent_big_edits(selected_range),
              "big edits",
            ),
        },
        {
          label: "Sloppy words in big edits",
          run: async (selected_range) =>
            check_sloppy_words(
              await get_recent_big_edits(selected_range),
              "big edits",
            ),
        },
        {
          label: "Short descriptions in big edits",
          run: async (selected_range) =>
            check_short_descriptions(
              await get_recent_big_edits(selected_range),
              "big edits",
            ),
        },
        {
          label: "Big edits in short period of time",
          run: (selected_range) => check_edit_timing(selected_range),
        },
      ];
      this.checks = runners.map((r) => ({
        label: r.label,
        loading: true,
        count: 0,
        columns: [],
        rows: [],
      }));

      for (const [idx, runner] of runners.entries()) {
        try {
          const res = await runner.run(range);
          const range_details =
            runner.rangeable === false ? "" : format_date_range(range);
          this.checks[idx] = {
            ...res,
            details: [res.details, range_details].filter(Boolean).join(" "),
            loading: false,
          };
        } catch (e) {
          console.error(e);
          this.checks[idx] = {
            ...this.checks[idx],
            loading: false,
          };
        }
      }
    },
  },
};
</script>

<template>
  <div class="check-llm-signs">
    <div class="cls-toolbar">
      <cdx-button
        action="progressive"
        weight="primary"
        :disabled="loading"
        @click="run_check"
      >
        Check for AI signs
      </cdx-button>
      <cdx-checkbox
        v-model="date_range_enabled"
        :disabled="loading"
        class="cls-date-range-option"
      >
        Limit to date range
      </cdx-checkbox>
    </div>
    <div v-if="date_range_enabled" class="cls-toolbar cls-date-range-controls">
      <label class="cls-date-field">
        <span>From (UTC)</span>
        <cdx-text-input
          v-model="date_start"
          input-type="date"
          :disabled="loading"
        />
      </label>
      <label class="cls-date-field">
        <span>To (UTC)</span>
        <cdx-text-input
          v-model="date_end"
          input-type="date"
          :disabled="loading"
        />
      </label>
      <cdx-button
        size="small"
        :disabled="loading || (!date_start && !date_end)"
        @click="clear_date_range"
      >
        Clear dates
      </cdx-button>
    </div>
    <div v-if="date_range_description" class="cls-date-range">
      {{ date_range_description }}
    </div>

    <template v-if="checks">
      <cdx-message
        v-if="all_done"
        :type="found_count ? 'warning' : 'success'"
        :inline="true"
        class="cls-message"
      >
        {{ summary }}
      </cdx-message>

      <div v-if="found.length" class="cls-group">
        <div class="cls-group-title">Found ({{ found.length }})</div>
        <div class="cls-accordions">
          <cdx-accordion v-for="c in found" :key="c.label" separation="outline">
            <template #title>
              <span class="cls-accordion-title">
                <span>{{ c.label }}</span>
                <cdx-info-chip status="warning">
                  {{ c.count }} matches
                </cdx-info-chip>
              </span>
            </template>

            <div class="cls-results">
              <div
                v-if="c.details || c.copyable !== false"
                class="cls-results-toolbar"
              >
                <div class="cls-note">{{ c.details || "" }}</div>
                <cdx-button
                  v-if="c.copyable !== false"
                  size="small"
                  @click="copy_table(c)"
                >
                  {{ copied_label === c.label ? "Copied!" : "Copy table to clipboard" }}
                </cdx-button>
              </div>
              <cdx-table
                :caption="c.label"
                :hide-caption="true"
                :columns="c.columns"
                :data="c.rows"
                class="cls-table"
              >
                <template #item-title="{ row }">
                  <a :href="row.url">{{ row.title }}</a>
                  <span v-if="row.size" class="cls-byte-size"> (+{{ row.size }} bytes)</span>
                </template>
                <template #item-title2="{ row }">
                  <a :href="row.url2">{{ row.title2 }}</a>
                  <span v-if="row.size2" class="cls-byte-size"> (+{{ row.size2 }} bytes)</span>
                </template>
                <template #item-filter="{ row }">
                  <a v-if="row.filter_url" :href="row.filter_url">
                    {{ row.filter }}
                  </a>
                  <template v-else>{{ row.filter }}</template>
                </template>
                <template #item-line="{ row }">
                  <template v-if="row.line_parts">
                    {{ row.line_parts.before }}<mark>{{ row.line_parts.match }}</mark>{{ row.line_parts.after }}
                  </template>
                  <template v-else>{{ row.line }}</template>
                </template>
                <template #item-snippet="{ row }">
                  <template v-if="row.snippet_parts">
                    <component
                      :is="part.match ? 'mark' : 'span'"
                      v-for="(part, i) in row.snippet_parts"
                      :key="i"
                    >
                      {{ part.text }}
                    </component>
                  </template>
                  <template v-else>{{ row.snippet }}</template>
                </template>
                <template #item-links="{ row }">
                  <div class="cls-links">
                    <span v-for="(link, i) in row.links" :key="link.text">
                      <a class="new" :href="link.url">{{ link.text }}</a><template v-if="i < row.links.length - 1">, </template>
                    </span>
                  </div>
                </template>
                <template #item-words="{ row }">
                  <div class="cls-words">
                    <div
                      v-for="w in row.words"
                      :key="w.word"
                      class="cls-word-item"
                    >
                      <cdx-info-chip>
                        {{ w.word }}<span v-if="w.count > 1"> ×{{ w.count }}</span>
                      </cdx-info-chip>
                      <div class="cls-snippet">
                        {{ w.snippet.before }}<mark>{{ w.snippet.match }}</mark>{{ w.snippet.after }}
                      </div>
                    </div>
                  </div>
                </template>
              </cdx-table>
              <div v-if="c.note" class="cls-note">
                {{ c.note.prefix }}<a :href="c.note.url">{{ c.note.link_text }}</a>
              </div>
            </div>
          </cdx-accordion>
        </div>
      </div>

      <div v-if="not_found.length" class="cls-group">
        <div class="cls-group-title">Not found ({{ not_found.length }})</div>
        <div class="cls-accordions">
          <cdx-accordion
            v-for="c in not_found"
            :key="c.label"
            separation="outline"
          >
            <template #title>
              <span class="cls-accordion-title">
                <span>{{ c.label }}</span>
                <cdx-info-chip status="success">Clear</cdx-info-chip>
              </span>
            </template>

            <div class="cls-empty">No signs found for this check.</div>
            <div v-if="c.details" class="cls-note">{{ c.details }}</div>
            <div v-if="c.note" class="cls-note">
              {{ c.note.prefix }}<a :href="c.note.url">{{ c.note.link_text }}</a>
            </div>
          </cdx-accordion>
        </div>
      </div>

      <div v-if="running.length" class="cls-group">
        <div class="cls-group-title">Running ({{ running.length }})</div>
        <div class="cls-accordions">
          <cdx-accordion
            v-for="c in running"
            :key="c.label"
            separation="outline"
          >
            <template #title>
              <span class="cls-accordion-title">
                <span>{{ c.label }}</span>
                <cdx-progress-indicator class="cls-check-spinner">
                  Checking...
                </cdx-progress-indicator>
              </span>
            </template>

            <div class="cls-empty">Running check...</div>
          </cdx-accordion>
        </div>
      </div>
    </template>
  </div>
</template>
