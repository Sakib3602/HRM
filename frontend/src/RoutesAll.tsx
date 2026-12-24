import { Routes, Route } from "react-router";
import App from "./App";
import AuthPage from "./Common/AUTH/AuthPage";
import HrHome from "./Components/HR/HrHome";
import HrDashboard from "./Components/HR/HrDashboard";
import HrQuickTask from "./Components/HR/HrQuickTask";
import HrPrivateRoute from "./Components/HR/HrPrivate/HrPrivateRoute";
import HrManageEmployee from "./Components/HR/HrManageEmployee";
import HrOnbording from "./Components/HR/HrOnbording";
import EmHome from "./Components/Employee/EmHome";
import EmPrivateRoute from "./Components/Employee/EmPrivate/EmPrivateRoute";
import EmDashboard from "./Components/Employee/EmDashboard";
import HrDocuments from "./Components/HR/HrDocuments";
import HrMeetings from "./Components/HR/HrMeetings";
import HrInterview from "./Components/HR/HrInterview";
import EmQuickTasks from "./Components/Employee/EmQuickTasks";
import EmClockInOut from "./Components/Employee/EmClockInOut";
import EmIncident from "./Components/Employee/EmIncident";
import EmChecklist from "./Components/Employee/EmChecklist";
import EmJobReport from "./Components/Employee/EmJobReport";
import EmOfficeActivity from "./Components/Employee/EmOfficeActivity";
import EmChat from "./Components/Employee/EmChat";
import HrOfficeActivity from "./Components/HR/HrOfficeActivity";
import HrEmployeeRecord from "./Components/HR/HrEmployeeRecord";
import HrActivityFeed from "./Components/HR/HrActivityFeed";
import HrAttendance from "./Components/HR/HrAttendance";
import HrShift from "./Components/HR/HrShift";
import HrChat from "./Components/HR/HrChat";

const RoutesAll = () => {
  return (
    <Routes>
      <Route path="/" element={<App />} />
      <Route path="/get-started" element={<AuthPage />} />

      <Route
        path="dashboard/hr"
        element={
          <HrPrivateRoute>
            <HrHome />
          </HrPrivateRoute>
        }
      >
        <Route index element={<HrDashboard />} />
        <Route path="quick-task" element={<HrQuickTask />} />
        <Route path="manage-employees" element={<HrManageEmployee />} />
        <Route path="attendance" element={<HrAttendance />} />
        <Route path="attendance/:id" element={<HrShift />} />
        <Route path="onboarding" element={<HrOnbording />} />
        <Route path="hr-documents" element={<HrDocuments />} />
        <Route path="hr-meetings" element={<HrMeetings />} />
        <Route path="hr-interview" element={<HrInterview />} />
        <Route path="office-activity" element={<HrOfficeActivity />} />
        <Route path="employee-records" element={<HrEmployeeRecord   />} />
        <Route path="activity-feed" element={<HrActivityFeed />} />
        <Route path="team-chat" element={<HrChat   />} />
      </Route>

      <Route
        path="dashboard/employee"
        element={
          <EmPrivateRoute>
            <EmHome />
          </EmPrivateRoute>
        }
      >
        <Route index element={<EmDashboard />} />
        <Route path="quick-task" element={<EmQuickTasks />} />
        <Route path="clock-in-out" element={<EmClockInOut />} />
        <Route path="incident-report" element={<EmIncident />} />
        <Route path="checklist" element={<EmChecklist />} />
        <Route path="job-report" element={<EmJobReport />} />
        <Route path="office-activity" element={<EmOfficeActivity />} />
        <Route path="team-chat" element={<EmChat />} />
      </Route>
    </Routes>
  );
};

export default RoutesAll;
