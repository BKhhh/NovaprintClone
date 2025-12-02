-- CreateTable
CREATE TABLE "Filament" (
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "Filament_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "PrintingParameter" (
    "id" TEXT NOT NULL,
    "basePrice" DOUBLE PRECISION NOT NULL DEFAULT 5.00,
    "infill" DOUBLE PRECISION NOT NULL DEFAULT 0.05,
    "wallRate" DOUBLE PRECISION NOT NULL DEFAULT 2.00,
    "timeRate" DOUBLE PRECISION NOT NULL DEFAULT 5.00,

    CONSTRAINT "PrintingParameter_pkey" PRIMARY KEY ("id")
);
