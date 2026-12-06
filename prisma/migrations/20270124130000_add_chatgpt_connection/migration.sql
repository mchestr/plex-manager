-- CreateTable
CREATE TABLE "ChatGPTConnection" (
    "id" TEXT NOT NULL,
    "hostId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 0,
    "clientId" TEXT,
    "subject" TEXT,
    "email" TEXT,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "expiresAt" TIMESTAMP(3),

    CONSTRAINT "ChatGPTConnection_pkey" PRIMARY KEY ("id")
);
