-- CreateTable
CREATE TABLE "advisors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "bank_accounts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bankName" TEXT NOT NULL,
    "accountType" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "lastFour" TEXT NOT NULL,
    "fullNumber" TEXT NOT NULL,
    "beneficiary" TEXT NOT NULL DEFAULT 'Motores La Victoria, C.A.',
    "swift" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "clients" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fullName" TEXT NOT NULL,
    "cedula" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "residencyType" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "kyc_tokens" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clientId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "ocrDataJson" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kyc_tokens_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "token" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "transactionType" TEXT NOT NULL,
    "templateType" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "advisorId" TEXT NOT NULL,
    "bankAccountId" TEXT NOT NULL,
    "vehicleModel" TEXT NOT NULL,
    "vehicleDetails" TEXT,
    "agreedAmountUsd" REAL NOT NULL,
    "idDocumentPath" TEXT,
    "ocrResultJson" TEXT,
    "ocrStatus" TEXT NOT NULL DEFAULT 'PENDING',
    "kycCacheUsed" BOOLEAN NOT NULL DEFAULT false,
    "biometricSessionId" TEXT,
    "biometricStatus" TEXT,
    "signedPdfPath" TEXT,
    "cryptoStamp" TEXT,
    "signedAt" DATETIME,
    "reconciledAt" DATETIME,
    "advisorNotes" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "requests_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "clients" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "requests_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "advisors" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "requests_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "bank_accounts" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "payment_declarations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT NOT NULL,
    "bankOrigin" TEXT NOT NULL,
    "accountOrigin" TEXT,
    "referenceNumber" TEXT NOT NULL,
    "transactionDate" TEXT NOT NULL,
    "declaredAmount" REAL NOT NULL,
    "voucherPath" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "payment_declarations_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "requests" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "requestId" TEXT,
    "action" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "dataJson" TEXT,
    "ip" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "audit_logs_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "requests" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "advisors_email_key" ON "advisors"("email");

-- CreateIndex
CREATE UNIQUE INDEX "clients_cedula_key" ON "clients"("cedula");

-- CreateIndex
CREATE UNIQUE INDEX "kyc_tokens_clientId_key" ON "kyc_tokens"("clientId");

-- CreateIndex
CREATE UNIQUE INDEX "requests_token_key" ON "requests"("token");

-- CreateIndex
CREATE UNIQUE INDEX "payment_declarations_requestId_key" ON "payment_declarations"("requestId");
