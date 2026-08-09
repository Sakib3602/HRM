import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { Checklist } from "../models/Checklist/Checklist";
import { generateJobNumber } from "../utils/jobNumber";

// POST /api/checklists  (employee submit করবে)
export const createChecklist = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { siteAddress, items, comments } = req.body;
    const employee = req.user?.id;
    const company = req.user?.company;

    if (!siteAddress || typeof siteAddress !== "string" || !siteAddress.trim()) {
      throw new AppError("Site address is required", 400);
    }

    if (!items || typeof items !== "object") {
      throw new AppError("Checklist items are required", 400);
    }

    const jobNumber = await generateJobNumber();

    const checklist = await Checklist.create({
      jobNumber,
      employee,
      company,
      siteAddress: siteAddress.trim(),
      items: {
        ppeChecked: !!items.ppeChecked,
        vehicleChecked: !!items.vehicleChecked,
        toolsChecked: !!items.toolsChecked,
        workAreaSafe: !!items.workAreaSafe,
        firstAidAvailable: !!items.firstAidAvailable,
      },
      comments: comments?.trim() || "",
    });

    const populated = await checklist.populate("employee", "name email department");

    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
};

// GET /api/checklists/my  (employee এর নিজের submission history)
export const getMyChecklists = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const checklists = await Checklist.find({ employee: req.user?.id }).sort({ createdAt: -1 });
    res.json(checklists);
  } catch (err) {
    next(err);
  }
};

// GET /api/checklists  (HR — company এর সব checklist)
export const getAllChecklists = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const company = req.user?.company;
    const checklists = await Checklist.find({ company })
      .populate("employee", "name email department")
      .sort({ createdAt: -1 });
    res.json(checklists);
  } catch (err) {
    next(err);
  }
};