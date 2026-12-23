<script>
import {
  CdxAccordion,
  CdxButton,
  CdxInfoChip,
  CdxMessage,
  CdxProgressIndicator,
  CdxTable,
} from "@wikimedia/codex";
import { check_filter_hits } from "../checks/filter-hits.js";
import { check_paste_tags } from "../checks/paste-check.js";

export default {
  components: {
    CdxAccordion,
    CdxButton,
    CdxInfoChip,
    CdxMessage,
    CdxProgressIndicator,
    CdxTable,
  },

  data() {
    return {
      checks: null,
    };
  },

  computed: {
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
    async run_check() {
      const runners = [
        { label: "LLM filter hits", run: check_filter_hits },
        {
          label: "Edit Check paste and other slop tags",
          run: check_paste_tags,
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
          const res = await runner.run();
          this.checks[idx] = { ...res, loading: false };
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
              <cdx-table
                :caption="c.label"
                :hide-caption="true"
                :columns="c.columns"
                :data="c.rows"
              >
                <template #item-title="{ row }">
                  <a :href="row.url">{{ row.title }}</a>
                </template>
                <template #item-filter="{ row }">
                  <a v-if="row.filter_url" :href="row.filter_url">
                    {{ row.filter }}
                  </a>
                  <template v-else>{{ row.filter }}</template>
                </template>
              </cdx-table>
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
          </cdx-accordion>
        </div>
      </div>
    </template>
  </div>
</template>
