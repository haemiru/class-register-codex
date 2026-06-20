ALTER TABLE "lectures" DROP CONSTRAINT IF EXISTS "lecture_time_order";
ALTER TABLE "lectures" DROP CONSTRAINT IF EXISTS "lecture_capacity_positive";
ALTER TABLE "lectures" DROP CONSTRAINT IF EXISTS "lecture_fee_nonnegative";
ALTER TABLE "lectures" DROP CONSTRAINT IF EXISTS "lecture_occupied_range";
ALTER TABLE "lectures" DROP CONSTRAINT IF EXISTS "lecture_confirmed_range";
ALTER TABLE "registrations" DROP CONSTRAINT IF EXISTS "registration_price_nonnegative";
ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payment_amount_nonnegative";

ALTER TABLE "lectures"
  ADD CONSTRAINT "lecture_time_order" CHECK ("endsAt" > "startsAt"),
  ADD CONSTRAINT "lecture_capacity_positive" CHECK ("capacity" >= 1),
  ADD CONSTRAINT "lecture_fee_nonnegative" CHECK ("feeAmount" >= 0),
  ADD CONSTRAINT "lecture_occupied_range" CHECK ("occupiedCount" >= 0 AND "occupiedCount" <= "capacity"),
  ADD CONSTRAINT "lecture_confirmed_range" CHECK ("confirmedCount" >= 0 AND "confirmedCount" <= "occupiedCount");

ALTER TABLE "registrations"
  ADD CONSTRAINT "registration_price_nonnegative" CHECK ("priceSnapshot" >= 0);

ALTER TABLE "payments"
  ADD CONSTRAINT "payment_amount_nonnegative" CHECK ("amount" >= 0);
