import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, MessageSquare, Search, UserPlus, Users, XCircle } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import {
  clampString,
  clampStringList,
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import type {
  MentorItem,
  MentorshipRequestItem,
  MentorshipSessionItem,
  UserSkill,
} from '../types';

export const MentorshipView: React.FC<{
  onStartChat?: (recipientId: string, recipientName: string) => void;
}> = ({ onStartChat }) => {
  const { firebaseUser, account } = useAuth();
  const [mentors, setMentors] = useState<MentorItem[]>([]);
  const [mySkills, setMySkills] = useState<string[]>([]);
  const [requests, setRequests] = useState<MentorshipRequestItem[]>([]);
  const [sessions, setSessions] = useState<MentorshipSessionItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // Mentor profile registration state (for community/mentors)
  const [expertiseInput, setExpertiseInput] = useState('');
  const [languagesInput, setLanguagesInput] = useState(account?.preferredLanguage || 'English');
  const [bio, setBio] = useState('');
  const [availability, setAvailability] = useState('2 hours / week');

  // Mentorship request state
  const [requestTarget, setRequestTarget] = useState<MentorItem | null>(null);
  const [goal, setGoal] = useState('');

  // Session scheduling state
  const [scheduleReq, setScheduleReq] = useState<MentorshipRequestItem | null>(null);
  const [scheduledAt, setScheduledAt] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [topic, setTopic] = useState('');

  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const [mentorsSnap, skillsSnap, reqOutSnap, reqInSnap, sesMentorSnap, sesMenteeSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'mentors'), where('isActive', '==', true))),
          getDocs(query(collection(db, 'userSkills'), where('userId', '==', firebaseUser.uid))),
          getDocs(
            query(collection(db, 'mentorshipRequests'), where('menteeId', '==', firebaseUser.uid))
          ),
          getDocs(
            query(collection(db, 'mentorshipRequests'), where('mentorId', '==', firebaseUser.uid))
          ),
          getDocs(
            query(collection(db, 'mentorshipSessions'), where('mentorId', '==', firebaseUser.uid))
          ),
          getDocs(
            query(collection(db, 'mentorshipSessions'), where('menteeId', '==', firebaseUser.uid))
          ),
        ]);

      const mentorList = mentorsSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as MentorItem),
      }));
      setMentors(mentorList);
      setMySkills(skillsSnap.docs.map((d) => (d.data() as UserSkill).name.toLowerCase()));

      const mine = mentorList.find((m) => m.userId === firebaseUser.uid);
      if (mine) {
        setExpertiseInput((mine.expertise || []).join(', '));
        setLanguagesInput((mine.languages || []).join(', '));
        setBio(mine.bio || '');
        setAvailability(mine.availability || '2 hours / week');
      }

      const reqMap = new Map<string, MentorshipRequestItem>();
      [...reqOutSnap.docs, ...reqInSnap.docs].forEach((d) => {
        reqMap.set(d.id, { id: d.id, ...(d.data() as MentorshipRequestItem) });
      });
      setRequests(Array.from(reqMap.values()));

      const sesMap = new Map<string, MentorshipSessionItem>();
      [...sesMentorSnap.docs, ...sesMenteeSnap.docs].forEach((d) => {
        sesMap.set(d.id, { id: d.id, ...(d.data() as MentorshipSessionItem) });
      });
      setSessions(Array.from(sesMap.values()));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'mentorship');
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveMentorProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account) return;
    setErrorMsg('');
    setFeedbackMsg('');
    try {
      await setDoc(doc(db, 'mentors', firebaseUser.uid), {
        userId: firebaseUser.uid,
        fullName: clampString(account.fullName, 120),
        expertise: clampStringList(expertiseInput.split(','), 20),
        languages: clampStringList(languagesInput.split(','), 15),
        country: clampString(account.country, 100),
        bio: clampString(bio, 2000),
        availability: clampString(availability, 120),
        isActive: true,
        createdAt: serverTimestamp(),
      });
      setFeedbackMsg('Mentor profile saved and listed in the directory.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save mentor profile');
    }
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !account || !requestTarget) return;
    setErrorMsg('');
    try {
      const reqId = makeSafeDocId(firebaseUser.uid, requestTarget.userId);
      await setDoc(doc(db, 'mentorshipRequests', reqId), {
        menteeId: firebaseUser.uid,
        menteeName: clampString(account.fullName, 120),
        mentorId: requestTarget.userId,
        mentorName: clampString(requestTarget.fullName, 120),
        goal: clampString(goal, 1500),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: requestTarget.userId,
        type: 'mentorship',
        title: 'New mentorship request',
        body: `${account.fullName} requested mentorship guidance.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });

      setRequestTarget(null);
      setGoal('');
      setFeedbackMsg('Mentorship request sent.');
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'mentorshipRequests');
    }
  };

  const handleUpdateRequestStatus = async (
    reqItem: MentorshipRequestItem,
    status: 'accepted' | 'rejected'
  ) => {
    if (!reqItem.id) return;
    try {
      await updateDoc(doc(db, 'mentorshipRequests', reqItem.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'notifications'), {
        userId: reqItem.menteeId,
        type: 'mentorship',
        title: `Mentorship request ${status}`,
        body: `${reqItem.mentorName} ${status} your mentorship request.`,
        isRead: false,
        createdAt: serverTimestamp(),
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `mentorshipRequests/${reqItem.id}`);
    }
  };

  const handleScheduleSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleReq?.id) return;
    try {
      await addDoc(collection(db, 'mentorshipSessions'), {
        requestId: scheduleReq.id,
        mentorId: scheduleReq.mentorId,
        menteeId: scheduleReq.menteeId,
        scheduledAt: clampString(scheduledAt, 60),
        meetingLink: clampString(meetingLink, 300),
        topic: clampString(topic, 200),
        status: 'scheduled',
        feedback: '',
        createdAt: serverTimestamp(),
      });
      setScheduleReq(null);
      setScheduledAt('');
      setMeetingLink('');
      setTopic('');
      setFeedbackMsg('Mentorship session scheduled.');
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'mentorshipSessions');
    }
  };

  const handleCompleteSession = async (sessionId: string, sessionFeedback: string) => {
    try {
      await updateDoc(doc(db, 'mentorshipSessions', sessionId), {
        status: 'completed',
        feedback: clampString(sessionFeedback || 'Session completed.', 1500),
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `mentorshipSessions/${sessionId}`);
    }
  };

  const filteredMentors = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return mentors
      .filter((m) => {
        if (!q) return true;
        return `${m.fullName} ${m.country} ${(m.expertise || []).join(' ')}`
          .toLowerCase()
          .includes(q);
      })
      .map((m) => {
        const overlap = (m.expertise || []).filter((e) =>
          mySkills.some((s) => e.toLowerCase().includes(s) || s.includes(e.toLowerCase()))
        ).length;
        return { mentor: m, overlap };
      })
      .sort((a, b) => b.overlap - a.overlap);
  }, [mentors, searchTerm, mySkills]);

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#8DEBFF] text-xs font-semibold mb-1">
          <Users className="w-4 h-4" />
          <span>Skills-Based Career Guidance</span>
        </div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
          Mentorship Network
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Connect with experienced mentors for CV feedback, industry insights, and mock
          interviews.
        </p>
      </section>

      {feedbackMsg && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-sm text-emerald-800 dark:text-emerald-200">
          {feedbackMsg}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-sm text-red-700 dark:text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Mentor Registration Form for Community/Admin */}
      {(account?.role === 'community' || account?.role === 'admin') && (
        <form
          onSubmit={(e) => void handleSaveMentorProfile(e)}
          className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
            Your Mentor Directory Profile
          </h2>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              type="text"
              required
              value={expertiseInput}
              onChange={(e) => setExpertiseInput(e.target.value)}
              placeholder="Expertise (e.g. Software Engineering, Nursing, Finance)"
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="Availability (e.g. 2 hrs/week)"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={languagesInput}
              onChange={(e) => setLanguagesInput(e.target.value)}
              placeholder="Languages spoken (comma-separated)"
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short mentoring bio and how you can help..."
              className="rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer"
          >
            Save Mentor Profile
          </button>
        </form>
      )}

      {/* Mentor Directory */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white">
            Mentor Directory ({filteredMentors.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search expertise or country..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#071B49] pl-10 pr-3.5 py-2 text-sm"
            />
          </div>
        </div>

        {filteredMentors.length === 0 ? (
          <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
            No active mentors listed yet. Community members can register as mentors above.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {filteredMentors.map(({ mentor, overlap }) => (
              <div
                key={mentor.userId}
                className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                        {mentor.fullName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        {mentor.country} · {(mentor.languages || []).join(', ')} ·{' '}
                        {mentor.availability}
                      </p>
                    </div>
                    {overlap > 0 && (
                      <span className="text-xs font-semibold text-[#168BFF] whitespace-nowrap">
                        Skills match
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[#123C94] dark:text-[#8DEBFF] mt-3">
                    {(mentor.expertise || []).join(' · ')}
                  </p>
                  {mentor.bio && (
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2">
                      {mentor.bio}
                    </p>
                  )}
                </div>

                {mentor.userId !== firebaseUser?.uid && (
                  <div className="mt-4 pt-3 border-t border-slate-200 dark:border-[#123C94] flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setRequestTarget(mentor)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Request Mentorship
                    </button>
                    {onStartChat && (
                      <button
                        type="button"
                        onClick={() => onStartChat(mentor.userId, mentor.fullName)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Message
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Requests & Scheduled Sessions */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
          <h2 className="font-display text-base font-bold mb-4">Mentorship Requests</h2>
          {requests.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">No mentorship requests yet.</p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
              {requests.map((r) => {
                const isMentor = r.mentorId === firebaseUser?.uid;
                return (
                  <div key={r.id} className="py-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-semibold">
                        {isMentor ? `From ${r.menteeName}` : `To ${r.mentorName}`}
                      </span>
                      <span className="text-xs font-semibold capitalize text-[#168BFF]">
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{r.goal}</p>
                    <div className="flex flex-wrap gap-2">
                      {isMentor && r.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleUpdateRequestStatus(r, 'accepted')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleUpdateRequestStatus(r, 'rejected')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-semibold cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Decline
                          </button>
                        </>
                      )}
                      {r.status === 'accepted' && (
                        <button
                          type="button"
                          onClick={() => setScheduleReq(r)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          Schedule Session
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
          <h2 className="font-display text-base font-bold mb-4">Session History &amp; Upcoming</h2>
          {sessions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-300">
              No mentorship sessions scheduled yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
              {sessions.map((s) => (
                <div key={s.id} className="py-3.5 space-y-1.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{s.topic}</span>
                    <span className="text-xs capitalize text-[#168BFF] font-semibold">
                      {s.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-300 font-mono tabular-nums">
                    {s.scheduledAt}
                  </p>
                  {s.meetingLink && (
                    <a
                      href={s.meetingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#168BFF] hover:underline block"
                    >
                      Join Meeting Link
                    </a>
                  )}
                  {s.feedback && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Feedback: {s.feedback}
                    </p>
                  )}
                  {s.status === 'scheduled' && s.id && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCompleteSession(
                          s.id!,
                          'Completed productive career mentoring session.'
                        )
                      }
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
                    >
                      Mark Completed &amp; Add Feedback
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Request Mentorship Modal */}
      {requestTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold mb-1">
              Request Mentorship with {requestTarget.fullName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-300 mb-4">
              Share what career goals or interview preparation you want to focus on.
            </p>
            <form onSubmit={(e) => void handleSendRequest(e)} className="space-y-4">
              <textarea
                rows={4}
                required
                minLength={5}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Describe your background and mentorship goals..."
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRequestTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  Send Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Schedule Session Modal */}
      {scheduleReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 shadow-xl">
            <h3 className="font-display text-lg font-bold mb-4">Schedule Mentorship Session</h3>
            <form onSubmit={(e) => void handleScheduleSession(e)} className="space-y-3">
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Session Topic (e.g. CV Review & Mock Interview)"
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
              <input
                type="url"
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="Meeting URL (e.g. https://meet.google.com/...)"
                className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3.5 py-2.5 text-sm"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setScheduleReq(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
