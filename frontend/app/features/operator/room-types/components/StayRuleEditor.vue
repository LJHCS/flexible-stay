<script setup lang="ts">
import { Plus, Trash2 } from "@lucide/vue";
import type { OperatorStayRuleDraft } from "~/adapters/operator/property-adapter";

const rules = defineModel<OperatorStayRuleDraft[]>({ required: true });
const monthPresets = [1, 3, 6, 12] as const;

type DurationUnit = "NIGHT" | "MONTH";

const durationUnit = (rule: OperatorStayRuleDraft): DurationUnit =>
  rule.durationUnit ?? "NIGHT";

function syncDuration(rule: OperatorStayRuleDraft) {
  const value = Number(rule.durationValue);
  rule.minStayDays =
    Number.isInteger(value) && value > 0
      ? durationUnit(rule) === "MONTH"
        ? value * 30
        : value
      : 0;
}

function setDurationUnit(rule: OperatorStayRuleDraft, unit: DurationUnit) {
  if (durationUnit(rule) === unit) return;
  const currentNights = Math.max(1, Number(rule.minStayDays) || 1);
  rule.durationUnit = unit;
  rule.durationValue =
    unit === "MONTH" ? Math.ceil(currentNights / 30) : currentNights;
  syncDuration(rule);
}

function setMonthPreset(rule: OperatorStayRuleDraft, months: number) {
  rule.durationUnit = "MONTH";
  rule.durationValue = months;
  syncDuration(rule);
}

function addRule() {
  rules.value = [
    ...rules.value,
    {
      name: `체류 규칙 ${rules.value.length + 1}`,
      minStayDays: 1,
      durationUnit: "NIGHT",
      durationValue: 1,
      discountRate: 0,
      depositOverride: null,
      cleaningFeeOverride: null,
      checkInTimeOverride: null,
      checkOutTimeOverride: null,
      status: "ACTIVE",
    },
  ];
}

function removeRule(index: number) {
  rules.value = rules.value.filter((_, ruleIndex) => ruleIndex !== index);
}
</script>

<template>
  <section class="stay-rule-editor" aria-label="체류 규칙">
    <header>
      <div>
        <strong>체류 규칙</strong>
        <p>최소 숙박 기간과 해당 조건의 할인·보증금·청소비를 설정합니다.</p>
      </div>
      <button type="button" @click="addRule">
        <Plus :size="14" aria-hidden="true" /> 규칙 추가
      </button>
    </header>

    <p class="read-limit">
      저장 API에는 규칙을 전송하지만 현재 RatePlan 조회 응답은 stay_rules를 반환하지 않습니다. 저장 후 이 화면에서 규칙을 다시 조회하거나 서버 저장값을 검증할 수 없습니다.
    </p>

    <div v-if="rules.length" class="rule-list">
      <article v-for="(rule, index) in rules" :key="index" class="rule-card">
        <header>
          <strong>규칙 {{ index + 1 }}</strong>
          <button
            type="button"
            :aria-label="`체류 규칙 ${index + 1} 삭제`"
            @click="removeRule(index)"
          >
            <Trash2 :size="14" aria-hidden="true" />
          </button>
        </header>
        <div class="rule-fields">
          <label class="full"><span>규칙 이름</span><input v-model="rule.name" required maxlength="120" /></label>
          <div class="duration-field">
            <label :for="`stay-duration-${index}`">최소 숙박 기간</label>
            <div class="unit-selector" role="group" aria-label="숙박 기간 단위">
              <button
                type="button"
                :class="{ active: durationUnit(rule) === 'NIGHT' }"
                :aria-pressed="durationUnit(rule) === 'NIGHT'"
                @click="setDurationUnit(rule, 'NIGHT')"
              >박 단위</button>
              <button
                type="button"
                :class="{ active: durationUnit(rule) === 'MONTH' }"
                :aria-pressed="durationUnit(rule) === 'MONTH'"
                @click="setDurationUnit(rule, 'MONTH')"
              >개월 단위</button>
            </div>
            <div class="duration-input">
              <input
                :id="`stay-duration-${index}`"
                v-model.number="rule.durationValue"
                type="number"
                min="1"
                step="1"
                required
                @input="syncDuration(rule)"
              />
              <span>{{ durationUnit(rule) === "MONTH" ? "개월" : "박" }}</span>
            </div>
            <div v-if="durationUnit(rule) === 'MONTH'" class="month-presets" aria-label="개월 빠른 선택">
              <button
                v-for="months in monthPresets"
                :key="months"
                type="button"
                :class="{ active: rule.durationValue === months }"
                @click="setMonthPreset(rule, months)"
              >{{ months }}개월</button>
            </div>
            <small v-if="durationUnit(rule) === 'MONTH'" class="duration-help">
              현재 백엔드 기준으로 {{ rule.minStayDays }}박으로 계산되어 저장됩니다.
            </small>
          </div>
          <label>
            <span>할인율 (%)</span>
            <div class="percent-input">
              <input v-model.number="rule.discountRate" type="number" min="0" max="100" step="0.1" placeholder="예: 10" required />
              <span aria-hidden="true">%</span>
            </div>
          </label>
          <label><span>보증금 override</span><input v-model.number="rule.depositOverride" type="number" min="0" step="10000" placeholder="기본값 사용" /></label>
          <label><span>청소비 override</span><input v-model.number="rule.cleaningFeeOverride" type="number" min="0" step="10000" placeholder="기본값 사용" /></label>
        </div>
      </article>
    </div>
    <p v-else class="empty-rules">추가한 규칙이 없으면 요금제 기본값만 적용됩니다.</p>
  </section>
</template>

<style scoped>
.stay-rule-editor { display: grid; grid-column: 1 / -1; gap: 12px; padding: 14px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-surface-soft); }
.stay-rule-editor > header,
.rule-card > header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.stay-rule-editor strong { color: var(--admin-ink); font-size: 12px; }
.stay-rule-editor p { margin: 4px 0 0; color: var(--admin-muted); font-size: 10px; line-height: 1.55; }
.stay-rule-editor button { display: inline-flex; min-height: 34px; flex: 0 0 auto; align-items: center; justify-content: center; gap: 6px; padding: 0 10px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-primary); background: var(--admin-canvas); font: inherit; font-size: 10px; font-weight: 750; cursor: pointer; }
.read-limit { padding: 10px; border: 1px solid #ead7ad; border-radius: var(--admin-radius-control); color: #755d28 !important; background: #fff9e8; }
.rule-list { display: grid; gap: 10px; }
.rule-card { display: grid; gap: 11px; padding: 13px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); background: var(--admin-canvas); }
.rule-card > header button { width: 32px; padding: 0; color: #9b4136; }
.rule-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.rule-fields label { display: grid; min-width: 0; gap: 6px; }
.rule-fields label.full { grid-column: 1 / -1; }
.rule-fields label > span { color: var(--admin-charcoal); font-size: 10px; font-weight: 700; }
.duration-field { display: grid; min-width: 0; gap: 6px; }
.duration-field > label { color: var(--admin-charcoal); font-size: 10px; font-weight: 700; }
.unit-selector { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
.stay-rule-editor .unit-selector button { min-height: 34px; color: var(--admin-charcoal); background: #fff; }
.stay-rule-editor .unit-selector button.active { border-color: var(--admin-primary); color: #fff; background: var(--admin-primary); }
.rule-fields input,
.rule-fields select { width: 100%; min-height: 38px; box-sizing: border-box; padding: 0 9px; border: 1px solid var(--admin-border); border-radius: var(--admin-radius-control); color: var(--admin-ink); background: #fff; font: inherit; font-size: 11px; }
.duration-input,
.percent-input { position: relative; }
.duration-input input { padding-right: 42px; }
.duration-input span,
.percent-input span { position: absolute; top: 50%; right: 10px; color: var(--admin-muted); font-size: 10px; transform: translateY(-50%); pointer-events: none; }
.percent-input input { padding-right: 30px; }
.month-presets { display: flex; flex-wrap: wrap; gap: 5px; }
.stay-rule-editor .month-presets button { min-height: 28px; padding: 0 8px; color: var(--admin-muted); background: #fff; }
.stay-rule-editor .month-presets button.active { border-color: var(--admin-primary); color: var(--admin-primary); background: #eef7f3; }
.duration-help { color: var(--admin-muted); font-size: 9px; line-height: 1.45; }
.empty-rules { margin: 0 !important; padding: 9px; border: 1px dashed var(--admin-border-strong); border-radius: var(--admin-radius-control); text-align: center; }
@media (max-width: 620px) { .stay-rule-editor > header { align-items: stretch; flex-direction: column; } .stay-rule-editor > header button { width: 100%; } .rule-fields { grid-template-columns: 1fr; } .rule-fields label.full { grid-column: auto; } }
</style>
