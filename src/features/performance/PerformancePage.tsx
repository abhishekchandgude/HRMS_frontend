import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'

import { useCan } from '@/app/guards'
import { PageHeader, Tabs } from '@/components/ui'

import { CycleDetail } from './CycleDetail'
import { CyclesTab } from './CyclesTab'
import { FeedbackTab } from './FeedbackTab'
import { GoalDetail } from './GoalDetail'
import { GoalsTab } from './GoalsTab'
import { OverviewTab } from './OverviewTab'
import { ReviewDetail } from './ReviewDetail'
import { ReviewsTab } from './ReviewsTab'
import { BASE } from './utils'

type Section = 'overview' | 'goals' | 'reviews' | 'feedback' | 'cycles'

/**
 * /performance/*  (open to every role; each view is role-aware)
 *   /                 overview: what needs my attention, my goals, recent feedback
 *   /goals[/:id]      goals & check-ins (mine, my team, everyone for HR)
 *   /reviews[/:id]    self-reviews, manager reviews, HR calibration & sharing
 *   /feedback         praise & suggestions
 *   /cycles[/:id]     review cycles: create, launch, close, report (HR/admin)
 */
export default function PerformancePage() {
  const { isStaff } = useCan()
  const location = useLocation()
  const navigate = useNavigate()

  const segments = location.pathname.slice(BASE.length).split('/').filter(Boolean)
  const section = (segments[0] ?? 'overview') as Section
  const isDetail = segments.length > 1

  const tabs: { value: Section; label: string }[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'goals', label: 'Goals' },
    { value: 'reviews', label: 'Reviews' },
    { value: 'feedback', label: 'Feedback' },
    ...(isStaff ? [{ value: 'cycles' as const, label: 'Review cycles' }] : []),
  ]

  return (
    <div>
      {!isDetail && (
        <>
          <PageHeader title="Performance" description="Goals and check-ins, review cycles, and feedback between colleagues." />
          <Tabs className="mb-6" value={section} tabs={tabs} onChange={(v) => navigate(v === 'overview' ? BASE : `${BASE}/${v}`)} />
        </>
      )}
      <Routes>
        <Route index element={<OverviewTab />} />
        <Route path="goals" element={<GoalsTab />} />
        <Route path="goals/:id" element={<GoalDetail />} />
        <Route path="reviews" element={<ReviewsTab />} />
        <Route path="reviews/:id" element={<ReviewDetail />} />
        <Route path="feedback" element={<FeedbackTab />} />
        <Route path="cycles" element={isStaff ? <CyclesTab /> : <Navigate to={BASE} replace />} />
        <Route path="cycles/:id" element={isStaff ? <CycleDetail /> : <Navigate to={BASE} replace />} />
        <Route path="*" element={<Navigate to={BASE} replace />} />
      </Routes>
    </div>
  )
}
