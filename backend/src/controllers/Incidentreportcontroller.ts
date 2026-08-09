import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { IncidentReport } from "../models/IncidentReport/IncidentReport";
import { User } from "../models/User/User";

const ALLOWED_SEVERITY = ["Low", "Medium", "High", "Critical"];

// POST /api/incident-reports  (employee submit করবে)
export const createIncidentReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { severity, location, whatHappened, immediateActionTaken } = req.body;

    const reporter = req.user?.id;
    const company = req.user?.company;

    if (!location || !whatHappened || typeof location !== "string" || typeof whatHappened !== "string") {
      throw new AppError("Location and what happened are required", 400);
    }

    // JWT payload এ শুধু id/role/company থাকে, নাম থাকে না — তাই reporter এর নাম DB থেকে নিয়ে cache করা হচ্ছে
    const reporterUser = await User.findById(reporter).select("name");
    if (!reporterUser) throw new AppError("Reporter not found", 404);

    const finalSeverity = ALLOWED_SEVERITY.includes(severity) ? severity : "Low";

    const incidentReport = await IncidentReport.create({
      reporter,
      reporterName: reporterUser.name,
      severity: finalSeverity,
      location: location.trim(),
      whatHappened: whatHappened.trim(),
      immediateActionTaken: immediateActionTaken?.trim() || "",
      company,
    });

    res.status(201).json(incidentReport);
  } catch (err) {
    next(err);
  }
};

// GET /api/incident-reports/my  (employee এর নিজের incident report history)
export const getMyIncidentReports = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentReports = await IncidentReport.find({ reporter: req.user?.id }).sort({ createdAt: -1 });
    res.json(incidentReports);
  } catch (err) {
    next(err);
  }
};

// GET /api/incident-reports  (HR — company এর সব incident report)
export const getAllIncidentReports = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const company = req.user?.company;
    const incidentReports = await IncidentReport.find({ company }).sort({ createdAt: -1 });
    res.json(incidentReports);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/incident-reports/:id  (HR only)
export const deleteIncidentReport = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const incidentReport = await IncidentReport.findByIdAndDelete(req.params.id);
    if (!incidentReport) throw new AppError("Incident report not found", 404);
    res.json({ message: "Incident report removed" });
  } catch (err) {
    next(err);
  }
};