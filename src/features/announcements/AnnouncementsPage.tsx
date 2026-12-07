import { Navigate, Route, Routes } from 'react-router'

import { useCan } from '@/app/guards'

import AnnouncementDetail from './AnnouncementDetail'
import AnnouncementFeed from './AnnouncementFeed'
import ManageAnnouncements from './ManageAnnouncements'

/* /announcements          feed (everyone; staff also get create / manage)
 * /announcements/manage   all posts incl. scheduled + expired (admin / HR)
 * /announcements/:id      one post (opening it marks it read); staff see read receipts */
export default function AnnouncementsPage() {
  const { isStaff } = useCan()
  return (
    <Routes>
      <Route index element={<AnnouncementFeed />} />
      <Route path="manage" element={isStaff ? <ManageAnnouncements /> : <Navigate to="/announcements" replace />} />
      <Route path=":id" element={<AnnouncementDetail />} />
      <Route path="*" element={<Navigate to="/announcements" replace />} />
    </Routes>
  )
}
