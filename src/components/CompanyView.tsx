import React, { useEffect, useState } from 'react';
import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import type {
  Company,
  CompanyInvite,
  CompanyMember,
  Language,
  MemberRole,
} from '../types/audit';
import { getT } from '../i18n/translations';
import {
  createCompanyInvite,
  listCompanyInvites,
  removeCompanyMember,
  revokeCompanyInvite,
  updateCompany,
  updateCompanyMemberRole,
} from '../services/firestoreService';
import { ConfirmDialog } from './CommonUI';

interface Props {
  company: Company;
  uid: string;
  role: MemberRole;
  lang: Language;
  members: CompanyMember[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error') => void;
}

export function CompanyView({
  company,
  uid,
  role,
  lang,
  members,
  onRefresh,
  onNotify,
}: Props) {
  const t = getT(lang);
  const isAdmin = role === 'admin';

  const [name, setName] = useState(company.name);
  const [nameAr, setNameAr] = useState(company.nameAr);
  const [industry, setIndustry] = useState(company.industry);
  const [industryAr, setIndustryAr] = useState(company.industryAr);
  const [country, setCountry] = useState(company.country);
  const [countryAr, setCountryAr] = useState(company.countryAr);

  const [invites, setInvites] = useState<CompanyInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<MemberRole>('auditor');
  const [busy, setBusy] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<CompanyMember | null>(null);

  useEffect(() => {
    setName(company.name);
    setNameAr(company.nameAr);
    setIndustry(company.industry);
    setIndustryAr(company.industryAr);
    setCountry(company.country);
    setCountryAr(company.countryAr);
  }, [company]);

  async function refreshInvites() {
    if (!isAdmin) return;
    try {
      const list = await listCompanyInvites(company.id);
      setInvites(list);
    } catch {
      // Ignore if not admin
    }
  }

  useEffect(() => {
    void refreshInvites();
  }, [company.id, isAdmin]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !industry.trim() || !country.trim()) {
      onNotify(t.messages.validationRequired, 'error');
      return;
    }
    setBusy(true);
    try {
      await updateCompany(company.id, uid, {
        name,
        nameAr,
        industry,
        industryAr,
        country,
        countryAr,
      });
      await onRefresh();
      onNotify(t.messages.saved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      onNotify(t.messages.validationRequired, 'error');
      return;
    }
    setBusy(true);
    try {
      await createCompanyInvite(company, inviteEmail, inviteRole, uid);
      setInviteEmail('');
      await refreshInvites();
      onNotify(t.messages.inviteSent);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Invite failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeInvite(inviteId: string) {
    setBusy(true);
    try {
      await revokeCompanyInvite(company.id, inviteId);
      await refreshInvites();
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Revoke failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleRoleChange(memberUid: string, nextRole: MemberRole) {
    try {
      await updateCompanyMemberRole(company.id, memberUid, nextRole);
      await onRefresh();
      onNotify(t.messages.saved);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Role update failed', 'error');
    }
  }

  async function handleConfirmRemove() {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await removeCompanyMember(company.id, removeTarget.uid);
      await onRefresh();
      setRemoveTarget(null);
      onNotify(t.messages.deleted);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Remove failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">{t.company.title}</h2>
        <div className="mt-2 flex items-center gap-2 text-xs text-teal-800">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{t.company.isolationNotice}</span>
        </div>
      </div>

      {/* Organization Profile */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-slate-900">{t.company.profileSection}</h3>
          {company.isSampleData && (
            <span className="text-xs font-medium text-amber-700">{t.sampleBadge}</span>
          )}
        </div>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.fields.companyName} *
              </label>
              <input
                type="text"
                value={name}
                disabled={!isAdmin}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.fields.companyNameAr}
              </label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                disabled={!isAdmin}
                onChange={(e) => setNameAr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.fields.industry} *
              </label>
              <input
                type="text"
                value={industry}
                disabled={!isAdmin}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.fields.industryAr}
              </label>
              <input
                type="text"
                dir="rtl"
                value={industryAr}
                disabled={!isAdmin}
                onChange={(e) => setIndustryAr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.fields.country} *
              </label>
              <input
                type="text"
                value={country}
                disabled={!isAdmin}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.fields.countryAr}
              </label>
              <input
                type="text"
                dir="rtl"
                value={countryAr}
                disabled={!isAdmin}
                onChange={(e) => setCountryAr(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md disabled:bg-slate-50"
              />
            </div>
          </div>
          {isAdmin && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 disabled:opacity-60"
              >
                {t.actions.save}
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Team Members */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">{t.company.teamSection}</h3>
          <span className="text-xs text-slate-500 tabular-nums">{members.length}</span>
        </div>
        <div className="divide-y divide-slate-100">
          {members.map((m) => (
            <div key={m.uid} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-slate-900">{m.displayName}</div>
                <div className="text-xs text-slate-500">{m.email}</div>
              </div>
              <div className="flex items-center gap-3">
                {isAdmin && m.uid !== company.ownerUid ? (
                  <select
                    value={m.role}
                    onChange={(e) => handleRoleChange(m.uid, e.target.value as MemberRole)}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md"
                  >
                    <option value="admin">{t.roles.admin}</option>
                    <option value="auditor">{t.roles.auditor}</option>
                    <option value="viewer">{t.roles.viewer}</option>
                  </select>
                ) : (
                  <span className="text-xs font-medium text-slate-700">{t.roles[m.role]}</span>
                )}
                {isAdmin && m.uid !== uid && m.uid !== company.ownerUid && (
                  <button
                    type="button"
                    onClick={() => setRemoveTarget(m)}
                    className="p-1.5 text-slate-400 hover:text-red-700 rounded-md hover:bg-red-50"
                    title={t.actions.delete}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Invite Team Member */}
      {isAdmin && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{t.company.invitesSection}</h3>
            <p className="text-xs text-slate-600 mt-1">{t.company.inviteHelper}</p>
          </div>
          <form onSubmit={handleSendInvite} className="flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="auditor@company.com"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as MemberRole)}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            >
              <option value="auditor">{t.roles.auditor}</option>
              <option value="admin">{t.roles.admin}</option>
              <option value="viewer">{t.roles.viewer}</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 text-white rounded-md hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t.actions.inviteMember}</span>
            </button>
          </form>

          {invites.length > 0 && (
            <div className="border-t border-slate-100 pt-3 divide-y divide-slate-100">
              {invites.map((inv) => (
                <div key={inv.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium text-slate-900">{inv.invitedEmail}</span>
                    <span className="mx-2 text-slate-400">·</span>
                    <span className="text-xs text-slate-600">{t.roles[inv.role]}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRevokeInvite(inv.id)}
                    className="text-xs font-medium text-red-700 hover:text-red-900"
                  >
                    {t.actions.revokeInvite}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={t.messages.confirmDeleteTitle}
        message={t.company.removeMemberConfirm}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        busy={busy}
        onConfirm={handleConfirmRemove}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
