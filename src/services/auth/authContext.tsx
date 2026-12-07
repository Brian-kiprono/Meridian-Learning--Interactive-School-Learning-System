import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../firebase/config';
import { useAppStore } from '../../stores/appStore';
import type { UserProfile, UserRole } from '../../types/domain';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  email: string | null;
  isLocalSandbox: boolean;
  signInWithGoogle: (preferredRole?: 'student' | 'parent') => Promise<void>;
  signInEmailPassword: (email: string, password: string) => Promise<void>;
  registerEmailPassword: (params: {
    email: string;
    password: string;
    displayName: string;
    role: 'student' | 'parent';
  }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<void>;
  enterLocalSandbox: (role: UserRole) => void;
  logout: () => Promise<void>;
  updateOwnProfile: (updates: {
    displayName: string;
    gradeLevel?: string;
    bio?: string;
    studyGoalMinutesPerWeek: number;
  }) => Promise<void>;
  deleteOwnAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LOCAL_PERSONAS: Record<UserRole, UserProfile> = {
  student: {
    uid: 'local-student',
    displayName: 'Maya Lin (Sample Student)',
    role: 'student',
    gradeLevel: 'Grade 11',
    bio: 'Exploring calculus, classical mechanics, and algorithmic design.',
    studyGoalMinutesPerWeek: 180,
    status: 'active',
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-12-06T09:00:00.000Z',
  },
  teacher: {
    uid: 'local-teacher',
    displayName: 'Prof. Elena Rostova (Sample Teacher)',
    role: 'teacher',
    gradeLevel: 'STEM Faculty',
    bio: 'Designing visual STEM lessons and inquiry-driven labs.',
    studyGoalMinutesPerWeek: 120,
    status: 'active',
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-12-06T09:00:00.000Z',
  },
  parent: {
    uid: 'local-parent',
    displayName: 'David Lin (Sample Guardian)',
    role: 'parent',
    gradeLevel: 'Guardian',
    bio: 'Supporting weekly learning goals and milestone reviews.',
    studyGoalMinutesPerWeek: 60,
    status: 'active',
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-12-06T09:00:00.000Z',
  },
  admin: {
    uid: 'local-admin',
    displayName: 'Jordan Vance (Sample Admin)',
    role: 'admin',
    gradeLevel: 'District Admin',
    bio: 'Platform governance, academic catalog, and user permissions.',
    studyGoalMinutesPerWeek: 60,
    status: 'active',
    createdAt: '2026-11-20T09:00:00.000Z',
    updatedAt: '2026-12-06T09:00:00.000Z',
  },
};

const LOCAL_SESSION_KEY = 'meridian_local_sandbox_role';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLocalSandbox, setIsLocalSandbox] = useState(false);
  const setDataMode = useAppStore((s) => s.setDataMode);
  const pushToast = useAppStore((s) => s.pushToast);

  async function ensureCloudProfile(user: User, preferredRole: 'student' | 'parent' = 'student'): Promise<UserProfile> {
    if (!db) throw new Error('Firestore not initialized');
    const userRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const data = snap.data();
        return {
          uid: snap.id,
          displayName: String(data.displayName || user.displayName || 'Learner'),
          role: (data.role as UserRole) || 'student',
          gradeLevel: typeof data.gradeLevel === 'string' ? data.gradeLevel : '',
          bio: typeof data.bio === 'string' ? data.bio : '',
          studyGoalMinutesPerWeek: typeof data.studyGoalMinutesPerWeek === 'number' ? data.studyGoalMinutesPerWeek : 120,
          status: data.status === 'suspended' ? 'suspended' : 'active',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      }

      const isBootstrapAdmin = user.email === 'gaig4710@gmail.com' && user.emailVerified;
      const role: UserRole = isBootstrapAdmin ? 'admin' : preferredRole;
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Meridian Learner').slice(0, 120);

      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        role,
        gradeLevel: role === 'student' ? 'Secondary' : role === 'admin' ? 'Platform Admin' : 'Guardian',
        bio: '',
        studyGoalMinutesPerWeek: 120,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(doc(db, `users/${user.uid}/private`, 'info'), {
        uid: user.uid,
        email: user.email || '',
        guardianInviteCode: `MRD-${user.uid.slice(0, 6).toUpperCase()}`,
        emailNotifications: true,
        updatedAt: serverTimestamp(),
      });

      if (isBootstrapAdmin) {
        await setDoc(doc(db, 'admins', user.uid), {
          uid: user.uid,
          grantedBy: 'bootstrap-owner',
          createdAt: serverTimestamp(),
        });
      }

      return {
        uid: user.uid,
        displayName,
        role,
        gradeLevel: role === 'student' ? 'Secondary' : 'Guardian',
        bio: '',
        studyGoalMinutesPerWeek: 120,
        status: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      const savedRole = window.localStorage.getItem(LOCAL_SESSION_KEY) as UserRole | null;
      if (savedRole && LOCAL_PERSONAS[savedRole]) {
        setProfile(LOCAL_PERSONAS[savedRole]);
        setIsLocalSandbox(true);
      }
      setDataMode('local-dev');
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        window.localStorage.removeItem(LOCAL_SESSION_KEY);
        setFirebaseUser(user);
        setIsLocalSandbox(false);
        setDataMode('cloud');
        try {
          const loaded = await ensureCloudProfile(user);
          setProfile(loaded);
        } catch (err) {
          console.error(err);
          pushToast('error', 'Signed in, but could not load Firestore profile. Check security rules.');
        }
      } else {
        setFirebaseUser(null);
        const savedRole = window.localStorage.getItem(LOCAL_SESSION_KEY) as UserRole | null;
        if (savedRole && LOCAL_PERSONAS[savedRole]) {
          setProfile(LOCAL_PERSONAS[savedRole]);
          setIsLocalSandbox(true);
          setDataMode('local-dev');
        } else {
          setProfile(null);
          setIsLocalSandbox(false);
          setDataMode('cloud');
        }
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [setDataMode, pushToast]);

  const signInWithGoogle = async (preferredRole: 'student' | 'parent' = 'student') => {
    if (!auth) throw new Error('Firebase Auth is not configured in this environment.');
    const provider = new GoogleAuthProvider();
    const result = await signInWithPopup(auth, provider);
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
    setIsLocalSandbox(false);
    setDataMode('cloud');
    const loaded = await ensureCloudProfile(result.user, preferredRole);
    setProfile(loaded);
    pushToast('success', `Signed in as ${loaded.displayName}`);
  };

  const signInEmailPassword = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase Auth is not configured.');
    const result = await signInWithEmailAndPassword(auth, email, password);
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
    setIsLocalSandbox(false);
    setDataMode('cloud');
    const loaded = await ensureCloudProfile(result.user);
    setProfile(loaded);
    pushToast('success', `Welcome back, ${loaded.displayName}`);
  };

  const registerEmailPassword = async ({
    email,
    password,
    displayName,
    role,
  }: {
    email: string;
    password: string;
    displayName: string;
    role: 'student' | 'parent';
  }) => {
    if (!auth) throw new Error('Firebase Auth is not configured.');
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    await sendEmailVerification(cred.user);
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
    setIsLocalSandbox(false);
    setDataMode('cloud');
    const loaded = await ensureCloudProfile(cred.user, role);
    setProfile(loaded);
    pushToast('info', 'Account created. Please verify your email address before saving cloud records.');
  };

  const requestPasswordReset = async (email: string) => {
    if (!auth) throw new Error('Firebase Auth is not configured.');
    await sendPasswordResetEmail(auth, email);
    pushToast('success', 'Password reset email dispatched if the account exists.');
  };

  const enterLocalSandbox = (role: UserRole) => {
    window.localStorage.setItem(LOCAL_SESSION_KEY, role);
    setFirebaseUser(null);
    setIsLocalSandbox(true);
    setDataMode('local-dev');
    setProfile(LOCAL_PERSONAS[role]);
    pushToast('info', `Entered Local Development Sandbox as ${LOCAL_PERSONAS[role].displayName}`);
  };

  const logout = async () => {
    window.localStorage.removeItem(LOCAL_SESSION_KEY);
    setIsLocalSandbox(false);
    if (auth && firebaseUser) {
      await signOut(auth);
    }
    setProfile(null);
    setFirebaseUser(null);
    pushToast('info', 'Signed out cleanly.');
  };

  const updateOwnProfile = async (updates: {
    displayName: string;
    gradeLevel?: string;
    bio?: string;
    studyGoalMinutesPerWeek: number;
  }) => {
    if (!profile) return;
    if (!isLocalSandbox && db && firebaseUser) {
      try {
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          displayName: updates.displayName,
          gradeLevel: updates.gradeLevel ?? '',
          bio: updates.bio ?? '',
          studyGoalMinutesPerWeek: updates.studyGoalMinutesPerWeek,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    }
    setProfile({ ...profile, ...updates, updatedAt: new Date().toISOString() });
    pushToast('success', 'Profile preferences saved.');
  };

  const deleteOwnAccount = async () => {
    if (isLocalSandbox) {
      await logout();
      return;
    }
    if (!auth?.currentUser) return;
    await deleteUser(auth.currentUser);
    setProfile(null);
    setFirebaseUser(null);
    pushToast('info', 'Firebase authentication account deleted.');
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        email: firebaseUser?.email ?? (isLocalSandbox ? `${profile?.uid}@local-sandbox.example` : null),
        isLocalSandbox,
        signInWithGoogle,
        signInEmailPassword,
        registerEmailPassword,
        requestPasswordReset,
        enterLocalSandbox,
        logout,
        updateOwnProfile,
        deleteOwnAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
