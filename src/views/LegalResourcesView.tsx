import React, { useEffect, useState } from 'react';
import { ExternalLink, Scale } from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { DEFAULT_COUNTRY_RESOURCES } from '../data/countryResources';
import { db } from '../lib/firebase';
import type { CountryResourceItem } from '../types';

export const LegalResourcesView: React.FC = () => {
  const [resources, setResources] = useState<CountryResourceItem[]>(DEFAULT_COUNTRY_RESOURCES);
  const [selectedCountry, setSelectedCountry] = useState(DEFAULT_COUNTRY_RESOURCES[0].country);

  useEffect(() => {
    const loadRemote = async () => {
      try {
        const snap = await getDocs(collection(db, 'countryResources'));
        if (!snap.empty) {
          const remote = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as CountryResourceItem),
          }));
          const mergedMap = new Map<string, CountryResourceItem>();
          DEFAULT_COUNTRY_RESOURCES.forEach((r) => mergedMap.set(r.country, r));
          remote.forEach((r) => mergedMap.set(r.country, r));
          setResources(Array.from(mergedMap.values()));
        }
      } catch {
        // Fallback cleanly to built-in reviewed country resources
      }
    };
    void loadRemote();
  }, []);

  const current =
    resources.find((r) => r.country === selectedCountry) || resources[0];

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#8DEBFF] text-xs font-semibold mb-1">
              <Scale className="w-4 h-4" />
              <span>Country-Specific Information Directory</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
              Legal &amp; Financial Access Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Informational summaries of work authorization, employment rights, banking access, and
              official government/UNHCR links. This is general guidance, not legal advice or a
              guarantee of work authorization.
            </p>
          </div>

          <div className="min-w-[220px]">
            <label className="block text-xs font-semibold mb-1">Select Country</label>
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-[#123C94] bg-[#F5F7FA] dark:bg-[#040E27] px-3.5 py-2.5 text-sm font-semibold"
            >
              {resources.map((r) => (
                <option key={r.country} value={r.country}>
                  {r.country}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {current && (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-300 px-1">
            <span>
              Country: <strong className="text-[#071B49] dark:text-white">{current.country}</strong>
            </span>
            <span className="font-mono tabular-nums">
              Last reviewed: {current.lastReviewedAt}
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Work Authorization Overview
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.workAuthorization}
              </p>
            </div>

            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Employment Rights &amp; Protections
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.employmentRights}
              </p>
            </div>

            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Employer Compliance Obligations
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.employerCompliance}
              </p>
            </div>

            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Banking Access &amp; Financial Inclusion
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.bankingAccess}
              </p>
            </div>

            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Digital Payments &amp; Payroll
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.digitalPayments}
              </p>
            </div>

            <div className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-base font-bold text-[#071B49] dark:text-white">
                Remote Work &amp; Contracting
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {current.remoteAndContracting}
              </p>
            </div>
          </div>

          <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
            <h3 className="font-display text-base font-bold text-[#071B49] dark:text-white mb-3">
              Official Authorities &amp; Support Organizations
            </h3>
            <ul className="space-y-2">
              {current.officialLinks.map((url) => (
                <li key={url}>
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#168BFF] hover:underline break-all"
                  >
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    <span>{url}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
};
