import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Calendar, CheckCircle2, Compass, ShieldAlert, Users } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import {
  clampString,
  clampStringList,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import type {
  CommunityEventItem,
  CourseCategory,
  CourseItem,
  MentorshipRequestItem,
  TrainingOpportunityItem,
} from '../types';

export const CommunityDashboard: React.FC<{
  mode: 'home' | 'opportunities';
}> = ({ mode }) => {
  const { firebaseUser, account, communityProfile, reloadAccountData } = useAuth();
  const [orgName, setOrgName] = useState(communityProfile?.organizationName || '');
  const [orgType, setOrgType] = useState(communityProfile?.organizationType || 'ngo');
  const [bio, setBio] = useState(communityProfile?.bio || '');
  const [website, setWebsite] = useState(communityProfile?.website || '');
  const [focusAreas, setFocusAreas] = useState(
    (communityProfile?.focusAreas || []).join(', ')
  );

  // Course publishing
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCategory, setCourseCategory] = useState<CourseCategory>('Digital skills');
  const [courseDesc, setCourseDesc] = useState('');
  const [courseHours, setCourseHours] = useState(12);
  const [courseCert, setCourseCert] = useState(true);
  const [courseModules, setCourseModules] = useState('Foundations, Applied Lab, Assessment');

  // Training Opportunity publishing
  const [oppTitle, setOppTitle] = useState('');
  const [oppCategory, setOppCategory] = useState('Apprenticeship');
  const [oppDesc, setOppDesc] = useState('');
  const [oppLocation, setOppLocation] = useState('Online');
  const [oppDeadline, setOppDeadline] = useState('');

  // Community Event publishing
  const [evTitle, setEvTitle] = useState('');
  const [evDesc, setEvDesc] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evLocation, setEvLocation] = useState('Online');
  const [evMode, setEvMode] = useState<'online' | 'in-person' | 'hybrid'>('online');

  const [myCourses, setMyCourses] = useState<CourseItem[]>([]);
  const [myOpps, setMyOpps] = useState<TrainingOpportunityItem[]>([]);
  const [myEvents, setMyEvents] = useState<CommunityEventItem[]>([]);
  const [pendingMentorshipCount, setPendingMentorshipCount] = useState(0);

  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isVerifiedOrg = communityProfile?.verificationStatus === 'verified';

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const [cSnap, oSnap, eSnap, mSnap] = await Promise.all([
        getDocs(query(collection(db, 'courses'), where('providerId', '==', firebaseUser.uid))),
        getDocs(
          query(
            collection(db, 'trainingOpportunities'),
            where('organizerId', '==', firebaseUser.uid)
          )
        ),
        getDocs(
          query(collection(db, 'communityEvents'), where('organizerId', '==', firebaseUser.uid))
        ),
        getDocs(
          query(collection(db, 'mentorshipRequests'), where('mentorId', '==', firebaseUser.uid))
        ),
      ]);
      setMyCourses(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CourseItem) })));
      setMyOpps(oSnap.docs.map((d) => ({ id: d.id, ...(d.data() as TrainingOpportunityItem) })));
      setMyEvents(eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CommunityEventItem) })));
      setPendingMentorshipCount(
        mSnap.docs.filter((d) => (d.data() as MentorshipRequestItem).status === 'pending').length
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'communityDashboard');
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (communityProfile) {
      setOrgName(communityProfile.organizationName);
      setOrgType(communityProfile.organizationType);
      setBio(communityProfile.bio);
      setWebsite(communityProfile.website);
      setFocusAreas((communityProfile.focusAreas || []).join(', '));
    }
  }, [communityProfile]);

  const handleSaveOrgProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setErrorMsg('');
    setFeedback('');
    try {
      await updateDoc(doc(db, 'communityProfiles', firebaseUser.uid), {
        organizationName: clampString(orgName, 160),
        organizationType: orgType,
        bio: clampString(bio, 2500),
        country: clampString(account?.country || 'International', 100),
        website: clampString(website, 300),
        focusAreas: clampStringList(focusAreas.split(','), 15),
        updatedAt: serverTimestamp(),
      });
      await reloadAccountData();
      setFeedback('Organization profile updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update organization profile');
    }
  };

  const handlePublishCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isVerifiedOrg) return;
    setErrorMsg('');
    setFeedback('');
    try {
      await addDoc(collection(db, 'courses'), {
        providerId: firebaseUser.uid,
        providerName: clampString(orgName || account?.fullName || 'Partner', 160),
        title: clampString(courseTitle, 160),
        category: courseCategory,
        description: clampString(courseDesc, 3000),
        durationHours: Number(courseHours) || 10,
        providerSupportsCertificate: courseCert,
        modules: clampStringList(courseModules.split(','), 30),
        status: 'published',
        createdAt: serverTimestamp(),
      });
      setCourseTitle('');
      setCourseDesc('');
      setFeedback('Course published to the Learning Center.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish course');
    }
  };

  const handlePublishOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isVerifiedOrg) return;
    setErrorMsg('');
    setFeedback('');
    try {
      await addDoc(collection(db, 'trainingOpportunities'), {
        organizerId: firebaseUser.uid,
        organizerName: clampString(orgName || account?.fullName || 'Partner', 160),
        title: clampString(oppTitle, 160),
        category: clampString(oppCategory, 80),
        description: clampString(oppDesc, 2500),
        location: clampString(oppLocation, 120),
        deadline: clampString(oppDeadline, 60),
        createdAt: serverTimestamp(),
      });
      setOppTitle('');
      setOppDesc('');
      setFeedback('Training opportunity published.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish opportunity');
    }
  };

  const handlePublishEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !isVerifiedOrg) return;
    setErrorMsg('');
    setFeedback('');
    try {
      await addDoc(collection(db, 'communityEvents'), {
        organizerId: firebaseUser.uid,
        organizerName: clampString(orgName || account?.fullName || 'Partner', 160),
        title: clampString(evTitle, 160),
        description: clampString(evDesc, 2500),
        eventDate: clampString(evDate, 60),
        location: clampString(evLocation, 160),
        mode: evMode,
        createdAt: serverTimestamp(),
      });
      setEvTitle('');
      setEvDesc('');
      setFeedback('Community event published.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish event');
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#168BFF] dark:text-[#8DEBFF] mb-1">
              Community, NGO &amp; Mentor Workspace
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
              {communityProfile?.organizationName || account?.fullName}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Verification status:{' '}
              <strong className="capitalize">
                {communityProfile?.verificationStatus || 'pending'}
              </strong>
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="bg-[#F5F7FA] dark:bg-[#040E27] rounded-xl px-4 py-2.5 border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums">{pendingMentorshipCount}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-300">Mentee Requests</p>
            </div>
            <div className="bg-[#F5F7FA] dark:bg-[#040E27] rounded-xl px-4 py-2.5 border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums">{myCourses.length}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-300">Courses</p>
            </div>
            <div className="bg-[#F5F7FA] dark:bg-[#040E27] rounded-xl px-4 py-2.5 border border-slate-200 dark:border-[#123C94]">
              <p className="font-mono text-lg font-bold tabular-nums">{myEvents.length}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-300">Events</p>
            </div>
          </div>
        </div>

        {!isVerifiedOrg && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-[#123C94] flex items-center gap-2 text-xs text-amber-700 dark:text-[#E8C66A]">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Your organization is awaiting administrator verification. Once verified, you can
              publish public courses, training opportunities, and community events. Mentorship
              requests and messaging are already active.
            </span>
          </div>
        )}
      </section>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-sm text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-sm text-red-700 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      {mode === 'home' && (
        <form
          onSubmit={(e) => void handleSaveOrgProfile(e)}
          className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-[#168BFF]" />
            Organization &amp; Partnership Profile
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="Organization Name"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
            <select
              value={orgType}
              onChange={(e) =>
                setOrgType(
                  e.target.value as
                    | 'ngo'
                    | 'community'
                    | 'training_institution'
                    | 'mentor_individual'
                )
              }
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            >
              <option value="ngo">NGO / Humanitarian Partner</option>
              <option value="training_institution">Training Institution</option>
              <option value="community">Community Group</option>
              <option value="mentor_individual">Individual Mentor</option>
            </select>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="Official Website URL"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={focusAreas}
              onChange={(e) => setFocusAreas(e.target.value)}
              placeholder="Focus areas (e.g. Tech Upskilling, Legal Clinics)"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Describe your programs, mentorship mission, and support services..."
            className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer"
          >
            Save Organization Profile
          </button>
        </form>
      )}

      {mode === 'opportunities' && (
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Publish Course */}
          <form
            onSubmit={(e) => void handlePublishCourse(e)}
            className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#168BFF]" />
              Publish Course
            </h2>
            <input
              type="text"
              required
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Course Title"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <select
              value={courseCategory}
              onChange={(e) => setCourseCategory(e.target.value as CourseCategory)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2 text-sm"
            >
              <option value="Digital skills">Digital skills</option>
              <option value="Professional English">Professional English</option>
              <option value="CV writing">CV writing</option>
              <option value="Interview preparation">Interview preparation</option>
              <option value="Leadership">Leadership</option>
              <option value="Communication">Communication</option>
              <option value="Technical training">Technical training</option>
              <option value="Entrepreneurship">Entrepreneurship</option>
              <option value="Professional development">Professional development</option>
              <option value="Industry certifications">Industry certifications</option>
            </select>
            <input
              type="number"
              min={1}
              max={500}
              value={courseHours}
              onChange={(e) => setCourseHours(Number(e.target.value))}
              placeholder="Duration (hours)"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={courseModules}
              onChange={(e) => setCourseModules(e.target.value)}
              placeholder="Modules (comma-separated)"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              value={courseDesc}
              onChange={(e) => setCourseDesc(e.target.value)}
              placeholder="Course syllabus and outcomes..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={courseCert}
                onChange={(e) => setCourseCert(e.target.checked)}
              />
              <span>Our organization issues an official completion certificate</span>
            </label>
            <button
              type="submit"
              disabled={!isVerifiedOrg}
              className="w-full py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Publish Course
            </button>
          </form>

          {/* Publish Training Opportunity */}
          <form
            onSubmit={(e) => void handlePublishOpportunity(e)}
            className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#168BFF]" />
              Publish Training Program
            </h2>
            <input
              type="text"
              required
              value={oppTitle}
              onChange={(e) => setOppTitle(e.target.value)}
              placeholder="Program Title"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={oppCategory}
              onChange={(e) => setOppCategory(e.target.value)}
              placeholder="Category (e.g. Bootcamp, Scholarship)"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              value={oppLocation}
              onChange={(e) => setOppLocation(e.target.value)}
              placeholder="Location / Online"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="date"
              value={oppDeadline}
              onChange={(e) => setOppDeadline(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <textarea
              rows={3}
              required
              value={oppDesc}
              onChange={(e) => setOppDesc(e.target.value)}
              placeholder="Eligibility and training details..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!isVerifiedOrg}
              className="w-full py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Publish Program
            </button>
          </form>

          {/* Publish Community Event */}
          <form
            onSubmit={(e) => void handlePublishEvent(e)}
            className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3"
          >
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#168BFF]" />
              Publish Community Event
            </h2>
            <input
              type="text"
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder="Event Title"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="date"
              required
              value={evDate}
              onChange={(e) => setEvDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={evLocation}
              onChange={(e) => setEvLocation(e.target.value)}
              placeholder="Location or Online Platform"
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <select
              value={evMode}
              onChange={(e) => setEvMode(e.target.value as 'online' | 'in-person' | 'hybrid')}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2 text-sm"
            >
              <option value="online">Online</option>
              <option value="in-person">In-person</option>
              <option value="hybrid">Hybrid</option>
            </select>
            <textarea
              rows={3}
              required
              value={evDesc}
              onChange={(e) => setEvDesc(e.target.value)}
              placeholder="Workshop or networking event agenda..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={!isVerifiedOrg}
              className="w-full py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              Publish Event
            </button>
          </form>
        </div>
      )}

      {/* Published Items Summary */}
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <h2 className="font-display text-base font-bold mb-3">Your Published Programs &amp; Events</h2>
        <p className="text-xs text-slate-500 dark:text-slate-300">
          {myCourses.length} courses · {myOpps.length} training opportunities · {myEvents.length}{' '}
          community events
        </p>
      </section>
    </div>
  );
};
