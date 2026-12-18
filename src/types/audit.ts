export type Language = 'en' | 'ar';

export type MemberRole = 'admin' | 'auditor' | 'viewer';

export type AuditStatus = 'planned' | 'in_progress' | 'completed';

export type ResponseStatus = 'conforming' | 'non_conforming' | 'observation' | 'not_applicable';

export type FindingSeverity = 'major_nc' | 'minor_nc' | 'observation' | 'opportunity';

export type FindingStatus = 'open' | 'in_progress' | 'verified' | 'closed';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  preferredLanguage: Language;
}

export interface UserMembership {
  companyId: string;
  companyName: string;
  companyNameAr: string;
  role: MemberRole;
  isSampleData: boolean;
}

export interface Company {
  id: string;
  name: string;
  nameAr: string;
  industry: string;
  industryAr: string;
  country: string;
  countryAr: string;
  isSampleData: boolean;
  ownerUid: string;
}

export interface CompanyMember {
  uid: string;
  email: string;
  displayName: string;
  role: MemberRole;
  inviteId: string;
}

export interface CompanyInvite {
  id: string;
  companyId: string;
  companyName: string;
  companyNameAr: string;
  invitedEmail: string;
  role: MemberRole;
  createdByUid: string;
}

export interface Department {
  id: string;
  name: string;
  nameAr: string;
  code: string;
  managerName: string;
  description: string;
  isSampleData: boolean;
  createdByUid: string;
}

export interface ChecklistTemplate {
  id: string;
  title: string;
  titleAr: string;
  description: string;
  descriptionAr: string;
  standardVersion: string;
  isSampleData: boolean;
  questionCount: number;
  createdByUid: string;
}

export interface TemplateQuestion {
  id: string;
  clauseCode: string;
  clauseTitle: string;
  clauseTitleAr: string;
  questionText: string;
  questionTextAr: string;
  guidance: string;
  guidanceAr: string;
  sortOrder: number;
  isRequired: boolean;
}

export interface Audit {
  id: string;
  title: string;
  titleAr: string;
  templateId: string;
  templateTitle: string;
  templateTitleAr: string;
  departmentId: string;
  departmentName: string;
  departmentNameAr: string;
  leadAuditorUid: string;
  leadAuditorName: string;
  leadAuditorEmail: string;
  auditDate: string;
  status: AuditStatus;
  scope: string;
  scopeAr: string;
  totalQuestions: number;
  answeredCount: number;
  conformingCount: number;
  nonConformingCount: number;
  observationCount: number;
  naCount: number;
  isSampleData: boolean;
  createdByUid: string;
}

export interface AuditQuestionSnapshot {
  id: string;
  sourceQuestionId: string;
  clauseCode: string;
  clauseTitle: string;
  clauseTitleAr: string;
  questionText: string;
  questionTextAr: string;
  guidance: string;
  guidanceAr: string;
  sortOrder: number;
  isRequired: boolean;
}

export interface AuditResponse {
  id: string;
  questionId: string;
  clauseCode: string;
  status: ResponseStatus;
  notes: string;
  updatedByUid: string;
}

export interface AuditEvidence {
  id: string;
  responseId: string;
  questionId: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  storageKey: string;
  uploadedByUid: string;
  uploadedByName: string;
}

export interface AuditFinding {
  id: string;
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
  createdByUid: string;
}
