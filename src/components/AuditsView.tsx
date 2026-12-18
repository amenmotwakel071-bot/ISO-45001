import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Audit,
  AuditEvidence,
  AuditFinding,
  AuditQuestionSnapshot,
  AuditResponse,
  AuditStatus,
  ChecklistTemplate,
  Company,
  CompanyMember,
  Department,
  FindingSeverity,
  Language,
  MemberRole,
  ResponseStatus,
} from '../types/audit';
import { getT } from '../i18n/translations';
import {
  createAuditWithSnapshots,
  createFinding,
  deleteAudit,
  deleteAuditEvidence,
  fetchEvidenceBlob,
  listAuditEvidence,
  listAuditQuestionSnapshots,
  listAuditResponses,
  listTemplateQuestions,
  saveAuditResponseAndRollup,
  updateAuditStatus,
  uploadAuditEvidence,
} from '../services/firestoreService';
import { exportAuditReportPdf } from '../utils/pdfExport';
import { ConfirmDialog, EmptyState, PaginationBar, TableSkeleton } from './CommonUI';

interface Props {
  company: Company;
  uid: string;
  displayName: string;
  role: MemberRole;
  lang: Language;
  audits: Audit[];
  departments: Department[];
  templates: ChecklistTemplate[];
  members: CompanyMember[];
  findings: AuditFinding[];
  selectedAuditId: string | null;
  onSelectAudit: (auditId: string | null) => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

const PAGE_SIZE = 8;
const ALLOWED_UPLOAD_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function AuditsView({
  company,
  uid,
  displayName,
  role,
  lang,
  audits,
  departments,
  templates,
  members,
  findings,
  selectedAuditId,
  onSelectAudit,
  onRefresh,
  onNotify,
}: Props) {
  const t = getT(lang);
  const canEditAudit = role === 'admin' || role === 'auditor';
  const canDeleteAudit = role === 'admin';

  // List filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  // Create audit modal
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [templateId, setTemplateId] = useState('');
  const [leadAuditorUid, setLeadAuditorUid] = useState('');
  const [auditDate, setAuditDate] = useState(new Date().toISOString().slice(0, 10));
  const [scope, setScope] = useState('');
  const [scopeAr, setScopeAr] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Audit | null>(null);

  // Detail / execution state
  const [snapshots, setSnapshots] = useState<AuditQuestionSnapshot[]>([]);
  const [responsesMap, setResponsesMap] = useState<Record<string, AuditResponse>>({});
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [evidenceList, setEvidenceList] = useState<AuditEvidence[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [savingQuestionId, setSavingQuestionId] = useState<string | null>(null);
  const [uploadingQuestionId, setUploadingQuestionId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'execute' | 'results'>('execute');
  const [clauseFilter, setClauseFilter] = useState('all');
  const [exportingPdf, setExportingPdf] = useState(false);

  // Evidence Preview modal
  const [previewState, setPreviewState] = useState<{
    url: string;
    mimeType: string;
    fileName: string;
  } | null>(null);

  // Quick finding modal inside audit
  const [findingQuestion, setFindingQuestion] = useState<AuditQuestionSnapshot | null>(null);
  const [fSeverity, setFSeverity] = useState<FindingSeverity>('minor_nc');
  const [fTitle, setFTitle] = useState('');
  const [fTitleAr, setFTitleAr] = useState('');
  const [fDesc, setFDesc] = useState('');
  const [fRootCause, setFRootCause] = useState('');
  const [fAction, setFAction] = useState('');
  const [fAssignee, setFAssignee] = useState('');
  const [fDueDate, setFDueDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  );

  const selectedAudit = useMemo(
    () => audits.find((a) => a.id === selectedAuditId) ?? null,
    [audits, selectedAuditId],
  );

  const auditFindings = useMemo(
    () => findings.filter((f) => f.auditId === selectedAuditId),
    [findings, selectedAuditId],
  );

  useEffect(() => {
    if (!selectedAuditId) {
      setSnapshots([]);
      setResponsesMap({});
      setDraftNotes({});
      setEvidenceList([]);
      return;
    }
    let cancelled = false;
    async function loadDetail() {
      setLoadingDetail(true);
      try {
        const [qList, rList, evList] = await Promise.all([
          listAuditQuestionSnapshots(company.id, selectedAuditId!),
          listAuditResponses(company.id, selectedAuditId!),
          listAuditEvidence(company.id, selectedAuditId!),
        ]);
        if (cancelled) return;
        setSnapshots(qList);
        const rMap: Record<string, AuditResponse> = {};
        const nMap: Record<string, string> = {};
        for (const r of rList) {
          rMap[r.questionId] = r;
          nMap[r.questionId] = r.notes;
        }
        setResponsesMap(rMap);
        setDraftNotes(nMap);
        setEvidenceList(evList);
      } catch (err) {
        if (!cancelled) {
          onNotify(err instanceof Error ? err.message : 'Failed to load audit details', 'error');
        }
      } finally {
        if (!cancelled) setLoadingDetail(false);
      }
    }
    void loadDetail();
    return () => {
      cancelled = true;
    };
  }, [selectedAuditId, company.id]);

  useEffect(() => {
    return () => {
      if (previewState?.url) {
        URL.revokeObjectURL(previewState.url);
      }
    };
  }, [previewState]);

  const filteredAudits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return audits.filter((a) => {
      const matchStatus = statusFilter === 'all' || a.status === statusFilter;
      const matchSearch =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.titleAr.toLowerCase().includes(q) ||
        a.departmentName.toLowerCase().includes(q) ||
        a.leadAuditorName.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [audits, search, statusFilter]);

  const pagedAudits = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredAudits.slice(start, start + PAGE_SIZE);
  }, [filteredAudits, page]);

  function openCreateModal() {
    setTitle('');
    setTitleAr('');
    setDepartmentId(departments[0]?.id ?? '');
    setTemplateId(templates[0]?.id ?? '');
    setLeadAuditorUid(members[0]?.uid ?? uid);
    setAuditDate(new Date().toISOString().slice(0, 10));
    setScope('');
    setScopeAr('');
    setFormError('');
    setCreateOpen(true);
  }

  async function handleCreateAudit(e: React.FormEvent) {
    e.preventDefault();
    const dept = departments.find((d) => d.id === departmentId);
    const tpl = templates.find((item) => item.id === templateId);
    const auditor = members.find((m) => m.uid === leadAuditorUid);
    if (!title.trim() || !dept || !tpl || !auditor || !auditDate) {
      setFormError(t.messages.validationRequired);
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      const tplQuestions = await listTemplateQuestions(company.id, tpl.id);
      const newAuditId = await createAuditWithSnapshots(company.id, uid, {
        title,
        titleAr,
        template: tpl,
        questions: tplQuestions,
        department: dept,
        leadAuditor: auditor,
        auditDate,
        scope,
        scopeAr,
      });
      await onRefresh();
      setCreateOpen(false);
      onNotify(t.messages.saved);
      setDetailTab('execute');
      onSelectAudit(newAuditId);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create audit');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAudit() {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await deleteAudit(company.id, deleteTarget.id);
      if (selectedAuditId === deleteTarget.id) {
        onSelectAudit(null);
      }
      await onRefresh();
      setDeleteTarget(null);
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveResponse(
    q: AuditQuestionSnapshot,
    nextStatus: ResponseStatus,
    notesOverride?: string,
  ) {
    if (!selectedAudit) return;
    if (selectedAudit.status === 'completed' && role !== 'admin') return;
    setSavingQuestionId(q.id);
    try {
      const notesVal = notesOverride ?? draftNotes[q.id] ?? responsesMap[q.id]?.notes ?? '';
      const saved = await saveAuditResponseAndRollup(
        company.id,
        selectedAudit.id,
        uid,
        q,
        nextStatus,
        notesVal,
        responsesMap,
        snapshots.length,
        selectedAudit.status,
      );
      setResponsesMap((prev) => ({ ...prev, [q.id]: saved }));
      await onRefresh();
      onNotify(t.messages.saved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save response', 'error');
    } finally {
      setSavingQuestionId(null);
    }
  }

  async function handleUploadFile(q: AuditQuestionSnapshot, file: File | undefined) {
    if (!file || !selectedAudit) return;
    if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
      onNotify(t.messages.invalidFileType, 'error');
      return;
    }
    if (file.size < 1 || file.size > MAX_UPLOAD_BYTES) {
      onNotify(t.messages.fileTooLarge, 'error');
      return;
    }
    setUploadingQuestionId(q.id);
    try {
      // Ensure a response document exists first so evidence links cleanly
      let resp = responsesMap[q.id];
      if (!resp) {
        resp = await saveAuditResponseAndRollup(
          company.id,
          selectedAudit.id,
          uid,
          q,
          'conforming',
          draftNotes[q.id] ?? '',
          responsesMap,
          snapshots.length,
          selectedAudit.status,
        );
        setResponsesMap((prev) => ({ ...prev, [q.id]: resp! }));
      }
      const ev = await uploadAuditEvidence(
        company.id,
        selectedAudit.id,
        q.id,
        resp.id,
        file,
        { uid, displayName },
      );
      setEvidenceList((prev) => [...prev, ev]);
      await onRefresh();
      onNotify(t.messages.uploaded);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingQuestionId(null);
    }
  }

  async function handlePreviewEvidence(ev: AuditEvidence) {
    try {
      const blob = await fetchEvidenceBlob(company.id, ev.storageKey, ev.fileName, false);
      const url = URL.createObjectURL(blob);
      setPreviewState({ url, mimeType: ev.mimeType, fileName: ev.fileName });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Preview failed', 'error');
    }
  }

  async function handleDownloadEvidence(ev: AuditEvidence) {
    try {
      const blob = await fetchEvidenceBlob(company.id, ev.storageKey, ev.fileName, true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = ev.fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Download failed', 'error');
    }
  }

  async function handleDeleteEvidence(ev: AuditEvidence) {
    if (!selectedAudit) return;
    try {
      await deleteAuditEvidence(company.id, selectedAudit.id, ev);
      setEvidenceList((prev) => prev.filter((item) => item.id !== ev.id));
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  }

  async function handleStatusTransition(nextStatus: AuditStatus) {
    if (!selectedAudit) return;
    setBusy(true);
    try {
      await updateAuditStatus(company.id, selectedAudit.id, nextStatus);
      await onRefresh();
      onNotify(t.messages.saved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickFindingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAudit || !findingQuestion) return;
    if (!fTitle.trim() || !fDesc.trim()) {
      onNotify(t.messages.validationRequired, 'error');
      return;
    }
    setBusy(true);
    try {
      await createFinding(company.id, uid, {
        auditId: selectedAudit.id,
        auditTitle: selectedAudit.title,
        auditTitleAr: selectedAudit.titleAr,
        questionId: findingQuestion.id,
        clauseCode: findingQuestion.clauseCode,
        departmentId: selectedAudit.departmentId,
        departmentName: selectedAudit.departmentName,
        departmentNameAr: selectedAudit.departmentNameAr,
        severity: fSeverity,
        title: fTitle,
        titleAr: fTitleAr,
        description: fDesc,
        rootCause: fRootCause,
        correctiveAction: fAction,
        assigneeName: fAssignee,
        dueDate: fDueDate,
        status: 'open',
      });
      await onRefresh();
      setFindingQuestion(null);
      onNotify(t.messages.saved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create finding', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleExportPdf(reportLang: Language) {
    if (!selectedAudit) return;
    setExportingPdf(true);
    onNotify(t.messages.pdfGenerating);
    try {
      await exportAuditReportPdf({
        reportLang,
        company,
        audit: selectedAudit,
        questions: snapshots,
        responses: responsesMap,
        evidence: evidenceList,
        findings: auditFindings,
      });
      onNotify(t.messages.pdfReady);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PDF export failed', 'error');
    } finally {
      setExportingPdf(false);
    }
  }

  // --- Detail View ---
  if (selectedAudit) {
    const isLockedForUser = selectedAudit.status === 'completed' && role !== 'admin';
    const canModifyResponses = canEditAudit && !isLockedForUser;
    const filteredSnapshots = snapshots.filter(
      (q) => clauseFilter === 'all' || q.clauseCode.startsWith(`${clauseFilter}.`) || q.clauseCode === clauseFilter,
    );

    const applicableCount =
      selectedAudit.conformingCount +
      selectedAudit.nonConformingCount +
      selectedAudit.observationCount;
    const scorePct =
      applicableCount > 0 ? Math.round((selectedAudit.conformingCount / applicableCount) * 100) : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => onSelectAudit(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-900"
            >
              {lang === 'ar' ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
              <span>{t.audits.title}</span>
            </button>
            <h2 className="text-xl font-semibold text-slate-900">
              {lang === 'ar' && selectedAudit.titleAr ? selectedAudit.titleAr : selectedAudit.title}
            </h2>
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
              <span>
                {lang === 'ar' && selectedAudit.departmentNameAr
                  ? selectedAudit.departmentNameAr
                  : selectedAudit.departmentName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{selectedAudit.auditDate}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedAudit.leadAuditorName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-800">{t.auditStatus[selectedAudit.status]}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setDetailTab('execute')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  detailTab === 'execute' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.actions.openAudit}
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('results')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                  detailTab === 'results' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {t.actions.viewResults}
              </button>
            </div>

            {canEditAudit && selectedAudit.status !== 'completed' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStatusTransition('completed')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 whitespace-nowrap"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t.actions.completeAudit}</span>
              </button>
            )}
            {role === 'admin' && selectedAudit.status === 'completed' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleStatusTransition('in_progress')}
                className="px-3.5 py-2 text-xs font-medium border border-slate-300 bg-white text-slate-800 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                {t.actions.reopenAudit}
              </button>
            )}
          </div>
        </div>

        {isLockedForUser && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-900 no-print">
            {t.audits.completedLockNotice}
          </div>
        )}

        {/* Results & PDF Export View */}
        {detailTab === 'results' ? (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg p-4 no-print">
              <div className="text-sm font-medium text-slate-800">{t.audits.resultsTitle}</div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => handleExportPdf('en')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.actions.exportPdfEn}</span>
                </button>
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => handleExportPdf('ar')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.actions.exportPdfAr}</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 bg-white text-slate-700 rounded-md hover:bg-slate-50 whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t.actions.printReport}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">{t.audits.applicableScore}</div>
                <div className="text-2xl font-semibold font-mono-tabular text-teal-800 mt-1">
                  {applicableCount > 0 ? `${scorePct}%` : '—'}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">{t.responseStatus.conforming}</div>
                <div className="text-2xl font-semibold font-mono-tabular text-green-700 mt-1">
                  {selectedAudit.conformingCount}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">{t.responseStatus.non_conforming}</div>
                <div className="text-2xl font-semibold font-mono-tabular text-red-700 mt-1">
                  {selectedAudit.nonConformingCount}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">{t.responseStatus.observation}</div>
                <div className="text-2xl font-semibold font-mono-tabular text-amber-700 mt-1">
                  {selectedAudit.observationCount}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-lg p-4">
                <div className="text-xs text-slate-500">{t.responseStatus.not_applicable}</div>
                <div className="text-2xl font-semibold font-mono-tabular text-slate-600 mt-1">
                  {selectedAudit.naCount}
                </div>
              </div>
            </div>

            {/* Findings for this audit */}
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">{t.findings.title}</h3>
                <span className="text-xs font-mono-tabular text-slate-500">{auditFindings.length}</span>
              </div>
              {auditFindings.length === 0 ? (
                <div className="p-6 text-sm text-slate-500">{t.findings.emptyTitle}</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {auditFindings.map((f) => (
                    <div key={f.id} className="px-5 py-3.5 space-y-1">
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <span className="font-mono-tabular font-semibold text-teal-800">{f.clauseCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.findingSeverity[f.severity]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.findingStatus[f.status]}</span>
                      </div>
                      <div className="text-sm font-medium text-slate-900">
                        {lang === 'ar' && f.titleAr ? f.titleAr : f.title}
                      </div>
                      <p className="text-xs text-slate-600">{f.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : loadingDetail ? (
          <TableSkeleton rows={6} />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {['all', '4', '5', '6', '7', '8', '9', '10'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setClauseFilter(c)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                      clauseFilter === c ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {c === 'all' ? t.actions.all : c}
                  </button>
                ))}
              </div>
              <div className="text-xs font-mono-tabular text-slate-600">
                {t.audits.progress}: {selectedAudit.answeredCount}/{snapshots.length}
              </div>
            </div>

            {filteredSnapshots.map((q) => {
              const resp = responsesMap[q.id];
              const qEv = evidenceList.filter((e) => e.questionId === q.id);
              const noteValue = draftNotes[q.id] ?? resp?.notes ?? '';
              const isSaving = savingQuestionId === q.id;
              const isUploading = uploadingQuestionId === q.id;

              return (
                <div key={q.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono-tabular font-semibold text-teal-800">{q.clauseCode}</span>
                        <span aria-hidden="true">·</span>
                        <span>{lang === 'ar' && q.clauseTitleAr ? q.clauseTitleAr : q.clauseTitle}</span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 leading-relaxed">
                        {lang === 'ar' && q.questionTextAr ? q.questionTextAr : q.questionText}
                      </p>
                      {(q.guidance || q.guidanceAr) && (
                        <p className="text-xs text-slate-500">
                          {lang === 'ar' && q.guidanceAr ? q.guidanceAr : q.guidance}
                        </p>
                      )}
                    </div>
                    {canModifyResponses && (
                      <button
                        type="button"
                        onClick={() => {
                          setFindingQuestion(q);
                          setFSeverity(resp?.status === 'non_conforming' ? 'minor_nc' : 'observation');
                          setFTitle('');
                          setFTitleAr('');
                          setFDesc(noteValue);
                          setFRootCause('');
                          setFAction('');
                          setFAssignee('');
                        }}
                        className="text-xs font-medium text-amber-800 hover:text-amber-950 whitespace-nowrap shrink-0"
                      >
                        + {t.actions.createFinding}
                      </button>
                    )}
                  </div>

                  {/* Response Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {(['conforming', 'non_conforming', 'observation', 'not_applicable'] as ResponseStatus[]).map(
                      (st) => {
                        const active = resp?.status === st;
                        const activeClasses =
                          st === 'conforming'
                            ? 'bg-green-700 text-white border-green-700'
                            : st === 'non_conforming'
                              ? 'bg-red-700 text-white border-red-700'
                              : st === 'observation'
                                ? 'bg-amber-600 text-white border-amber-600'
                                : 'bg-slate-700 text-white border-slate-700';
                        return (
                          <button
                            key={st}
                            type="button"
                            disabled={!canModifyResponses || isSaving}
                            onClick={() => handleSaveResponse(q, st)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap disabled:opacity-60 ${
                              active
                                ? activeClasses
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            {t.responseStatus[st]}
                          </button>
                        );
                      },
                    )}
                  </div>

                  {/* Auditor Notes */}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      disabled={!canModifyResponses}
                      value={noteValue}
                      onChange={(e) =>
                        setDraftNotes((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder={t.fields.notes}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50 focus:outline-none focus:border-teal-700"
                    />
                    {canModifyResponses && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          handleSaveResponse(q, resp?.status ?? 'conforming', noteValue)
                        }
                        className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 whitespace-nowrap disabled:opacity-60"
                      >
                        {t.actions.save}
                      </button>
                    )}
                  </div>

                  {/* Evidence Uploads */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-600">
                        {t.audits.evidenceLabel}
                      </span>
                      {canModifyResponses && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{isUploading ? '...' : t.actions.uploadEvidence}</span>
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            disabled={isUploading}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              void handleUploadFile(q, file);
                            }}
                          />
                        </label>
                      )}
                    </div>

                    {qEv.length === 0 ? (
                      <div className="text-xs text-slate-400">{t.audits.noEvidence}</div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {qEv.map((ev) => {
                          const canPreview =
                            ev.mimeType === 'application/pdf' ||
                            ev.mimeType === 'image/jpeg' ||
                            ev.mimeType === 'image/png';
                          return (
                            <div
                              key={ev.id}
                              className="py-2 flex items-center justify-between gap-3 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="truncate font-medium text-slate-800">{ev.fileName}</span>
                                <span className="font-mono-tabular text-slate-400 shrink-0">
                                  ({Math.max(1, Math.round(ev.fileSize / 1024))} KB)
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => handlePreviewEvidence(ev)}
                                    className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-900"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>{t.actions.preview}</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDownloadEvidence(ev)}
                                  className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-950"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>{t.actions.download}</span>
                                </button>
                                {canModifyResponses && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteEvidence(ev)}
                                    className="text-slate-400 hover:text-red-700"
                                    title={t.actions.delete}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Finding Modal */}
        {findingQuestion && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-slate-900">
                  {t.findings.createTitle} ({findingQuestion.clauseCode})
                </h3>
                <button
                  type="button"
                  onClick={() => setFindingQuestion(null)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleQuickFindingSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.severity}
                  </label>
                  <select
                    value={fSeverity}
                    onChange={(e) => setFSeverity(e.target.value as FindingSeverity)}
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
                    {t.fields.title} *
                  </label>
                  <input
                    type="text"
                    required
                    value={fTitle}
                    onChange={(e) => setFTitle(e.target.value)}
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
                    value={fTitleAr}
                    onChange={(e) => setFTitleAr(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.description} *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={fDesc}
                    onChange={(e) => setFDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.rootCause}
                  </label>
                  <input
                    type="text"
                    value={fRootCause}
                    onChange={(e) => setFRootCause(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.correctiveAction}
                  </label>
                  <input
                    type="text"
                    value={fAction}
                    onChange={(e) => setFAction(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.assigneeName}
                    </label>
                    <input
                      type="text"
                      value={fAssignee}
                      onChange={(e) => setFAssignee(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.dueDate}
                    </label>
                    <input
                      type="date"
                      value={fDueDate}
                      onChange={(e) => setFDueDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setFindingQuestion(null)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md"
                  >
                    {t.actions.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800"
                  >
                    {t.actions.create}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Evidence Preview Modal */}
        {previewState && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
            <div className="bg-white border border-slate-200 rounded-lg max-w-4xl w-full h-[80vh] flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="text-sm font-medium text-slate-900 truncate">
                  {previewState.fileName}
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewState(null)}
                  className="text-slate-500 hover:text-slate-900 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 bg-slate-100 p-4 flex items-center justify-center overflow-auto">
                {previewState.mimeType === 'application/pdf' ? (
                  <iframe
                    src={previewState.url}
                    title={previewState.fileName}
                    className="w-full h-full bg-white rounded border border-slate-200"
                  />
                ) : (
                  <img
                    src={previewState.url}
                    alt={previewState.fileName}
                    className="max-w-full max-h-full object-contain rounded"
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- List View ---
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">{t.audits.title}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.audits.snapshotNotice}</p>
        </div>
        {canEditAudit && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.audits.createAudit}</span>
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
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
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
        >
          <option value="all">{t.fields.status}: {t.actions.all}</option>
          <option value="planned">{t.auditStatus.planned}</option>
          <option value="in_progress">{t.auditStatus.in_progress}</option>
          <option value="completed">{t.auditStatus.completed}</option>
        </select>
      </div>

      {filteredAudits.length === 0 ? (
        <EmptyState
          title={t.audits.emptyTitle}
          description={t.audits.emptyDesc}
          actionLabel={canEditAudit ? t.audits.createAudit : undefined}
          onAction={canEditAudit ? openCreateModal : undefined}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start">{t.fields.title}</th>
                  <th className="px-4 py-3 text-start">{t.fields.department}</th>
                  <th className="px-4 py-3 text-start">{t.fields.leadAuditor}</th>
                  <th className="px-4 py-3 text-start">{t.fields.auditDate}</th>
                  <th className="px-4 py-3 text-start">{t.audits.progress}</th>
                  <th className="px-4 py-3 text-start">{t.fields.status}</th>
                  <th className="px-4 py-3 text-end" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedAudits.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => {
                          setDetailTab('execute');
                          onSelectAudit(a.id);
                        }}
                        className="font-medium text-slate-900 hover:text-teal-800 text-start"
                      >
                        {lang === 'ar' && a.titleAr ? a.titleAr : a.title}
                      </button>
                      <div className="text-xs text-slate-500">
                        {lang === 'ar' && a.templateTitleAr ? a.templateTitleAr : a.templateTitle}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {lang === 'ar' && a.departmentNameAr ? a.departmentNameAr : a.departmentName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{a.leadAuditorName}</td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-600 whitespace-nowrap">
                      {a.auditDate}
                    </td>
                    <td className="px-4 py-3 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
                      {a.answeredCount}/{a.totalQuestions}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {t.auditStatus[a.status]}
                    </td>
                    <td className="px-4 py-3 text-end whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setDetailTab('execute');
                            onSelectAudit(a.id);
                          }}
                          className="text-xs font-medium text-teal-700 hover:text-teal-900"
                        >
                          {t.actions.openAudit}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDetailTab('results');
                            onSelectAudit(a.id);
                          }}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          {t.actions.viewResults}
                        </button>
                        {canDeleteAudit && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(a)}
                            className="p-1 text-slate-400 hover:text-red-700"
                            title={t.actions.delete}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={page}
            totalItems={filteredAudits.length}
            pageSize={PAGE_SIZE}
            lang={lang}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create Audit Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">{t.audits.createAudit}</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAudit} className="space-y-4">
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
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Q4 Production Line Safety Audit"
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
                  placeholder="التدقيق الداخلي لسلامة خط الإنتاج"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.department} *
                  </label>
                  <select
                    required
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {lang === 'ar' && d.nameAr ? d.nameAr : d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.auditDate} *
                  </label>
                  <input
                    type="date"
                    required
                    value={auditDate}
                    onChange={(e) => setAuditDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-tabular border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.template} *
                </label>
                <select
                  required
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {lang === 'ar' && tpl.titleAr ? tpl.titleAr : tpl.title} ({tpl.questionCount})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.leadAuditor} *
                </label>
                <select
                  required
                  value={leadAuditorUid}
                  onChange={(e) => setLeadAuditorUid(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
                >
                  {members.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.displayName} ({m.email})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fields.scope}
                </label>
                <textarea
                  rows={2}
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy || departments.length === 0 || templates.length === 0}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
                >
                  {t.actions.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t.messages.confirmDeleteTitle}
        message={t.audits.deleteConfirm}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        busy={busy}
        onConfirm={handleDeleteAudit}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
