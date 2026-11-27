import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  clampString,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
  testConnection,
} from '../lib/firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  MAX_LENGTHS,
  type CommunityProfile,
  type EmployerProfile,
  type NotificationItem,
  type RefugeeProfile,
  type UserAccount,
  type UserRole,
} from '../types';

export interface RegistrationPayload {
  fullName: string;
  country: string;
  preferredLanguage: string;
  role: Exclude<UserRole, 'admin'>;
  organizationName?: string;
  organizationType?: 'ngo' | 'community' | 'training_institution' | 'mentor_individual';
  companyName?: string;
  industry?: string;
  consentAccepted: boolean;
}

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  account: UserAccount | null;
  isAdmin: boolean;
  refugeeProfile: RefugeeProfile | null;
  communityProfile: CommunityProfile | null;
  employerProfile: EmployerProfile | null;
  notifications: NotificationItem[];
  unreadMessagesCount: number;
  loading: boolean;
  needsOnboarding: boolean;
  pendingRegistration: RegistrationPayload | null;
  setPendingRegistration: (payload: RegistrationPayload | null) => void;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    email: string,
    password: string,
    profileData: RegistrationPayload
  ) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  completeOnboarding: (payload: RegistrationPayload) => Promise<void>;
  reloadAccountData: () => Promise<void>;
  logout: () => Promise<void>;
  exportMyData: () => Promise<Record<string, unknown>>;
  deleteMyAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [refugeeProfile, setRefugeeProfile] = useState<RefugeeProfile | null>(null);
  const [communityProfile, setCommunityProfile] = useState<CommunityProfile | null>(null);
  const [employerProfile, setEmployerProfile] = useState<EmployerProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [pendingRegistration, setPendingRegistration] = useState<RegistrationPayload | null>(null);

  useEffect(() => {
    void testConnection();
  }, []);

  const loadAccountAndProfiles = useCallback(async (user: FirebaseUser) => {
    if (!user.emailVerified) {
      setAccount(null);
      setIsAdmin(false);
      setNeedsOnboarding(false);
      return;
    }

    let adminFlag = user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      if (adminSnap.exists()) {
        adminFlag = true;
      }
    } catch {
      // Non-admin users may not have admin doc; bootstrapped email check remains valid
    }
    setIsAdmin(adminFlag);

    let userSnap;
    try {
      userSnap = await getDoc(doc(db, 'users', user.uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    }

    if (!userSnap || !userSnap.exists()) {
      setAccount(null);
      setRefugeeProfile(null);
      setCommunityProfile(null);
      setEmployerProfile(null);
      setNeedsOnboarding(true);
      return;
    }

    const userAccount = userSnap.data() as UserAccount;
    setAccount(userAccount);
    if (userAccount.role === 'admin') {
      setIsAdmin(true);
    }
    setNeedsOnboarding(false);

    if (userAccount.role === 'refugee') {
      try {
        const refSnap = await getDoc(doc(db, 'refugeeProfiles', user.uid));
        setRefugeeProfile(refSnap.exists() ? (refSnap.data() as RefugeeProfile) : null);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `refugeeProfiles/${user.uid}`);
      }
    } else if (userAccount.role === 'community') {
      try {
        const comSnap = await getDoc(doc(db, 'communityProfiles', user.uid));
        setCommunityProfile(comSnap.exists() ? (comSnap.data() as CommunityProfile) : null);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `communityProfiles/${user.uid}`);
      }
    } else if (userAccount.role === 'employer') {
      try {
        const empSnap = await getDoc(doc(db, 'employerProfiles', user.uid));
        setEmployerProfile(empSnap.exists() ? (empSnap.data() as EmployerProfile) : null);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `employerProfiles/${user.uid}`);
      }
    }
  }, []);

  const completeOnboarding = useCallback(
    async (payload: RegistrationPayload) => {
      const user = auth.currentUser;
      if (!user) throw new Error('No authenticated user session');
      if (!user.emailVerified) {
        throw new Error('Please verify your email address before creating your profile.');
      }

      const isBootstrapped = user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
      const effectiveRole: UserRole = isBootstrapped ? 'admin' : payload.role;
      const safeName = clampString(payload.fullName || user.displayName || 'User', MAX_LENGTHS.fullName);
      const safeCountry = clampString(payload.country || 'International', MAX_LENGTHS.country);
      const safeLang = clampString(payload.preferredLanguage || 'English', MAX_LENGTHS.language);
      const userEmail = user.email || '';

      try {
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          fullName: safeName,
          email: userEmail,
          role: effectiveRole,
          country: safeCountry,
          preferredLanguage: safeLang,
          accountStatus: 'active',
          consentAccepted: Boolean(payload.consentAccepted),
          shareRefugeeStatus: false,
          allowEmployerDiscovery: effectiveRole === 'refugee',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'profiles', user.uid), {
          userId: user.uid,
          displayName: safeName,
          headline:
            effectiveRole === 'refugee'
              ? 'Skilled Professional'
              : effectiveRole === 'employer'
              ? clampString(payload.companyName || 'Hiring Partner', 160)
              : effectiveRole === 'community'
              ? clampString(payload.organizationName || 'Community Mentor', 160)
              : 'Platform Administrator',
          role: effectiveRole,
          country: safeCountry,
          preferredLanguage: safeLang,
          isPublic: effectiveRole !== 'refugee',
          skillsSummary: [],
          languages: [safeLang],
          updatedAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'userConsents', makeSafeDocId(user.uid, 'terms_privacy')), {
          userId: user.uid,
          consentType: 'terms_privacy',
          granted: Boolean(payload.consentAccepted),
          updatedAt: serverTimestamp(),
        });

        if (effectiveRole === 'refugee') {
          await setDoc(doc(db, 'refugeeProfiles', user.uid), {
            userId: user.uid,
            headline: 'Skilled Professional',
            summary: '',
            targetRoles: [],
            workModePreference: 'any',
            availability: 'Immediate',
            missingDocsDeclared: false,
            allowEmployerDiscovery: true,
            shareRefugeeStatus: false,
            cvFileRef: '',
            cvFileName: '',
            aiAnalysisSummary: '',
            profileCompletion: 25,
            updatedAt: serverTimestamp(),
          });
        } else if (effectiveRole === 'community') {
          await setDoc(doc(db, 'communityProfiles', user.uid), {
            userId: user.uid,
            organizationName: clampString(payload.organizationName || safeName, 160),
            organizationType: payload.organizationType || 'mentor_individual',
            bio: '',
            country: safeCountry,
            website: '',
            focusAreas: [],
            verificationStatus: 'pending',
            updatedAt: serverTimestamp(),
          });
        } else if (effectiveRole === 'employer') {
          const companyName = clampString(payload.companyName || `${safeName} Organization`, 160);
          await setDoc(doc(db, 'employerProfiles', user.uid), {
            userId: user.uid,
            companyName,
            industry: clampString(payload.industry || 'Technology & Services', 100),
            companySize: '1-50',
            country: safeCountry,
            website: '',
            registrationNumber: '',
            description: '',
            verificationStatus: 'pending',
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'employerVerifications', user.uid), {
            employerId: user.uid,
            companyName,
            registrationNumber: '',
            website: '',
            status: 'pending',
            reviewerNotes: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        await setDoc(doc(db, 'auditLogs', makeSafeDocId('reg', user.uid, String(Date.now()))), {
          actorId: user.uid,
          action: 'account_registered',
          targetCollection: 'users',
          targetId: user.uid,
          details: `Registered with role ${effectiveRole}`,
          createdAt: serverTimestamp(),
        });

        setPendingRegistration(null);
        await loadAccountAndProfiles(user);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    },
    [loadAccountAndProfiles]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setAccount(null);
        setIsAdmin(false);
        setRefugeeProfile(null);
        setCommunityProfile(null);
        setEmployerProfile(null);
        setNotifications([]);
        setUnreadMessagesCount(0);
        setNeedsOnboarding(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        await loadAccountAndProfiles(user);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, [loadAccountAndProfiles]);

  // Real-time Notifications & Unread Messages listeners when authenticated & verified
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified || !account) {
      return;
    }

    const notifQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', firebaseUser.uid)
    );
    const unsubNotif = onSnapshot(
      notifQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as NotificationItem) }));
        items.sort((a, b) => {
          const tA = (a.createdAt as { seconds?: number })?.seconds || 0;
          const tB = (b.createdAt as { seconds?: number })?.seconds || 0;
          return tB - tA;
        });
        setNotifications(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    const msgQuery = query(
      collection(db, 'messages'),
      where('recipientId', '==', firebaseUser.uid)
    );
    const unsubMsgs = onSnapshot(
      msgQuery,
      (snap) => {
        let unread = 0;
        snap.docs.forEach((d) => {
          if (d.data().isRead === false) unread += 1;
        });
        setUnreadMessagesCount(unread);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'messages')
    );

    return () => {
      unsubNotif();
      unsubMsgs();
    };
  }, [firebaseUser, account]);

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerWithEmail = async (
    email: string,
    password: string,
    profileData: RegistrationPayload
  ) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user) {
      await updateProfile(cred.user, { displayName: profileData.fullName.trim() });
      setPendingRegistration(profileData);
      await sendEmailVerification(cred.user);
    }
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const resendVerificationEmail = async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const refreshAuthUser = async () => {
    if (auth.currentUser) {
      await auth.currentUser.reload();
      const updated = auth.currentUser;
      setFirebaseUser({ ...updated } as FirebaseUser);
      if (updated.emailVerified) {
        if (pendingRegistration) {
          await completeOnboarding(pendingRegistration);
        } else {
          await loadAccountAndProfiles(updated);
        }
      }
    }
  };

  const reloadAccountData = async () => {
    if (auth.currentUser) {
      await loadAccountAndProfiles(auth.currentUser);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const exportMyData = async (): Promise<Record<string, unknown>> => {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required');

    const [skillsSnap, eduSnap, expSnap, qualSnap, appsSnap, enrollSnap] = await Promise.all([
      getDocs(query(collection(db, 'userSkills'), where('userId', '==', user.uid))),
      getDocs(query(collection(db, 'education'), where('userId', '==', user.uid))),
      getDocs(query(collection(db, 'workExperience'), where('userId', '==', user.uid))),
      getDocs(query(collection(db, 'qualifications'), where('userId', '==', user.uid))),
      getDocs(query(collection(db, 'jobApplications'), where('candidateId', '==', user.uid))),
      getDocs(query(collection(db, 'courseEnrollments'), where('userId', '==', user.uid))),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      account,
      refugeeProfile,
      communityProfile,
      employerProfile,
      skills: skillsSnap.docs.map((d) => d.data()),
      education: eduSnap.docs.map((d) => d.data()),
      workExperience: expSnap.docs.map((d) => d.data()),
      qualifications: qualSnap.docs.map((d) => d.data()),
      jobApplications: appsSnap.docs.map((d) => d.data()),
      courseEnrollments: enrollSnap.docs.map((d) => d.data()),
    };
  };

  const deleteMyAccount = async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Authentication required');

    try {
      await updateDoc(doc(db, 'users', user.uid), {
        accountStatus: 'pending_deletion',
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);

      await Promise.all([
        deleteDoc(doc(db, 'profiles', user.uid)).catch(() => undefined),
        deleteDoc(doc(db, 'refugeeProfiles', user.uid)).catch(() => undefined),
        deleteDoc(doc(db, 'communityProfiles', user.uid)).catch(() => undefined),
        deleteDoc(doc(db, 'employerProfiles', user.uid)).catch(() => undefined),
        deleteDoc(doc(db, 'users', user.uid)).catch(() => undefined),
      ]);

      await deleteUser(user);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}`);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        account,
        isAdmin,
        refugeeProfile,
        communityProfile,
        employerProfile,
        notifications,
        unreadMessagesCount,
        loading,
        needsOnboarding,
        pendingRegistration,
        setPendingRegistration,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        refreshAuthUser,
        completeOnboarding,
        reloadAccountData,
        logout,
        exportMyData,
        deleteMyAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
