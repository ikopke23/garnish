import { useState, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import {
  getMe,
  getMeStats,
  getMeRecipes,
  getMeStories,
  getMeFamilies,
  patchMe,
  type MeUser,
  type UserStats,
  type FamilyWithMeta,
} from '../api/me';
import { type Recipe } from '../api/recipes';
import { type Story } from '../api/stories';
import ProfileHeader from '../components/profile/ProfileHeader';
import StatsStrip from '../components/profile/StatsStrip';
import RecipeListColumn from '../components/profile/RecipeListColumn';
import StoryListColumn from '../components/profile/StoryListColumn';
import { SectionLabel } from '../components/profile/ColumnParts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { usernameError } from '../utils/username';

export default function UserProfile() {
  const { user, token, login } = useAuth();

  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<MeUser | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [families, setFamilies] = useState<FamilyWithMeta[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Edit dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    Promise.all([
      getMe(token),
      getMeStats(token),
      getMeRecipes(token, 4, 'times_cooked'),
      getMeStories(token, 2),
      getMeFamilies(token),
    ])
      .then(([meData, statsData, recipesData, storiesData, familiesData]) => {
        setMe(meData);
        setStats(statsData);
        setRecipes(recipesData);
        setStories(storiesData);
        setFamilies(familiesData);
      })
      .catch(() => setError('Failed to load your profile'))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      {error && <p className="mb-4" style={{ color: 'var(--accent-hex)' }}>{error}</p>}

      <ProfileHeader
        name={me?.username ?? user?.username}
        createdAt={me?.created_at}
        eyebrow="your profile"
        loading={loading}
        actions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { setEditUsername(me?.username ?? ''); setDialogOpen(true); }}
          >
            Edit profile
          </Button>
        }
      />

      <StatsStrip stats={stats} loading={loading} />

      {/* Favorite spotlight */}
      {!loading && stats?.favorite_recipe_rid && (
        <Card
          className="mb-6"
          style={{
            borderLeft: '4px solid var(--g-primary)',
            background: 'color-mix(in oklab, var(--g-primary) 8%, var(--g-card))',
          }}
        >
          <CardContent className="flex items-center gap-4 p-4">
            <div
              style={{
                width: 60,
                height: 60,
                flexShrink: 0,
                borderRadius: 4,
                background: 'color-mix(in oklab, var(--g-primary) 15%, var(--g-bg))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <span style={{ fontFamily: 'Cinzel, serif', fontSize: 22, color: 'var(--g-primary)' }}>★</span>
            </div>
            <div className="flex-1">
              <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 10.5, letterSpacing: '1.6px', textTransform: 'uppercase', color: 'var(--g-muted)', marginBottom: 2 }}>
                most cooked
              </p>
              <p style={{ fontFamily: 'Cinzel, serif', fontSize: 17, fontWeight: 600, margin: 0 }}>
                {stats.favorite_recipe_name}
              </p>
              <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 12, color: 'var(--g-muted)', marginTop: 2 }}>
                Cooked {stats.favorite_recipe_times_cooked}×
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <a href={`/recipes/${stats.favorite_recipe_rid}`}>Open →</a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Two-column: Recipes + Stories */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <RecipeListColumn recipes={recipes} loading={loading} />
        <StoryListColumn stories={stories} loading={loading} />
      </div>

      {/* Family chips */}
      {!loading && families.length > 0 && (
        <div className="mb-6">
          <SectionLabel>Families</SectionLabel>
          <div className="flex flex-wrap gap-2">
            {families.map(f => (
              <a key={f.fid} href="/family" className="no-underline">
                <div
                  style={{
                    fontFamily: 'Cinzel, serif',
                    fontSize: 12,
                    fontWeight: 500,
                    background: 'color-mix(in oklab, var(--g-primary) 10%, var(--g-bg))',
                    color: 'var(--g-primary)',
                    border: '1px solid color-mix(in oklab, var(--g-primary) 30%, transparent)',
                    borderRadius: 20,
                    padding: '4px 12px',
                  }}
                >
                  {f.name}
                  <span style={{ marginLeft: 6, color: 'var(--g-muted)', fontSize: 10 }}>{f.member_count} members</span>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Edit profile dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditError(null); }}
      >
        <DialogContent style={{ borderRadius: 8, boxShadow: '0 20px 60px rgba(0,0,0,0.4)' }}>
          <DialogHeader>
            <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 10.5, letterSpacing: '1.6px', textTransform: 'uppercase', color: 'var(--g-muted)' }}>
              Edit profile
            </p>
            <DialogTitle style={{ fontFamily: 'Cinzel, serif', fontSize: 20, fontWeight: 600 }}>
              Change username
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label
                style={{
                  fontFamily: 'Cinzel, serif',
                  fontSize: 10.5,
                  letterSpacing: '1.5px',
                  textTransform: 'uppercase',
                  color: 'var(--g-muted)',
                  display: 'block',
                  marginBottom: 6,
                }}
              >
                Username
              </label>
              <Input
                value={editUsername}
                onChange={e => { setEditUsername(e.target.value); setEditError(null); }}
                placeholder="Enter new username"
                style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 13 }}
              />
              {editUsername.trim() && usernameError(editUsername) && (
                <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 12, color: 'var(--g-muted)', marginTop: 6 }}>
                  {usernameError(editUsername)}
                </p>
              )}
            </div>
            {editError && (
              <Alert variant="destructive">
                <AlertDescription>{editError}</AlertDescription>
              </Alert>
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button
              disabled={editSaving || usernameError(editUsername) !== null}
              onClick={async () => {
                setEditSaving(true);
                setEditError(null);
                try {
                  const { token: newToken, ...updated } = await patchMe(token!, editUsername.trim());
                  setMe(updated);
                  if (newToken) login(newToken);
                  setDialogOpen(false);
                } catch (err: unknown) {
                  const e = err as { status?: number; message?: string };
                  if (e?.status === 409 || e?.message?.includes('409')) {
                    setEditError('Username already taken');
                  } else {
                    setEditError('Failed to save — try again');
                  }
                } finally {
                  setEditSaving(false);
                }
              }}
            >
              {editSaving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
