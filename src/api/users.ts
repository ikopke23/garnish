import { apiFetch } from './client';
import { type Recipe } from './recipes';

export interface CommentWithRecipe {
  cid: string;
  recipe_uid: string;
  recipe_name: string;
  author_uid: string;
  body: string;
  hidden: boolean;
  created_at: string;
}

export interface PublicProfile {
  uid: string;
  username: string;
  created_at: string;
  is_system: boolean;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface PublicUserStats {
  total_recipes: number;
  avg_rating: number | null;
  total_times_cooked: number;
  favorite_recipe_rid: string | null;
  favorite_recipe_name: string | null;
  favorite_recipe_times_cooked: number | null;
  most_reviewed_author_uid: string | null;
  most_reviewed_author_username: string | null;
}

export async function getUserComments(uid: string): Promise<CommentWithRecipe[]> {
  return apiFetch(`/users/${uid}/comments`);
}

export async function getUserStats(uid: string): Promise<PublicUserStats> {
  return apiFetch(`/users/${uid}/stats`);
}

export async function getUser(uid: string): Promise<PublicProfile> {
  return apiFetch(`/users/${encodeURIComponent(uid)}`);
}

/** Public recipes only, newest first. */
export async function getUserRecipes(uid: string, page = 1, pageSize = 50): Promise<Paged<Recipe>> {
  const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
  return apiFetch(`/users/${encodeURIComponent(uid)}/recipes?${params}`);
}
