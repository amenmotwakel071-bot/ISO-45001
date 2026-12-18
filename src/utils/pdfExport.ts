import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import type {
  Audit,
  AuditEvidence,
  AuditFinding,
  AuditQuestionSnapshot,
  AuditResponse,
  Company,
  Language,
} from '../types/audit';
import { getT } from '../i18n/translations';

function el(
  tag: keyof HTMLElementTagNameMap,
  styles: Partial<CSSStyleDeclaration>,
  text?: string,
): HTMLElement {
  const node = document.createElement(tag);
  Object.assign(node.style, styles);
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

export async function exportAuditReportPdf(params: {
  reportLang: Language;
  company: Company;
  audit: Audit;
  questions: AuditQuestionSnapshot[];
  responses: Record<string, AuditResponse>;
  evidence: AuditEvidence[];
  findings: AuditFinding[];
}): Promise<void> {
  const { reportLang, company, audit, questions, responses, evidence, findings } = params;
  const t = getT(reportLang);
  const isAr = reportLang === 'ar';
  const fontFamily = isAr
    ? '"Cairo", "Plus Jakarta Sans", sans-serif'
    : '"Plus Jakarta Sans", "Cairo", sans-serif';

  await document.fonts.ready;

  const container = document.createElement('div');
  container.dir = isAr ? 'rtl' : 'ltr';
  Object.assign(container.style, {
    position: 'fixed',
    left: '-99999px',
    top: '0',
    width: '794px', // A4 width at 96 DPI
    backgroundColor: '#ffffff',
    color: '#0f172a',
    fontFamily,
    padding: '36px',
    boxSizing: 'border-box',
    lineHeight: '1.5',
  });

  const blocks: HTMLElement[] = [];

  // 1. Header Block
  const headerBlock = el('div', {
    borderBottom: '2px solid #0f766e',
    paddingBottom: '16px',
    marginBottom: '20px',
  });

  const brandLine = el(
    'div',
    {
      fontSize: '11px',
      fontWeight: '700',
      color: '#0f766e',
      marginBottom: '4px',
    },
    isAr
      ? 'تقرير التدقيق الداخلي — نظام إدارة الصحة والسلامة المهنية ISO 45001'
      : 'INTERNAL OH&S AUDIT REPORT — ISO 45001:2018',
  );

  const companyName = isAr && company.nameAr ? company.nameAr : company.name;
  const auditTitle = isAr && audit.titleAr ? audit.titleAr : audit.title;
  const deptName = isAr && audit.departmentNameAr ? audit.departmentNameAr : audit.departmentName;

  const h1 = el(
    'h1',
    {
      fontSize: '22px',
      fontWeight: '700',
      color: '#0f172a',
      margin: '0 0 6px 0',
    },
    auditTitle,
  );

  const subMeta = el(
    'div',
    { fontSize: '12px', color: '#475569' },
    `${companyName}${company.isSampleData ? ` (${t.sampleBadge})` : ''} · ${deptName} · ${audit.auditDate}`,
  );

  headerBlock.append(brandLine, h1, subMeta);
  blocks.push(headerBlock);

  // 2. Metadata & KPI Summary Block
  const summaryBlock = el('div', {
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '16px',
    marginBottom: '20px',
  });

  const metaGrid = el('div', {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px',
    fontSize: '12px',
    marginBottom: '14px',
  });

  const metaItems: [string, string][] = [
    [t.fields.leadAuditor, `${audit.leadAuditorName} (${audit.leadAuditorEmail})`],
    [t.fields.status, t.auditStatus[audit.status]],
    [
      t.fields.template,
      isAr && audit.templateTitleAr ? audit.templateTitleAr : audit.templateTitle,
    ],
    [t.fields.auditDate, audit.auditDate],
  ];

  for (const [label, val] of metaItems) {
    const cell = el('div', {});
    const lbl = el('div', { color: '#64748b', fontSize: '11px' }, label);
    const txt = el('div', { color: '#0f172a', fontWeight: '600' }, val);
    cell.append(lbl, txt);
    metaGrid.appendChild(cell);
  }

  const applicableTotal =
    audit.conformingCount + audit.nonConformingCount + audit.observationCount;
  const compliancePct =
    applicableTotal > 0 ? Math.round((audit.conformingCount / applicableTotal) * 100) : 0;

  const kpiGrid = el('div', {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '10px',
    borderTop: '1px solid #e2e8f0',
    paddingTop: '12px',
  });

  const kpiItems: [string, string, string][] = [
    [t.audits.applicableScore, `${compliancePct}%`, '#0f766e'],
    [t.responseStatus.conforming, String(audit.conformingCount), '#15803d'],
    [t.responseStatus.non_conforming, String(audit.nonConformingCount), '#b91c1c'],
    [t.responseStatus.observation, String(audit.observationCount), '#b45309'],
  ];

  for (const [label, val, color] of kpiItems) {
    const box = el('div', {
      backgroundColor: '#ffffff',
      border: '1px solid #e2e8f0',
      borderRadius: '6px',
      padding: '10px',
      textAlign: 'center',
    });
    const v = el('div', { fontSize: '18px', fontWeight: '700', color }, val);
    const l = el('div', { fontSize: '11px', color: '#475569' }, label);
    box.append(v, l);
    kpiGrid.appendChild(box);
  }

  summaryBlock.append(metaGrid, kpiGrid);
  blocks.push(summaryBlock);

  // 3. Questions & Responses Section Header
  const qSectionTitle = el(
    'h2',
    {
      fontSize: '15px',
      fontWeight: '700',
      color: '#0f172a',
      margin: '0 0 10px 0',
      paddingBottom: '6px',
      borderBottom: '1px solid #e2e8f0',
    },
    isAr ? 'تفاصيل تقييم البنود والاستجابات' : 'Clause Evaluation & Audit Responses',
  );
  blocks.push(qSectionTitle);

  for (const q of questions) {
    const resp = responses[q.id];
    const qEvidence = evidence.filter((ev) => ev.questionId === q.id);
    const statusLabel = resp ? t.responseStatus[resp.status] : isAr ? 'لم يتم التقييم' : 'Not Answered';
    const statusColor =
      resp?.status === 'conforming'
        ? '#15803d'
        : resp?.status === 'non_conforming'
          ? '#b91c1c'
          : resp?.status === 'observation'
            ? '#b45309'
            : '#475569';

    const rowCard = el('div', {
      border: '1px solid #e2e8f0',
      borderRadius: '6px',
      padding: '10px 12px',
      marginBottom: '8px',
      backgroundColor: '#ffffff',
    });

    const topRow = el('div', {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: '12px',
      marginBottom: '4px',
    });

    const clauseLabel = el(
      'div',
      { fontSize: '12px', fontWeight: '700', color: '#0f766e' },
      `${q.clauseCode} — ${isAr && q.clauseTitleAr ? q.clauseTitleAr : q.clauseTitle}`,
    );

    const statusText = el(
      'div',
      { fontSize: '11px', fontWeight: '700', color: statusColor, whiteSpace: 'nowrap' },
      statusLabel,
    );

    topRow.append(clauseLabel, statusText);

    const qText = el(
      'div',
      { fontSize: '12px', color: '#0f172a', marginBottom: '4px' },
      isAr && q.questionTextAr ? q.questionTextAr : q.questionText,
    );

    rowCard.append(topRow, qText);

    if (resp?.notes) {
      const notesEl = el(
        'div',
        { fontSize: '11px', color: '#334155', marginTop: '4px' },
        `${t.fields.notes}: ${resp.notes}`,
      );
      rowCard.appendChild(notesEl);
    }

    if (qEvidence.length > 0) {
      const evEl = el(
        'div',
        { fontSize: '11px', color: '#64748b', marginTop: '4px' },
        `${isAr ? 'الأدلة المرفقة' : 'Evidence'}: ${qEvidence.map((e) => e.fileName).join(', ')}`,
      );
      rowCard.appendChild(evEl);
    }

    blocks.push(rowCard);
  }

  // 4. Findings Section
  const fSectionTitle = el(
    'h2',
    {
      fontSize: '15px',
      fontWeight: '700',
      color: '#0f172a',
      margin: '18px 0 10px 0',
      paddingBottom: '6px',
      borderBottom: '1px solid #e2e8f0',
    },
    t.findings.title,
  );
  blocks.push(fSectionTitle);

  if (findings.length === 0) {
    blocks.push(
      el(
        'div',
        {
          fontSize: '12px',
          color: '#64748b',
          padding: '12px',
          border: '1px solid #e2e8f0',
          borderRadius: '6px',
        },
        t.findings.emptyTitle,
      ),
    );
  } else {
    for (const f of findings) {
      const fCard = el('div', {
        border: '1px solid #e2e8f0',
        borderRadius: '6px',
        padding: '10px 12px',
        marginBottom: '8px',
        backgroundColor: '#f8fafc',
      });
      const fHeader = el(
        'div',
        { fontSize: '12px', fontWeight: '700', color: '#0f172a', marginBottom: '4px' },
        `[${f.clauseCode}] ${isAr && f.titleAr ? f.titleAr : f.title} — ${t.findingSeverity[f.severity]} (${t.findingStatus[f.status]})`,
      );
      const fDesc = el('div', { fontSize: '11px', color: '#334155', marginBottom: '4px' }, f.description);
      const fMeta = el(
        'div',
        { fontSize: '11px', color: '#475569' },
        `${t.fields.correctiveAction}: ${f.correctiveAction || '-'} · ${t.fields.assigneeName}: ${f.assigneeName || '-'} · ${t.fields.dueDate}: ${f.dueDate || '-'}`,
      );
      fCard.append(fHeader, fDesc, fMeta);
      blocks.push(fCard);
    }
  }

  // 5. Disclaimer Footer
  blocks.push(
    el(
      'div',
      {
        marginTop: '20px',
        paddingTop: '12px',
        borderTop: '1px solid #cbd5e1',
        fontSize: '10px',
        color: '#64748b',
      },
      `${t.disclaimer} (${new Date().toISOString().slice(0, 10)})`,
    ),
  );

  document.body.appendChild(container);

  try {
    // Paginate blocks cleanly across A4 pages (page content height ~ 1040px at 794px width)
    const maxPageHeightPx = 1040;
    const pages: HTMLElement[] = [];
    let currentPage = el('div', { width: '722px' });
    container.appendChild(currentPage);

    for (const block of blocks) {
      currentPage.appendChild(block);
      if (currentPage.scrollHeight > maxPageHeightPx && currentPage.childElementCount > 1) {
        currentPage.removeChild(block);
        pages.push(currentPage);
        currentPage = el('div', { width: '722px' });
        container.appendChild(currentPage);
        currentPage.appendChild(block);
      }
    }
    pages.push(currentPage);

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidthMm = pdf.internal.pageSize.getWidth();

    for (let i = 0; i < pages.length; i++) {
      const canvas = await html2canvas(pages[i], {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });
      const imgData = canvas.toDataURL('image/png');
      const imgHeightMm = (canvas.height * (pageWidthMm - 20)) / canvas.width;
      if (i > 0) {
        pdf.addPage();
      }
      pdf.addImage(imgData, 'PNG', 10, 10, pageWidthMm - 20, imgHeightMm);
    }

    const safeFileTitle = (audit.title || 'audit-report')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .slice(0, 48);
    pdf.save(`${safeFileTitle}-${reportLang}.pdf`);
  } finally {
    document.body.removeChild(container);
  }
}
