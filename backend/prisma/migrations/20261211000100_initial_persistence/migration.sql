BEGIN;

CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');
CREATE TYPE "BookingStatus" AS ENUM ('CONFIRMED', 'CANCELLED');

CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" VARCHAR(254) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',

    CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "users_email_normalized" CHECK (
        "email" COLLATE "C" ~ '^[!-~]+$' AND "email" = lower("email" COLLATE "C")
    )
);

CREATE TABLE "events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" VARCHAR(32) NOT NULL,
    "name" TEXT NOT NULL,
    "venue" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ticket_price" DECIMAL(12,2) NOT NULL,
    "available_seats" INTEGER NOT NULL,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "events_code_normalized" CHECK ("code" COLLATE "C" ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$'),
    CONSTRAINT "events_ticket_price_valid" CHECK ("ticket_price" >= 0 AND "ticket_price" <> 'NaN'::numeric),
    CONSTRAINT "events_available_seats_nonnegative" CHECK ("available_seats" >= 0)
);

CREATE TABLE "bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "total_price" DECIMAL(22,2) NOT NULL,
    "booked_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bookings_quantity_positive" CHECK ("quantity" > 0),
    CONSTRAINT "bookings_unit_price_valid" CHECK ("unit_price" >= 0 AND "unit_price" <> 'NaN'::numeric),
    CONSTRAINT "bookings_total_matches" CHECK ("total_price" = "unit_price" * "quantity"),
    CONSTRAINT "bookings_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "bookings_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "events_code_key" ON "events"("code");
CREATE INDEX "events_starts_at_id_idx" ON "events"("starts_at", "id");
CREATE INDEX "bookings_owner_id_booked_at_id_idx" ON "bookings"("owner_id", "booked_at" DESC, "id" DESC);
CREATE INDEX "bookings_event_id_idx" ON "bookings"("event_id");

COMMIT;
