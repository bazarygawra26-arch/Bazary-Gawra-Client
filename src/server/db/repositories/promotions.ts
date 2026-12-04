import 'server-only';
import { supabaseAdmin } from '../supabaseAdmin';
import { Promotion } from '../../../types';

export const fallbackPromotions: Promotion[] = [];

export async function findPromotions(): Promise<Promotion[]> {
  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from('promotions')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (!error && Array.isArray(data) && data.length > 0) {
        return data as Promotion[];
      }
    } catch {
      // Quiet fallback when promotions table is absent
    }
  }

  return fallbackPromotions;
}
