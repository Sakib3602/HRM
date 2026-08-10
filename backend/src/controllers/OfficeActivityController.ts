import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { OfficeActivity } from "../models/OfficeActivity/OfficeActivity";


export const createActivity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { date, activityType, count, note } = req.body;
    const employee = req.user?.id;
    const company = req.user?.company;

    if (!date || !activityType || !count) {
      throw new AppError("Date, activity type and count are required", 400);
    }
    if (Number(count) <= 0) {
      throw new AppError("Count must be greater than 0", 400);
    }

    const activity = await OfficeActivity.create({
      employee,
      company,
      date,
      activityType,
      count: Number(count),
      note: note?.trim() || "",
    });

    res.status(201).json(activity);
  } catch (err) {
    next(err);
  }
};

// GET /api/office-activity/my?page=1&limit=10&range=week|month|all&activityType=Meetings
export const getMyActivities = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = Math.max(parseInt(req.query.page as string) || 1, 1);
    const limit = Math.max(parseInt(req.query.limit as string) || 10, 1);
    const skip = (page - 1) * limit;
    const range = (req.query.range as string) || "all";
    const activityType = req.query.activityType as string | undefined;

    const filter: any = { employee: req.user?.id };

    // ডেট রেঞ্জ ফিল্টার — DB লেভেলে
    if (range !== "all") {
      const now = new Date();
      const start = new Date();
      if (range === "week") start.setDate(now.getDate() - 7);
      if (range === "month") start.setMonth(now.getMonth() - 1);
      filter.date = { $gte: start };
    }

    // Activity type ফিল্টার — DB লেভেলে
    if (activityType && activityType !== "all") {
      filter.activityType = activityType;
    }

    const [activities, total] = await Promise.all([
      OfficeActivity.find(filter)
        .sort({ date: -1, createdAt: -1 }) // নতুন এন্ট্রি আগে
        .skip(skip)
        .limit(limit),
      OfficeActivity.countDocuments(filter),
    ]);

    res.json({
      activities,
      pagination: { total, page, limit, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/office-activity/my/summary
export const getMySummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = req.user?.id;
    const now = new Date();

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);

    const [todayTotal, weekTotal, byType] = await Promise.all([
      OfficeActivity.aggregate([
        { $match: { employee, date: { $gte: startOfToday } } },
        { $group: { _id: null, total: { $sum: "$count" } } },
      ]),
      OfficeActivity.aggregate([
        { $match: { employee, date: { $gte: startOfWeek } } },
        { $group: { _id: null, total: { $sum: "$count" } } },
      ]),
      OfficeActivity.aggregate([
        { $match: { employee } },
        { $group: { _id: "$activityType", total: { $sum: "$count" } } },
        { $sort: { total: -1 } },
      ]),
    ]);

    res.json({
      todayTotal: todayTotal[0]?.total || 0,
      weekTotal: weekTotal[0]?.total || 0,
      byType: byType.map((t) => ({ activityType: t._id, total: t.total })),
      topActivity: byType[0]?._id || null,
    });
  } catch (err) {
    next(err);
  }
};

// DELETE /api/office-activity/:id
export const deleteActivity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const activity = await OfficeActivity.findOne({ _id: req.params.id, employee: req.user?.id });
    if (!activity) throw new AppError("Activity not found", 404);

    await activity.deleteOne();
    res.json({ message: "Activity removed" });
  } catch (err) {
    next(err);
  }
};