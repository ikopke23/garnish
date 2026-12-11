import { apiFetch } from './client';
import { type Paged } from './users';

/** New-row counts: all time, and created in the last 7 and 30 days. */
export interface WindowedCount {
  total: number;
  last_7d: number;
  last_30d: number;
}

/** Site totals. System users and families are already excluded by the server. */
export interface AdminMetrics {
  users: WindowedCount;
  user_recipes: WindowedCount;
  imported_recipes: WindowedCount;
  families: { total: number };
}

export interface AdminUser {
  uid: string;
  username: string;
  created_at: string;
  is_admin: boolean;
  is_system: boolean;
}

export interface AdminFamily {
  fid: string;
  name: string;
  created_at: string;
  is_system: boolean;
  member_count: number;
  recipe_count: number;
}

function pageQuery(page: number, pageSize: number): string {
  return new URLSearchParams({ page: String(page), page_size: String(pageSize) }).toString();
}

export async function getAdminMetrics(token: string): Promise<AdminMetrics> {
  return apiFetch('/admin/metrics', {}, token);
}

/** Every user, system accounts included, newest first. */
export async function getAdminUsers(token: string, page = 1, pageSize = 50): Promise<Paged<AdminUser>> {
  return apiFetch(`/admin/users?${pageQuery(page, pageSize)}`, {}, token);
}

/** Every family, system families included, newest first. */
export async function getAdminFamilies(token: string, page = 1, pageSize = 50): Promise<Paged<AdminFamily>> {
  return apiFetch(`/admin/families?${pageQuery(page, pageSize)}`, {}, token);
}
