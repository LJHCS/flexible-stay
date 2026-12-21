import csv
import io
import re
from datetime import datetime, timedelta, timezone
from zipfile import ZipFile

from fastapi import HTTPException
from openpyxl import load_workbook

KST = timezone(timedelta(hours=9))


def rows(raw):
    if raw.startswith(b"PK"):
        with ZipFile(io.BytesIO(raw)) as archive:
            if sum(e.file_size for e in archive.infolist()) > 12_000_000:
                raise ValueError()
        book = load_workbook(
            io.BytesIO(raw), read_only=True, data_only=True, keep_links=False
        )
        try:
            sheet = book.worksheets[0]
            if (sheet.max_column or 0) > 64 or (sheet.max_row or 0) > 5001:
                raise ValueError()
            yield from sheet.iter_rows(values_only=True, max_col=64, max_row=5002)
        finally:
            book.close()
    else:
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = raw.decode("cp949")
        yield from csv.reader(
            io.StringIO(text), delimiter="\t" if "\t" in text.splitlines()[0] else ","
        )


def won(value):
    if value in ("", "-", None):
        return 0
    value = str(value).strip().removesuffix("원").strip()
    if not re.fullmatch(r"-?(?:\d{1,15}|\d{1,3}(?:,\d{3}){1,4})(?:\.0+)?", value):
        raise ValueError()
    return int(value.replace(",", "").split(".")[0])


def parse_statement(raw):
    result = []
    line = 1
    try:
        data = rows(raw)
        keys = [re.sub(r"\s|\(원\)", "", str(k)) for k in next(data)]

        def index(*names):
            return next((keys.index(n) for n in names if n in keys), None)

        at = index("거래일시", "거래일자", "거래일", "날짜")
        name = index(
            "입금자명", "거래처", "보낸분/받는분", "보낸분", "거래내용", "적요"
        )
        credit = index("입금액", "입금금액", "입금", "맡기신금액")
        debit = index("출금액", "출금금액", "출금", "찾으신금액")
        balance = index("잔액", "거래후잔액")
        reference = index("거래번호", "거래고유번호")
        if at is None or name is None or (credit is None and debit is None):
            raise ValueError()
        for line, row in enumerate(data, 2):
            if line > 5001:
                raise ValueError()
            if not any(v is not None and str(v).strip() for v in row):
                continue

            def field(i, row=row):
                return (
                    str(row[i]).strip()
                    if i is not None and i < len(row) and row[i] is not None
                    else ""
                )

            stamp = field(at).replace(".", "-").replace("/", "-")
            moment = datetime.fromisoformat(stamp)
            if moment.tzinfo is None:
                moment = moment.replace(tzinfo=KST)
            moment = moment.astimezone(KST)
            incoming, outgoing = won(field(credit)), won(field(debit))
            if incoming < 0 or outgoing < 0 or bool(incoming) == bool(outgoing):
                raise ValueError()
            if len(field(name)) > 160 or len(field(reference)) > 100:
                raise ValueError()
            result.append(
                {
                    "at": moment.isoformat(),
                    "name": field(name) or "이름 없음",
                    "amount": incoming - outgoing,
                    "reference": field(reference),
                    "balance": won(field(balance)) if field(balance) else None,
                }
            )
        if not result:
            raise ValueError()
        return result
    except Exception as err:
        raise HTTPException(
            422, f"{line}행 부근의 날짜·거래처·입출금액과 파일 형식을 확인해 주세요."
        ) from err
