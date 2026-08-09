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

// GET /api/checklists/my?page=1&limit=10  (employee এর নিজের submission history)
export const getMyChecklists = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit as string) || 10, 1);
    const skip = (page - 1) * limit;

    const filter = { employee: req.user?.id };

    const [checklists, total] = await Promise.all([
      Checklist.find(filter)
        .sort({ createdAt: -1 }) // সর্বশেষ তৈরি হওয়া আগে
        .skip(skip)
        .limit(limit),
      Checklist.countDocuments(filter),
    ]);

    res.json({
      checklists,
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

// GET /api/checklists?page=1&limit=10  (HR — company এর সব checklist)
export const getAllChecklists = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit as string) || 10, 1);
    const skip = (page - 1) * limit;

    const filter = { company: req.user?.company };

    const [checklists, total] = await Promise.all([
      Checklist.find(filter)
        .populate("employee", "name email department")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Checklist.countDocuments(filter),
    ]);

    res.json({
      checklists,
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