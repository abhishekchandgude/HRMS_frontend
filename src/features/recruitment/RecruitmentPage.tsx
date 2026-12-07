import { Navigate, Route, Routes } from 'react-router'

import { useCan } from '@/app/guards'

import ApplicationDetail from './views/ApplicationDetail'
import Applications from './views/Applications'
import CandidateDetail from './views/CandidateDetail'
import Candidates from './views/Candidates'
import Interviews from './views/Interviews'
import JobDetail from './views/JobDetail'
import Jobs from './views/Jobs'
import Offers from './views/Offers'
import Overview from './views/Overview'

/**
 * Recruitment (applicant tracking) for admins, HR and managers.
 * The app router already limits /recruitment/* to those roles; within the module
 * HR/admin manage everything, while managers see the jobs they are hiring manager for
 * (move & rate candidates there) and the interviews they sit on (submit feedback).
 */
export default function RecruitmentPage() {
  const { isStaff } = useCan()
  return (
    <Routes>
      <Route index element={<Overview />} />
      <Route path="jobs" element={<Jobs />} />
      <Route path="jobs/:id" element={<JobDetail />} />
      <Route path="candidates" element={<Candidates />} />
      <Route path="candidates/:id" element={<CandidateDetail />} />
      <Route path="applications" element={<Applications />} />
      {/* notification links point here: /recruitment/applications/<id> */}
      <Route path="applications/:id" element={<ApplicationDetail />} />
      <Route path="interviews" element={<Interviews />} />
      <Route path="offers" element={isStaff ? <Offers /> : <Navigate to="/recruitment" replace />} />
      <Route path="*" element={<Navigate to="/recruitment" replace />} />
    </Routes>
  )
}
