import {
  FiActivity,
  FiCalendar,
  FiCheckSquare,
  FiClock,
  FiFileText,
  FiFolder,
  FiGrid,
  FiList,
  FiMessageCircle,
  FiMonitor,
  FiUserPlus,
  FiUsers,
} from 'react-icons/fi';
import AppShell, { type NavGroup } from '../../Common/Shell/AppShell';

const base = '/dashboard/hr';
const icon = { size: 16, className: 'shrink-0' };

const groups: NavGroup[] = [
  {
    items: [
      { icon: <FiGrid {...icon} />, label: 'Dashboard', url: base },
      { icon: <FiCheckSquare {...icon} />, label: 'Quick task', url: `${base}/quick-task` },
    ],
  },
  {
    label: 'People',
    items: [
      { icon: <FiClock {...icon} />, label: 'Attendance', url: `${base}/attendance` },
      { icon: <FiUsers {...icon} />, label: 'Manage employees', url: `${base}/manage-employees` },
      { icon: <FiUserPlus {...icon} />, label: 'Onboarding', url: `${base}/onboarding` },
      { icon: <FiFolder {...icon} />, label: 'Employee records', url: `${base}/employee-records` },
      { icon: <FiMonitor {...icon} />, label: 'Interview portal', url: `${base}/hr-interview` },
    ],
  },
  {
    label: 'Company',
    items: [
      { icon: <FiFileText {...icon} />, label: 'HR documents', url: `${base}/hr-documents` },
      { icon: <FiCalendar {...icon} />, label: 'Meetings and news', url: `${base}/hr-meetings` },
      { icon: <FiActivity {...icon} />, label: 'Office activity', url: `${base}/office-activity` },
      { icon: <FiList {...icon} />, label: 'Activity feed', url: `${base}/activity-feed` },
      { icon: <FiMessageCircle {...icon} />, label: 'Team chat', url: `${base}/team-chat` },
    ],
  },
];

const HrHome = () => <AppShell home={base} chatUrl={`${base}/team-chat`} groups={groups} />;

export default HrHome;
