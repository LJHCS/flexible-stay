const koreanNumberFormatter = new Intl.NumberFormat("ko-KR");
const koreanWonFormatter = new Intl.NumberFormat("ko-KR", {
  style: "currency",
  currency: "KRW",
  maximumFractionDigits: 0,
});

export const formatWon = (value: number): string =>
  koreanNumberFormatter.format(value);

export const formatKrw = (value: number): string =>
  koreanWonFormatter.format(value);
