import {
  FiActivity,
  FiAlertTriangle,
  FiCheckSquare,
  FiClipboard,
  FiClock,
  FiFileText,
  FiGrid,
  FiMessageCircle,
} from 'react-icons/fi';
import LocationTracker from '../../Common/Shell/LocationTracker';
import AppShell, { type NavGroup } from '../../Common/Shell/AppShell';

const base = '/dashboard/employee';
const icon = { size: 16, className: 'shrink-0' };

const groups: NavGroup[] = [
  {
    items: [
      { icon: <FiGrid {...icon} />, label: 'Dashboard', url: base },
      { icon: <FiCheckSquare {...icon} />, label: 'Quick tasks', url: `${base}/quick-task` },
    ],
  },
  {
    label: 'On site',
    items: [
      { icon: <FiClipboard {...icon} />, label: 'Daily checklist', url: `${base}/checklist` },
      { icon: <FiFileText {...icon} />, label: 'Job report', url: `${base}/job-report` },
      { icon: <FiAlertTriangle {...icon} />, label: 'Incident report', url: `${base}/incident-report` },
      { icon: <FiClock {...icon} />, label: 'Clock in / out', url: `${base}/clock-in-out` },
    ],
  },
  {
    label: 'Office',
    items: [
      { icon: <FiActivity {...icon} />, label: 'Office activity', url: `${base}/office-activity` },
      { icon: <FiMessageCircle {...icon} />, label: 'Team chat', url: `${base}/team-chat` },
    ],
  },
];

const EmHome = () => <AppShell home={base} chatUrl={`${base}/team-chat`} groups={groups} status={<LocationTracker />} />;

export default EmHome;
