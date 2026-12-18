import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  Audit,
  AuditFinding,
  Department,
  FindingSeverity,
  FindingStatus,
  Language,
  MemberRole,
} from '../types/audit';
import { getT } from '../i18n/translations';
import {
  createFinding,
  deleteFinding,
  updateFinding,
} from '../services/firestoreService';
import { ConfirmDialog, EmptyState, PaginationBar } from './CommonUI';

interface Props {
  companyId: string;
  uid: string;
  role: MemberRole;
  lang: Language;
  findings: AuditFinding[];
  audits: Audit[];
  departments: Department[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const PAGE_SIZE = 8;

export function FindingsView({
  companyId,
  uid,
  role,
  lang,
  findings,
  audits,
  departments,
  onRefresh,
  onNotify,
}: Props) {
  const t = getT(lang);
  const canEdit = role === 'admin' || role === 'auditor';
  const canDelete = role === 'admin';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AuditFinding | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AuditFinding | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const [auditId, setAuditId] = useState('');
  const [clauseCode, setClauseCode] = useState('4.1');
  const [severity, setSeverity] = useState<FindingSeverity>('minor_nc');
  const [title, setTitle] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [description, setDescription] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [assigneeName, setAssigneeName] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<FindingStatus>('open');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return findings.filter((f) => {
      const matchStatus = statusFilter === 'all' || f.status === statusFilter;
      const matchSeverity = severityFilter === 'all' || f.severity === severityFilter;
      const matchSearch =
        !q ||
        f.title.toLowerCase().includes(q) ||
        f.titleAr.toLowerCase().includes(q) ||
        f.clauseCode.toLowerCase().includes(q) ||
        f.assigneeName.toLowerCase().includes(q);
      return matchStatus && matchSeverity && matchSearch;
    });
  }, [findings, search, statusFilter, severityFilter]);

  const paged = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  function openCreate() {
    setEditing(null);
    setAuditId(audits[0]?.id ?? '');
    setClauseCode('8.1.2');
    setSeverity('minor_nc');
    setTitle('');
    setTitleAr('');
    setDescription('');
    setRootCause('');
    setCorrectiveAction('');
    setAssigneeName('');
    setDueDate(new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10));
    setStatus('open');
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(f: AuditFinding) {
    setEditing(f);
    setAuditId(f.auditId);
    setClauseCode(f.clauseCode);
    setSeverity(f.severity);
    setTitle(f.title);
    setTitleAr(f.titleAr);
    setDescription(f.description);
    setRootCause(f.rootCause);
    setCorrectiveAction(f.correctiveAction);
    setAssigneeName(f.assigneeName);
    setDueDate(f.dueDate);
    setStatus(f.status);
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !clauseCode.trim()) {
      setFormError(t.messages.validationRequired);
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      if (editing) {
        await updateFinding(companyId, editing.id, {
          severity,
          title,
          titleAr,
          description,
          rootCause,
          correctiveAction,
          assigneeName,
          dueDate,
          status,
        });
      } else {
        const selectedAudit = audits.find((a) => a.id === auditId);
        if (!selectedAudit) {
          setFormError(t.messages.validationRequired);
          setBusy(false);
          return;
        }
        const dept = departments.find((d) => d.id === selectedAudit.departmentId);
        await createFinding(companyId, uid, {
          auditId: selectedAudit.id,
          auditTitle: selectedAudit.title,
          auditTitleAr: selectedAudit.titleAr,
          questionId: '',
          clauseCode,
          departmentId: selectedAudit.departmentId,
          departmentName: dept?.name ?? selectedAudit.departmentName,
          departmentNameAr: dept?.nameAr ?? selectedAudit.departmentNameAr,
          severity,
          title,
          titleAr,
          description,
          rootCause,
          correctiveAction,
          assigneeName,
          dueDate,
          status,
        });
      }
      await onRefresh();
      setModalOpen(false);
      onNotify(t.messages.saved);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteFinding(companyId, deleteTarget.id);
      await onRefresh();
      setDeleteTarget(null);
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  const severityColor = (sev: FindingSeverity) => {
    if (sev === 'major_nc') return 'text-red-700 font-semibold';
    if (sev === 'minor_nc') return 'text-amber-700 font-semibold';
    if (sev === 'observation') return 'text-slate-700 font-medium';
    return 'text-teal-800 font-medium';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.findings.title}</h2>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            {findings.length} {t.nav.findings}
          </p>
        </div>
        {canEdit && audits.length > 0 && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.actions.createFinding}</span>
          </button>
        )}
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t.actions.search}
            className="w-full ps-9 pe-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
        </div>
        <select
          value={severityFilter}
          onChange={(e) => {
            setSeverityFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
        >
          <option value="all">{t.fields.severity}: {t.actions.all}</option>
          <option value="major_nc">{t.findingSeverity.major_nc}</option>
          <option value="minor_nc">{t.findingSeverity.minor_nc}</option>
          <option value="observation">{t.findingSeverity.observation}</option>
          <option value="opportunity">{t.findingSeverity.opportunity}</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
        >
          <option value="all">{t.fields.status}: {t.actions.all}</option>
          <option value="open">{t.findingStatus.open}</option>
          <option value="in_progress">{t.findingStatus.in_progress}</option>
          <option value="verified">{t.findingStatus.verified}</option>
          <option value="closed">{t.findingStatus.closed}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t.findings.emptyTitle}
          description={t.findings.emptyDesc}
          actionLabel={canEdit && audits.length > 0 ? t.actions.createFinding : undefined}
          onAction={canEdit && audits.length > 0 ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start">{t.fields.clauseCode}</th>
                  <th className="px-4 py-3 text-start">{t.fields.title}</th>
                  <th className="px-4 py-3 text-start">{t.fields.severity}</th>
                  <th className="px-4 py-3 text-start">{t.fields.assigneeName}</th>
                  <th className="px-4 py-3 text-start">{t.fields.dueDate}</th>
                  <th className="px-4 py-3 text-start">{t.fields.status}</th>
                  {(canEdit || canDelete) && <th className="px-4 py-3 text-end" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-teal-800 whitespace-nowrap">
                      {f.clauseCode}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {lang === 'ar' && f.titleAr ? f.titleAr : f.title}
                      </div>
                      <div className="text-xs text-slate-500">
                        {lang === 'ar' && f.auditTitleAr ? f.auditTitleAr : f.auditTitle}
                      </div>
                    </td>
                    <td className={`px-4 py-3 text-xs whitespace-nowrap ${severityColor(f.severity)}`}>
                      {t.findingSeverity[f.severity]}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{f.assigneeName || '—'}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                      {f.dueDate || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {t.findingStatus[f.status]}
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (f.status !== 'closed' || role === 'admin') && (
                            <button
                              type="button"
                              onClick={() => openEdit(f)}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                              title={t.actions.edit}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(f)}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                              title={t.actions.delete}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            totalItems={filtered.length}
            pageSize={PAGE_SIZE}
            lang={lang}
            onPageChange={setPage}
          />
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? t.findings.editTitle : t.findings.createTitle}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
                  {formError}
                </div>
              )}
              {!editing && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.nav.audits} *
                    </label>
                    <select
                      value={auditId}
                      onChange={(e) => setAuditId(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                    >
                      {audits.map((a) => (
                        <option key={a.id} value={a.id}>
                          {lang === 'ar' && a.titleAr ? a.titleAr : a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.clauseCode} *
                    </label>
                    <input
                      type="text"
                      value={clauseCode}
                      onChange={(e) => setClauseCode(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.severity}
                  </label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as FindingSeverity)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="major_nc">{t.findingSeverity.major_nc}</option>
                    <option value="minor_nc">{t.findingSeverity.minor_nc}</option>
                    <option value="observation">{t.findingSeverity.observation}</option>
                    <option value="opportunity">{t.findingSeverity.opportunity}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.status}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as FindingStatus)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    <option value="open">{t.findingStatus.open}</option>
                    <option value="in_progress">{t.findingStatus.in_progress}</option>
                    <option value="verified">{t.findingStatus.verified}</option>
                    <option value="closed">{t.findingStatus.closed}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.title} *
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.titleAr}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={titleAr}
                    onChange={(e) => setTitleAr(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.description} *
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.rootCause}
                  </label>
                  <textarea
                    rows={2}
                    value={rootCause}
                    onChange={(e) => setRootCause(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.correctiveAction}
                  </label>
                  <textarea
                    rows={2}
                    value={correctiveAction}
                    onChange={(e) => setCorrectiveAction(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.assigneeName}
                  </label>
                  <input
                    type="text"
                    value={assigneeName}
                    onChange={(e) => setAssigneeName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.dueDate}
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
                >
                  {editing ? t.actions.save : t.actions.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.messages.confirmDeleteTitle}
        message={t.findings.deleteConfirm}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
