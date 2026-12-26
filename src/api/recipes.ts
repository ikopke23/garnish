import { apiFetch, apiFetchVoid } from './client';

export interface RecipeIngredient {
  iid?: string;
  name: string;
  quantity: number;
  unit: string;
  section?: string;
  position?: number;
}

export interface IngredientGroup {
  label: string;
  ingredients: RecipeIngredient[];
}

export interface RecipeEquipment {
  eid?: string;
  name: string;
}

export interface RecipeSection {
  section_id?: string;
  title: string;
  steps: string[];
}

export interface Recipe {
  rid: string;
  author_uid: string;
  author_username?: string;
  name: string;
  sections: RecipeSection[];
  prep_time: number;
  cook_time: number;
  servings: number;
  story_id?: string;
  disable_story: boolean;
  ingredients: RecipeIngredient[];
  equipment: RecipeEquipment[];
  created_at: string;
  is_public: boolean;
  /** The non-system families this recipe is shared with (detail reads only). */
  family_ids?: string[];
  calories: number;
  carbs: number;
  proteins: number;
  fats: number;
  times_cooked?: number;
  match_count?: number;
  source?: string;
  external_id?: string;
}

export interface RecipePayload {
  name: string;
  sections: RecipeSection[];
  prep_time: number;
  cook_time: number;
  servings: number;
  ingredients: RecipeIngredient[];
  equipment: RecipeEquipment[];
  is_public?: boolean;
  calories: number;
  carbs: number;
  proteins: number;
  fats: number;
  source?: string;
}

export async function listRecipes(token: string | null, name?: string, ingredients?: string[], family?: string): Promise<Recipe[]> {
  const params = new URLSearchParams();
  if (name) params.set('name', name);
  ingredients?.forEach(i => params.append('ingredient', i));
  if (family) params.set('family', family);
  return apiFetch(`/recipes?${params}`, {}, token);
}

/**
 * Fetches one recipe. The token is required for anything not shared with the
 * Public family: the backend treats a request with no Authorization header as
 * anonymous and answers 404, even for the recipe's own author.
 */
export async function getRecipe(rid: string, token: string | null): Promise<Recipe> {
  return apiFetch(`/recipes/${rid}`, {}, token);
}

export async function createRecipe(token: string, payload: RecipePayload): Promise<Recipe> {
  return apiFetch('/recipes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, token);
}

export async function updateRecipe(token: string, rid: string, payload: RecipePayload): Promise<Recipe> {
  return apiFetch(`/recipes/${rid}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }, token);
}

export async function deleteRecipe(token: string, rid: string): Promise<void> {
  return apiFetchVoid(`/recipes/${rid}`, { method: 'DELETE' }, token);
}

export async function assignStory(token: string, rid: string, storyId: string | null, disableStory: boolean): Promise<void> {
  return apiFetchVoid(`/recipes/${rid}/story`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ story_id: storyId, disable_story: disableStory }),
  }, token);
}
