import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import type { ChecklistTemplate, Language, MemberRole, TemplateQuestion } from '../types/audit';
import { getT } from '../i18n/translations';
import {
  addTemplateQuestion,
  createTemplate,
  deleteTemplate,
  deleteTemplateQuestion,
  listTemplateQuestions,
  updateTemplate,
  updateTemplateQuestion,
} from '../services/firestoreService';
import { ConfirmDialog, EmptyState, PaginationBar, TableSkeleton } from './CommonUI';

interface Props {
  companyId: string;
  uid: string;
  role: MemberRole;
  lang: Language;
  templates: ChecklistTemplate[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const ISO_CLAUSES = ['4', '5', '6', '7', '8', '9', '10'];
const Q_PAGE_SIZE = 10;

export function ChecklistsView({
  companyId,
  uid,
  role,
  lang,
  templates,
  onRefresh,
  onNotify,
}: Props) {
  const t = getT(lang);
  const canEdit = role === 'admin';

  const [selectedTemplate, setSelectedTemplate] = useState<ChecklistTemplate | null>(null);
  const [questions, setQuestions] = useState<TemplateQuestion[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<ChecklistTemplate | null>(null);
  const [deleteTplTarget, setDeleteTplTarget] = useState<ChecklistTemplate | null>(null);

  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQ, setEditingQ] = useState<TemplateQuestion | null>(null);
  const [deleteQTarget, setDeleteQTarget] = useState<TemplateQuestion | null>(null);

  const [clauseFilter, setClauseFilter] = useState<string>('all');
  const [qSearch, setQSearch] = useState('');
  const [qPage, setQPage] = useState(1);

  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  // Template form state
  const [tplTitle, setTplTitle] = useState('');
  const [tplTitleAr, setTplTitleAr] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplDescAr, setTplDescAr] = useState('');
  const [standardVersion, setStandardVersion] = useState('ISO 45001:2018');

  // Question form state
  const [clauseCode, setClauseCode] = useState('4.1');
  const [clauseTitle, setClauseTitle] = useState('');
  const [clauseTitleAr, setClauseTitleAr] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [questionTextAr, setQuestionTextAr] = useState('');
  const [guidance, setGuidance] = useState('');
  const [guidanceAr, setGuidanceAr] = useState('');
  const [sortOrder, setSortOrder] = useState(1);
  const [isRequired, setIsRequired] = useState(true);

  async function loadQuestions(templateId: string) {
    setLoadingQuestions(true);
    try {
      const list = await listTemplateQuestions(companyId, templateId);
      setQuestions(list);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load questions', 'error');
    } finally {
      setLoadingQuestions(false);
    }
  }

  useEffect(() => {
    if (selectedTemplate) {
      void loadQuestions(selectedTemplate.id);
    } else {
      setQuestions([]);
    }
  }, [selectedTemplate?.id, companyId]);

  const filteredQuestions = useMemo(() => {
    const s = qSearch.trim().toLowerCase();
    return questions.filter((q) => {
      const matchesClause =
        clauseFilter === 'all' || q.clauseCode.startsWith(`${clauseFilter}.`) || q.clauseCode === clauseFilter;
      const matchesSearch =
        !s ||
        q.clauseCode.toLowerCase().includes(s) ||
        q.clauseTitle.toLowerCase().includes(s) ||
        q.questionText.toLowerCase().includes(s) ||
        q.questionTextAr.toLowerCase().includes(s);
      return matchesClause && matchesSearch;
    });
  }, [questions, clauseFilter, qSearch]);

  const pagedQuestions = useMemo(() => {
    const start = (qPage - 1) * Q_PAGE_SIZE;
    return filteredQuestions.slice(start, start + Q_PAGE_SIZE);
  }, [filteredQuestions, qPage]);

  function openNewTemplate() {
    setEditingTpl(null);
    setTplTitle('');
    setTplTitleAr('');
    setTplDesc('');
    setTplDescAr('');
    setStandardVersion('ISO 45001:2018');
    setFormError('');
    setTplModalOpen(true);
  }

  function openEditTemplate(tpl: ChecklistTemplate) {
    setEditingTpl(tpl);
    setTplTitle(tpl.title);
    setTplTitleAr(tpl.titleAr);
    setTplDesc(tpl.description);
    setTplDescAr(tpl.descriptionAr);
    setStandardVersion(tpl.standardVersion);
    setFormError('');
    setTplModalOpen(true);
  }

  async function handleSaveTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!tplTitle.trim()) {
      setFormError(t.messages.validationRequired);
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      if (editingTpl) {
        await updateTemplate(companyId, editingTpl.id, {
          title: tplTitle,
          titleAr: tplTitleAr,
          description: tplDesc,
          descriptionAr: tplDescAr,
          standardVersion,
        });
        if (selectedTemplate?.id === editingTpl.id) {
          setSelectedTemplate({
            ...editingTpl,
            title: tplTitle,
            titleAr: tplTitleAr,
            description: tplDesc,
            descriptionAr: tplDescAr,
            standardVersion,
          });
        }
      } else {
        await createTemplate(companyId, uid, {
          title: tplTitle,
          titleAr: tplTitleAr,
          description: tplDesc,
          descriptionAr: tplDescAr,
          standardVersion,
        });
      }
      await onRefresh();
      setTplModalOpen(false);
      onNotify(t.messages.saved);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteTemplate() {
    if (!deleteTplTarget) return;
    setBusy(true);
    try {
      await deleteTemplate(companyId, deleteTplTarget.id);
      if (selectedTemplate?.id === deleteTplTarget.id) {
        setSelectedTemplate(null);
      }
      await onRefresh();
      setDeleteTplTarget(null);
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  function openNewQuestion() {
    setEditingQ(null);
    setClauseCode('4.1');
    setClauseTitle('');
    setClauseTitleAr('');
    setQuestionText('');
    setQuestionTextAr('');
    setGuidance('');
    setGuidanceAr('');
    setSortOrder(questions.length + 1);
    setIsRequired(true);
    setFormError('');
    setQModalOpen(true);
  }

  function openEditQuestion(q: TemplateQuestion) {
    setEditingQ(q);
    setClauseCode(q.clauseCode);
    setClauseTitle(q.clauseTitle);
    setClauseTitleAr(q.clauseTitleAr);
    setQuestionText(q.questionText);
    setQuestionTextAr(q.questionTextAr);
    setGuidance(q.guidance);
    setGuidanceAr(q.guidanceAr);
    setSortOrder(q.sortOrder);
    setIsRequired(q.isRequired);
    setFormError('');
    setQModalOpen(true);
  }

  async function handleSaveQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTemplate) return;
    if (!clauseCode.trim() || !clauseTitle.trim() || !questionText.trim()) {
      setFormError(t.messages.validationRequired);
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      const payload = {
        clauseCode,
        clauseTitle,
        clauseTitleAr,
        questionText,
        questionTextAr,
        guidance,
        guidanceAr,
        sortOrder,
        isRequired,
      };
      if (editingQ) {
        await updateTemplateQuestion(companyId, selectedTemplate.id, editingQ.id, payload);
      } else {
        await addTemplateQuestion(companyId, selectedTemplate.id, payload);
      }
      await loadQuestions(selectedTemplate.id);
      await onRefresh();
      setQModalOpen(false);
      onNotify(t.messages.saved);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteQuestion() {
    if (!selectedTemplate || !deleteQTarget) return;
    setBusy(true);
    try {
      await deleteTemplateQuestion(companyId, selectedTemplate.id, deleteQTarget.id);
      await loadQuestions(selectedTemplate.id);
      await onRefresh();
      setDeleteQTarget(null);
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  if (selectedTemplate) {
    const title = lang === 'ar' && selectedTemplate.titleAr ? selectedTemplate.titleAr : selectedTemplate.title;
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedTemplate(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900"
            >
              {lang === 'ar' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{t.checklists.title}</span>
            </button>
            <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500">
              {selectedTemplate.standardVersion} · {questions.length} {t.checklists.questionsCount}
              {selectedTemplate.isSampleData ? ` · ${t.sampleBadge}` : ''}
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openNewQuestion}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t.actions.addQuestion}</span>
            </button>
          )}
        </div>

        <div className="p-3.5 bg-slate-100 border border-slate-200 rounded-md text-xs text-slate-700">
          {t.checklists.snapshotNote}
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setClauseFilter('all');
                setQPage(1);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                clauseFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.actions.all}
            </button>
            {ISO_CLAUSES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setClauseFilter(c);
                  setQPage(1);
                }}
                className={`px-3 py-1.5 text-xs font-medium font-mono-tabular rounded-md transition-colors whitespace-nowrap ${
                  clauseFilter === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="text"
              value={qSearch}
              onChange={(e) => {
                setQSearch(e.target.value);
                setQPage(1);
              }}
              placeholder={t.actions.search}
              className="w-full ps-9 pe-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>
        </div>

        {loadingQuestions ? (
          <TableSkeleton rows={6} />
        ) : filteredQuestions.length === 0 ? (
          <EmptyState
            title={t.checklists.emptyTitle}
            description={t.checklists.emptyDesc}
            actionLabel={canEdit ? t.actions.addQuestion : undefined}
            onAction={canEdit ? openNewQuestion : undefined}
          />
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="divide-y divide-slate-100">
              {pagedQuestions.map((q) => (
                <div key={q.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/60">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-semibold text-teal-800">{q.clauseCode}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">
                        {lang === 'ar' && q.clauseTitleAr ? q.clauseTitleAr : q.clauseTitle}
                      </span>
                      {q.isRequired && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500">{t.fields.requiredQuestion}</span>
                        </>
                      )}
                    </div>
                    <p className="text-sm text-slate-900 leading-relaxed">
                      {lang === 'ar' && q.questionTextAr ? q.questionTextAr : q.questionText}
                    </p>
                    {(q.guidance || q.guidanceAr) && (
                      <p className="text-xs text-slate-500">
                        {lang === 'ar' && q.guidanceAr ? q.guidanceAr : q.guidance}
                      </p>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditQuestion(q)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                        title={t.actions.edit}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteQTarget(q)}
                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                        title={t.actions.delete}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <PaginationBar
              page={qPage}
              totalItems={filteredQuestions.length}
              pageSize={Q_PAGE_SIZE}
              lang={lang}
              onPageChange={setQPage}
            />
          </div>
        )}

        {qModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-slate-900">
                  {editingQ ? t.actions.edit : t.actions.addQuestion}
                </h3>
                <button
                  type="button"
                  onClick={() => setQModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSaveQuestion} className="space-y-4">
                {formError && (
                  <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
                    {formError}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.clauseCode} *
                    </label>
                    <input
                      type="text"
                      value={clauseCode}
                      onChange={(e) => setClauseCode(e.target.value)}
                      required
                      placeholder="6.1.2"
                      className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.clauseTitle} *
                    </label>
                    <input
                      type="text"
                      value={clauseTitle}
                      onChange={(e) => setClauseTitle(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.clauseTitleAr}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={clauseTitleAr}
                    onChange={(e) => setClauseTitleAr(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.questionText} *
                  </label>
                  <textarea
                    rows={2}
                    value={questionText}
                    onChange={(e) => setQuestionText(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.questionTextAr}
                  </label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={questionTextAr}
                    onChange={(e) => setQuestionTextAr(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.guidance}
                    </label>
                    <input
                      type="text"
                      value={guidance}
                      onChange={(e) => setGuidance(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.guidanceAr}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={guidanceAr}
                      onChange={(e) => setGuidanceAr(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={isRequired}
                      onChange={(e) => setIsRequired(e.target.checked)}
                      className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                    />
                    <span>{t.fields.requiredQuestion}</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setQModalOpen(false)}
                      className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      {t.actions.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
                    >
                      {t.actions.save}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(deleteQTarget)}
          title={t.messages.confirmDeleteTitle}
          message={t.checklists.deleteQuestionConfirm}
          confirmLabel={t.actions.delete}
          cancelLabel={t.actions.cancel}
          busy={busy}
          onConfirm={handleDeleteQuestion}
          onCancel={() => setDeleteQTarget(null)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.checklists.title}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.checklists.snapshotNote}</p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openNewTemplate}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.checklists.createTemplate}</span>
          </button>
        )}
      </div>

      {templates.length === 0 ? (
        <EmptyState
          title={t.checklists.emptyTitle}
          description={t.checklists.emptyDesc}
          actionLabel={canEdit ? t.checklists.createTemplate : undefined}
          onAction={canEdit ? openNewTemplate : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono-tabular font-semibold text-teal-800">{tpl.standardVersion}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {tpl.questionCount} {t.checklists.questionsCount}
                  </span>
                  {tpl.isSampleData && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 font-medium">{t.sampleBadge}</span>
                    </>
                  )}
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {lang === 'ar' && tpl.titleAr ? tpl.titleAr : tpl.title}
                </h3>
                <p className="text-sm text-slate-600 line-clamp-2">
                  {lang === 'ar' && tpl.descriptionAr ? tpl.descriptionAr : tpl.description}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setClauseFilter('all');
                    setQPage(1);
                    setSelectedTemplate(tpl);
                  }}
                  className="text-sm font-medium text-teal-700 hover:text-teal-900"
                >
                  {t.checklists.builderTitle}
                </button>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditTemplate(tpl)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                      title={t.actions.edit}
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTplTarget(tpl)}
                      className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                      title={t.actions.delete}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tplModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingTpl ? t.checklists.editTemplate : t.checklists.createTemplate}
              </h3>
              <button
                type="button"
                onClick={() => setTplModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="space-y-4">
              {formError && (
                <div className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.title} *
                </label>
                <input
                  type="text"
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.titleAr}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={tplTitleAr}
                  onChange={(e) => setTplTitleAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.standardVersion}
                </label>
                <input
                  type="text"
                  value={standardVersion}
                  onChange={(e) => setStandardVersion(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.description}
                </label>
                <textarea
                  rows={2}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.descriptionAr}
                </label>
                <textarea
                  rows={2}
                  dir="rtl"
                  value={tplDescAr}
                  onChange={(e) => setTplDescAr(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTplModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
                >
                  {editingTpl ? t.actions.save : t.actions.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTplTarget)}
        title={t.messages.confirmDeleteTitle}
        message={t.checklists.deleteTemplateConfirm}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        busy={busy}
        onConfirm={handleDeleteTemplate}
        onCancel={() => setDeleteTplTarget(null)}
      />
    </div>
  );
}
