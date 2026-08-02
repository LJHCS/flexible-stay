export const formatKoreanDate = (
  value: string | Date,
  options: Intl.DateTimeFormatOptions = {
    year: "numeric",
    month: "long",
    day: "numeric",
  },
): string =>
  new Intl.DateTimeFormat("ko-KR", options).format(
    typeof value === "string" ? new Date(value) : value,
  );
