import { AlertTriangle, CheckCircle2, Cloud, KeyRound, Laptop, LogOut, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { profileUpdateSchema } from '../../schemas/validation';
import { useAuth } from '../../services/auth/authContext';
import { getDataProvider, loadPrivateInfo, resetLocalDevDatabase } from '../../services/data/dataProvider';
import { getFirebaseConnectionStatus, isFirebaseConfigured, resolvedFirebaseConfig } from '../../services/firebase/config';
import { uploadResourceFile } from '../../services/storage/storageService';
import { useAppStore } from '../../stores/appStore';
import type { GuardianLink, IntegrationStatus, UserPrivateInfo } from '../../types/domain';

export function AccountView() {
  const {
    profile,
    email,
    isLocalSandbox,
    signInWithGoogle,
    signInEmailPassword,
    registerEmailPassword,
    requestPasswordReset,
    enterLocalSandbox,
    logout,
    updateOwnProfile,
    deleteOwnAccount,
  } = useAuth();
  const dataMode = useAppStore((s) => s.dataMode);
  const pushToast = useAppStore((s) => s.pushToast);

  const [authTab, setAuthTab] = useState<'signin' | 'register' | 'reset'>('signin');
  const [formEmail, setFormEmail] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formName, setFormName] = useState('');
  const [formRole, setFormRole] = useState<'student' | 'parent'>('student');
  const [submitting, setSubmitting] = useState(false);

  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [gradeLevel, setGradeLevel] = useState(profile?.gradeLevel ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [goalMinutes, setGoalMinutes] = useState(profile?.studyGoalMinutesPerWeek ?? 120);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [guardianLinks, setGuardianLinks] = useState<GuardianLink[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setGradeLevel(profile.gradeLevel ?? '');
    setBio(profile.bio ?? '');
    setGoalMinutes(profile.studyGoalMinutesPerWeek ?? 120);

    const provider = getDataProvider(dataMode);
    loadPrivateInfo(profile.uid, dataMode).then(setPrivateInfo).catch(() => null);
    if (profile.role === 'student' || profile.role === 'parent') {
      provider.listGuardianLinks(profile.uid, profile.role).then(setGuardianLinks).catch(() => null);
    }
  }, [profile, dataMode]);

  const integrations: IntegrationStatus[] = [
    {
      name: 'Firebase Authentication',
      configured: isFirebaseConfigured,
      mode: isFirebaseConfigured ? 'production' : 'local-sandbox',
      detail: isFirebaseConfigured
        ? 'Google Sign-In provisioned. Email/Password can be toggled in Firebase Console.'
        : 'No Firebase config detected; Local Development Sandbox active.',
    },
    {
      name: 'Cloud Firestore',
      configured: isFirebaseConfigured,
      mode: isFirebaseConfigured ? 'production' : 'local-sandbox',
      detail: isFirebaseConfigured
        ? `Project ${resolvedFirebaseConfig?.projectId} (${getFirebaseConnectionStatus()})`
        : 'Using isolated browser localStorage database for offline development.',
    },
    {
      name: 'File Storage',
      configured: isFirebaseConfigured && Boolean(resolvedFirebaseConfig?.storageBucket),
      mode: isFirebaseConfigured ? 'production' : 'local-sandbox',
      detail: isFirebaseConfigured
        ? `Bucket: ${resolvedFirebaseConfig?.storageBucket}`
        : 'Using local validated object-URL adapter.',
    },
    {
      name: 'JavaScript Code Sandbox',
      configured: true,
      mode: 'production',
      detail: 'Isolated browser Web Worker with strict execution timeout (no API key required).',
    },
    {
      name: 'Multi-Language Execution (Python / C / Java)',
      configured: Boolean(import.meta.env.VITE_CODE_RUNNER_API_URL),
      mode: import.meta.env.VITE_CODE_RUNNER_API_URL ? 'production' : 'optional-unconfigured',
      detail: import.meta.env.VITE_CODE_RUNNER_API_URL
        ? 'External execution endpoint configured.'
        : 'Editor ready; configure VITE_CODE_RUNNER_API_URL for remote Python/C/Java execution.',
    },
  ];

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    try {
      await signInWithGoogle(formRole);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (authTab === 'signin') {
        await signInEmailPassword(formEmail, formPassword);
      } else if (authTab === 'register') {
        await registerEmailPassword({
          email: formEmail,
          password: formPassword,
          displayName: formName,
          role: formRole,
        });
      } else {
        await requestPasswordReset(formEmail);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication request failed.';
      if (msg.includes('operation-not-allowed')) {
        pushToast(
          'error',
          'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In or enable Email/Password under Authentication -> Sign-in method.',
        );
      } else {
        pushToast('error', msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = profileUpdateSchema.safeParse({
      displayName,
      gradeLevel,
      bio,
      studyGoalMinutesPerWeek: Number(goalMinutes),
    });
    if (!parsed.success) {
      pushToast('error', parsed.error.issues[0]?.message ?? 'Invalid profile fields.');
      return;
    }
    await updateOwnProfile(parsed.data);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    try {
      const record = await uploadResourceFile({
        file,
        kind: 'avatar',
        scopeId: profile.uid,
        userId: profile.uid,
        useCloud: !isLocalSandbox,
        onProgress: setUploadPercent,
      });
      pushToast('success', `Uploaded ${record.name} via ${record.provider}`);
      setUploadPercent(null);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Upload failed.');
      setUploadPercent(null);
    }
  };

  const handleGuardianDecision = async (linkId: string, status: 'approved' | 'revoked') => {
    const provider = getDataProvider(dataMode);
    await provider.updateGuardianLinkStatus(linkId, status);
    setGuardianLinks((prev) => prev.map((l) => (l.id === linkId ? { ...l, status } : l)));
    pushToast('success', `Guardian access ${status}.`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-slate-100">
          Account, Authentication & Integration Status
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Manage your session, privacy settings, guardian permissions, and inspect live backend connections.
        </p>
      </div>

      {!profile ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Cloud Auth Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-sky-700 dark:text-sky-400">
                <Cloud className="w-4 h-4" aria-hidden="true" />
                <span>Production Firebase Authentication</span>
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                Sign in to Cloud Workspace
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Persist enrollments, lesson progress, notes, and assessments directly to Cloud Firestore.
              </p>
            </div>

            {isFirebaseConfigured ? (
              <>
                <div className="space-y-3">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    New account role (for first-time sign-in)
                    <select
                      value={formRole}
                      onChange={(e) => setFormRole(e.target.value as 'student' | 'parent')}
                      className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    >
                      <option value="student">Student</option>
                      <option value="parent">Parent / Guardian</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleGoogleLogin}
                    className="w-full py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-medium text-sm hover:bg-slate-800 dark:hover:bg-sky-400 transition-colors"
                  >
                    Continue with Google
                  </button>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    {(['signin', 'register', 'reset'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setAuthTab(tab)}
                        className={`px-3 py-1.5 rounded-md capitalize ${
                          authTab === tab
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                            : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {tab === 'signin' ? 'Email Sign In' : tab === 'register' ? 'Create Account' : 'Reset Password'}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleEmailAuth} className="space-y-3">
                    {authTab === 'register' && (
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Full Name
                        <input
                          type="text"
                          required
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                        />
                      </label>
                    )}
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Email Address
                      <input
                        type="email"
                        required
                        value={formEmail}
                        onChange={(e) => setFormEmail(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                      />
                    </label>
                    {authTab !== 'reset' && (
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Password
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={formPassword}
                          onChange={(e) => setFormPassword(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                        />
                      </label>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-2 px-4 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      {authTab === 'signin'
                        ? 'Sign In with Email'
                        : authTab === 'register'
                        ? 'Register & Send Verification'
                        : 'Send Password Reset Email'}
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <div className="p-4 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 text-sm text-amber-800 dark:text-amber-200">
                Firebase environment variables are not configured in this local clone. Add them to `.env.local` (see README) or use the Local Development Sandbox on the right.
              </div>
            )}
          </div>

          {/* Honest Local Development Sandbox */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                <Laptop className="w-4 h-4" aria-hidden="true" />
                <span>Offline / VS Code Development Mode</span>
              </div>
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                Explore Role Workspaces Locally
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Test Student, Teacher, Parent/Guardian, and Administrator workflows immediately without cloud credentials. Data saves strictly to local browser storage and is never presented as cloud production data.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  { role: 'student', title: 'Sample Student', desc: 'Courses, labs, notes, quizzes' },
                  { role: 'teacher', title: 'Sample Teacher', desc: 'Course builder, classes, grading' },
                  { role: 'parent', title: 'Sample Guardian', desc: 'Authorized student progress' },
                  { role: 'admin', title: 'Sample Admin', desc: 'Users, roles, subjects, audit' },
                ] as const
              ).map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => enterLocalSandbox(item.role)}
                  className="text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-sky-500 dark:hover:border-sky-400 transition-colors space-y-1"
                >
                  <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</div>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Reset local sample records anytime
              </span>
              <button
                type="button"
                onClick={() => {
                  resetLocalDevDatabase();
                  pushToast('info', 'Local sandbox database restored to initial sample state.');
                }}
                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:underline"
              >
                Reset Local Sample Data
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Profile & Study Preferences
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {email} · Role: <span className="capitalize font-medium">{profile.role}</span> · ID: <code className="font-mono">{profile.uid}</code>
                </p>
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Display Name
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Grade / Academic Track
                <input
                  type="text"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Weekly Study Goal (minutes)
              <input
                type="number"
                min={15}
                max={5000}
                value={goalMinutes}
                onChange={(e) => setGoalMinutes(Number(e.target.value))}
                className="mt-1 w-48 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm tabular-nums"
              />
            </label>

            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Learning Focus / Bio
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-sky-700 dark:text-sky-400 cursor-pointer hover:underline">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{uploadPercent !== null ? `Uploading ${uploadPercent}%...` : 'Upload Avatar Image'}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarUpload} className="sr-only" />
              </label>

              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors"
              >
                Save Changes
              </button>
            </div>
          </form>

          {/* Privacy, Guardian Consent & Deletion */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Privacy & Guardian Linking
              </h2>
            </div>

            {privateInfo && (
              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                <p>
                  Private PII stored separately in <code className="font-mono">users/{profile.uid}/private/info</code>.
                </p>
                <p>
                  Guardian Invite ID: <code className="font-mono font-semibold text-slate-900 dark:text-slate-100">{profile.uid}</code>
                </p>
              </div>
            )}

            {profile.role === 'student' && (
              <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Guardian Link Requests ({guardianLinks.length})
                </p>
                {guardianLinks.length === 0 ? (
                  <p className="text-xs text-slate-500">No guardian requests pending.</p>
                ) : (
                  <ul className="space-y-2">
                    {guardianLinks.map((link) => (
                      <li key={link.id} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <span>Guardian: {link.guardianId}</span>
                          <span className="capitalize font-medium">{link.status}</span>
                        </div>
                        <div className="flex gap-2">
                          {link.status !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => handleGuardianDecision(link.id, 'approved')}
                              className="px-2.5 py-1 rounded bg-emerald-600 text-white"
                            >
                              Approve
                            </button>
                          )}
                          {link.status !== 'revoked' && (
                            <button
                              type="button"
                              onClick={() => handleGuardianDecision(link.id, 'revoked')}
                              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Delete Account / Leave Sandbox
                </button>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    Confirm permanent account sign-out and removal?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={deleteOwnAccount}
                      className="px-3 py-1.5 rounded bg-rose-600 text-white text-xs font-medium"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Integration Status System */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            System Integration Diagnostics
          </h2>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {integrations.map((item) => (
            <div key={item.name} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{item.name}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.detail}</p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium shrink-0">
                {item.mode === 'production' ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-700 dark:text-emerald-400">Active</span>
                  </>
                ) : item.mode === 'local-sandbox' ? (
                  <>
                    <Laptop className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span className="text-sky-700 dark:text-sky-400">Local Adapter</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span className="text-amber-700 dark:text-amber-400">Optional · Unconfigured</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
