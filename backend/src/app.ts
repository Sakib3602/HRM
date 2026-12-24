import express, { Application } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import AuthRoutes from "./routes/AuthRoutes";
import UserRoutes from "./routes/UserRoutes";
import { errorHandler, notFound } from "./middleware/errorHandler";
import TaskRoutes from "./routes/TaskRoutes";
import DocumentRoutes from "./routes/DocumentRoutes";
import MeetingRoutes from "./routes/MeetingRoutes";
import AnnouncementRoutes from "./routes/AnnouncementRoutes";
import ChecklistRoutes from "./routes/ChecklistRoutes";
import Jobreportroutes from "./routes/Jobreportroutes";
import Incidentreportroutes from "./routes/Incidentreportroutes";
import OfficeActivityRoutes from "./routes/OfficeActivityRoutes";
import Employeerecordsroutes from "./routes/Employeerecordsroutes";
import ChatRoutes from "./routes/ChatRoutes";
import FaceRoutes from "./routes/FaceRoutes";
import AttendanceRoutes from "./routes/AttendanceRoutes";



const app: Application = express();


if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(helmet()); 

app.use(
  cors({
    origin: process.env.CLIENT_URL || "*", 
    credentials: true, 
  })
);
app.use(express.json({ limit: "1mb" })); 
app.use(cookieParser());

// health check
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.get("/", (_req, res) => {
  res.json({ message: "Welcome to the HRM API" });
});

app.use("/api/auth", AuthRoutes);
app.use("/api/users", UserRoutes);
app.use("/api/tasks", TaskRoutes);
app.use("/api/documents", DocumentRoutes);
app.use("/api/announcements", AnnouncementRoutes);
app.use("/api/meetings", MeetingRoutes);
app.use("/api/checklists", ChecklistRoutes);
app.use("/api/job-reports", Jobreportroutes);
app.use("/api/incident-reports", Incidentreportroutes);
app.use("/api/office-activity", OfficeActivityRoutes);
app.use("/api/employee-records", Employeerecordsroutes);

app.use("/api/chats", ChatRoutes);
app.use("/api/face", FaceRoutes);
app.use("/api/attendance", AttendanceRoutes);


app.use(notFound);
app.use(errorHandler);

export default app;