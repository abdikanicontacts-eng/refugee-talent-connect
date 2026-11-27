import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Briefcase, Building2, Calendar, MessageSquare, Search, Users } from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import type { NavTabId } from '../components/AppShell';
import type {
  CommunityEventItem,
  CourseItem,
  EmployerProfile,
  JobPosting,
  MentorItem,
  TrainingOpportunityItem,
} from '../types';

export const GlobalSearchView: React.FC<{
  onNavigate: (tab: NavTabId) => void;
  onStartChat: (recipientId: string, recipientName: string) => void;
}> = ({ onNavigate, onStartChat }) => {
  const { firebaseUser } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<
    'all' | 'jobs' | 'mentors' | 'employers' | 'courses' | 'events'
  >('all');
  const [sortOrder, setSortOrder] = useState<'relevance' | 'alphabetical'>('relevance');

  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [mentors, setMentors] = useState<MentorItem[]>([]);
  const [employers, setEmployers] = useState<EmployerProfile[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [events, setEvents] = useState<CommunityEventItem[]>([]);
  const [trainings, setTrainings] = useState<TrainingOpportunityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadIndex = async () => {
      if (!firebaseUser) return;
      setLoading(true);
      try {
        const [jobsSnap, mentorsSnap, empSnap, coursesSnap, evSnap, trSnap] = await Promise.all([
          getDocs(query(collection(db, 'jobs'), where('status', '==', 'published'))).catch(
            () => null
          ),
          getDocs(query(collection(db, 'mentors'), where('isActive', '==', true))).catch(
            () => null
          ),
          getDocs(
            query(collection(db, 'employerProfiles'), where('verificationStatus', '==', 'verified'))
          ).catch(() => null),
          getDocs(query(collection(db, 'courses'), where('status', '==', 'published'))).catch(
            () => null
          ),
          getDocs(collection(db, 'communityEvents')).catch(() => null),
          getDocs(collection(db, 'trainingOpportunities')).catch(() => null),
        ]);

        setJobs(jobsSnap?.docs.map((d) => ({ id: d.id, ...(d.data() as JobPosting) })) || []);
        setMentors(mentorsSnap?.docs.map((d) => ({ id: d.id, ...(d.data() as MentorItem) })) || []);
        setEmployers(empSnap?.docs.map((d) => d.data() as EmployerProfile) || []);
        setCourses(coursesSnap?.docs.map((d) => ({ id: d.id, ...(d.data() as CourseItem) })) || []);
        setEvents(
          evSnap?.docs.map((d) => ({ id: d.id, ...(d.data() as CommunityEventItem) })) || []
        );
        setTrainings(
          trSnap?.docs.map((d) => ({ id: d.id, ...(d.data() as TrainingOpportunityItem) })) || []
        );
      } finally {
        setLoading(false);
      }
    };
    void loadIndex();
  }, [firebaseUser]);

  const q = searchQuery.toLowerCase().trim();

  const filteredResults = useMemo(() => {
    const matchText = (text: string) => (!q ? true : text.toLowerCase().includes(q));

    const matchedJobs =
      category === 'all' || category === 'jobs'
        ? jobs.filter((j) =>
            matchText(`${j.title} ${j.companyName} ${j.location} ${(j.requiredSkills || []).join(' ')}`)
          )
        : [];
    const matchedMentors =
      category === 'all' || category === 'mentors'
        ? mentors.filter((m) =>
            matchText(`${m.fullName} ${m.country} ${(m.expertise || []).join(' ')}`)
          )
        : [];
    const matchedEmployers =
      category === 'all' || category === 'employers'
        ? employers.filter((e) => matchText(`${e.companyName} ${e.industry} ${e.country}`))
        : [];
    const matchedCourses =
      category === 'all' || category === 'courses'
        ? [
            ...courses
              .filter((c) => matchText(`${c.title} ${c.category} ${c.providerName}`))
              .map((c) => ({
                id: c.id || c.title,
                title: c.title,
                meta: `${c.providerName} · ${c.category} · ${c.durationHours} hrs`,
              })),
            ...trainings
              .filter((t) => matchText(`${t.title} ${t.category} ${t.organizerName}`))
              .map((t) => ({
                id: t.id || t.title,
                title: t.title,
                meta: `${t.organizerName} · ${t.category} · ${t.location}`,
              })),
          ]
        : [];
    const matchedEvents =
      category === 'all' || category === 'events'
        ? events.filter((ev) => matchText(`${ev.title} ${ev.organizerName} ${ev.location}`))
        : [];

    if (sortOrder === 'alphabetical') {
      matchedJobs.sort((a, b) => a.title.localeCompare(b.title));
      matchedMentors.sort((a, b) => a.fullName.localeCompare(b.fullName));
      matchedEmployers.sort((a, b) => a.companyName.localeCompare(b.companyName));
      matchedCourses.sort((a, b) => a.title.localeCompare(b.title));
      matchedEvents.sort((a, b) => a.title.localeCompare(b.title));
    }

    return {
      matchedJobs,
      matchedMentors,
      matchedEmployers,
      matchedCourses,
      matchedEvents,
    };
  }, [q, category, sortOrder, jobs, mentors, employers, courses, trainings, events]);

  const totalCount =
    filteredResults.matchedJobs.length +
    filteredResults.matchedMentors.length +
    filteredResults.matchedEmployers.length +
    filteredResults.matchedCourses.length +
    filteredResults.matchedEvents.length;

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
            Global Platform Search
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
            Search published jobs, verified employers, active mentors, courses, training programs,
            and community workshops.
          </p>
        </div>

        <div className="grid sm:grid-cols-12 gap-3">
          <div className="sm:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search skills, companies, mentors, courses, cities..."
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] pl-10 pr-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={category}
              onChange={(e) =>
                setCategory(
                  e.target.value as 'all' | 'jobs' | 'mentors' | 'employers' | 'courses' | 'events'
                )
              }
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
            >
              <option value="all">All Categories</option>
              <option value="jobs">Jobs</option>
              <option value="mentors">Mentors</option>
              <option value="employers">Verified Employers</option>
              <option value="courses">Courses &amp; Training</option>
              <option value="events">Events &amp; Workshops</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'relevance' | 'alphabetical')}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-white dark:bg-[#040E27] px-3 py-2.5 text-sm"
            >
              <option value="relevance">Sort: Default</option>
              <option value="alphabetical">Sort: A–Z</option>
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
          Searching platform records...
        </div>
      ) : totalCount === 0 ? (
        <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-8 text-center text-sm text-slate-500">
          No matching records found for &ldquo;{searchQuery}&rdquo;.
        </div>
      ) : (
        <div className="space-y-6">
          {filteredResults.matchedJobs.length > 0 && (
            <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-[#168BFF]" />
                  Published Jobs ({filteredResults.matchedJobs.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('jobs')}
                  className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
                >
                  Open Job Board
                </button>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {filteredResults.matchedJobs.slice(0, 8).map((job) => (
                  <div key={job.id} className="py-3">
                    <p className="font-display text-sm font-bold">{job.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300">
                      {job.companyName} · {job.location} · {job.workMode}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredResults.matchedMentors.length > 0 && (
            <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#168BFF]" />
                  Mentors ({filteredResults.matchedMentors.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('mentors')}
                  className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
                >
                  Open Mentorship
                </button>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {filteredResults.matchedMentors.slice(0, 8).map((m) => (
                  <div key={m.userId} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-sm font-bold">{m.fullName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">
                        {m.country} · {(m.expertise || []).join(', ')}
                      </p>
                    </div>
                    {m.userId !== firebaseUser?.uid && (
                      <button
                        type="button"
                        onClick={() => onStartChat(m.userId, m.fullName)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#123C94] text-xs font-semibold cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Connect
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredResults.matchedEmployers.length > 0 && (
            <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#168BFF]" />
                Verified Employers ({filteredResults.matchedEmployers.length})
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {filteredResults.matchedEmployers.slice(0, 8).map((emp) => (
                  <div key={emp.userId} className="py-3">
                    <p className="font-display text-sm font-bold">{emp.companyName}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300">
                      {emp.industry} · {emp.country}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredResults.matchedCourses.length > 0 && (
            <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#168BFF]" />
                  Courses &amp; Training ({filteredResults.matchedCourses.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('learning')}
                  className="text-xs font-semibold text-[#168BFF] hover:underline cursor-pointer"
                >
                  Open Learning Center
                </button>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {filteredResults.matchedCourses.slice(0, 8).map((c) => (
                  <div key={c.id} className="py-3">
                    <p className="font-display text-sm font-bold">{c.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300">{c.meta}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {filteredResults.matchedEvents.length > 0 && (
            <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-base font-bold flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#168BFF]" />
                Community Events &amp; Workshops ({filteredResults.matchedEvents.length})
              </h2>
              <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
                {filteredResults.matchedEvents.slice(0, 8).map((ev) => (
                  <div key={ev.id} className="py-3">
                    <p className="font-display text-sm font-bold">{ev.title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-300">
                      {ev.organizerName} · {ev.eventDate} · {ev.location}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
