-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "hederaAccountId" TEXT,
    "hederaPrivateKey" TEXT,
    "youtubeChannelId" TEXT,
    "youtubeChannelName" TEXT,
    "youtubeAccessToken" TEXT,
    "youtubeRefreshToken" TEXT,
    "youtubeTokenExpiresAt" TIMESTAMP(3),
    "revenueSplitCreator" INTEGER NOT NULL DEFAULT 70,
    "revenueSplitClipper" INTEGER NOT NULL DEFAULT 25,
    "revenueSplitPlatform" INTEGER NOT NULL DEFAULT 5,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "streams" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "youtubeVideoId" TEXT NOT NULL,
    "title" TEXT,
    "thumbnailUrl" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "hederaTopicId" TEXT,
    "totalFingerprints" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "streams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fingerprints" (
    "id" TEXT NOT NULL,
    "streamId" TEXT NOT NULL,
    "timestampOffset" INTEGER NOT NULL,
    "audioHash" TEXT NOT NULL,
    "visualHash" TEXT NOT NULL,
    "combinedHash" TEXT NOT NULL,
    "hederaMessageId" TEXT,
    "hederaSequenceNumber" BIGINT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fingerprints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detections" (
    "id" TEXT NOT NULL,
    "streamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "youtubeShortsId" TEXT NOT NULL,
    "youtubeShortsUrl" TEXT NOT NULL,
    "clipperChannelName" TEXT,
    "clipperChannelId" TEXT,
    "matchConfidence" DECIMAL(5,2) NOT NULL,
    "matchedFingerprintId" TEXT,
    "viewsCount" INTEGER NOT NULL DEFAULT 0,
    "estimatedRevenue" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "thumbnailUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "detections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claims" (
    "id" TEXT NOT NULL,
    "detectionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "smartContractId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "deadline" TIMESTAMP(3) NOT NULL,
    "totalRevenue" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "creatorShare" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "clipperShare" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "platformShare" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "hederaTransactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "claims_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_youtubeChannelId_key" ON "users"("youtubeChannelId");

-- CreateIndex
CREATE UNIQUE INDEX "streams_youtubeVideoId_key" ON "streams"("youtubeVideoId");

-- CreateIndex
CREATE INDEX "streams_userId_idx" ON "streams"("userId");

-- CreateIndex
CREATE INDEX "streams_youtubeVideoId_idx" ON "streams"("youtubeVideoId");

-- CreateIndex
CREATE INDEX "streams_status_idx" ON "streams"("status");

-- CreateIndex
CREATE INDEX "fingerprints_streamId_idx" ON "fingerprints"("streamId");

-- CreateIndex
CREATE INDEX "fingerprints_combinedHash_idx" ON "fingerprints"("combinedHash");

-- CreateIndex
CREATE UNIQUE INDEX "detections_youtubeShortsId_key" ON "detections"("youtubeShortsId");

-- CreateIndex
CREATE INDEX "detections_streamId_idx" ON "detections"("streamId");

-- CreateIndex
CREATE INDEX "detections_userId_idx" ON "detections"("userId");

-- CreateIndex
CREATE INDEX "detections_status_idx" ON "detections"("status");

-- CreateIndex
CREATE UNIQUE INDEX "claims_detectionId_key" ON "claims"("detectionId");

-- CreateIndex
CREATE INDEX "claims_userId_idx" ON "claims"("userId");

-- CreateIndex
CREATE INDEX "claims_status_idx" ON "claims"("status");

-- AddForeignKey
ALTER TABLE "streams" ADD CONSTRAINT "streams_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fingerprints" ADD CONSTRAINT "fingerprints_streamId_fkey" FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detections" ADD CONSTRAINT "detections_streamId_fkey" FOREIGN KEY ("streamId") REFERENCES "streams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detections" ADD CONSTRAINT "detections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detections" ADD CONSTRAINT "detections_matchedFingerprintId_fkey" FOREIGN KEY ("matchedFingerprintId") REFERENCES "fingerprints"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_detectionId_fkey" FOREIGN KEY ("detectionId") REFERENCES "detections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
