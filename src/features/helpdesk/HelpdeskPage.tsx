import { Navigate, Route, Routes } from 'react-router'

import { useCan } from '@/app/guards'

import { CategoriesPage } from './CategoriesPage'
import { LettersPage } from './LettersPage'
import { LetterViewPage } from './LetterViewPage'
import { TemplatesPage } from './TemplatesPage'
import { TicketDetailPage } from './TicketDetailPage'
import { TicketsPage } from './TicketsPage'
import { HELPDESK_BASE } from './utils'

/**
 * Helpdesk (mounted at `helpdesk/*`, open to every role):
 *   /helpdesk                 tickets (own tickets for employees, the full queue for HR / admin)
 *   /helpdesk/tickets/:id     ticket thread (+ triage for HR / admin)
 *   /helpdesk/letters         letters & letter requests
 *   /helpdesk/letters/:id     a single issued letter (print / download)
 *   /helpdesk/categories      ticket categories (HR / admin)
 *   /helpdesk/templates       letter templates (HR / admin)
 */
export default function HelpdeskPage() {
  const { isStaff } = useCan()
  return (
    <Routes>
      <Route index element={<TicketsPage />} />
      <Route path="tickets/:id" element={<TicketDetailPage />} />
      <Route path="letters" element={<LettersPage />} />
      <Route path="letters/:id" element={<LetterViewPage />} />
      {isStaff && <Route path="categories" element={<CategoriesPage />} />}
      {isStaff && <Route path="templates" element={<TemplatesPage />} />}
      <Route path="*" element={<Navigate to={HELPDESK_BASE} replace />} />
    </Routes>
  )
}
