<script setup lang="ts">
import { stays } from "~/features/consumer/stays/mocks/public-stays.mock";

const props = defineProps<{
  roomTypeId: string;
}>();

const sourceRoom = computed(
  () => stays.find((stay) => stay.id === props.roomTypeId) ?? stays[0],
);

const form = reactive({
  name: sourceRoom.value?.roomTypeName ?? "",
  tagline: sourceRoom.value?.tagline ?? "",
  building: sourceRoom.value?.buildingName ?? "",
  capacity: sourceRoom.value?.capacity ?? 1,
  area: sourceRoom.value?.area ?? 18,
  bath: sourceRoom.value?.bath ?? "전용 욕실",
  price: sourceRoom.value?.price ?? 0,
  deposit: 500000,
  cleaningFee: 80000,
  status: sourceRoom.value?.availability === "closed" ? "hidden" : "published",
});

const sections = [
  { id: "basics", label: "기본 정보" },
  { id: "space", label: "공간 구성" },
  { id: "pricing", label: "가격 정책" },
  { id: "media", label: "사진" },
  { id: "publish", label: "게시 설정" },
];

const activeSection = ref("basics");
const saveState = ref<"idle" | "saving" | "saved">("idle");

const formattedMonthlyPrice = computed(() =>
  new Intl.NumberFormat("ko-KR").format(Number(form.price) || 0),
);

const handleSave = async () => {
  saveState.value = "saving";
  await new Promise((resolve) => window.setTimeout(resolve, 450));
  saveState.value = "saved";
  window.setTimeout(() => {
    saveState.value = "idle";
  }, 1800);
};
</script>

<template>
  <div class="builder">
    <aside class="builder-steps" aria-label="객실 타입 편집 단계">
      <p class="eyebrow">Room type editor</p>
      <h2>객실 타입 설정</h2>
      <button
        v-for="(section, index) in sections"
        :key="section.id"
        type="button"
        class="step-button"
        :class="{ active: activeSection === section.id }"
        @click="activeSection = section.id"
      >
        <span>{{ String(index + 1).padStart(2, "0") }}</span>
        {{ section.label }}
      </button>
      <div class="completion">
        <div class="completion-head">
          <span>작성 완료</span>
          <strong>80%</strong>
        </div>
        <div class="progress-track"><span /></div>
      </div>
    </aside>

    <form class="builder-form" @submit.prevent="handleSave">
      <div class="form-toolbar">
        <div>
          <p class="eyebrow">기본 정보</p>
          <h1>고객에게 보여줄 정보를 입력하세요</h1>
          <p>입력한 내용은 오른쪽 미리보기에 바로 반영됩니다.</p>
        </div>
        <button class="save-button" type="submit" :disabled="saveState === 'saving'">
          {{
            saveState === "saving"
              ? "저장 중"
              : saveState === "saved"
                ? "저장됨"
                : "변경사항 저장"
          }}
        </button>
      </div>

      <section v-show="activeSection === 'basics'" class="form-section">
        <div class="field full">
          <label for="room-name">객실 타입 이름</label>
          <input id="room-name" v-model="form.name" maxlength="40" />
          <small>{{ form.name.length }}/40</small>
        </div>
        <div class="field full">
          <label for="room-tagline">한 줄 소개</label>
          <textarea
            id="room-tagline"
            v-model="form.tagline"
            rows="3"
            maxlength="90"
          />
          <small>{{ form.tagline.length }}/90</small>
        </div>
        <div class="field full">
          <label for="building-name">소속 지점</label>
          <select id="building-name" v-model="form.building">
            <option>플렉시블 스테이 성수</option>
            <option>플렉시블 스테이 연남</option>
            <option>플렉시블 스테이 신림</option>
          </select>
        </div>
      </section>

      <section v-show="activeSection === 'space'" class="form-section two-columns">
        <div class="field">
          <label for="capacity">최대 인원</label>
          <input id="capacity" v-model.number="form.capacity" type="number" min="1" max="4" />
        </div>
        <div class="field">
          <label for="area">전용 면적 (㎡)</label>
          <input id="area" v-model.number="form.area" type="number" min="5" step="0.1" />
        </div>
        <div class="field full">
          <span class="field-label">욕실 타입</span>
          <div class="segment">
            <label>
              <input v-model="form.bath" type="radio" value="전용 욕실" />
              전용 욕실
            </label>
            <label>
              <input v-model="form.bath" type="radio" value="공용 욕실" />
              공용 욕실
            </label>
          </div>
        </div>
      </section>

      <section v-show="activeSection === 'pricing'" class="form-section two-columns">
        <div class="field full">
          <label for="monthly-price">월 이용료</label>
          <div class="money-input">
            <input id="monthly-price" v-model.number="form.price" type="number" step="10000" />
            <span>원</span>
          </div>
        </div>
        <div class="field">
          <label for="deposit">보증금</label>
          <div class="money-input">
            <input id="deposit" v-model.number="form.deposit" type="number" step="10000" />
            <span>원</span>
          </div>
        </div>
        <div class="field">
          <label for="cleaning-fee">퇴실 청소비</label>
          <div class="money-input">
            <input
              id="cleaning-fee"
              v-model.number="form.cleaningFee"
              type="number"
              step="10000"
            />
            <span>원</span>
          </div>
        </div>
        <p class="field-note full">
          실제 결제 및 세금 계산은 백엔드 연동 후 적용됩니다. 지금 입력값은
          화면 시연에만 사용됩니다.
        </p>
      </section>

      <section v-show="activeSection === 'media'" class="form-section">
        <div class="field full">
          <span class="field-label">등록 사진</span>
          <div class="photo-grid">
            <figure
              v-for="(image, index) in sourceRoom?.gallery ?? []"
              :key="image"
              class="photo"
            >
              <img :src="image" :alt="`${form.name} 사진 ${index + 1}`" />
              <figcaption>{{ index === 0 ? "대표 사진" : `사진 ${index + 1}` }}</figcaption>
            </figure>
            <button type="button" class="photo-add">
              <strong>+</strong>
              사진 추가
            </button>
          </div>
        </div>
      </section>

      <section v-show="activeSection === 'publish'" class="form-section">
        <div class="field full">
          <span class="field-label">게시 상태</span>
          <label class="status-option">
            <input v-model="form.status" type="radio" value="published" />
            <span>
              <strong>게시 중</strong>
              <small>검색 결과와 지점 상세에서 고객에게 노출됩니다.</small>
            </span>
          </label>
          <label class="status-option">
            <input v-model="form.status" type="radio" value="hidden" />
            <span>
              <strong>숨김</strong>
              <small>기존 데이터는 유지하고 고객 화면에서만 숨깁니다.</small>
            </span>
          </label>
        </div>
      </section>
    </form>

    <aside class="preview-panel">
      <div class="preview-head">
        <span>고객 화면 미리보기</span>
        <span class="preview-state" :class="{ hidden: form.status === 'hidden' }">
          {{ form.status === "published" ? "게시 중" : "숨김" }}
        </span>
      </div>
      <article class="room-preview">
        <img :src="sourceRoom?.image" :alt="form.name" />
        <div class="room-preview-body">
          <span class="preview-building">{{ form.building }}</span>
          <h3>{{ form.name || "객실 타입 이름" }}</h3>
          <p>{{ form.tagline || "한 줄 소개를 입력해 주세요." }}</p>
          <div class="preview-spec">
            <span>{{ form.capacity }}인</span>
            <span>{{ form.area }}㎡</span>
            <span>{{ form.bath }}</span>
          </div>
          <div class="preview-price">
            <strong>월 {{ formattedMonthlyPrice }}원</strong>
            <span>관리비 별도</span>
          </div>
        </div>
      </article>
      <div class="preview-note">
        <strong>프론트엔드 시연 모드</strong>
        <p>저장 버튼은 현재 화면 상태만 갱신하며 DB나 API로 전송하지 않습니다.</p>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.builder {
  display: grid;
  grid-template-columns: 190px minmax(420px, 1fr) minmax(280px, 340px);
  min-height: calc(100vh - 82px);
  margin: -2px -30px -30px;
  background: #f5f7f5;
}

.builder-steps,
.preview-panel {
  padding: 26px 22px;
  background: #fff;
}

.builder-steps {
  border-right: 1px solid #dde3e0;
}

.eyebrow {
  margin: 0 0 7px;
  color: #176b5b;
  font-size: 10px;
  font-weight: 850;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.builder-steps h2 {
  margin: 0 0 22px;
  color: #1d2925;
  font-size: 18px;
}

.step-button {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  padding: 11px 8px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: #7b8581;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 700;
  text-align: left;
}

.step-button span {
  color: #a5adaa;
  font-size: 9px;
}

.step-button:hover,
.step-button.active {
  background: #e6f1ed;
  color: #145b4f;
}

.step-button.active span {
  color: #145b4f;
}

.completion {
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px solid #e7ebe9;
}

.completion-head {
  display: flex;
  justify-content: space-between;
  color: #68736f;
  font-size: 11px;
}

.completion-head strong {
  color: #176b5b;
}

.progress-track {
  height: 5px;
  margin-top: 9px;
  overflow: hidden;
  border-radius: 99px;
  background: #e5eae8;
}

.progress-track span {
  display: block;
  width: 80%;
  height: 100%;
  border-radius: inherit;
  background: #176b5b;
}

.builder-form {
  padding: 28px 32px 50px;
}

.form-toolbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
  padding-bottom: 24px;
}

.form-toolbar h1 {
  margin: 0;
  color: #1d2925;
  font-size: clamp(21px, 2.2vw, 28px);
  letter-spacing: -0.04em;
}

.form-toolbar p:last-child {
  margin: 8px 0 0;
  color: #77817e;
  font-size: 13px;
}

.save-button {
  flex: 0 0 auto;
  min-width: 122px;
  min-height: 42px;
  padding: 0 16px;
  border: 0;
  border-radius: 11px;
  background: #176b5b;
  color: #fff;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 800;
}

.save-button:hover {
  background: #0f584b;
}

.save-button:disabled {
  cursor: wait;
  opacity: 0.6;
}

.form-section {
  display: grid;
  gap: 20px;
  padding: 26px;
  border: 1px solid #dde3e0;
  border-radius: 18px;
  background: #fff;
}

.form-section.two-columns {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.field {
  position: relative;
  display: grid;
  gap: 8px;
}

.field.full {
  grid-column: 1 / -1;
}

.field label,
.field-label {
  color: #34423d;
  font-size: 12px;
  font-weight: 800;
}

.field input,
.field textarea,
.field select {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid #d7dedb;
  border-radius: 10px;
  outline: 0;
  background: #fff;
  color: #1d2925;
  font: inherit;
  font-size: 14px;
}

.field input,
.field select {
  min-height: 45px;
  padding: 0 13px;
}

.field textarea {
  resize: vertical;
  padding: 12px 13px;
  line-height: 1.6;
}

.field input:focus,
.field textarea:focus,
.field select:focus {
  border-color: #176b5b;
  box-shadow: 0 0 0 3px rgb(23 107 91 / 10%);
}

.field > small {
  position: absolute;
  right: 10px;
  bottom: 8px;
  padding: 2px 4px;
  background: #fff;
  color: #9aa29f;
  font-size: 9px;
}

.segment {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
}

.segment label,
.status-option {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 13px;
  border: 1px solid #d7dedb;
  border-radius: 10px;
  cursor: pointer;
}

.segment input,
.status-option input {
  width: 16px;
  min-height: 16px;
  accent-color: #176b5b;
}

.money-input {
  position: relative;
}

.money-input input {
  padding-right: 38px;
}

.money-input span {
  position: absolute;
  top: 50%;
  right: 13px;
  color: #7b8581;
  font-size: 12px;
  transform: translateY(-50%);
}

.field-note {
  margin: 0;
  padding: 13px 14px;
  border-radius: 10px;
  background: #f5f7f5;
  color: #6d7773;
  font-size: 11px;
  line-height: 1.6;
}

.photo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.photo {
  position: relative;
  min-height: 130px;
  margin: 0;
  overflow: hidden;
  border-radius: 12px;
  background: #edf0ee;
}

.photo img {
  width: 100%;
  height: 100%;
  min-height: 130px;
  object-fit: cover;
}

.photo figcaption {
  position: absolute;
  right: 8px;
  bottom: 8px;
  padding: 5px 8px;
  border-radius: 7px;
  background: rgb(18 34 29 / 76%);
  color: #fff;
  font-size: 9px;
}

.photo-add {
  display: grid;
  min-height: 130px;
  place-content: center;
  gap: 5px;
  border: 1px dashed #b8c2be;
  border-radius: 12px;
  background: #f8f9f8;
  color: #66716d;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
}

.photo-add strong {
  color: #176b5b;
  font-size: 24px;
  font-weight: 400;
}

.status-option + .status-option {
  margin-top: 4px;
}

.status-option span {
  display: grid;
  gap: 3px;
}

.status-option strong {
  color: #283630;
  font-size: 13px;
}

.status-option small {
  color: #7b8581;
  font-size: 11px;
}

.preview-panel {
  border-left: 1px solid #dde3e0;
}

.preview-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  color: #4d5a55;
  font-size: 11px;
  font-weight: 800;
}

.preview-state {
  padding: 5px 8px;
  border-radius: 99px;
  background: #e2f1ec;
  color: #176b5b;
  font-size: 9px;
}

.preview-state.hidden {
  background: #ecefed;
  color: #78827f;
}

.room-preview {
  overflow: hidden;
  border: 1px solid #dce2df;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 12px 30px rgb(34 54 47 / 8%);
}

.room-preview > img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
}

.room-preview-body {
  padding: 18px;
}

.preview-building {
  color: #176b5b;
  font-size: 10px;
  font-weight: 800;
}

.room-preview h3 {
  margin: 7px 0 6px;
  color: #1d2925;
  font-size: 18px;
  letter-spacing: -0.03em;
}

.room-preview p {
  min-height: 40px;
  margin: 0;
  color: #6e7975;
  font-size: 11px;
  line-height: 1.6;
}

.preview-spec {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 15px 0;
}

.preview-spec span {
  padding: 5px 7px;
  border-radius: 6px;
  background: #f0f3f1;
  color: #59645f;
  font-size: 9px;
}

.preview-price {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding-top: 14px;
  border-top: 1px solid #e5e9e7;
}

.preview-price strong {
  color: #1d2925;
  font-size: 14px;
}

.preview-price span {
  color: #8a9390;
  font-size: 9px;
}

.preview-note {
  margin-top: 16px;
  padding: 14px;
  border-radius: 11px;
  background: #fff8e8;
  color: #685a37;
}

.preview-note strong {
  font-size: 11px;
}

.preview-note p {
  margin: 5px 0 0;
  font-size: 10px;
  line-height: 1.55;
}

@media (max-width: 1180px) {
  .builder {
    grid-template-columns: 170px minmax(420px, 1fr);
  }

  .preview-panel {
    display: none;
  }
}

@media (max-width: 760px) {
  .builder {
    display: block;
    margin: -2px -18px -18px;
  }

  .builder-steps {
    position: sticky;
    top: 58px;
    z-index: 8;
    display: flex;
    gap: 5px;
    overflow-x: auto;
    padding: 10px 12px;
    border-right: 0;
    border-bottom: 1px solid #dde3e0;
  }

  .builder-steps .eyebrow,
  .builder-steps h2,
  .completion {
    display: none;
  }

  .step-button {
    width: auto;
    flex: 0 0 auto;
    padding: 9px 11px;
  }

  .builder-form {
    padding: 22px 16px 38px;
  }

  .form-toolbar {
    display: grid;
  }

  .save-button {
    width: 100%;
  }

  .form-section.two-columns,
  .photo-grid {
    grid-template-columns: 1fr;
  }
}
</style>
