import { SofaDesign, SofaStyle } from "@prisma/client";

import { kPrisma } from ".";

export type SofaStyleRecord = Omit<SofaStyle, "metadata"> & {
  metadata?: Record<string, unknown> | null;
};

export type SofaDesignRecord = Omit<SofaDesign, "metadata"> & {
  metadata?: Record<string, unknown> | null;
};

function serializeMetadata(value?: Record<string, unknown> | null) {
  if (!value) {
    return null;
  }
  return JSON.stringify(value);
}

function parseMetadata(raw?: string | null) {
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch (error) {
    return { parseError: String(error), raw };
  }
}

function mapStyle(style: SofaStyle): SofaStyleRecord {
  return {
    ...style,
    metadata: parseMetadata(style.metadata),
  };
}

function mapDesign(design: SofaDesign): SofaDesignRecord {
  return {
    ...design,
    metadata: parseMetadata(design.metadata),
  };
}

export async function upsertSofaStyle(data: {
  slug: string;
  name: string;
  description?: string | null;
  thumbnail?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  const style = await kPrisma.sofaStyle.upsert({
    where: { slug: data.slug },
    update: {
      name: data.name,
      description: data.description,
      thumbnail: data.thumbnail,
      metadata: serializeMetadata(data.metadata),
    },
    create: {
      slug: data.slug,
      name: data.name,
      description: data.description,
      thumbnail: data.thumbnail,
      metadata: serializeMetadata(data.metadata),
    },
  });
  return mapStyle(style);
}

export async function listSofaStyles() {
  const styles = await kPrisma.sofaStyle.findMany({
    orderBy: { createdAt: "asc" },
  });
  return styles.map(mapStyle);
}

export async function getSofaStyle(slug: string) {
  const style = await kPrisma.sofaStyle.findUnique({ where: { slug } });
  return style ? mapStyle(style) : null;
}

export async function getSofaStyleById(id: string) {
  const style = await kPrisma.sofaStyle.findUnique({ where: { id } });
  return style ? mapStyle(style) : null;
}

export async function createSofaDesign(data: {
  styleId: string;
  renderPrompt: string;
  userPrompt?: string | null;
  userPatternData?: string | null;
  userPatternMime?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  const design = await kPrisma.sofaDesign.create({
    data: {
      styleId: data.styleId,
      renderPrompt: data.renderPrompt,
      userPrompt: data.userPrompt,
      userPatternData: data.userPatternData,
      userPatternMime: data.userPatternMime,
      metadata: serializeMetadata(data.metadata),
    },
  });
  return mapDesign(design);
}

export async function getSofaDesign(id: string) {
  const design = await kPrisma.sofaDesign.findUnique({ where: { id } });
  return design ? mapDesign(design) : null;
}

export async function updateSofaDesign(
  id: string,
  data: Partial<{
    status: string;
    renderImagePath: string | null;
    fabricImagePath: string | null;
    metadata: Record<string, unknown> | null;
  }>
) {
  const design = await kPrisma.sofaDesign.update({
    where: { id },
    data: {
      status: data.status,
      renderImagePath: data.renderImagePath,
      fabricImagePath: data.fabricImagePath,
      metadata:
        data.metadata !== undefined
          ? serializeMetadata(data.metadata)
          : undefined,
    },
  });
  return mapDesign(design);
}
