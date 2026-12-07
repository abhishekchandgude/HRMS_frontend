import { useNavigate, useParams } from 'react-router'

import { PageHeader, Tabs } from '@/components/ui'

import { CompanyTab } from './CompanyTab'
import { InvitationsTab } from './InvitationsTab'
import { JoinRequestsTab } from './JoinRequestsTab'
import { LeaveTypesTab } from './LeaveTypesTab'
import { MembersTab } from './MembersTab'

const TABS = [
  { value: 'company', label: 'Company' },
  { value: 'members', label: 'Users & roles' },
  { value: 'join-requests', label: 'Join requests' },
  { value: 'invitations', label: 'Invitations' },
  { value: 'leave-types', label: 'Leave types' },
] as const
type Tab = (typeof TABS)[number]['value']

export default function SettingsPage() {
  const { tab } = useParams()
  const navigate = useNavigate()
  const active: Tab = (TABS.find((t) => t.value === tab)?.value ?? 'company') as Tab
  return (
    <div>
      <PageHeader title="Settings" description="Company profile, people access and leave configuration." />
      <Tabs className="mb-6" value={active} onChange={(v) => navigate(v === 'company' ? '/settings' : `/settings/${v}`)} tabs={[...TABS]} />
      {active === 'company' && <CompanyTab />}
      {active === 'members' && <MembersTab />}
      {active === 'join-requests' && <JoinRequestsTab />}
      {active === 'invitations' && <InvitationsTab />}
      {active === 'leave-types' && <LeaveTypesTab />}
    </div>
  )
}
