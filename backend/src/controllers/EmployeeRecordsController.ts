import { Request, Response, NextFunction } from "express";
import { Checklist } from "../models/Checklist/Checklist";
import { JobReport } from "../models/JobReport/JobReport";
import { IncidentReport } from "../models/IncidentReport/IncidentReport";

type RecordType = "checklist" | "jobReport" | "incident";

interface UnifiedRecord {
  type: RecordType;
  id: string;
  employee: { id: string; name: string; email?: string; department?: string };
  date: Date;
  title: string;
  summary: string;
  status: string;
  meta: Record<string, any>;
}

// প্রতিটা source থেকে কত করে আনবো (page/limit merge করার আগে) — খুব বেশি বড় company হলে এই ক্যাপ বাড়িয়ে দিও
const FETCH_CAP = 300;

// GET /api/employee-records?employeeId=xxx&type=all|checklist|jobReport|incident&page=1&limit=20
// employeeId না দিলে company এর সব employee এর সব রেকর্ড merge করে latest আগে দেখাবে
export const getEmployeeRecords = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const company = req.user?.company;
    const employeeId = (req.query.employeeId as string) || "";
    const type = (req.query.type as string) || "all"; // all | checklist | jobReport | incident
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit as string) || 20, 1);

    const checklistFilter: any = { company };
    const jobReportFilter: any = { company };
    const incidentFilter: any = { company };
    if (employeeId) {
      checklistFilter.employee = employeeId;
      jobReportFilter.employee = employeeId;
      incidentFilter.reporter = employeeId; // IncidentReport এ ফিল্ডের নাম "reporter"
    }

    const wantChecklist = type === "all" || type === "checklist";
    const wantJobReport = type === "all" || type === "jobReport";
    const wantIncident = type === "all" || type === "incident";

    const [checklists, jobReports, incidents] = await Promise.all([
      wantChecklist
        ? Checklist.find(checklistFilter)
            .populate("employee", "name email department")
            .sort({ createdAt: -1 })
            .limit(FETCH_CAP)
        : Promise.resolve([]),
      wantJobReport
        ? JobReport.find(jobReportFilter)
            .populate("employee", "name email department")
            .sort({ createdAt: -1 })
            .limit(FETCH_CAP)
        : Promise.resolve([]),
      wantIncident
        ? IncidentReport.find(incidentFilter).sort({ createdAt: -1 }).limit(FETCH_CAP)
        : Promise.resolve([]),
    ]);

    const merged: UnifiedRecord[] = [
      ...checklists.map((c: any) => ({
        type: "checklist" as const,
        id: c._id.toString(),
        employee: {
          id: c.employee?._id?.toString() || "",
          name: c.employee?.name || "Unknown",
          email: c.employee?.email,
          department: c.employee?.department,
        },
        date: c.createdAt,
        title: `Daily Checklist — ${c.jobNumber}`,
        summary: c.siteAddress,
        status: "submitted",
        meta: { jobNumber: c.jobNumber, items: c.items, comments: c.comments },
      })),
      ...jobReports.map((j: any) => ({
        type: "jobReport" as const,
        id: j._id.toString(),
        employee: {
          id: j.employee?._id?.toString() || "",
          name: j.employee?.name || "Unknown",
          email: j.employee?.email,
          department: j.employee?.department,
        },
        date: j.createdAt,
        title: `Job Report — ${j.jobNumber}`,
        summary: j.workCompleted,
        status: j.status,
        meta: {
          jobNumber: j.jobNumber,
          customerName: j.customerName,
          startTime: j.startTime,
          finishTime: j.finishTime,
          siteAddress: j.siteAddress,
          equipmentUsed: j.equipmentUsed,
          issuesRecommendations: j.issuesRecommendations,
        },
      })),
      ...incidents.map((i: any) => ({
        type: "incident" as const,
        id: i._id.toString(),
        employee: { id: i.reporter?.toString() || "", name: i.reporterName || "Unknown" },
        date: i.createdAt,
        title: `Incident Report — ${i.severity}`,
        summary: i.whatHappened,
        status: i.status,
        meta: {
          severity: i.severity,
          location: i.location,
          immediateActionTaken: i.immediateActionTaken,
        },
      })),
    ];

    merged.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const total = merged.length;
    const skip = (page - 1) * limit;
    const records = merged.slice(skip, skip + limit);

    // ছোট summary কাউন্ট — কার্ডে দেখানোর জন্য
    const counts = {
      checklist: checklists.length,
      jobReport: jobReports.length,
      incident: incidents.length,
    };

    res.json({
      records,
      counts,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (err) {
    next(err);
  }
};