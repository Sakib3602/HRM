import { FiMonitor } from 'react-icons/fi';
import NotReady from '../../Common/NotReady';

const HrInterview = () => (
  <NotReady
    title="Interview portal"
    icon={<FiMonitor size={24} />}
    hint="Until then, add a new hire from Manage employees and follow their progress in Onboarding."
    link={{ to: '/dashboard/hr/manage-employees', label: 'Manage employees' }}
  />
);

export default HrInterview;
