import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { Department, Language, MemberRole } from '../types/audit';
import { getT } from '../i18n/translations';
import {
  createDepartment,
  deleteDepartment,
  updateDepartment,
} from '../services/firestoreService';
import { ConfirmDialog, EmptyState, PaginationBar } from './CommonUI';

interface Props {
  companyId: string;
  uid: string;
  role: MemberRole;
  lang: Language;
  departments: Department[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const PAGE_SIZE = 8;

export function DepartmentsView({
  companyId,
  uid,
  role,
  lang,
  departments,
  onRefresh,
  onNotify,
}: Props) {
  const t = getT(lang);
  const canEdit = role === 'admin';
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Department | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const [name, setName] = useState('');
  const [nameAr, setNameAr] = useState('');
  const [code, setCode] = useState('');
  const [managerName, setManagerName] = useState('');
  const [description, setDescription] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return departments;
    return departments.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.nameAr.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.managerName.toLowerCase().includes(q),
    );
  }, [departments, search]);

  const paged = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  function openCreate() {
    setEditing(null);
    setName('');
    setNameAr('');
    setCode('');
    setManagerName('');
    setDescription('');
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(dept: Department) {
    setEditing(dept);
    setName(dept.name);
    setNameAr(dept.nameAr);
    setCode(dept.code);
    setManagerName(dept.managerName);
    setDescription(dept.description);
    setFormError('');
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      setFormError(t.messages.validationRequired);
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      if (editing) {
        await updateDepartment(companyId, editing.id, {
          name,
          nameAr,
          code,
          managerName,
          description,
        });
      } else {
        await createDepartment(companyId, uid, {
          name,
          nameAr,
          code,
          managerName,
          description,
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
      await deleteDepartment(companyId, deleteTarget.id);
      await onRefresh();
      setDeleteTarget(null);
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.departments.title}</h2>
          <p className="text-sm text-slate-600 mt-1">
            {departments.length} {t.nav.departments}
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.departments.addTitle}</span>
          </button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder={t.actions.search}
          className="w-full ps-9 pe-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t.departments.emptyTitle}
          description={t.departments.emptyDesc}
          actionLabel={canEdit ? t.departments.addTitle : undefined}
          onAction={canEdit ? openCreate : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start">{t.fields.deptCode}</th>
                  <th className="px-4 py-3 text-start">{t.fields.deptName}</th>
                  <th className="px-4 py-3 text-start">{t.fields.managerName}</th>
                  <th className="px-4 py-3 text-start">{t.fields.description}</th>
                  {canEdit && <th className="px-4 py-3 text-end" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.map((dept) => (
                  <tr key={dept.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono-tabular text-xs font-semibold text-teal-800 whitespace-nowrap">
                      {dept.code}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">
                        {lang === 'ar' && dept.nameAr ? dept.nameAr : dept.name}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <span>{lang === 'ar' ? dept.name : dept.nameAr}</span>
                        {dept.isSampleData && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">{t.sampleBadge}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{dept.managerName || '—'}</td>
                    <td className="px-4 py-3 text-slate-600 max-w-md truncate">
                      {dept.description || '—'}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-end whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEdit(dept)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                            title={t.actions.edit}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(dept)}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                            title={t.actions.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editing ? t.departments.editTitle : t.departments.addTitle}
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.deptName} *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.deptCode} *
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    required
                    placeholder="HSE"
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.deptNameAr}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={nameAr}
                  onChange={(e) => setNameAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.managerName}
                </label>
                <input
                  type="text"
                  value={managerName}
                  onChange={(e) => setManagerName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.description}
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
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
        message={t.departments.deleteConfirm}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
