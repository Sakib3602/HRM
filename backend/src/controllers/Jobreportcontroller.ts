import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { JobReport } from "../models/JobReport/JobReport";
import { Checklist } from "../models/Checklist/Checklist";

// আজকের শুরু ও শেষ সময় (server local time অনুযায়ী)
const getTodayRange = () => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

// employee টা আজকে যে Daily Checklist সাবমিট করেছে সেটা খুঁজে বের করা (jobNumber এখান থেকেই আসবে)
const findTodaysChecklist = async (employeeId: string) => {
  const { start, end } = getTodayRange();
  return Checklist.findOne({
    employee: employeeId,
    createdAt: { $gte: start, $lte: end },
  }).sort({ createdAt: -1 }); // একদিনে একাধিক checklist সাবমিট হলে সর্বশেষটা নেওয়া হবে
};

// GET /api/job-reports/next-number  (ফর্ম ওপেন হওয়ার সময় "Job Number" field এ দেখানোর জন্য —
// আজকের Daily Checklist এ যেই jobNumber আছে সেটাই রিটার্ন হয়)
export const getNextJobNumber = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const checklist = await findTodaysChecklist(req.user?.id as string);

    if (!checklist) {
      return res.json({
        jobNumber: null,
        message: "Please submit today's Daily Checklist first to get a job number.",
      });
    }

    res.json({ jobNumber: checklist.jobNumber });
  } catch (err) {
    next(err);
  }
};

// POST /api/job-reports  (employee submit করবে)
export const createJobReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      customerName,
      startTime,
      finishTime,
      siteAddress,
      workCompleted,
      equipmentUsed,
      issuesRecommendations,
    } = req.body;

    const employee = req.user?.id;
    const company = req.user?.company;

    if (
      !customerName || !startTime || !finishTime || !siteAddress || !workCompleted ||
      typeof customerName !== "string" || typeof siteAddress !== "string" || typeof workCompleted !== "string"
    ) {
      throw new AppError(
        "Customer name, start time, finish time, site address and work completed are required",
        400
      );
    }

    // Job Number client থেকে নেওয়া হয় না — আজকের Daily Checklist থেকেই jobNumber বসে,
    // যাতে একই দিনের কাজের সাথে Job Report লিংকড থাকে
    const checklist = await findTodaysChecklist(employee as string);
    if (!checklist) {
      throw new AppError(
        "Please submit today's Daily Checklist first — the job number comes from there.",
        400
      );
    }

    const jobReport = await JobReport.create({
      jobNumber: checklist.jobNumber,
      customerName: customerName.trim(),
      startTime,
      finishTime,
      siteAddress: siteAddress.trim(),
      workCompleted: workCompleted.trim(),
      equipmentUsed: equipmentUsed?.trim() || "",
      issuesRecommendations: issuesRecommendations?.trim() || "",
      employee,
      company,
    });

    res.status(201).json(jobReport);
  } catch (err) {
    next(err);
  }
};

// GET /api/job-reports/my  (employee এর নিজের job report history)
export const getMyJobReports = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const jobReports = await JobReport.find({ employee: req.user?.id }).sort({ createdAt: -1 });
    res.json(jobReports);
  } catch (err) {
    next(err);
  }
};

// GET /api/job-reports  (HR — company এর সব job report)
export const getAllJobReports = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const company = req.user?.company;
    const jobReports = await JobReport.find({ company })
      .populate("employee", "name email department")
      .sort({ createdAt: -1 });
    res.json(jobReports);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/job-reports/:id  (HR only)
export const deleteJobReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const jobReport = await JobReport.findByIdAndDelete(req.params.id);
    if (!jobReport) throw new AppError("Job report not found", 404);
    res.json({ message: "Job report removed" });
  } catch (err) {
    next(err);
  }
};