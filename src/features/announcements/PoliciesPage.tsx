import { Navigate, Route, Routes } from 'react-router'

import PolicyDetail from './PolicyDetail'
import PolicyLibrary from './PolicyLibrary'

/* /policies       library (everyone sees published policies; admin / HR also drafts + management)
 * /policies/:id   one policy: read, acknowledge; staff edit / publish / version / track acknowledgements */
export default function PoliciesPage() {
  return (
    <Routes>
      <Route index element={<PolicyLibrary />} />
      <Route path=":id" element={<PolicyDetail />} />
      <Route path="*" element={<Navigate to="/policies" replace />} />
    </Routes>
  )
}
