import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, Calendar, CheckCircle2, Compass } from 'lucide-react';
import {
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
  db,
  handleFirestoreError,
  makeSafeDocId,
  OperationType,
} from '../lib/firebase';
import type {
  CommunityEventItem,
  CourseCategory,
  CourseEnrollmentItem,
  CourseItem,
  TrainingOpportunityItem,
} from '../types';

const CATEGORIES: CourseCategory[] = [
  'Digital skills',
  'Professional English',
  'CV writing',
  'Interview preparation',
  'Leadership',
  'Communication',
  'Technical training',
  'Entrepreneurship',
  'Professional development',
  'Industry certifications',
];

export const LearningCenterView: React.FC = () => {
  const { firebaseUser } = useAuth();
  const [section, setSection] = useState<'courses' | 'training' | 'events'>('courses');
  const [selectedCategory, setSelectedCategory] = useState<'all' | CourseCategory>('all');
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [enrollments, setEnrollments] = useState<CourseEnrollmentItem[]>([]);
  const [trainingOpps, setTrainingOpps] = useState<TrainingOpportunityItem[]>([]);
  const [events, setEvents] = useState<CommunityEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  const loadData = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const [cSnap, eSnap, tSnap, evSnap] = await Promise.all([
        getDocs(query(collection(db, 'courses'), where('status', '==', 'published'))),
        getDocs(
          query(collection(db, 'courseEnrollments'), where('userId', '==', firebaseUser.uid))
        ),
        getDocs(collection(db, 'trainingOpportunities')),
        getDocs(collection(db, 'communityEvents')),
      ]);
      setCourses(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CourseItem) })));
      setEnrollments(
        eSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CourseEnrollmentItem) }))
      );
      setTrainingOpps(
        tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as TrainingOpportunityItem) }))
      );
      setEvents(evSnap.docs.map((d) => ({ id: d.id, ...(d.data() as CommunityEventItem) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'learningCenter');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleEnroll = async (course: CourseItem) => {
    if (!firebaseUser || !course.id) return;
    const enrollId = makeSafeDocId(course.id, firebaseUser.uid);
    try {
      await setDoc(doc(db, 'courseEnrollments', enrollId), {
        courseId: course.id,
        courseTitle: clampString(course.title, 160),
        userId: firebaseUser.uid,
        progress: 0,
        completed: false,
        certificateIssued: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setFeedback(`Enrolled in ${course.title}.`);
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `courseEnrollments/${enrollId}`);
    }
  };

  const handleAdvanceProgress = async (
    enrollment: CourseEnrollmentItem,
    course: CourseItem | undefined,
    nextProgress: number
  ) => {
    if (!enrollment.id) return;
    const clamped = Math.min(100, Math.max(0, nextProgress));
    const completed = clamped === 100;
    const canIssueCertificate = Boolean(completed && course?.providerSupportsCertificate);
    try {
      await updateDoc(doc(db, 'courseEnrollments', enrollment.id), {
        progress: clamped,
        completed,
        certificateIssued: canIssueCertificate,
        updatedAt: serverTimestamp(),
      });
      await loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `courseEnrollments/${enrollment.id}`);
    }
  };

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'all') return courses;
    return courses.filter((c) => c.category === selectedCategory);
  }, [courses, selectedCategory]);

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#8DEBFF] text-xs font-semibold mb-1">
              <BookOpen className="w-4 h-4" />
              <span>SDG 4 · Professional Upskilling</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
              Learning &amp; Training Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Courses and training opportunities published by verified partners. Certificates are
              issued only when explicitly supported by the course provider.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-1 bg-[#F5F7FA] dark:bg-[#040E27] rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setSection('courses')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              section === 'courses'
                ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Courses ({courses.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('training')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              section === 'training'
                ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Training Programs ({trainingOpps.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('events')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              section === 'events'
                ? 'bg-white dark:bg-[#123C94] text-[#071B49] dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Community Events ({events.length})
          </button>
        </div>
      </section>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 text-sm text-emerald-800 dark:text-emerald-200">
          {feedback}
        </div>
      )}

      {section === 'courses' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#071B49] text-white border-[#071B49] dark:bg-[#168BFF] dark:border-[#168BFF]'
                  : 'bg-white dark:bg-[#071B49] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#123C94]'
              }`}
            >
              All Categories
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#071B49] text-white border-[#071B49] dark:bg-[#168BFF] dark:border-[#168BFF]'
                    : 'bg-white dark:bg-[#071B49] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#123C94]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
              Loading courses...
            </div>
          ) : filteredCourses.length === 0 ? (
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
              No published courses in this category yet. Verified NGOs and training organizations can
              publish courses from the Community dashboard.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">
              {filteredCourses.map((course) => {
                const enrollment = enrollments.find((e) => e.courseId === course.id);
                return (
                  <article
                    key={course.id}
                    className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-300 mb-1">
                        {course.category} · {course.providerName} ·{' '}
                        <span className="font-mono tabular-nums">{course.durationHours}h</span>
                      </p>
                      <h2 className="font-display text-lg font-bold text-[#071B49] dark:text-white mb-2">
                        {course.title}
                      </h2>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-3">
                        {course.description}
                      </p>
                      {course.modules && course.modules.length > 0 && (
                        <p className="text-xs text-slate-500 dark:text-slate-300">
                          Modules: {course.modules.join(' · ')}
                        </p>
                      )}
                      <p className="text-xs text-[#123C94] dark:text-[#8DEBFF] mt-2">
                        {course.providerSupportsCertificate
                          ? 'Certificate issued upon 100% completion by provider'
                          : 'Non-certificate skill development track'}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-200 dark:border-[#123C94]">
                      {!enrollment ? (
                        <button
                          type="button"
                          onClick={() => void handleEnroll(course)}
                          className="px-4 py-2.5 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer"
                        >
                          Enroll in Course
                        </button>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span>Learning Progress</span>
                            <span className="font-mono tabular-nums text-[#168BFF]">
                              {enrollment.progress}%
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-200 dark:bg-[#040E27] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#168BFF]"
                              style={{ width: `${enrollment.progress}%` }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {!enrollment.completed ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleAdvanceProgress(
                                    enrollment,
                                    course,
                                    enrollment.progress + 25
                                  )
                                }
                                className="px-3.5 py-2 rounded-xl bg-[#071B49] dark:bg-[#168BFF] text-white text-xs font-semibold cursor-pointer"
                              >
                                Complete Next Module (+25%)
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="w-4 h-4" />
                                Completed
                                {enrollment.certificateIssued && (
                                  <span className="inline-flex items-center gap-1 text-[#123C94] dark:text-[#E8C66A] ml-2">
                                    <Award className="w-3.5 h-3.5" />
                                    Provider Certificate Earned
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {section === 'training' && (
        <div className="grid md:grid-cols-2 gap-4">
          {trainingOpps.length === 0 ? (
            <div className="md:col-span-2 bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
              No external training opportunities published yet.
            </div>
          ) : (
            trainingOpps.map((t) => (
              <div
                key={t.id}
                className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2"
              >
                <p className="text-xs text-[#168BFF] font-semibold flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  {t.category} · {t.organizerName}
                </p>
                <h3 className="font-display text-base font-bold">{t.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">{t.description}</p>
                <p className="text-xs text-slate-500 dark:text-slate-300">
                  Location: {t.location || 'Online'} · Deadline:{' '}
                  <span className="font-mono tabular-nums">{t.deadline || 'Rolling'}</span>
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {section === 'events' && (
        <div className="grid md:grid-cols-2 gap-4">
          {events.length === 0 ? (
            <div className="md:col-span-2 bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
              No community events scheduled yet.
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2"
              >
                <p className="text-xs text-[#168BFF] font-semibold flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  <span className="font-mono tabular-nums">{ev.eventDate}</span> · {ev.mode}
                </p>
                <h3 className="font-display text-base font-bold">{ev.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-300">{ev.description}</p>
                <p className="text-xs text-slate-500 dark:text-slate-300">
                  Hosted by {ev.organizerName} · {ev.location}
                </p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
