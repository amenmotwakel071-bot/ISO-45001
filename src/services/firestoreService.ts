import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
  increment,
} from 'firebase/firestore';
import { db, authFetch, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Audit,
  AuditEvidence,
  AuditFinding,
  AuditQuestionSnapshot,
  AuditResponse,
  AuditStatus,
  ChecklistTemplate,
  Company,
  CompanyInvite,
  CompanyMember,
  Department,
  FindingSeverity,
  FindingStatus,
  Language,
  MemberRole,
  ResponseStatus,
  TemplateQuestion,
  UserMembership,
  UserProfile,
} from '../types/audit';
import {
  SAMPLE_COMPANY,
  SAMPLE_DEPARTMENTS,
  SAMPLE_QUESTIONS,
  SAMPLE_TEMPLATE,
} from '../data/iso45001Sample';

function makeId(prefix: string): string {
  const rand = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return `${prefix}_${rand}`;
}

// --- User Profile & Memberships ---

export async function syncUserProfile(
  uid: string,
  email: string,
  displayName: string,
  preferredLanguage: Language,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        email: email.toLowerCase(),
        displayName: displayName.slice(0, 120) || 'Auditor',
        preferredLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { uid, email: email.toLowerCase(), displayName, preferredLanguage };
    }
    const existing = snap.data() as UserProfile;
    return {
      uid: existing.uid,
      email: existing.email,
      displayName: existing.displayName,
      preferredLanguage: existing.preferredLanguage ?? preferredLanguage,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserLanguage(uid: string, preferredLanguage: Language): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      preferredLanguage,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listUserMemberships(uid: string): Promise<UserMembership[]> {
  const path = `users/${uid}/memberships`;
  try {
    const q = query(collection(db, 'users', uid, 'memberships'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserMembership);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

// --- Invitations ---

export async function listPendingInvitesForEmail(email: string): Promise<CompanyInvite[]> {
  const path = 'invites';
  try {
    const q = query(
      collection(db, 'invites'),
      where('invitedEmail', '==', email.toLowerCase()),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CompanyInvite, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listCompanyInvites(companyId: string): Promise<CompanyInvite[]> {
  const path = `companies/${companyId}/invites`;
  try {
    const q = query(collection(db, 'companies', companyId, 'invites'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CompanyInvite, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCompanyInvite(
  company: Company,
  invitedEmail: string,
  role: MemberRole,
  createdByUid: string,
): Promise<string> {
  const inviteId = makeId('inv');
  const cleanEmail = invitedEmail.trim().toLowerCase();
  const path = `invites/${inviteId}`;
  try {
    const batch = writeBatch(db);
    const payload = {
      companyId: company.id,
      companyName: company.name,
      companyNameAr: company.nameAr,
      invitedEmail: cleanEmail,
      role,
      createdByUid,
      createdAt: serverTimestamp(),
    };
    batch.set(doc(db, 'invites', inviteId), payload);
    batch.set(doc(db, 'companies', company.id, 'invites', inviteId), payload);
    await batch.commit();
    return inviteId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function acceptCompanyInvite(
  invite: CompanyInvite,
  uid: string,
  email: string,
  displayName: string,
): Promise<void> {
  const path = `companies/${invite.companyId}/members/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'companies', invite.companyId, 'members', uid), {
      uid,
      email: email.toLowerCase(),
      displayName: displayName.slice(0, 120) || email,
      role: invite.role,
      inviteId: invite.id,
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'memberships', invite.companyId), {
      companyId: invite.companyId,
      companyName: invite.companyName,
      companyNameAr: invite.companyNameAr,
      role: invite.role,
      isSampleData: false,
      joinedAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'invites', invite.id));
    batch.delete(doc(db, 'companies', invite.companyId, 'invites', invite.id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function revokeCompanyInvite(companyId: string, inviteId: string): Promise<void> {
  const path = `companies/${companyId}/invites/${inviteId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'invites', inviteId));
    batch.delete(doc(db, 'companies', companyId, 'invites', inviteId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Companies & Members ---

export async function createCompany(
  input: {
    name: string;
    nameAr: string;
    industry: string;
    industryAr: string;
    country: string;
    countryAr: string;
    isSampleData?: boolean;
  },
  owner: { uid: string; email: string; displayName: string },
): Promise<string> {
  const companyId = makeId('comp');
  const path = `companies/${companyId}`;
  const isSample = Boolean(input.isSampleData);
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'companies', companyId), {
      name: input.name.trim(),
      nameAr: input.nameAr.trim(),
      industry: input.industry.trim(),
      industryAr: input.industryAr.trim(),
      country: input.country.trim(),
      countryAr: input.countryAr.trim(),
      isSampleData: isSample,
      ownerUid: owner.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'companies', companyId, 'members', owner.uid), {
      uid: owner.uid,
      email: owner.email.toLowerCase(),
      displayName: owner.displayName.slice(0, 120) || owner.email,
      role: 'admin',
      inviteId: '',
      joinedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', owner.uid, 'memberships', companyId), {
      companyId,
      companyName: input.name.trim(),
      companyNameAr: input.nameAr.trim(),
      role: 'admin',
      isSampleData: isSample,
      joinedAt: serverTimestamp(),
    });
    await batch.commit();
    return companyId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function seedSampleManufacturingCompany(owner: {
  uid: string;
  email: string;
  displayName: string;
}): Promise<string> {
  const companyId = await createCompany(
    {
      ...SAMPLE_COMPANY,
      isSampleData: true,
    },
    owner,
  );

  const path = `companies/${companyId}/departments`;
  try {
    const batch = writeBatch(db);
    for (const dept of SAMPLE_DEPARTMENTS) {
      const deptId = makeId('dept');
      batch.set(doc(db, 'companies', companyId, 'departments', deptId), {
        name: dept.name,
        nameAr: dept.nameAr,
        code: dept.code,
        managerName: dept.managerName,
        description: dept.description,
        isSampleData: true,
        createdByUid: owner.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const templateId = makeId('tpl');
    batch.set(doc(db, 'companies', companyId, 'templates', templateId), {
      title: SAMPLE_TEMPLATE.title,
      titleAr: SAMPLE_TEMPLATE.titleAr,
      description: SAMPLE_TEMPLATE.description,
      descriptionAr: SAMPLE_TEMPLATE.descriptionAr,
      standardVersion: SAMPLE_TEMPLATE.standardVersion,
      isSampleData: true,
      questionCount: SAMPLE_QUESTIONS.length,
      createdByUid: owner.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const qItem of SAMPLE_QUESTIONS) {
      const qId = makeId('q');
      batch.set(doc(db, 'companies', companyId, 'templates', templateId, 'questions', qId), {
        clauseCode: qItem.clauseCode,
        clauseTitle: qItem.clauseTitle,
        clauseTitleAr: qItem.clauseTitleAr,
        questionText: qItem.questionText,
        questionTextAr: qItem.questionTextAr,
        guidance: qItem.guidance,
        guidanceAr: qItem.guidanceAr,
        sortOrder: qItem.sortOrder,
        isRequired: qItem.isRequired,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return companyId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function getCompany(companyId: string): Promise<Company | null> {
  const path = `companies/${companyId}`;
  try {
    const snap = await getDoc(doc(db, 'companies', companyId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Company, 'id'>) };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function updateCompany(
  companyId: string,
  uid: string,
  patch: {
    name: string;
    nameAr: string;
    industry: string;
    industryAr: string;
    country: string;
    countryAr: string;
  },
): Promise<void> {
  const path = `companies/${companyId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'companies', companyId), {
      name: patch.name.trim(),
      nameAr: patch.nameAr.trim(),
      industry: patch.industry.trim(),
      industryAr: patch.industryAr.trim(),
      country: patch.country.trim(),
      countryAr: patch.countryAr.trim(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', uid, 'memberships', companyId), {
      companyName: patch.name.trim(),
      companyNameAr: patch.nameAr.trim(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function listCompanyMembers(companyId: string): Promise<CompanyMember[]> {
  const path = `companies/${companyId}/members`;
  try {
    const snap = await getDocs(query(collection(db, 'companies', companyId, 'members'), limit(100)));
    return snap.docs.map((d) => d.data() as CompanyMember);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function updateCompanyMemberRole(
  companyId: string,
  memberUid: string,
  role: MemberRole,
): Promise<void> {
  const path = `companies/${companyId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'companies', companyId, 'members', memberUid), { role });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeCompanyMember(companyId: string, memberUid: string): Promise<void> {
  const path = `companies/${companyId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'members', memberUid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Departments ---

export async function listDepartments(companyId: string): Promise<Department[]> {
  const path = `companies/${companyId}/departments`;
  try {
    const snap = await getDocs(query(collection(db, 'companies', companyId, 'departments'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Department, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createDepartment(
  companyId: string,
  uid: string,
  data: { name: string; nameAr: string; code: string; managerName: string; description: string },
): Promise<string> {
  const deptId = makeId('dept');
  const path = `companies/${companyId}/departments/${deptId}`;
  try {
    await setDoc(doc(db, 'companies', companyId, 'departments', deptId), {
      name: data.name.trim(),
      nameAr: data.nameAr.trim(),
      code: data.code.trim().toUpperCase(),
      managerName: data.managerName.trim(),
      description: data.description.trim(),
      isSampleData: false,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return deptId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateDepartment(
  companyId: string,
  deptId: string,
  data: { name: string; nameAr: string; code: string; managerName: string; description: string },
): Promise<void> {
  const path = `companies/${companyId}/departments/${deptId}`;
  try {
    await updateDoc(doc(db, 'companies', companyId, 'departments', deptId), {
      name: data.name.trim(),
      nameAr: data.nameAr.trim(),
      code: data.code.trim().toUpperCase(),
      managerName: data.managerName.trim(),
      description: data.description.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteDepartment(companyId: string, deptId: string): Promise<void> {
  const path = `companies/${companyId}/departments/${deptId}`;
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'departments', deptId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Checklist Templates & Questions ---

export async function listTemplates(companyId: string): Promise<ChecklistTemplate[]> {
  const path = `companies/${companyId}/templates`;
  try {
    const snap = await getDocs(query(collection(db, 'companies', companyId, 'templates'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChecklistTemplate, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createTemplate(
  companyId: string,
  uid: string,
  data: { title: string; titleAr: string; description: string; descriptionAr: string; standardVersion: string },
): Promise<string> {
  const tplId = makeId('tpl');
  const path = `companies/${companyId}/templates/${tplId}`;
  try {
    await setDoc(doc(db, 'companies', companyId, 'templates', tplId), {
      title: data.title.trim(),
      titleAr: data.titleAr.trim(),
      description: data.description.trim(),
      descriptionAr: data.descriptionAr.trim(),
      standardVersion: data.standardVersion.trim() || 'ISO 45001:2018',
      isSampleData: false,
      questionCount: 0,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return tplId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTemplate(
  companyId: string,
  templateId: string,
  data: { title: string; titleAr: string; description: string; descriptionAr: string; standardVersion: string },
): Promise<void> {
  const path = `companies/${companyId}/templates/${templateId}`;
  try {
    await updateDoc(doc(db, 'companies', companyId, 'templates', templateId), {
      title: data.title.trim(),
      titleAr: data.titleAr.trim(),
      description: data.description.trim(),
      descriptionAr: data.descriptionAr.trim(),
      standardVersion: data.standardVersion.trim() || 'ISO 45001:2018',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTemplate(companyId: string, templateId: string): Promise<void> {
  const path = `companies/${companyId}/templates/${templateId}`;
  try {
    const qSnap = await getDocs(
      query(collection(db, 'companies', companyId, 'templates', templateId, 'questions'), limit(500)),
    );
    const batch = writeBatch(db);
    for (const qDoc of qSnap.docs) {
      batch.delete(qDoc.ref);
    }
    batch.delete(doc(db, 'companies', companyId, 'templates', templateId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listTemplateQuestions(
  companyId: string,
  templateId: string,
): Promise<TemplateQuestion[]> {
  const path = `companies/${companyId}/templates/${templateId}/questions`;
  try {
    const q = query(
      collection(db, 'companies', companyId, 'templates', templateId, 'questions'),
      orderBy('sortOrder', 'asc'),
      limit(500),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TemplateQuestion, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addTemplateQuestion(
  companyId: string,
  templateId: string,
  data: Omit<TemplateQuestion, 'id'>,
): Promise<string> {
  const qId = makeId('q');
  const path = `companies/${companyId}/templates/${templateId}/questions/${qId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'companies', companyId, 'templates', templateId, 'questions', qId), {
      clauseCode: data.clauseCode.trim(),
      clauseTitle: data.clauseTitle.trim(),
      clauseTitleAr: data.clauseTitleAr.trim(),
      questionText: data.questionText.trim(),
      questionTextAr: data.questionTextAr.trim(),
      guidance: data.guidance.trim(),
      guidanceAr: data.guidanceAr.trim(),
      sortOrder: Math.max(0, Math.floor(data.sortOrder)),
      isRequired: Boolean(data.isRequired),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'companies', companyId, 'templates', templateId), {
      questionCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return qId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateTemplateQuestion(
  companyId: string,
  templateId: string,
  questionId: string,
  data: Omit<TemplateQuestion, 'id'>,
): Promise<void> {
  const path = `companies/${companyId}/templates/${templateId}/questions/${questionId}`;
  try {
    await updateDoc(doc(db, 'companies', companyId, 'templates', templateId, 'questions', questionId), {
      clauseCode: data.clauseCode.trim(),
      clauseTitle: data.clauseTitle.trim(),
      clauseTitleAr: data.clauseTitleAr.trim(),
      questionText: data.questionText.trim(),
      questionTextAr: data.questionTextAr.trim(),
      guidance: data.guidance.trim(),
      guidanceAr: data.guidanceAr.trim(),
      sortOrder: Math.max(0, Math.floor(data.sortOrder)),
      isRequired: Boolean(data.isRequired),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTemplateQuestion(
  companyId: string,
  templateId: string,
  questionId: string,
): Promise<void> {
  const path = `companies/${companyId}/templates/${templateId}/questions/${questionId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'companies', companyId, 'templates', templateId, 'questions', questionId));
    batch.update(doc(db, 'companies', companyId, 'templates', templateId), {
      questionCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Audits & Immutable Question Snapshots ---

export async function listAudits(companyId: string): Promise<Audit[]> {
  const path = `companies/${companyId}/audits`;
  try {
    const q = query(collection(db, 'companies', companyId, 'audits'), orderBy('auditDate', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Audit, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createAuditWithSnapshots(
  companyId: string,
  createdByUid: string,
  params: {
    title: string;
    titleAr: string;
    template: ChecklistTemplate;
    questions: TemplateQuestion[];
    department: Department;
    leadAuditor: CompanyMember;
    auditDate: string;
    scope: string;
    scopeAr: string;
  },
): Promise<string> {
  const auditId = makeId('aud');
  const path = `companies/${companyId}/audits/${auditId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'companies', companyId, 'audits', auditId), {
      title: params.title.trim(),
      titleAr: params.titleAr.trim(),
      templateId: params.template.id,
      templateTitle: params.template.title,
      templateTitleAr: params.template.titleAr,
      departmentId: params.department.id,
      departmentName: params.department.name,
      departmentNameAr: params.department.nameAr,
      leadAuditorUid: params.leadAuditor.uid,
      leadAuditorName: params.leadAuditor.displayName,
      leadAuditorEmail: params.leadAuditor.email,
      auditDate: params.auditDate,
      status: 'planned',
      scope: params.scope.trim(),
      scopeAr: params.scopeAr.trim(),
      totalQuestions: params.questions.length,
      answeredCount: 0,
      conformingCount: 0,
      nonConformingCount: 0,
      observationCount: 0,
      naCount: 0,
      isSampleData: false,
      createdByUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const qItem of params.questions) {
      const snapId = makeId('sq');
      batch.set(doc(db, 'companies', companyId, 'audits', auditId, 'questions', snapId), {
        sourceQuestionId: qItem.id,
        clauseCode: qItem.clauseCode,
        clauseTitle: qItem.clauseTitle,
        clauseTitleAr: qItem.clauseTitleAr,
        questionText: qItem.questionText,
        questionTextAr: qItem.questionTextAr,
        guidance: qItem.guidance,
        guidanceAr: qItem.guidanceAr,
        sortOrder: Math.max(0, Math.floor(qItem.sortOrder)),
        isRequired: qItem.isRequired,
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return auditId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listAuditQuestionSnapshots(
  companyId: string,
  auditId: string,
): Promise<AuditQuestionSnapshot[]> {
  const path = `companies/${companyId}/audits/${auditId}/questions`;
  try {
    const q = query(
      collection(db, 'companies', companyId, 'audits', auditId, 'questions'),
      orderBy('sortOrder', 'asc'),
      limit(500),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditQuestionSnapshot, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function listAuditResponses(
  companyId: string,
  auditId: string,
): Promise<AuditResponse[]> {
  const path = `companies/${companyId}/audits/${auditId}/responses`;
  try {
    const snap = await getDocs(
      query(collection(db, 'companies', companyId, 'audits', auditId, 'responses'), limit(500)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditResponse, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveAuditResponseAndRollup(
  companyId: string,
  auditId: string,
  uid: string,
  question: AuditQuestionSnapshot,
  status: ResponseStatus,
  notes: string,
  allResponsesMap: Record<string, AuditResponse>,
  totalQuestions: number,
  currentAuditStatus: AuditStatus,
): Promise<AuditResponse> {
  const responseId = question.id; // 1:1 deterministic key per snapshot question
  const path = `companies/${companyId}/audits/${auditId}/responses/${responseId}`;
  try {
    const existing = allResponsesMap[question.id];
    const nextMap: Record<string, AuditResponse> = {
      ...allResponsesMap,
      [question.id]: {
        id: responseId,
        questionId: question.id,
        clauseCode: question.clauseCode,
        status,
        notes: notes.trim(),
        updatedByUid: uid,
      },
    };

    let answeredCount = 0;
    let conformingCount = 0;
    let nonConformingCount = 0;
    let observationCount = 0;
    let naCount = 0;
    for (const r of Object.values(nextMap)) {
      answeredCount += 1;
      if (r.status === 'conforming') conformingCount += 1;
      else if (r.status === 'non_conforming') nonConformingCount += 1;
      else if (r.status === 'observation') observationCount += 1;
      else if (r.status === 'not_applicable') naCount += 1;
    }

    const batch = writeBatch(db);
    if (existing) {
      batch.update(doc(db, 'companies', companyId, 'audits', auditId, 'responses', responseId), {
        status,
        notes: notes.trim(),
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'companies', companyId, 'audits', auditId, 'responses', responseId), {
        questionId: question.id,
        clauseCode: question.clauseCode,
        status,
        notes: notes.trim(),
        updatedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const nextAuditStatus: AuditStatus =
      currentAuditStatus === 'planned' ? 'in_progress' : currentAuditStatus;

    batch.update(doc(db, 'companies', companyId, 'audits', auditId), {
      status: nextAuditStatus,
      answeredCount: Math.min(answeredCount, totalQuestions),
      conformingCount,
      nonConformingCount,
      observationCount,
      naCount,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return nextMap[question.id];
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateAuditStatus(
  companyId: string,
  auditId: string,
  status: AuditStatus,
): Promise<void> {
  const path = `companies/${companyId}/audits/${auditId}`;
  try {
    await updateDoc(doc(db, 'companies', companyId, 'audits', auditId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteAudit(companyId: string, auditId: string): Promise<void> {
  const path = `companies/${companyId}/audits/${auditId}`;
  try {
    const [qSnap, rSnap, eSnap] = await Promise.all([
      getDocs(query(collection(db, 'companies', companyId, 'audits', auditId, 'questions'), limit(500))),
      getDocs(query(collection(db, 'companies', companyId, 'audits', auditId, 'responses'), limit(500))),
      getDocs(query(collection(db, 'companies', companyId, 'audits', auditId, 'evidence'), limit(500))),
    ]);

    for (const evDoc of eSnap.docs) {
      const ev = evDoc.data() as AuditEvidence;
      await authFetch(`/api/evidence/file/${encodeURIComponent(companyId)}/${encodeURIComponent(ev.storageKey)}`, {
        method: 'DELETE',
      }).catch(() => undefined);
    }

    const batch = writeBatch(db);
    for (const d of qSnap.docs) batch.delete(d.ref);
    for (const d of rSnap.docs) batch.delete(d.ref);
    for (const d of eSnap.docs) batch.delete(d.ref);
    batch.delete(doc(db, 'companies', companyId, 'audits', auditId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// --- Private Evidence Files ---

export async function listAuditEvidence(companyId: string, auditId: string): Promise<AuditEvidence[]> {
  const path = `companies/${companyId}/audits/${auditId}/evidence`;
  try {
    const snap = await getDocs(
      query(collection(db, 'companies', companyId, 'audits', auditId, 'evidence'), limit(500)),
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditEvidence, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function uploadAuditEvidence(
  companyId: string,
  auditId: string,
  questionId: string,
  responseId: string,
  file: File,
  uploader: { uid: string; displayName: string },
): Promise<AuditEvidence> {
  const form = new FormData();
  form.append('companyId', companyId);
  form.append('auditId', auditId);
  form.append('file', file);

  const resp = await authFetch('/api/evidence/upload', {
    method: 'POST',
    body: form,
  });

  if (!resp.ok) {
    const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errJson.error || 'Evidence upload failed');
  }

  const uploaded = (await resp.json()) as {
    storageKey: string;
    fileName: string;
    mimeType: string;
    fileSize: number;
  };

  const evidenceId = makeId('ev');
  const path = `companies/${companyId}/audits/${auditId}/evidence/${evidenceId}`;
  try {
    await setDoc(doc(db, 'companies', companyId, 'audits', auditId, 'evidence', evidenceId), {
      responseId,
      questionId,
      fileName: uploaded.fileName,
      mimeType: uploaded.mimeType,
      fileSize: uploaded.fileSize,
      storageKey: uploaded.storageKey,
      uploadedByUid: uploader.uid,
      uploadedByName: uploader.displayName.slice(0, 120) || 'Auditor',
      createdAt: serverTimestamp(),
    });
    return {
      id: evidenceId,
      responseId,
      questionId,
      fileName: uploaded.fileName,
      mimeType: uploaded.mimeType,
      fileSize: uploaded.fileSize,
      storageKey: uploaded.storageKey,
      uploadedByUid: uploader.uid,
      uploadedByName: uploader.displayName,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteAuditEvidence(
  companyId: string,
  auditId: string,
  evidence: AuditEvidence,
): Promise<void> {
  const path = `companies/${companyId}/audits/${auditId}/evidence/${evidence.id}`;
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'audits', auditId, 'evidence', evidence.id));
    await authFetch(
      `/api/evidence/file/${encodeURIComponent(companyId)}/${encodeURIComponent(evidence.storageKey)}`,
      { method: 'DELETE' },
    ).catch(() => undefined);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchEvidenceBlob(
  companyId: string,
  storageKey: string,
  fileName: string,
  download = false,
): Promise<Blob> {
  const url = `/api/evidence/file/${encodeURIComponent(companyId)}/${encodeURIComponent(
    storageKey,
  )}?download=${download ? '1' : '0'}&name=${encodeURIComponent(fileName)}`;
  const resp = await authFetch(url);
  if (!resp.ok) {
    const errJson = (await resp.json().catch(() => ({}))) as { error?: string };
    throw new Error(errJson.error || 'Failed to fetch evidence file.');
  }
  return resp.blob();
}

// --- Findings ---

export async function listFindings(companyId: string): Promise<AuditFinding[]> {
  const path = `companies/${companyId}/findings`;
  try {
    const q = query(collection(db, 'companies', companyId, 'findings'), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditFinding, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createFinding(
  companyId: string,
  uid: string,
  data: {
    auditId: string;
    auditTitle: string;
    auditTitleAr: string;
    questionId: string;
    clauseCode: string;
    departmentId: string;
    departmentName: string;
    departmentNameAr: string;
    severity: FindingSeverity;
    title: string;
    titleAr: string;
    description: string;
    rootCause: string;
    correctiveAction: string;
    assigneeName: string;
    dueDate: string;
    status: FindingStatus;
  },
): Promise<string> {
  const findingId = makeId('fnd');
  const path = `companies/${companyId}/findings/${findingId}`;
  try {
    await setDoc(doc(db, 'companies', companyId, 'findings', findingId), {
      auditId: data.auditId,
      auditTitle: data.auditTitle,
      auditTitleAr: data.auditTitleAr,
      questionId: data.questionId,
      clauseCode: data.clauseCode.trim(),
      departmentId: data.departmentId,
      departmentName: data.departmentName,
      departmentNameAr: data.departmentNameAr,
      severity: data.severity,
      title: data.title.trim(),
      titleAr: data.titleAr.trim(),
      description: data.description.trim(),
      rootCause: data.rootCause.trim(),
      correctiveAction: data.correctiveAction.trim(),
      assigneeName: data.assigneeName.trim(),
      dueDate: data.dueDate.trim(),
      status: data.status,
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return findingId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateFinding(
  companyId: string,
  findingId: string,
  data: {
    severity: FindingSeverity;
    title: string;
    titleAr: string;
    description: string;
    rootCause: string;
    correctiveAction: string;
    assigneeName: string;
    dueDate: string;
    status: FindingStatus;
  },
): Promise<void> {
  const path = `companies/${companyId}/findings/${findingId}`;
  try {
    await updateDoc(doc(db, 'companies', companyId, 'findings', findingId), {
      severity: data.severity,
      title: data.title.trim(),
      titleAr: data.titleAr.trim(),
      description: data.description.trim(),
      rootCause: data.rootCause.trim(),
      correctiveAction: data.correctiveAction.trim(),
      assigneeName: data.assigneeName.trim(),
      dueDate: data.dueDate.trim(),
      status: data.status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteFinding(companyId: string, findingId: string): Promise<void> {
  const path = `companies/${companyId}/findings/${findingId}`;
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'findings', findingId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
