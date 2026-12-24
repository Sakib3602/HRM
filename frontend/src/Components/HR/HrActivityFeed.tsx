import { FiList } from 'react-icons/fi';
import NotReady from '../../Common/NotReady';

const HrActivityFeed = () => (
  <NotReady
    title="Activity feed"
    icon={<FiList size={24} />}
    hint="Employee records already lists every checklist, job report and incident, newest first."
    link={{ to: '/dashboard/hr/employee-records', label: 'Employee records' }}
  />
);

export default HrActivityFeed;
