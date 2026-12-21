"""Project reservation bills and operator entries into the same receivables list."""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select

from app.db.models import Building, Guest, Payment, Reservation, ReservationCharge, Room

ACTIVE = ("CONFIRMED", "CHECKED_IN", "CHECKED_OUT")


def bills(org, history=False):
    return (
        select(ReservationCharge, Reservation, Guest.name, Room.room_number, Building)
        .join(Reservation, Reservation.id == ReservationCharge.reservation_id)
        .join(Room, Room.id == Reservation.room_id)
        .join(Building, Building.id == Room.building_id)
        .join(Guest, Guest.id == Reservation.guest_id)
        .where(
            Building.organization_id == org,
            ReservationCharge.organization_id == org,
            Reservation.organization_id == org,
            Guest.organization_id == org,
            Reservation.status.in_(ACTIVE) | (ReservationCharge.paid_amount > 0)
            if history
            else Reservation.status.in_(ACTIVE),
            Reservation.currency == "KRW",
            ReservationCharge.status.not_in(["VOID", "CANCELLED"]),
            ReservationCharge.amount > 0,
        )
    )


def reservation_bills(store, building_id=None):
    query = bills(store.org, history=True)
    if building_id:
        query = query.where(Building.id == str(building_id))
    rows = store.db.execute(query).all()
    if not rows:
        return []
    by_bill = {}
    for payment in store.db.scalars(
        select(Payment)
        .where(
            Payment.organization_id == store.org,
            Payment.reservation_charge_id.in_([row[0].id for row in rows]),
            Payment.status == "PAID",
            Payment.cancelled_at.is_(None),
        )
        .order_by(Payment.paid_at)
    ):
        at = payment.paid_at
        if at and not at.tzinfo:
            at = at.replace(tzinfo=UTC)
        by_bill.setdefault(payment.reservation_charge_id, []).append(
            {
                "at": at.isoformat() if at else "",
                "amount": int(payment.amount),
                "note": payment.memo or "",
            }
        )
    result = []
    for bill, booking, customer, room, building in rows:
        payments = by_bill.get(bill.id, [])
        unallocated = int(bill.paid_amount) - sum(p["amount"] for p in payments)
        if unallocated:
            payments.insert(
                0, {"at": "", "amount": unallocated, "note": "기존 수납 조정분"}
            )
        deposit = (
            int(booking.deposit_amount)
            if bill.charge_type == "RESERVATION_TOTAL"
            else 0
        )
        amount = int(bill.amount)
        title = "예약 청구"
        if booking.status not in ACTIVE:
            title = "취소 예약 · 환불 확인 필요"
            amount = int(bill.paid_amount)
            deposit = max(0, amount - (int(bill.amount) - deposit))
        result.append(
            {
                "id": bill.id,
                "reservationId": booking.id,
                "buildingId": building.id,
                "buildingName": building.name,
                "room": room,
                "customer": customer,
                "title": title + (f" · 보증금 {deposit:,}원 포함" if deposit else ""),
                "kind": "rent",
                "amount": amount,
                "deposit": deposit,
                "dueDate": (bill.due_date or bill.billing_period_start).isoformat(),
                "payments": payments,
            }
        )
    return result


def receive(store, key: UUID, amount, at: datetime, note, bank=None):
    from app.db.models import OperationRecord

    charge = store.db.scalar(
        select(OperationRecord)
        .join(Building)
        .where(
            Building.organization_id == store.org,
            OperationRecord.kind == "charges",
            OperationRecord.id == str(key),
        )
        .with_for_update()
    )
    if charge:
        payments = charge.payload["payments"]
        remaining = charge.payload["amount"] - sum(p["amount"] for p in payments)
        building_id = charge.building_id
    else:
        row = store.db.execute(
            bills(store.org)
            .where(ReservationCharge.id == str(key))
            .with_for_update(of=ReservationCharge)
        ).first()
        if not row:
            raise HTTPException(404, "Charge not found")
        bill = row[0]
        remaining = bill.amount - bill.paid_amount
        building_id = row[4].id
    if amount <= 0 or amount > remaining:
        raise HTTPException(422, "Payment exceeds balance")
    if bank:
        if bank.building_id != building_id or bank.payload["amount"] != amount:
            raise HTTPException(422, "Mismatched bank entry")
        bank.payload = {**bank.payload, "chargeId": str(key)}
    if charge:
        entry = {"amount": amount, "at": at.isoformat(), "note": note}
        if bank:
            entry["bankId"] = bank.id
        return store.save(
            charge,
            store.db.get(Building, building_id).name,
            payments=[*payments, entry],
        )
    bill.paid_amount += amount
    bill.status = "PAID" if amount == remaining else "PARTIAL"
    store.db.add(
        Payment(
            organization_id=store.org,
            reservation_id=bill.reservation_id,
            reservation_charge_id=bill.id,
            transaction_type="PAYMENT",
            payment_method="BANK_TRANSFER" if bank else "MANUAL",
            amount=amount,
            status="PAID",
            external_payment_id=bank.id if bank else None,
            paid_at=at.astimezone(UTC),
            memo=note,
        )
    )
    store.commit()
    return next(
        row for row in reservation_bills(store, building_id) if row["id"] == str(key)
    )
