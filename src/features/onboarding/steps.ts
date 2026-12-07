import type { Role } from '@/stores/auth'

export interface TourStep {
  /** `data-tour` value of the element to highlight; none = a centred card. */
  target?: string
  title: string
  body: string | ((ctx: TourContext) => string)
}

export interface TourContext {
  role: Role | null
  firstName: string
  company: string
}

const isStaff = (r: Role | null) => r === 'admin' || r === 'hr'

/*
 * The first-login tour. A step whose target is not on the page (a menu the role
 * does not see, the assistant when it is switched off) is skipped automatically.
 */
export const TOUR_STEPS: TourStep[] = [
  {
    title: 'Welcome to HRMS',
    body: ({ firstName, company }) =>
      `Hi ${firstName}! This quick tour shows where everything is in ${company}. It takes about a minute, and you can skip it at any time.`,
  },
  {
    target: 'nav:/',
    title: 'Dashboard',
    body: 'Your home page: today’s attendance, leave balance, pending tasks and company updates at a glance.',
  },
  {
    target: 'nav:/attendance',
    title: 'Attendance',
    body: 'Check in and check out each day, see your attendance calendar, and request a correction if a day was marked wrongly.',
  },
  {
    target: 'nav:/leave',
    title: 'Leave',
    body: 'Apply for leave, see your balances for each leave type and track the status of your requests.',
  },
  {
    target: 'nav:/employees',
    title: 'People',
    body: ({ role }) =>
      isStaff(role)
        ? 'The employee directory and org chart. Add new employees, edit their details and invite them to sign in.'
        : 'The employee directory and org chart: find colleagues, their team and how to reach them.',
  },
  {
    target: 'nav:/announcements',
    title: 'Announcements',
    body: 'Company news, birthdays and work anniversaries.',
  },
  {
    target: 'nav:/payroll',
    title: 'Payroll',
    body: ({ role }) =>
      isStaff(role)
        ? 'Run monthly payroll, manage salary structures and publish payslips.'
        : 'View and download your payslips and salary details.',
  },
  {
    target: 'nav:/expenses',
    title: 'Expenses',
    body: 'Submit expense claims with receipts and follow them until they are reimbursed.',
  },
  {
    target: 'nav:/helpdesk',
    title: 'Helpdesk',
    body: 'Raise a ticket to HR for any question or issue, and request letters such as an employment certificate.',
  },
  {
    target: 'nav:/policies',
    title: 'Policies',
    body: 'Read company policies. Some ask you to confirm that you have read them.',
  },
  {
    target: 'nav:/approvals',
    title: 'Approvals',
    body: 'Everything waiting for your decision (leave, attendance corrections, expenses and more) in one inbox.',
  },
  {
    target: 'nav:/settings',
    title: 'Settings',
    body: 'Company details, leave types, members and roles, and invitations for new users.',
  },
  {
    target: 'notifications',
    title: 'Notifications',
    body: 'The bell shows a count when something needs your attention, such as an approved leave or a new task.',
  },
  {
    target: 'assistant',
    title: 'HR Assistant',
    body: 'Ask questions in plain words, for example “How many casual leaves do I have left?” or “What is the leave policy?”.',
  },
  {
    target: 'user-menu',
    title: 'Your profile',
    body: 'Update your profile, change your password and turn on two-factor sign-in. You can replay this tour from here at any time.',
  },
  {
    title: 'You’re all set!',
    body: 'That’s the tour. If you need help later, open the HR Assistant or raise a Helpdesk ticket.',
  },
]
