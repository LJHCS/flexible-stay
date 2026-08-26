<script setup lang="ts">
const canvas = ref<HTMLCanvasElement | null>(null);
const chartFrame = ref<HTMLElement | null>(null);
const selectedRange = defineModel<number>({ default: 7 });

const labels = ["8/19", "8/20", "8/21", "8/22", "8/23", "8/24", "8/25"];
const weekdays = ["수", "목", "금", "토", "일", "월", "화"];
const occupancy = [63, 72, 78, 90, 82, 78, 86];
const reservedRooms = [46, 53, 62, 73, 78, 76, 82];
let resizeObserver: ResizeObserver | undefined;

function roundedRect(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fill();
}

function drawChart() {
  const target = canvas.value;
  const frame = chartFrame.value;
  if (!target || !frame) return;

  const width = Math.max(520, frame.clientWidth);
  const height = 248;
  const ratio = window.devicePixelRatio || 1;
  target.width = width * ratio;
  target.height = height * ratio;
  target.style.width = `${width}px`;
  target.style.height = `${height}px`;

  const context = target.getContext("2d");
  if (!context) return;
  context.scale(ratio, ratio);
  context.clearRect(0, 0, width, height);

  const plot = { left: 42, right: width - 18, top: 15, bottom: height - 42 };
  const plotWidth = plot.right - plot.left;
  const plotHeight = plot.bottom - plot.top;

  context.font = "10px Pretendard, sans-serif";
  context.textAlign = "right";
  context.textBaseline = "middle";
  for (let value = 0; value <= 100; value += 25) {
    const y = plot.bottom - (value / 100) * plotHeight;
    context.strokeStyle = "#e9edf3";
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(plot.left, y);
    context.lineTo(plot.right, y);
    context.stroke();
    context.fillStyle = "#8b96a8";
    context.fillText(`${value}%`, plot.left - 9, y);
  }

  const slotWidth = plotWidth / labels.length;
  const barWidth = Math.min(34, slotWidth * .42);
  reservedRooms.forEach((value, index) => {
    const x = plot.left + slotWidth * index + slotWidth / 2 - barWidth / 2;
    const barHeight = (value / 100) * plotHeight;
    context.fillStyle = "#cfe2fb";
    roundedRect(context, x, plot.bottom - barHeight, barWidth, barHeight, 4);
  });

  context.strokeStyle = "#1769e0";
  context.lineWidth = 2.25;
  context.lineJoin = "round";
  context.lineCap = "round";
  context.beginPath();
  occupancy.forEach((value, index) => {
    const x = plot.left + slotWidth * index + slotWidth / 2;
    const y = plot.bottom - (value / 100) * plotHeight;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.stroke();

  occupancy.forEach((value, index) => {
    const x = plot.left + slotWidth * index + slotWidth / 2;
    const y = plot.bottom - (value / 100) * plotHeight;
    context.fillStyle = "#fff";
    context.strokeStyle = "#1769e0";
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, 3.5, 0, Math.PI * 2);
    context.fill();
    context.stroke();

    context.textAlign = "center";
    context.textBaseline = "top";
    context.fillStyle = index === labels.length - 1 ? "#1769e0" : "#5f6c81";
    context.font = `${index === labels.length - 1 ? 700 : 500} 10px Pretendard, sans-serif`;
    context.fillText(labels[index]!, x, plot.bottom + 12);
    context.fillStyle = weekdays[index] === "일" ? "#d75049" : "#8b96a8";
    context.font = "9px Pretendard, sans-serif";
    context.fillText(`(${weekdays[index]})`, x, plot.bottom + 26);
  });
}

onMounted(() => {
  drawChart();
  resizeObserver = new ResizeObserver(drawChart);
  if (chartFrame.value) resizeObserver.observe(chartFrame.value);
});

onBeforeUnmount(() => resizeObserver?.disconnect());

watch(selectedRange, () => nextTick(drawChart));
</script>

<template>
  <section id="analysis" class="operations-chart" aria-labelledby="operations-chart-title">
    <header>
      <div>
        <h2 id="operations-chart-title">운영 현황</h2>
        <p>점유율과 예약 객실 흐름을 함께 확인합니다.</p>
      </div>
      <select v-model.number="selectedRange" aria-label="운영 현황 조회 기간">
        <option :value="7">최근 7일</option>
        <option :value="30">최근 30일</option>
      </select>
    </header>

    <div class="chart-legend" aria-hidden="true">
      <span><i data-series="occupancy" />점유율(%)</span>
      <span><i data-series="reserved" />예약 객실 수(실)</span>
    </div>

    <div ref="chartFrame" class="chart-frame">
      <canvas
        ref="canvas"
        role="img"
        aria-label="8월 19일부터 25일까지 점유율은 63퍼센트에서 86퍼센트 사이이며 예약 객실 수는 증가 추세입니다."
      />
    </div>
  </section>
</template>

<style scoped>
.operations-chart {
  min-width: 0;
  padding: 20px 20px 14px;
  border: 1px solid #e0e6ed;
  border-radius: 15px;
  background: #fff;
  box-shadow: 0 6px 24px rgb(18 43 79 / 3%);
  scroll-margin-top: 20px;
}

header { display: flex; align-items: flex-start; justify-content: space-between; gap: 18px; }
h2 { margin: 0; color: #13223e; font-size: 17px; letter-spacing: -.02em; }
p { margin: 5px 0 0; color: #8792a4; font-size: 10px; }
select { min-height: 36px; padding: 0 30px 0 10px; border: 1px solid #dde4ed; border-radius: 8px; color: #526077; background: #fff; font: inherit; font-size: 10px; }
.chart-legend { display: flex; gap: 17px; margin: 18px 0 4px 3px; color: #66748a; font-size: 9px; }
.chart-legend span { display: inline-flex; align-items: center; gap: 6px; }
.chart-legend i { width: 17px; height: 4px; border-radius: 99px; background: #1769e0; }
.chart-legend i[data-series="reserved"] { height: 10px; border-radius: 3px; background: #cfe2fb; }
.chart-frame { width: 100%; overflow: hidden; }
canvas { display: block; max-width: 100%; }

@media (max-width: 600px) {
  .chart-frame { overflow-x: auto; }
}
</style>
