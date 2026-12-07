import { Plus } from 'lucide-react'
import * as React from 'react'
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router'

import { useMyTasks, usePendingResignations } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Button, PageHeader, Tabs } from '@/components/ui'

import ChecklistDetailPage from './ChecklistDetailPage'
import { ChecklistsView } from './ChecklistsView'
import { StartChecklistModal } from './components/StartChecklistModal'
import ExitsPage from './ExitsPage'
import MyResignationPage from './MyResignationPage'
import MyTasksPage from './MyTasksPage'
import ResignationDetailPage from './ResignationDetailPage'
import SettlementsPage from './SettlementsPage'
import TemplatesPage from './TemplatesPage'

/**
 * Joining & exit (apps/lifecycle). Every role lands here:
 *  - everyone: their tasks and checklists, and their own resignation + exit interview
 *  - managers: their team's checklists and resignations (approve / reject pending ones), templates read-only
 *  - HR / admin: everything, plus starting checklists, accepting resignations, exits, settlements and templates
 */
export default function LifecyclePage() {
  const { isStaff, isApprover } = useCan()
  const navigate = useNavigate()
  const rest = useParams()['*'] ?? ''
  const section = rest.split('/')[0]
  const [startOpen, setStartOpen] = React.useState(false)
  const openTasks = useMyTasks('open')
  const pending = usePendingResignations(isApprover)

  const tabs = [
    { value: '', label: 'My tasks', count: openTasks.data?.length || undefined },
    { value: 'resignation', label: 'My resignation' },
    ...(isApprover ? [{ value: 'onboarding', label: 'Onboarding' }, { value: 'exits', label: 'Exits', count: pending.data?.length || undefined }] : []),
    ...(isStaff ? [{ value: 'settlements', label: 'Settlements' }] : []),
    ...(isApprover ? [{ value: 'templates', label: 'Templates' }] : []),
  ]
  const description = isStaff
    ? 'Onboarding and offboarding checklists, resignations, exit interviews and full and final settlements.'
    : isApprover
      ? 'Your tasks, your team\'s joining and exit checklists, and resignations waiting for your approval.'
      : 'Your joining and exit tasks, and your resignation.'

  return (
    <div>
      <PageHeader title="Joining & exit" description={description}
        actions={isStaff ? <Button onClick={() => setStartOpen(true)}><Plus className="h-4 w-4" /> Start checklist</Button> : undefined} />
      <Tabs className="mb-6" value={section} onChange={(v) => navigate(v ? `/lifecycle/${v}` : '/lifecycle')} tabs={tabs} />

      <Routes>
        <Route index element={<MyTasksPage />} />
        <Route path="resignation" element={<MyResignationPage />} />
        <Route path="checklists/:id" element={<ChecklistDetailPage />} />
        <Route path="onboarding" element={isApprover ? <ChecklistsView kind="onboarding" /> : <Navigate to="/lifecycle" replace />} />
        <Route path="exits" element={isApprover ? <ExitsPage /> : <Navigate to="/lifecycle/resignation" replace />} />
        <Route path="exits/:id" element={isApprover ? <ResignationDetailPage /> : <Navigate to="/lifecycle/resignation" replace />} />
        <Route path="settlements" element={isStaff ? <SettlementsPage /> : <Navigate to="/lifecycle" replace />} />
        <Route path="templates" element={isApprover ? <TemplatesPage /> : <Navigate to="/lifecycle" replace />} />
        <Route path="*" element={<Navigate to="/lifecycle" replace />} />
      </Routes>

      {isStaff && <StartChecklistModal open={startOpen} onClose={() => setStartOpen(false)} />}
    </div>
  )
}
