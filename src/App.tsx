import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Building2,
  ClipboardCheck,
  FileWarning,
  FolderKanban,
  Globe,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  auth,
  logOut,
  signInWithGoogle,
  testFirestoreConnection,
} from './lib/firebase';
import { getT } from './i18n/translations';
import type {
  Audit,
  AuditFinding,
  ChecklistTemplate,
  Company,
  CompanyInvite,
  CompanyMember,
  Department,
  Language,
  MemberRole,
  UserMembership,
} from './types/audit';
import {
  acceptCompanyInvite,
  createCompany,
  getCompany,
  listAudits,
  listCompanyMembers,
  listDepartments,
  listFindings,
  listPendingInvitesForEmail,
  listTemplates,
  listUserMemberships,
  revokeCompanyInvite,
  seedSampleManufacturingCompany,
  syncUserProfile,
  updateUserLanguage,
} from './services/firestoreService';
import { ErrorBoundary, TableSkeleton } from './components/CommonUI';
import { DashboardView } from './components/DashboardView';
import { DepartmentsView } from './components/DepartmentsView';
import { ChecklistsView } from './components/ChecklistsView';
import { AuditsView } from './components/AuditsView';
import { FindingsView } from './components/FindingsView';
import { CompanyView } from './components/CompanyView';

type NavTab = 'dashboard' | 'audits' | 'findings' | 'checklists' | 'departments' | 'company';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [lang, setLang] = useState<Language>('en');

  const [memberships, setMemberships] = useState<UserMembership[]>([]);
  const [pendingInvites, setPendingInvites] = useState<CompanyInvite[]>([]);
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null);

  const [company, setCompany] = useState<Company | null>(null);
  const [myRole, setMyRole] = useState<MemberRole>('viewer');
  const [members, setMembers] = useState<CompanyMember[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [audits, setAudits] = useState<Audit[]>([]);
  const [findings, setFindings] = useState<AuditFinding[]>([]);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedAuditId, setSelectedAuditId] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [newCompanyModalOpen, setNewCompanyModalOpen] = useState(false);

  // New company form
  const [cName, setCName] = useState('');
  const [cNameAr, setCNameAr] = useState('');
  const [cIndustry, setCIndustry] = useState('');
  const [cIndustryAr, setCIndustryAr] = useState('');
  const [cCountry, setCCountry] = useState('');
  const [cCountryAr, setCCountryAr] = useState('');
  const [busyCreate, setBusyCreate] = useState(false);

  // Toast notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const t = getT(lang);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    void testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadUserContext = useCallback(
    async (currentUser: User, preferredCompanyId?: string) => {
      setLoadingWorkspace(true);
      try {
        const profile = await syncUserProfile(
          currentUser.uid,
          currentUser.email || '',
          currentUser.displayName || currentUser.email || 'Auditor',
          lang,
        );
        setLang(profile.preferredLanguage);

        const [mList, invList] = await Promise.all([
          listUserMemberships(currentUser.uid),
          currentUser.email ? listPendingInvitesForEmail(currentUser.email) : Promise.resolve([]),
        ]);
        setMemberships(mList);
        setPendingInvites(invList);

        const targetId =
          preferredCompanyId && mList.some((m) => m.companyId === preferredCompanyId)
            ? preferredCompanyId
            : activeCompanyId && mList.some((m) => m.companyId === activeCompanyId)
              ? activeCompanyId
              : mList[0]?.companyId ?? null;
        setActiveCompanyId(targetId);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to load user workspaces', 'error');
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [activeCompanyId, lang, notify],
  );

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setMemberships([]);
      setPendingInvites([]);
      setActiveCompanyId(null);
      setCompany(null);
      return;
    }
    void loadUserContext(user);
  }, [authReady, user]);

  const loadCompanyWorkspace = useCallback(
    async (companyId: string, uid: string) => {
      setLoadingWorkspace(true);
      try {
        const [comp, mems, depts, tpls, auds, fnds] = await Promise.all([
          getCompany(companyId),
          listCompanyMembers(companyId),
          listDepartments(companyId),
          listTemplates(companyId),
          listAudits(companyId),
          listFindings(companyId),
        ]);
        setCompany(comp);
        setMembers(mems);
        const me = mems.find((m) => m.uid === uid);
        setMyRole(me?.role ?? 'viewer');
        setDepartments(depts);
        setTemplates(tpls);
        setAudits(auds);
        setFindings(fnds);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to load company workspace', 'error');
      } finally {
        setLoadingWorkspace(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    if (!user || !activeCompanyId) {
      setCompany(null);
      return;
    }
    void loadCompanyWorkspace(activeCompanyId, user.uid);
  }, [user, activeCompanyId, loadCompanyWorkspace]);

  async function handleToggleLanguage() {
    const nextLang: Language = lang === 'en' ? 'ar' : 'en';
    setLang(nextLang);
    if (user) {
      await updateUserLanguage(user.uid, nextLang).catch(() => undefined);
    }
  }

  async function handleSignIn() {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Sign-in failed', 'error');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleCreateCompanySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    if (!cName.trim() || !cIndustry.trim() || !cCountry.trim()) {
      notify(t.messages.validationRequired, 'error');
      return;
    }
    setBusyCreate(true);
    try {
      const id = await createCompany(
        {
          name: cName,
          nameAr: cNameAr,
          industry: cIndustry,
          industryAr: cIndustryAr,
          country: cCountry,
          countryAr: cCountryAr,
        },
        {
          uid: user.uid,
          email: user.email || '',
          displayName: user.displayName || user.email || 'Admin',
        },
      );
      setCName('');
      setCNameAr('');
      setCIndustry('');
      setCIndustryAr('');
      setCCountry('');
      setCCountryAr('');
      setNewCompanyModalOpen(false);
      setSelectedAuditId(null);
      setActiveTab('dashboard');
      await loadUserContext(user, id);
      notify(t.messages.saved);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create company', 'error');
    } finally {
      setBusyCreate(false);
    }
  }

  async function handleSeedSample() {
    if (!user) return;
    setBusyCreate(true);
    try {
      const id = await seedSampleManufacturingCompany({
        uid: user.uid,
        email: user.email || '',
        displayName: user.displayName || user.email || 'Admin',
      });
      setNewCompanyModalOpen(false);
      setSelectedAuditId(null);
      setActiveTab('dashboard');
      await loadUserContext(user, id);
      notify(t.messages.saved);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load sample data', 'error');
    } finally {
      setBusyCreate(false);
    }
  }

  async function handleAcceptInvite(inv: CompanyInvite) {
    if (!user) return;
    setBusyCreate(true);
    try {
      await acceptCompanyInvite(
        inv,
        user.uid,
        user.email || '',
        user.displayName || user.email || 'Auditor',
      );
      await loadUserContext(user, inv.companyId);
      notify(t.messages.inviteAccepted);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to accept invitation', 'error');
    } finally {
      setBusyCreate(false);
    }
  }

  async function handleDeclineInvite(inv: CompanyInvite) {
    if (!user) return;
    try {
      await revokeCompanyInvite(inv.companyId, inv.id);
      setPendingInvites((prev) => prev.filter((item) => item.id !== inv.id));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to decline invitation', 'error');
    }
  }

  // --- Auth Gate ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <TableSkeleton rows={3} />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-between">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {t.brand}
          </span>
          <button
            type="button"
            onClick={handleToggleLanguage}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.languageLabel}</span>
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-lg p-8 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-teal-800">{t.subtitle}</p>
              <h1 className="text-2xl font-bold text-slate-900 text-balance">{t.signInTitle}</h1>
              <p className="text-sm text-slate-600 leading-relaxed">{t.signInSubtitle}</p>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-600">
              {t.authNotice}
            </div>

            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="w-full py-2.5 px-4 text-sm font-semibold bg-teal-700 text-white rounded-md hover:bg-teal-800 transition-colors disabled:opacity-60"
            >
              {signingIn ? t.signingIn : t.signInButton}
            </button>
          </div>
        </main>

        <footer className="px-6 py-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
          {t.disclaimer}
        </footer>
      </div>
    );
  }

  // --- Onboarding (No Company Yet) ---
  if (!activeCompanyId && !loadingWorkspace) {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-slate-50 flex flex-col">
          <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
            <span className="text-lg font-bold text-slate-900">{t.brand}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleToggleLanguage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{t.languageLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => logOut()}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950"
              >
                {t.signOut}
              </button>
            </div>
          </header>

          <main className="flex-1 max-w-4xl w-full mx-auto p-6 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{t.onboarding.title}</h1>
              <p className="text-sm text-slate-600 mt-1">{t.onboarding.subtitle}</p>
            </div>

            {pendingInvites.length > 0 && (
              <div className="bg-white border border-teal-200 rounded-lg p-5 space-y-3">
                <h2 className="text-base font-semibold text-slate-900">
                  {t.onboarding.pendingInvites}
                </h2>
                <div className="divide-y divide-slate-100">
                  {pendingInvites.map((inv) => (
                    <div key={inv.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {lang === 'ar' && inv.companyNameAr ? inv.companyNameAr : inv.companyName}
                        </div>
                        <div className="text-xs text-slate-500">{t.roles[inv.role]}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busyCreate}
                          onClick={() => handleAcceptInvite(inv)}
                          className="px-3.5 py-1.5 text-xs font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800"
                        >
                          {t.onboarding.acceptInvite}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeclineInvite(inv)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-md"
                        >
                          {t.onboarding.declineInvite}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-lg p-6">
                <h2 className="text-base font-semibold text-slate-900 mb-4">
                  {t.onboarding.createCompanyTitle}
                </h2>
                <form onSubmit={handleCreateCompanySubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.companyName} *
                    </label>
                    <input
                      type="text"
                      required
                      value={cName}
                      onChange={(e) => setCName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.companyNameAr}
                    </label>
                    <input
                      type="text"
                      dir="rtl"
                      value={cNameAr}
                      onChange={(e) => setCNameAr(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.fields.industry} *
                      </label>
                      <input
                        type="text"
                        required
                        value={cIndustry}
                        onChange={(e) => setCIndustry(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        {t.fields.country} *
                      </label>
                      <input
                        type="text"
                        required
                        value={cCountry}
                        onChange={(e) => setCCountry(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busyCreate}
                    className="w-full mt-2 py-2.5 px-4 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60"
                  >
                    {t.actions.create}
                  </button>
                </form>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="text-xs font-semibold text-amber-700">{t.sampleBadge}</div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {t.onboarding.sampleCardTitle}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {t.onboarding.sampleCardDesc}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyCreate}
                  onClick={handleSeedSample}
                  className="w-full py-2.5 px-4 text-sm font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-60"
                >
                  {busyCreate ? t.onboarding.loadingSample : t.onboarding.loadSampleBtn}
                </button>
              </div>
            </div>
          </main>

          <footer className="px-6 py-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
            {t.disclaimer}
          </footer>
        </div>
      </ErrorBoundary>
    );
  }

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: t.nav.dashboard, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'audits', label: t.nav.audits, icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'findings', label: t.nav.findings, icon: <FileWarning className="w-4 h-4" /> },
    { id: 'checklists', label: t.nav.checklists, icon: <ListChecks className="w-4 h-4" /> },
    { id: 'departments', label: t.nav.departments, icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'company', label: t.nav.company, icon: <Building2 className="w-4 h-4" /> },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="px-5 py-4 border-b border-slate-200">
        <div className="text-base font-bold text-slate-900">{t.brand}</div>
        <div className="text-xs text-slate-500 mt-0.5">{t.subtitle}</div>
      </div>

      {/* Company Switcher */}
      <div className="px-4 py-3 border-b border-slate-200 space-y-2">
        <label className="block text-xs font-medium text-slate-500">{t.companySwitcher}</label>
        <select
          value={activeCompanyId ?? ''}
          onChange={(e) => {
            setSelectedAuditId(null);
            setActiveTab('dashboard');
            setActiveCompanyId(e.target.value);
          }}
          className="w-full px-2.5 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md"
        >
          {memberships.map((m) => (
            <option key={m.companyId} value={m.companyId}>
              {lang === 'ar' && m.companyNameAr ? m.companyNameAr : m.companyName}
              {m.isSampleData ? ` (${t.sampleBadge})` : ''}
            </option>
          ))}
        </select>
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setNewCompanyModalOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t.newCompany}</span>
          </button>
          <span className="text-xs text-slate-500">{t.roles[myRole]}</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                if (item.id !== 'audits') setSelectedAuditId(null);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                active
                  ? 'bg-teal-700 text-white'
                  : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Account & Language Footer */}
      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="text-xs">
          <div className="font-medium text-slate-900 truncate">{user.displayName || user.email}</div>
          <div className="text-slate-500 truncate">{user.email}</div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleToggleLanguage}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t.languageLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => logOut()}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-red-700"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-slate-50 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-[260px] shrink-0 bg-white border-e border-slate-200 no-print">
          <div className="sticky top-0 h-screen">{sidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex no-print">
            <div className="w-[260px] bg-white border-e border-slate-200 h-full">
              {sidebarContent}
            </div>
            <div
              className="flex-1 bg-slate-900/40"
              onClick={() => setMobileNavOpen(false)}
            />
          </div>
        )}

        {/* Main Viewport */}
        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 truncate">
                  {company
                    ? `${lang === 'ar' && company.nameAr ? company.nameAr : company.name}${
                        company.isSampleData ? ` · ${t.sampleBadge}` : ''
                      }`
                    : t.brand}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t.languageLabel}</span>
            </button>
          </header>

          {pendingInvites.length > 0 && (
            <div className="bg-teal-50 border-b border-teal-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
              <span className="font-medium text-teal-900">
                {t.onboarding.pendingInvites}:{' '}
                {pendingInvites.map((inv) => inv.companyName).join(', ')}
              </span>
              <button
                type="button"
                onClick={() => handleAcceptInvite(pendingInvites[0])}
                className="px-3 py-1 font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800"
              >
                {t.onboarding.acceptInvite}
              </button>
            </div>
          )}

          <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
            {loadingWorkspace || !company ? (
              <TableSkeleton rows={6} />
            ) : activeTab === 'dashboard' ? (
              <DashboardView
                lang={lang}
                audits={audits}
                findings={findings}
                canCreateAudit={myRole === 'admin' || myRole === 'auditor'}
                onOpenAudit={(auditId) => {
                  setSelectedAuditId(auditId);
                  setActiveTab('audits');
                }}
                onCreateAudit={() => {
                  setSelectedAuditId(null);
                  setActiveTab('audits');
                }}
              />
            ) : activeTab === 'audits' ? (
              <AuditsView
                company={company}
                uid={user.uid}
                displayName={user.displayName || user.email || 'Auditor'}
                role={myRole}
                lang={lang}
                audits={audits}
                departments={departments}
                templates={templates}
                members={members}
                findings={findings}
                selectedAuditId={selectedAuditId}
                onSelectAudit={setSelectedAuditId}
                onRefresh={() => loadCompanyWorkspace(company.id, user.uid)}
                onNotify={notify}
              />
            ) : activeTab === 'findings' ? (
              <FindingsView
                companyId={company.id}
                uid={user.uid}
                role={myRole}
                lang={lang}
                findings={findings}
                audits={audits}
                departments={departments}
                onRefresh={() => loadCompanyWorkspace(company.id, user.uid)}
                onNotify={notify}
              />
            ) : activeTab === 'checklists' ? (
              <ChecklistsView
                companyId={company.id}
                uid={user.uid}
                role={myRole}
                lang={lang}
                templates={templates}
                onRefresh={() => loadCompanyWorkspace(company.id, user.uid)}
                onNotify={notify}
              />
            ) : activeTab === 'departments' ? (
              <DepartmentsView
                companyId={company.id}
                uid={user.uid}
                role={myRole}
                lang={lang}
                departments={departments}
                onRefresh={() => loadCompanyWorkspace(company.id, user.uid)}
                onNotify={notify}
              />
            ) : (
              <CompanyView
                company={company}
                uid={user.uid}
                role={myRole}
                lang={lang}
                members={members}
                onRefresh={async () => {
                  await loadUserContext(user, company.id);
                  await loadCompanyWorkspace(company.id, user.uid);
                }}
                onNotify={notify}
              />
            )}
          </main>

          <footer className="px-6 py-3.5 border-t border-slate-200 bg-white text-xs text-slate-500 flex items-center gap-2 no-print">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span>{t.disclaimer}</span>
          </footer>
        </div>

        {/* New Company Modal */}
        {newCompanyModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="bg-white border border-slate-200 rounded-lg max-w-lg w-full p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-slate-900">
                  {t.onboarding.createCompanyTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setNewCompanyModalOpen(false)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateCompanySubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.companyName} *
                  </label>
                  <input
                    type="text"
                    required
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.fields.companyNameAr}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={cNameAr}
                    onChange={(e) => setCNameAr(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.industry} *
                    </label>
                    <input
                      type="text"
                      required
                      value={cIndustry}
                      onChange={(e) => setCIndustry(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.fields.country} *
                    </label>
                    <input
                      type="text"
                      required
                      value={cCountry}
                      onChange={(e) => setCCountry(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={busyCreate}
                    onClick={handleSeedSample}
                    className="text-xs font-medium text-slate-700 hover:text-slate-950 underline"
                  >
                    {t.onboarding.loadSampleBtn}
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setNewCompanyModalOpen(false)}
                      className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-md"
                    >
                      {t.actions.cancel}
                    </button>
                    <button
                      type="submit"
                      disabled={busyCreate}
                      className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800"
                    >
                      {t.actions.create}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div
            className={`fixed bottom-5 end-5 z-50 px-4 py-3 rounded-md border text-sm font-medium shadow-md max-w-sm ${
              toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-white border-teal-200 text-slate-900'
            }`}
          >
            {toast.message}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
