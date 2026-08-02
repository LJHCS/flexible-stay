<script setup lang="ts">
import { useOperatorWorkspaceRoute } from "~/features/operator/composables/useOperatorWorkspaceRoute";
import { operatorRoutes } from "~/routes/operator-routes";

definePageMeta({
  layout: "operator",
  middleware: ["operator-auth", "workspace-context"],
});

useHead({ title: "새 객실 타입 | Flexible Stay" });

const { workspaceSlug } = useOperatorWorkspaceRoute();
const form = reactive({
  name: "",
  buildingId: "building-jinsung",
  capacity: 1,
  area: 18,
  bath: "PRIVATE",
  monthlyPrice: 0,
});
const submitted = ref(false);

const submit = () => {
  if (!form.name.trim() || form.capacity < 1 || form.area < 5 || form.monthlyPrice <= 0) return;
  submitted.value = true;
};
</script>

<template>
  <div class="new-type-page">
    <header>
      <NuxtLink :to="operatorRoutes.roomTypes(workspaceSlug)">객실 타입 관리로 돌아가기</NuxtLink>
      <p class="eyebrow">New room type</p>
      <h1>새 객실 타입</h1>
      <p>같은 구조와 가격 정책을 공유하는 객실의 기준 정보를 만듭니다.</p>
    </header>

    <section v-if="submitted" class="success" role="status">
      <div><strong>{{ form.name }} 타입을 준비했습니다.</strong><p>실제 생성 API 연결 전이라 새로고침하면 입력값이 초기화됩니다.</p></div>
      <NuxtLink :to="operatorRoutes.roomTypes(workspaceSlug)">객실 타입 목록 보기</NuxtLink>
    </section>

    <form v-else @submit.prevent="submit">
      <section>
        <div class="section-title"><h2>기본 정보</h2><p>운영 화면과 고객 화면에서 사용할 이름과 소속 지점입니다.</p></div>
        <div class="fields">
          <label class="full"><span>객실 타입 이름</span><input v-model="form.name" required maxlength="40" placeholder="예: 스탠다드 스튜디오" /></label>
          <label class="full"><span>소속 지점</span><select v-model="form.buildingId"><option value="building-jinsung">진성빌딩</option><option value="seongsu">플렉시블 스테이 성수</option></select></label>
        </div>
      </section>
      <section>
        <div class="section-title"><h2>공간과 가격</h2><p>객실별로 달라지지 않는 공통 기준입니다.</p></div>
        <div class="fields">
          <label><span>최대 인원</span><input v-model.number="form.capacity" type="number" min="1" max="10" /></label>
          <label><span>전용 면적 (㎡)</span><input v-model.number="form.area" type="number" min="5" step="0.1" /></label>
          <label><span>욕실</span><select v-model="form.bath"><option value="PRIVATE">전용 욕실</option><option value="SHARED">공용 욕실</option></select></label>
          <label><span>월 이용료</span><input v-model.number="form.monthlyPrice" type="number" min="0" step="10000" /></label>
        </div>
      </section>
      <div class="actions"><NuxtLink :to="operatorRoutes.roomTypes(workspaceSlug)">취소</NuxtLink><button type="submit">객실 타입 준비</button></div>
    </form>
  </div>
</template>

<style scoped>
.new-type-page { display: grid; gap: 22px; max-width: 900px; }
header a { color: #176b5b; font-size: 10px; font-weight: 800; text-decoration: none; }
.eyebrow { margin: 10px 0 7px; color: #176b5b; font-size: 10px; font-weight: 850; letter-spacing: .13em; text-transform: uppercase; }
h1 { margin: 0; font-size: clamp(28px, 3.4vw, 40px); letter-spacing: -.05em; }
header > p:last-child { margin: 8px 0 0; color: #71807b; font-size: 11px; }
form { overflow: hidden; border: 1px solid #dde5e2; border-radius: 16px; background: #fff; }
form section { display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 24px; padding: 24px; border-bottom: 1px solid #e8eeec; }
.section-title h2 { margin: 0; font-size: 16px; }
.section-title p { margin: 6px 0 0; color: #75827e; font-size: 10px; line-height: 1.6; }
.fields { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; }
label { display: grid; gap: 7px; }
label.full { grid-column: 1 / -1; }
label span { font-size: 10px; font-weight: 800; }
input, select { width: 100%; min-height: 41px; box-sizing: border-box; padding: 0 11px; border: 1px solid #d4dfdb; border-radius: 9px; background: #fff; font: inherit; font-size: 11px; }
.actions { display: flex; justify-content: flex-end; gap: 9px; padding: 18px 24px; }
.actions a, .actions button, .success a { display: grid; min-height: 40px; box-sizing: border-box; padding: 0 14px; place-items: center; border: 1px solid #d4dfdb; border-radius: 9px; background: #fff; color: #64716c; font: inherit; font-size: 10px; font-weight: 800; text-decoration: none; }
.actions button, .success a { border-color: #176b5b; background: #176b5b; color: #fff; cursor: pointer; }
.success { display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: 22px; border: 1px solid #b9ddcf; border-radius: 15px; background: #edf8f4; }
.success strong { color: #176b5b; }
.success p { margin: 5px 0 0; color: #687771; font-size: 10px; }
@media (max-width: 700px) { form section { grid-template-columns: 1fr; } .fields { grid-template-columns: 1fr; } label.full { grid-column: auto; } .success { align-items: flex-start; flex-direction: column; } }
</style>

