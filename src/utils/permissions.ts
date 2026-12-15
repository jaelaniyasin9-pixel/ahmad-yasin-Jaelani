import { ActiveTab, UserRole } from '../types/campaign';

export function isFullAccessRole(role: UserRole): boolean {
  return role === 'calon_kades' || role === 'admin';
}

export function getAllowedTabsForRole(
  role: UserRole,
  options?: { quickCountFieldOpen?: boolean }
): ActiveTab[] {
  if (isFullAccessRole(role)) {
    return ['dashboard', 'dpt', 'target', 'pemilih', 'tim', 'agenda', 'quickcount', 'saksi', 'evoting'];
  }
  const allowFieldQuickCount = options?.quickCountFieldOpen === true;
  if (role === 'saksi') {
    return allowFieldQuickCount ? ['saksi', 'quickcount'] : ['saksi'];
  }
  // kordus & relawan: khusus pendataan pemilih door-to-door (bukan input Quick Count / Real Count saksi)
  return ['pemilih'];
}

export function getDefaultTabForRole(
  role: UserRole,
  options?: { quickCountFieldOpen?: boolean }
): ActiveTab {
  if (isFullAccessRole(role)) return 'dashboard';
  if (role === 'saksi') {
    return options?.quickCountFieldOpen === true ? 'quickcount' : 'saksi';
  }
  return 'pemilih';
}

export function canAccessTab(
  role: UserRole,
  tab: ActiveTab,
  options?: { quickCountFieldOpen?: boolean }
): boolean {
  return getAllowedTabsForRole(role, options).includes(tab);
}

export function getRoleDisplayLabel(role: UserRole): string {
  switch (role) {
    case 'calon_kades':
      return 'Calon Kades (Akses Penuh)';
    case 'admin':
      return 'Admin Posko (Akses Penuh)';
    case 'kordus':
      return 'Kordus (Input Pemilih)';
    case 'relawan':
      return 'Relawan (Input Pemilih)';
    case 'saksi':
      return 'Saksi TPS (Input Suara TPS)';
  }
}
