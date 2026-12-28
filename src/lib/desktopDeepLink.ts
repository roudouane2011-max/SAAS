import type { NavTab } from '../types';

/**
 * Desktop-shell deep link (2026-12-28): each lightweight desktop installer
 * opens https://cloud.elgoleadevl.com/?desktop=<programId> in its own app
 * window. The platform lands the customer directly on that program's
 * module and titles the window with the program identity.
 *
 * Mapping notes (owner decisions already in force):
 * - schools -> school_saas_pro (the old 'schools' tab is blocked; SaaS Pro
 *   is its replacement).
 * - spareparts -> auto_parts (the dedicated spare-parts module, not the
 *   blocked legacy 'retail' POS).
 * - electro -> commerce_pro (ElectroMeublePro runs on the unified commerce
 *   core with the furniture_decor vertical on the tenant).
 * Unknown program ids fall back to the normal dashboard landing.
 */
export const DESKTOP_PROGRAM_TABS: Record<string, { tab: NavTab; title: string }> = {
  gaming: { tab: 'gaming', title: 'EL GOLEA Gaming — إل قوليا غيمنغ' },
  schools: { tab: 'school_saas_pro', title: 'EL GOLEA Schools — مدارس القليعة' },
  spareparts: { tab: 'auto_parts', title: 'SparePartsPro — قطع الغيار برو' },
  accounting: { tab: 'accounting', title: 'EL GOLEA Accounting — محاسبة القليعة' },
  electro: { tab: 'commerce_pro', title: 'ElectroMeublePro — إلكترو موبل برو' },
};

export function desktopProgramFromSearch(search: string): { tab: NavTab; title: string } | null {
  try {
    const id = new URLSearchParams(search).get('desktop')?.trim().toLowerCase();
    return (id && DESKTOP_PROGRAM_TABS[id]) || null;
  } catch {
    return null;
  }
}
