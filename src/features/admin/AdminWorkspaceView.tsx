import { Activity, BookOpen, Megaphone, Shield, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { announcementInputSchema, sanitizeId, subjectInputSchema } from '../../schemas/validation';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider } from '../../services/data/dataProvider';
import { useAppStore } from '../../stores/appStore';
import type {
  AccountStatus,
  Announcement,
  AuditEvent,
  Course,
  EducationLevel,
  Subject,
  UserProfile,
  UserRole,
} from '../../types/domain';

export function AdminWorkspaceView() {
  const { profile } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const navigate = useAppStore((s) => s.navigate);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tab, setTab] = useState<'overview' | 'users' | 'subjects' | 'audit'>('overview');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [userSearch, setUserSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [pendingRoleChange, setPendingRoleChange] = useState<{
    uid: string;
    name: string;
    role: UserRole;
    status: AccountStatus;
  } | null>(null);

  const [newSubjectName, setNewSubjectName] = useState('');
  const [newSubjectDesc, setNewSubjectDesc] = useState('');
  const [newSubjectLevel, setNewSubjectLevel] = useState<EducationLevel>('secondary');

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'students' | 'teachers' | 'parents'>('all');

  const authorized = profile?.role === 'admin';

  const loadAdminData = async () => {
    if (!authorized) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const provider = getDataProvider(dataMode);
    try {
      const [usr, sub, crs, ann, aud] = await Promise.all([
        provider.listAllUsers().catch(() => []),
        provider.listSubjects(true).catch(() => []),
        provider.listCourses({ includeUnpublished: true }).catch(() => []),
        provider.listAnnouncements().catch(() => []),
        provider.listAuditEvents().catch(() => []),
      ]);
      setUsers(usr);
      setSubjects(sub);
      setCourses(crs);
      setAnnouncements(ann);
      setAuditEvents(aud);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, [authorized, dataMode]);

  const roleChartData = useMemo(() => {
    const counts: Record<UserRole, number> = { student: 0, teacher: 0, parent: 0, admin: 0 };
    for (const u of users) {
      counts[u.role] = (counts[u.role] ?? 0) + 1;
    }
    return [
      { role: 'Students', count: counts.student },
      { role: 'Teachers', count: counts.teacher },
      { role: 'Parents', count: counts.parent },
      { role: 'Admins', count: counts.admin },
    ];
  }, [users]);

  if (!authorized) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 text-center space-y-4">
        <Shield className="w-10 h-10 text-sky-600 mx-auto" aria-hidden="true" />
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Platform Administration
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Administrative permissions are verified by Firestore security rules. Sign in with the administrator account or test the Sample Admin Sandbox.
        </p>
        <button
          type="button"
          onClick={() => navigate('account')}
          className="px-5 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
        >
          Go to Authentication
        </button>
      </div>
    );
  }

  const filteredUsers = users.filter((u) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    return u.displayName.toLowerCase().includes(q) || u.role.includes(q) || u.uid.includes(q);
  });

  const confirmUserChange = async () => {
    if (!pendingRoleChange || !profile) return;
    try {
      await getDataProvider(dataMode).updateUserRoleAndStatus(
        pendingRoleChange.uid,
        pendingRoleChange.role,
        pendingRoleChange.status,
        profile.uid,
      );
      pushToast('success', `Updated permissions for ${pendingRoleChange.name}.`);
      setPendingRoleChange(null);
      await loadAdminData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = subjectInputSchema.safeParse({
      name: newSubjectName,
      description: newSubjectDesc,
      educationLevel: newSubjectLevel,
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid subject fields.');
      return;
    }
    const slug = sanitizeId(parsed.data.name);
    try {
      await getDataProvider(dataMode).saveSubject(
        {
          id: `subj-${slug}`,
          name: parsed.data.name,
          slug,
          description: parsed.data.description,
          educationLevel: parsed.data.educationLevel,
          status: 'published',
          order: subjects.length + 1,
          createdBy: profile.uid,
        },
        profile.uid,
      );
      setNewSubjectName('');
      setNewSubjectDesc('');
      pushToast('success', `Subject "${parsed.data.name}" saved.`);
      await loadAdminData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to create subject.');
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = announcementInputSchema.safeParse({
      title: annTitle,
      body: annBody,
      audience: annAudience,
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid announcement.');
      return;
    }
    try {
      await getDataProvider(dataMode).saveAnnouncement({
        id: `ann-${Date.now().toString(36)}`,
        ...parsed.data,
        status: 'published',
        authorId: profile.uid,
        authorName: profile.displayName,
      });
      setAnnTitle('');
      setAnnBody('');
      pushToast('success', 'Announcement published.');
      await loadAdminData();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Announcement publish failed.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Platform Administration
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Manage user roles, configurable academic subjects, announcements, and review security audit logs.
        </p>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Activity },
            { id: 'users', label: 'Users & Roles', icon: Users },
            { id: 'subjects', label: 'Subjects & Announcements', icon: BookOpen },
            { id: 'audit', label: 'Audit Events', icon: Shield },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap ${
                tab === item.id
                  ? 'bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
      ) : tab === 'overview' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <span className="text-xs text-slate-500 block">Registered Accounts</span>
              <span className="font-display text-2xl font-bold">{users.length}</span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <span className="text-xs text-slate-500 block">Configured Subjects</span>
              <span className="font-display text-2xl font-bold">{subjects.length}</span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <span className="text-xs text-slate-500 block">Total Courses</span>
              <span className="font-display text-2xl font-bold">{courses.length}</span>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <span className="text-xs text-slate-500 block">Audit Records</span>
              <span className="font-display text-2xl font-bold">{auditEvents.length}</span>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">User Role Distribution</h2>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={roleChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis dataKey="role" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      ) : tab === 'users' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">User & Role Governance</h2>
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Filter users by name or role..."
              className="w-64 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm"
            />
          </div>

          {pendingRoleChange && (
            <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span>
                Confirm changing <strong>{pendingRoleChange.name}</strong> to role{' '}
                <strong>{pendingRoleChange.role}</strong> ({pendingRoleChange.status})?
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={confirmUserChange}
                  className="px-3 py-1.5 rounded bg-slate-900 text-white font-medium"
                >
                  Confirm Change
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRoleChange(null)}
                  className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-2 pr-4">User</th>
                  <th className="py-2 pr-4">UID</th>
                  <th className="py-2 pr-4">Role</th>
                  <th className="py-2 pr-4">Account Status</th>
                  <th className="py-2">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="py-3 pr-4 font-medium">{u.displayName}</td>
                    <td className="py-3 pr-4 font-mono text-slate-500">{u.uid}</td>
                    <td className="py-3 pr-4 capitalize">{u.role}</td>
                    <td className="py-3 pr-4 capitalize">{u.status}</td>
                    <td className="py-3 flex flex-wrap gap-2">
                      <select
                        aria-label={`Change role for ${u.displayName}`}
                        value={u.role}
                        onChange={(e) =>
                          setPendingRoleChange({
                            uid: u.uid,
                            name: u.displayName,
                            role: e.target.value as UserRole,
                            status: u.status,
                          })
                        }
                        className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                      >
                        <option value="student">student</option>
                        <option value="teacher">teacher</option>
                        <option value="parent">parent</option>
                        <option value="admin">admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingRoleChange({
                            uid: u.uid,
                            name: u.displayName,
                            role: u.role,
                            status: u.status === 'active' ? 'suspended' : 'active',
                          })
                        }
                        className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'subjects' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleCreateSubject}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold">Add Academic Subject</h2>
            <label className="block text-xs font-medium">
              Subject Name
              <input
                type="text"
                required
                value={newSubjectName}
                onChange={(e) => setNewSubjectName(e.target.value)}
                placeholder="e.g., Environmental Science"
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium">
              Education Level
              <select
                value={newSubjectLevel}
                onChange={(e) => setNewSubjectLevel(e.target.value as EducationLevel)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
                <option value="advanced">Advanced</option>
              </select>
            </label>
            <label className="block text-xs font-medium">
              Description
              <textarea
                rows={3}
                value={newSubjectDesc}
                onChange={(e) => setNewSubjectDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
            >
              Save Subject
            </button>
          </form>

          <form
            onSubmit={handlePublishAnnouncement}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-sky-600" aria-hidden="true" />
              <h2 className="font-display text-lg font-semibold">Publish Announcement</h2>
            </div>
            <label className="block text-xs font-medium">
              Title
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-xs font-medium">
              Audience
              <select
                value={annAudience}
                onChange={(e) => setAnnAudience(e.target.value as 'all' | 'students' | 'teachers' | 'parents')}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="all">All Users</option>
                <option value="students">Students</option>
                <option value="teachers">Teachers</option>
                <option value="parents">Parents</option>
              </select>
            </label>
            <label className="block text-xs font-medium">
              Message
              <textarea
                rows={3}
                required
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 text-sm font-medium"
            >
              Publish Announcement
            </button>
            {announcements.length > 0 && (
              <p className="text-xs text-slate-500 pt-2">
                {announcements.length} active announcement(s) published.
              </p>
            )}
          </form>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold">Security & Governance Audit Log</h2>
          {auditEvents.length === 0 ? (
            <p className="text-sm text-slate-500">No audit events logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Target</th>
                    <th className="py-2 pr-4">Summary</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {auditEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td className="py-2.5 pr-4 font-mono font-medium">{ev.action}</td>
                      <td className="py-2.5 pr-4 font-mono text-slate-500">{ev.targetPath}</td>
                      <td className="py-2.5 pr-4">{ev.summary}</td>
                      <td className="py-2.5 text-slate-500">{new Date(ev.createdAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
