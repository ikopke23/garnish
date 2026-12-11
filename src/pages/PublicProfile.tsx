import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { isNotFound } from '../api/client';
import {
  getUser,
  getUserRecipes,
  getUserStats,
  type Paged,
  type PublicProfile as PublicProfileData,
  type PublicUserStats,
} from '../api/users';
import { type Recipe } from '../api/recipes';
import { getUserStories, type Story } from '../api/stories';
import ProfileHeader from '../components/profile/ProfileHeader';
import StatsStrip from '../components/profile/StatsStrip';
import RecipeListColumn from '../components/profile/RecipeListColumn';
import StoryListColumn from '../components/profile/StoryListColumn';
import Pager from '../components/Pager';
import { Button } from '@/components/ui/button';
import NotFound from './NotFound';

const PAGE_SIZE = 50;

/** Reads `?page=`, falling back to 1 for anything missing or invalid. */
function pageFromParams(params: URLSearchParams): number {
  const n = Number.parseInt(params.get('page') ?? '', 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

export default function PublicProfile() {
  const { uid = '' } = useParams<{ uid: string }>();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const page = pageFromParams(searchParams);

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [stats, setStats] = useState<PublicUserStats | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recipesLoading, setRecipesLoading] = useState(true);
  const [recipes, setRecipes] = useState<Paged<Recipe> | null>(null);
  const [recipesError, setRecipesError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setError(null);
    Promise.all([getUser(uid), getUserStats(uid), getUserStories(uid)])
      .then(([profileData, statsData, storiesData]) => {
        if (cancelled) return;
        setProfile(profileData);
        setStats(statsData);
        setStories(storiesData ?? []);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (isNotFound(e)) setNotFound(true);
        else setError('Failed to load this profile');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [uid]);

  useEffect(() => {
    let cancelled = false;
    setRecipesLoading(true);
    setRecipesError(null);
    getUserRecipes(uid, page, PAGE_SIZE)
      .then(data => { if (!cancelled) setRecipes(data); })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (isNotFound(e)) setNotFound(true);
        else setRecipesError('Failed to load recipes');
      })
      .finally(() => { if (!cancelled) setRecipesLoading(false); });
    return () => { cancelled = true; };
  }, [uid, page]);

  if (notFound) return <NotFound />;

  const total = recipes?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const goToPage = (p: number) => {
    setSearchParams(p > 1 ? { page: String(p) } : {});
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      {error && <p className="mb-4" style={{ color: 'var(--accent-hex)' }}>{error}</p>}

      <ProfileHeader
        name={profile?.username}
        createdAt={profile?.created_at}
        eyebrow="profile"
        loading={loading}
        badge={profile?.is_system && (
          <span
            className="inline-block"
            style={{
              fontFamily: 'Lora, Georgia, serif',
              fontSize: 10.5,
              letterSpacing: '1.2px',
              textTransform: 'uppercase',
              color: 'var(--g-muted)',
              border: '1px solid var(--g-border)',
              borderRadius: 20,
              padding: '2px 10px',
            }}
          >
            System account · imported recipes
          </span>
        )}
        actions={user && profile && user.uid === profile.uid && (
          <Button variant="ghost" size="sm" asChild>
            <Link to="/profile">Edit your profile</Link>
          </Button>
        )}
      />

      <StatsStrip stats={stats} loading={loading} />

      {/* Two-column: Recipes + Stories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <RecipeListColumn
          recipes={recipes?.items ?? []}
          loading={recipesLoading}
          footer={
            <>
              {recipesError && <p className="mt-2" style={{ color: 'var(--accent-hex)' }}>{recipesError}</p>}
              {!recipesLoading && total > 0 && (
                <p className="mt-2" style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 12, color: 'var(--g-muted)' }}>
                  {total} {total === 1 ? 'public recipe' : 'public recipes'}
                </p>
              )}
              <Pager page={page} totalPages={totalPages} onChange={goToPage} />
            </>
          }
        />
        <StoryListColumn stories={stories} loading={loading} />
      </div>
    </div>
  );
}
