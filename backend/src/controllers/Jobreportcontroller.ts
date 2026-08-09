import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { JobReport } from "../models/JobReport/JobReport";
import { generateJobNumber } from "../utils/jobNumber"; 


export const getNextJobNumber = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const jobNumber = await generateJobNumber();
    res.json({ jobNumber });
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

    // jobNumber সবসময় server side এ freshly generate হয় — client থেকে পাঠানো jobNumber কখনো ব্যবহার হবে না,
    // যাতে duplicate/mismatch না হয়
    const jobNumber = await generateJobNumber();

    const jobReport = await JobReport.create({
      jobNumber,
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