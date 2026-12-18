import React, { useMemo } from 'react';
import type { Audit, AuditFinding, Language } from '../types/audit';
import { getT } from '../i18n/translations';
import { EmptyState } from './CommonUI';

interface Props {
  lang: Language;
  audits: Audit[];
  findings: AuditFinding[];
  canCreateAudit: boolean;
  onOpenAudit: (auditId: string) => void;
  onCreateAudit: () => void;
}

export function DashboardView({
  lang,
  audits,
  findings,
  canCreateAudit,
  onOpenAudit,
  onCreateAudit,
}: Props) {
  const t = getT(lang);

  const stats = useMemo(() => {
    const totalAudits = audits.length;
    const completedAudits = audits.filter((a) => a.status === 'completed').length;
    let totalConforming = 0;
    let totalApplicable = 0;
    for (const a of audits) {
      totalConforming += a.conformingCount;
      totalApplicable += a.conformingCount + a.nonConformingCount + a.observationCount;
    }
    const complianceRate =
      totalApplicable > 0 ? Math.round((totalConforming / totalApplicable) * 100) : 0;
    const openFindings = findings.filter((f) => f.status !== 'closed').length;

    const severityCounts = {
      major_nc: findings.filter((f) => f.severity === 'major_nc').length,
      minor_nc: findings.filter((f) => f.severity === 'minor_nc').length,
      observation: findings.filter((f) => f.severity === 'observation').length,
      opportunity: findings.filter((f) => f.severity === 'opportunity').length,
    };

    return {
      totalAudits,
      completedAudits,
      complianceRate,
      hasApplicableResponses: totalApplicable > 0,
      openFindings,
      severityCounts,
    };
  }, [audits, findings]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h2 className="text-xl font-semibold text-slate-900">{t.dashboard.title}</h2>
        {canCreateAudit && (
          <button
            type="button"
            onClick={onCreateAudit}
            className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            {t.audits.createAudit}
          </button>
        )}
      </div>

      {/* KPI Strip — Live calculated from Firestore records */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.totalAudits}</div>
          <div className="text-2xl font-semibold text-slate-900 font-mono-tabular mt-2">
            {stats.totalAudits}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.completedAudits}</div>
          <div className="text-2xl font-semibold text-slate-900 font-mono-tabular mt-2">
            {stats.completedAudits}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.complianceRate}</div>
          <div className="text-2xl font-semibold text-teal-800 font-mono-tabular mt-2">
            {stats.hasApplicableResponses ? `${stats.complianceRate}%` : '—'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.openFindings}</div>
          <div className="text-2xl font-semibold text-amber-700 font-mono-tabular mt-2">
            {stats.openFindings}
          </div>
        </div>
      </div>

      {audits.length === 0 ? (
        <EmptyState
          title={t.dashboard.emptyTitle}
          description={t.dashboard.emptyDesc}
          actionLabel={canCreateAudit ? t.dashboard.newAuditCta : undefined}
          onAction={canCreateAudit ? onCreateAudit : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">{t.dashboard.recentAudits}</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {audits.slice(0, 6).map((audit) => {
                const pct =
                  audit.totalQuestions > 0
                    ? Math.round((audit.answeredCount / audit.totalQuestions) * 100)
                    : 0;
                return (
                  <div
                    key={audit.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onOpenAudit(audit.id)}
                        className="text-sm font-medium text-slate-900 hover:text-teal-800 text-start truncate block"
                      >
                        {lang === 'ar' && audit.titleAr ? audit.titleAr : audit.title}
                      </button>
                      <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>
                          {lang === 'ar' && audit.departmentNameAr
                            ? audit.departmentNameAr
                            : audit.departmentName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">{audit.auditDate}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.auditStatus[audit.status]}</span>
                      </div>
                    </div>
                    <div className="text-end shrink-0">
                      <div className="text-xs font-mono-tabular font-semibold text-slate-800">
                        {audit.answeredCount}/{audit.totalQuestions} ({pct}%)
                      </div>
                      <div className="text-xs text-slate-500">{audit.leadAuditorName}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              {t.dashboard.findingsBySeverity}
            </h3>
            <div className="space-y-3 text-sm">
              {(
                [
                  ['major_nc', stats.severityCounts.major_nc, 'text-red-700'],
                  ['minor_nc', stats.severityCounts.minor_nc, 'text-amber-700'],
                  ['observation', stats.severityCounts.observation, 'text-slate-800'],
                  ['opportunity', stats.severityCounts.opportunity, 'text-teal-800'],
                ] as const
              ).map(([sev, count, colorClass]) => (
                <div
                  key={sev}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-b-0"
                >
                  <span className="text-slate-700">{t.findingSeverity[sev]}</span>
                  <span className={`font-mono-tabular font-semibold ${colorClass}`}>{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
