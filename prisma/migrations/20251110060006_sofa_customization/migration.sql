-- CreateTable
CREATE TABLE "SofaStyle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "thumbnail" TEXT,
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SofaDesign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "styleId" TEXT NOT NULL,
    "userPrompt" TEXT,
    "userPatternData" TEXT,
    "userPatternMime" TEXT,
    "renderPrompt" TEXT NOT NULL,
    "renderImagePath" TEXT,
    "fabricImagePath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING_RENDER',
    "metadata" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SofaDesign_styleId_fkey" FOREIGN KEY ("styleId") REFERENCES "SofaStyle" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SofaStyle_slug_key" ON "SofaStyle"("slug");
