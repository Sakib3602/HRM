import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { OfficeActivity } from "../models/OfficeActivity/OfficeActivity";
import mongoose from "mongoose";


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

export const getMySummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = new mongoose.Types.ObjectId(req.user?.id); // ✅ explicit cast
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



// GET /api/office-activity/hr/employees?range=today|week|month
export const getEmployeeActivitySummary = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const company = req.user?.company;
    const range = (req.query.range as string) || "week";

    const now = new Date();
    const start = new Date();
    if (range === "today") start.setHours(0, 0, 0, 0);
    if (range === "week") start.setDate(now.getDate() - 7);
    if (range === "month") start.setDate(now.getDate() - 30);

    const summary = await OfficeActivity.aggregate([
      { $match: { company, date: { $gte: start } } },
      {
        $group: {
          _id: "$employee",
          total: { $sum: "$count" },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "employeeInfo",
        },
      },
      { $unwind: "$employeeInfo" },
      {
        $project: {
          _id: 0,
          employeeId: "$_id",
          name: "$employeeInfo.name",
          email: "$employeeInfo.email",
          department: "$employeeInfo.department",
          total: 1,
        },
      },
      { $sort: { total: -1 } },
    ]);

    const companyTotal = summary.reduce((sum, e) => sum + e.total, 0);

    res.json({ employees: summary, companyTotal, range });
  } catch (err) {
    next(err);
  }
};

// GET /api/office-activity/hr/employee/:employeeId?range=today|week|month
export const getSingleEmployeeActivity = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { employeeId } = req?.params;
    const range = (req.query.range as string) || "week";
    const employeeObjectId = new mongoose.Types.ObjectId(employeeId);

    const now = new Date();
    const start = new Date();
    if (range === "today") start.setHours(0, 0, 0, 0);
    if (range === "week") start.setDate(now.getDate() - 7);
    if (range === "month") start.setDate(now.getDate() - 30);

    const byType = await OfficeActivity.aggregate([
      { $match: { employee: employeeObjectId, date: { $gte: start } } },
      { $group: { _id: "$activityType", total: { $sum: "$count" } } },
      { $sort: { total: -1 } },
    ]);

    // দিনভিত্তিক ট্রেন্ডও দিচ্ছি — লাইন চার্টের জন্য
    const byDate = await OfficeActivity.aggregate([
      { $match: { employee: employeeObjectId, date: { $gte: start } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          total: { $sum: "$count" },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      byType: byType.map((t) => ({ activityType: t._id, total: t.total })),
      byDate: byDate.map((d) => ({ date: d._id, total: d.total })),
    });
  } catch (err) {
    next(err);
  }
};