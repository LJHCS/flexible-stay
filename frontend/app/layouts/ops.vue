<script setup lang="ts">
import OpsHeader from "~/components/ops/OpsHeader.vue";
import OpsSidebar from "~/components/ops/OpsSidebar.vue";
</script>

<template>
  <div class="ops-shell">
    <OpsSidebar />
    <div class="ops-workspace">
      <OpsHeader />
      <main class="ops-content"><slot /></main>
    </div>
  </div>
</template>

<style scoped>
.ops-shell {
  min-height: 100vh;
  background: #f3f6f5;
  color: #1c2b27;
  font-family: Inter, Pretendard, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.ops-workspace { min-width: 0; margin-left: 240px; }
.ops-content { padding: 30px 32px 52px; }
:global(.ops-page) { display: grid; gap: 24px; max-width: 1320px; margin: 0 auto; }
:global(.ops-page-heading) { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
:global(.ops-page-heading h1) { margin: 0 0 5px; color: #182822; font-size: clamp(23px, 3vw, 30px); letter-spacing: -.035em; }
:global(.ops-page-heading p) { margin: 0; color: #71817b; font-size: 13px; }
:global(.ops-grid) { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
:global(.ops-card) { border: 1px solid #dfe7e4; border-radius: 13px; background: #fff; box-shadow: 0 1px 2px rgba(18, 45, 37, .03); }
:global(.ops-metric) { display: grid; gap: 8px; padding: 19px; }
:global(.ops-metric span) { color: #71817b; font-size: 12px; }
:global(.ops-metric strong) { font-size: 26px; letter-spacing: -.03em; }
:global(.ops-metric small) { color: #4e665f; font-size: 11px; }
:global(.ops-panel) { padding: 22px; }
:global(.ops-panel h2) { margin: 0 0 16px; font-size: 17px; }
:global(.ops-toolbar) { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 14px; }
:global(.ops-input), :global(.ops-select), :global(.ops-textarea) { box-sizing: border-box; border: 1px solid #cfdad6; border-radius: 8px; background: #fff; color: #263732; font: inherit; }
:global(.ops-input), :global(.ops-select) { min-height: 40px; padding: 0 12px; }
:global(.ops-input) { min-width: min(100%, 280px); }
:global(.ops-textarea) { width: 100%; min-height: 96px; padding: 12px; resize: vertical; }
:global(.ops-table-wrap) { overflow-x: auto; }
:global(.ops-table) { width: 100%; border-collapse: collapse; font-size: 13px; }
:global(.ops-table th) { padding: 12px 16px; border-bottom: 1px solid #dfe7e4; background: #f8faf9; color: #75857f; font-size: 11px; text-align: left; white-space: nowrap; }
:global(.ops-table td) { padding: 14px 16px; border-bottom: 1px solid #edf1f0; color: #344740; }
:global(.ops-table tr:last-child td) { border-bottom: 0; }
:global(.ops-table a) { color: #176b5b; font-weight: 750; text-decoration: none; }
:global(.ops-badge) { display: inline-flex; align-items: center; padding: 4px 8px; border-radius: 999px; background: #eef3f1; color: #526760; font-size: 10px; font-weight: 750; white-space: nowrap; }
:global(.ops-badge[data-tone="success"]) { background: #e7f5ef; color: #13705b; }
:global(.ops-badge[data-tone="warning"]) { background: #fff3da; color: #96610a; }
:global(.ops-badge[data-tone="danger"]) { background: #fdebea; color: #ad332c; }
:global(.ops-button) { display: inline-flex; min-height: 40px; align-items: center; justify-content: center; padding: 0 14px; border: 1px solid #176b5b; border-radius: 8px; background: #176b5b; color: #fff; font: inherit; font-size: 12px; font-weight: 750; text-decoration: none; cursor: pointer; }
:global(.ops-button.secondary) { border-color: #ccd8d4; background: #fff; color: #395149; }
:global(.ops-button.danger) { border-color: #b83b35; background: #b83b35; }
:global(.ops-detail-grid) { display: grid; grid-template-columns: minmax(0, 2fr) minmax(250px, 1fr); gap: 16px; }
:global(.ops-definition) { display: grid; grid-template-columns: 130px 1fr; gap: 13px 18px; margin: 0; font-size: 13px; }
:global(.ops-definition dt) { color: #7a8a84; }
:global(.ops-definition dd) { margin: 0; color: #263832; font-weight: 650; overflow-wrap: anywhere; }
:global(.ops-empty) { padding: 40px 20px; color: #7d8b86; text-align: center; }
:global(.ops-back) { color: #176b5b; font-size: 12px; font-weight: 700; text-decoration: none; }
@media (max-width: 1050px) { :global(.ops-grid) { grid-template-columns: repeat(2, minmax(0, 1fr)); } :global(.ops-detail-grid) { grid-template-columns: 1fr; } }
@media (max-width: 900px) { .ops-workspace { margin-left: 0; } .ops-content { padding: 24px 18px 42px; } }
@media (max-width: 560px) { :global(.ops-grid) { grid-template-columns: 1fr; } :global(.ops-page-heading) { align-items: flex-start; flex-direction: column; } :global(.ops-definition) { grid-template-columns: 1fr; gap: 4px; } :global(.ops-definition dd) { margin-bottom: 10px; } }
</style>
