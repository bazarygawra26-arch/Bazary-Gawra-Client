import 'server-only';
import { Exhibition } from '../../../types';

export const fallbackExhibitions: Exhibition[] = [];

export async function findExhibitions(): Promise<Exhibition[]> {
  return fallbackExhibitions;
}

export async function findExhibitionBySlug(slug: string): Promise<Exhibition | null> {
  const normalized = slug?.toLowerCase()?.trim();
  if (!normalized || fallbackExhibitions.length === 0) return null;

  const match = fallbackExhibitions.find(
    (e) =>
      e.slug.toLowerCase() === normalized ||
      e.id.toLowerCase() === normalized ||
      normalized.includes(e.slug.toLowerCase()) ||
      e.slug.toLowerCase().includes(normalized)
  );

  return match || null;
}
