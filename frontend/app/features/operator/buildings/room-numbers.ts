export function normalizeRoomNumber(value: string) {
  return value.trim().toLocaleUpperCase("ko-KR");
}

export function nextRoomNumber(value: string, taken: Set<string>) {
  const match = /^(.*?)(\d{1,2})$/.exec(value.trim());
  if (!match) return "";
  const suffix = match[2]!;
  for (let n = Number(suffix) + 1; n < 100; n++) {
    const candidate = match[1]! + String(n).padStart(suffix.length, "0");
    if (!taken.has(normalizeRoomNumber(candidate))) return candidate;
  }
  return "";
}

export function parseRoomNumbers(input: string): string[] {
  const result: string[] = [];
  for (const token of input
    .trim()
    .split(/[\s,，;]+/u)
    .filter(Boolean)) {
    const range = /^(\d+)~(\d+)$/.exec(token);
    if (!range) {
      if (token.includes("~") || token === "-" || token.length > 80)
        throw new Error(
          "호수는 80자 이내로, 범위는 301~305처럼 붙여서 입력해 주세요.",
        );
      result.push(token);
    } else {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        end < start ||
        range[1]!.length > 80 ||
        range[2]!.length > 80
      )
        throw new Error(
          "시작 번호부터 끝 번호까지 오름차순으로 입력해 주세요.",
        );
      if (end - start + result.length >= 1000)
        throw new Error("한 번에 1,000개까지 등록할 수 있습니다.");
      for (let n = start; n <= end; n++)
        result.push(String(n).padStart(range[1]!.length, "0"));
    }
    if (result.length > 1000)
      throw new Error("한 번에 1,000개까지 등록할 수 있습니다.");
  }
  return result;
}
