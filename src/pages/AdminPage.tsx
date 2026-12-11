import { ReactNode, useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { isNotFound } from '../api/client';
import {
  getAdminFamilies,
  getAdminMetrics,
  getAdminUsers,
  type AdminFamily,
  type AdminUser,
  type WindowedCount,
} from '../api/admin';
import { SectionLabel, EmptyState } from '../components/profile/ColumnParts';
import { StatTile, StatTileRow } from '../components/profile/StatTiles';
import Pager from '../components/Pager';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import NotFound from './NotFound';

const PAGE_SIZE = 50;

/** Reads a page number from `?<name>=`, falling back to 1 for anything missing or invalid. */
function pageFromParams(params: URLSearchParams, name: string): number {
  const n = Number.parseInt(params.get(name) ?? '', 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString();

/**
 * Loads one admin resource. A 404 means admin was revoked mid-session (the
 * admin API answers non-admins with 404), so it calls `onRevoked` instead of
 * showing an error.
 */
function useAdminData<T>(fetcher: () => Promise<T>, onRevoked: () => void, errorMessage: string) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetcher()
      .then(d => { if (!cancelled) setData(d); })
      .catch((e: unknown) => {
        if (cancelled) return;
        if (isNotFound(e)) onRevoked();
        else setError(errorMessage);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fetcher, onRevoked, errorMessage]);

  return { data, loading, error };
}

function ErrorText({ children }: { children: ReactNode }) {
  return <p className="mb-4" style={{ color: 'var(--accent-hex)' }}>{children}</p>;
}

/** Small muted line under a section label, e.g. "Page 1 of 3 · 120 users". */
function MetaLine({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3" style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 12, color: 'var(--g-muted)' }}>
      {children}
    </p>
  );
}

/** Total / last 7 days / last 30 days, as one three-cell row. */
function WindowedTiles({ counts, loading }: { counts: WindowedCount | undefined; loading: boolean }) {
  const cells = [
    { label: 'Total', value: counts?.total ?? '—' },
    { label: 'Last 7 days', value: counts?.last_7d ?? '—' },
    { label: 'Last 30 days', value: counts?.last_30d ?? '—' },
  ];
  return (
    <StatTileRow columns={3}>
      {cells.map(c => <StatTile key={c.label} label={c.label} value={c.value} loading={loading} />)}
    </StatTileRow>
  );
}

/** Sub-heading inside a stat group ("User-created", "Imported"). */
function SubLabel({ children }: { children: ReactNode }) {
  return (
    <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 12, color: 'var(--g-muted)', marginBottom: 6 }}>
      {children}
    </p>
  );
}

interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  /** Right-aligned on desktop. */
  numeric?: boolean;
  /** The card title on mobile, shown without a label. */
  primary?: boolean;
}

interface AdminTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading: boolean;
  empty: string;
}

/**
 * One markup for both layouts: a table on desktop, and below md each row is a
 * stacked card with the column header as a label (no horizontal scroll).
 */
function AdminTable<T>({ columns, rows, rowKey, loading, empty }: AdminTableProps<T>) {
  if (loading) {
    return (
      <div className="space-y-2 mb-3">
        {[0, 1, 2].map(i => <Skeleton key={i} className="h-10 w-full" />)}
      </div>
    );
  }
  if (rows.length === 0) return <div className="mb-3"><EmptyState>{empty}</EmptyState></div>;

  const border = { borderColor: 'var(--g-border)' };
  return (
    <table className="w-full border-collapse mb-3 max-md:block" style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 14 }}>
      <thead className="max-md:hidden">
        <tr>
          {columns.map(col => (
            <th
              key={col.header}
              scope="col"
              className={`px-3 py-2 border-b font-medium ${col.numeric ? 'text-right' : 'text-left'}`}
              style={{ ...border, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--g-muted)' }}
            >
              {col.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="max-md:block max-md:space-y-2">
        {rows.map(row => (
          <tr key={rowKey(row)} className="max-md:block max-md:border max-md:rounded-md max-md:p-3" style={border}>
            {columns.map(col => (
              <td
                key={col.header}
                data-label={col.primary ? undefined : col.header}
                className={[
                  'px-3 py-2 border-b align-middle',
                  col.numeric ? 'md:text-right tabular-nums' : '',
                  'max-md:border-b-0 max-md:px-0 max-md:py-0.5 max-md:flex max-md:justify-between max-md:gap-3',
                  col.primary
                    ? 'max-md:mb-1'
                    : 'max-md:before:content-[attr(data-label)] max-md:before:text-[10px] max-md:before:uppercase max-md:before:tracking-wider max-md:before:text-muted-foreground',
                ].join(' ')}
                style={border}
              >
                {col.cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Name with optional badges; the name wraps rather than overflowing. */
function NameCell({ name, badges }: { name: ReactNode; badges: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 min-w-0">
      <span className="min-w-0 break-words">{name}</span>
      {badges}
    </div>
  );
}

const userColumns: Column<AdminUser>[] = [
  {
    header: 'Username',
    primary: true,
    cell: u => (
      <NameCell
        name={<Link to={`/users/${encodeURIComponent(u.uid)}`} style={{ color: 'var(--g-primary)' }}>{u.username}</Link>}
        badges={<>
          {u.is_admin && <Badge>admin</Badge>}
          {u.is_system && <Badge variant="outline">system</Badge>}
        </>}
      />
    ),
  },
  { header: 'Joined', cell: u => formatDate(u.created_at) },
];

const familyColumns: Column<AdminFamily>[] = [
  {
    header: 'Name',
    primary: true,
    cell: f => <NameCell name={f.name || '—'} badges={f.is_system && <Badge variant="outline">system</Badge>} />,
  },
  { header: 'Members', numeric: true, cell: f => f.member_count },
  { header: 'Recipes', numeric: true, cell: f => f.recipe_count },
  { header: 'Created', cell: f => formatDate(f.created_at) },
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function AdminPage() {
  const { token, refreshMe } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const usersPage = pageFromParams(searchParams, 'users_page');
  const familiesPage = pageFromParams(searchParams, 'families_page');
  const [revoked, setRevoked] = useState(false);

  const onRevoked = useCallback(() => {
    setRevoked(true);
    void refreshMe();
  }, [refreshMe]);

  const fetchMetrics = useCallback(() => getAdminMetrics(token ?? ''), [token]);
  const fetchUsers = useCallback(() => getAdminUsers(token ?? '', usersPage, PAGE_SIZE), [token, usersPage]);
  const fetchFamilies = useCallback(() => getAdminFamilies(token ?? '', familiesPage, PAGE_SIZE), [token, familiesPage]);

  const metrics = useAdminData(fetchMetrics, onRevoked, 'Failed to load metrics');
  const users = useAdminData(fetchUsers, onRevoked, 'Failed to load users');
  const families = useAdminData(fetchFamilies, onRevoked, 'Failed to load families');

  if (revoked) return <NotFound />;

  const setPage = (name: string, p: number) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (p > 1) next.set(name, String(p));
      else next.delete(name);
      return next;
    });
  };

  const m = metrics.data;
  const usersTotal = users.data?.total ?? 0;
  const usersPages = Math.ceil(usersTotal / PAGE_SIZE);
  const familiesTotal = families.data?.total ?? 0;
  const familiesPages = Math.ceil(familiesTotal / PAGE_SIZE);

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <header className="mb-8">
        <p style={{ fontFamily: 'Lora, Georgia, serif', fontSize: 10.5, letterSpacing: '1.6px', textTransform: 'uppercase', color: 'var(--g-muted)', marginBottom: 4 }}>
          admin
        </p>
        <h1 style={{ fontFamily: 'Cinzel, serif', fontSize: 26, fontWeight: 600, margin: 0 }}>Overview</h1>
      </header>

      {/* Metrics */}
      {metrics.error && <ErrorText>{metrics.error}</ErrorText>}
      <div className="grid grid-cols-1 md:grid-cols-[3fr_1fr] gap-6 mb-6">
        <section>
          <SectionLabel>Users</SectionLabel>
          <WindowedTiles counts={m?.users} loading={metrics.loading} />
        </section>
        <section>
          <SectionLabel>Families</SectionLabel>
          <StatTileRow columns={1}>
            <StatTile label="Total" value={m?.families.total ?? '—'} loading={metrics.loading} />
          </StatTileRow>
        </section>
      </div>
      <section className="mb-10">
        <SectionLabel>Recipes</SectionLabel>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <SubLabel>User-created</SubLabel>
            <WindowedTiles counts={m?.user_recipes} loading={metrics.loading} />
          </div>
          <div>
            <SubLabel>Imported</SubLabel>
            <WindowedTiles counts={m?.imported_recipes} loading={metrics.loading} />
          </div>
        </div>
      </section>

      {/* Users list */}
      <section className="mb-10">
        <SectionLabel>Users</SectionLabel>
        {users.error && <ErrorText>{users.error}</ErrorText>}
        {users.data && !users.loading && (
          <MetaLine>Page {usersPage} of {Math.max(usersPages, 1)} · {plural(usersTotal, 'user', 'users')}</MetaLine>
        )}
        <AdminTable
          columns={userColumns}
          rows={users.data?.items ?? []}
          rowKey={u => u.uid}
          loading={users.loading}
          empty="No users on this page."
        />
        <Pager page={usersPage} totalPages={usersPages} onChange={p => setPage('users_page', p)} />
      </section>

      {/* Families table */}
      <section className="mb-10">
        <SectionLabel>Families</SectionLabel>
        {families.error && <ErrorText>{families.error}</ErrorText>}
        {families.data && !families.loading && (
          <MetaLine>
            Page {familiesPage} of {Math.max(familiesPages, 1)}
            {m && <> · {plural(m.families.total, 'family', 'families')} (excluding system)</>}
          </MetaLine>
        )}
        <AdminTable
          columns={familyColumns}
          rows={families.data?.items ?? []}
          rowKey={f => f.fid}
          loading={families.loading}
          empty="No families on this page."
        />
        <Pager page={familiesPage} totalPages={familiesPages} onChange={p => setPage('families_page', p)} />
      </section>
    </div>
  );
}
