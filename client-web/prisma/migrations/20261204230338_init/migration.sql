-- CreateTable
CREATE TABLE "ColdRoom" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "site" TEXT NOT NULL,
    "zone" TEXT NOT NULL,
    "storageType" TEXT NOT NULL,
    "lengthM" REAL NOT NULL,
    "widthM" REAL NOT NULL,
    "heightM" REAL NOT NULL,
    "capacityKg" INTEGER NOT NULL,
    "coolingSystem" TEXT NOT NULL,
    "compressorRef" TEXT NOT NULL,
    "tempMin" REAL NOT NULL,
    "tempMax" REAL NOT NULL,
    "humidityMin" REAL NOT NULL,
    "humidityMax" REAL NOT NULL,
    "allowedCategories" TEXT NOT NULL,
    "allowedProducts" TEXT NOT NULL,
    "sensors" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SensorReading" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roomId" TEXT NOT NULL,
    "recordedAt" DATETIME NOT NULL,
    "temperature" REAL NOT NULL,
    "humidity" REAL NOT NULL,
    "powerOn" BOOLEAN NOT NULL DEFAULT true,
    "doorOpen" BOOLEAN NOT NULL DEFAULT false,
    "coolingOn" BOOLEAN NOT NULL DEFAULT true,
    "compressorOn" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "SensorReading_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "ColdRoom" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Batch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "lotCode" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "product" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "receivedAt" DATETIME NOT NULL,
    "receivedKg" REAL NOT NULL,
    "unitsReceived" INTEGER NOT NULL,
    "unitLabel" TEXT NOT NULL,
    "expiryDate" DATETIME,
    "expiryApproved" BOOLEAN NOT NULL DEFAULT false,
    "shelfLifeDays" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Batch_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Batch_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "ColdRoom" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "batchId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantityKg" REAL NOT NULL,
    "units" INTEGER NOT NULL,
    "note" TEXT,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMovement_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "roomId" TEXT NOT NULL,
    "batchId" TEXT,
    "type" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "context" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" DATETIME,
    CONSTRAINT "Alert_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "ColdRoom" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Alert_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "Batch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DemoRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "roomsRange" TEXT NOT NULL,
    "productTypes" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "ColdRoom_code_key" ON "ColdRoom"("code");

-- CreateIndex
CREATE INDEX "SensorReading_roomId_recordedAt_idx" ON "SensorReading"("roomId", "recordedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_name_key" ON "Supplier"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Batch_lotCode_key" ON "Batch"("lotCode");

-- CreateIndex
CREATE INDEX "Batch_category_idx" ON "Batch"("category");

-- CreateIndex
CREATE INDEX "StockMovement_batchId_idx" ON "StockMovement"("batchId");

-- CreateIndex
CREATE INDEX "Alert_resolvedAt_createdAt_idx" ON "Alert"("resolvedAt", "createdAt");

-- CreateIndex
CREATE INDEX "DemoRequest_email_createdAt_idx" ON "DemoRequest"("email", "createdAt");
