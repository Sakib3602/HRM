import { randomInt } from "crypto";
import { Request, Response, NextFunction } from "express";
import { AppError } from "../middleware/errorHandler";
import { readFaces } from "../face/faceEngine";
import { findProblem, matchScore, matchThreshold } from "../face/faceRules";
import { Attendance, IAttendance, IPlace } from "../models/Attendance/Attendance";
import { LocationPoint } from "../models/Attendance/LocationPoint";
import { FACE_STEPS, FaceChallenge } from "../models/Face/FaceChallenge";
import { FacePhoto, PHOTO_DAYS } from "../models/Face/FacePhoto";
import { FaceProfile } from "../models/Face/FaceProfile";
import { summarizeRoute } from "../utils/routeSummary";
import { photosFrom, shrink } from "./FaceController";

const CHALLENGE_SECONDS = 120;
const MAX_TRIES = 3;
const PHOTOS = 3;
const FORGOTTEN_HOURS = 16;
const MAX_POINTS = 200;

const parsePlace = (raw: any): IPlace | null => {
  const [lat, lng, accuracy] = [raw?.lat, raw?.lng, raw?.accuracy].map((v) => (v === "" || v == null ? NaN : Number(v)));
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && accuracy >= 0)) return null;
  return { lat, lng, accuracy };
};

const needPlace = (raw: any) => {
  const place = parsePlace(raw);
  if (!place) throw new AppError("Location is needed. Turn it on and try again", 400);
  return place;
};

/** The open shift. One that was never clocked out is closed at its last known point */
const findOpenShift = async (employee: string) => {
  const shift = await Attendance.findOne({ employee, open: true });
  if (!shift || Date.now() - shift.clockInAt.getTime() < FORGOTTEN_HOURS * 3_600_000) return shift;
  const last = await LocationPoint.findOne({ attendance: shift._id }).sort({ at: -1 });
  await Attendance.updateOne(
    { _id: shift._id, open: true },
    { open: false, autoClosed: true, clockOutAt: last?.at ?? shift.clockInAt }
  );
  return null;
};

// GET /api/attendance/current
export const getCurrentShift = async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ shift: await findOpenShift(req.user!.id) });
  } catch (err) {
    next(err);
  }
};

// POST /api/attendance/challenge  (random head movements, valid once and for 2 minutes)
export const createChallenge = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const employee = req.user!.id;
    const profile = await FaceProfile.findOne({ employee }).select("status");
    if (profile?.status !== "approved") throw new AppError("HR has to approve your face first", 403);
    if (await findOpenShift(employee)) throw new AppError("You are already clocked in", 409);

    const left = [...FACE_STEPS];
    const steps = [0, 1].map(() => left.splice(randomInt(left.length), 1)[0]);
    await FaceChallenge.deleteMany({ employee }); // only the newest one counts
    const challenge = await FaceChallenge.create({
      employee,
      steps,
      expiresAt: new Date(Date.now() + CHALLENGE_SECONDS * 1000),
    });
    res.json({ id: challenge._id, steps });
  } catch (err) {
    next(err);
  }
};

// POST /api/attendance/clock-in  (multipart: photos[3], challengeId, lat, lng, accuracy)
export const clockIn = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: employee, company } = req.user!;
    const place = needPlace(req.body);
    const photos = photosFrom(req);
    if (photos.length !== PHOTOS) throw new AppError("Three photos are needed", 400);

    const profile = await FaceProfile.findOne({ employee, status: "approved" }).select("+embeddings failedAttempts");
    if (!profile) throw new AppError("HR has to approve your face first", 403);
    if (await findOpenShift(employee)) throw new AppError("You are already clocked in", 409);

    // Deleting it here is what makes a challenge work only once
    const challenge = await FaceChallenge.findOneAndDelete({
      _id: String(req.body.challengeId),
      employee,
      expiresAt: { $gt: new Date() },
    });
    if (!challenge) throw new AppError("That took too long. Please start again", 410);

    // The photos decide, never a result sent by the browser or the app
    const readings = await readFaces(photos);
    let problem = findProblem(readings, challenge.steps);
    const score = readings[0]?.[0] ? matchScore(readings[0][0].embedding, profile.embeddings) : null;
    if (!problem && (score ?? 0) < matchThreshold()) problem = "The face did not match the registered one";

    if (problem) {
      const updated = await FaceProfile.findOneAndUpdate({ employee }, { $inc: { failedAttempts: 1 } }, { returnDocument: "after" });
      const tries = updated?.failedAttempts ?? MAX_TRIES;
      if (tries < MAX_TRIES) {
        res.status(422).json({ message: problem, triesLeft: MAX_TRIES - tries });
        return;
      }
    }

    const shift = await Attendance.create({
      employee,
      company,
      clockInAt: new Date(),
      clockInPlace: place,
      status: problem ? "review" : "verified",
      faceScore: score,
      reviewReason: problem ?? "",
    });
    const expiresAt = new Date(Date.now() + PHOTO_DAYS * 86_400_000);
    const keep = await Promise.all((problem ? photos : photos.slice(0, 1)).map(shrink));
    await Promise.all([
      FacePhoto.insertMany(keep.map((data: Buffer) => ({ employee, company, attendance: shift._id, data, expiresAt }))),
      LocationPoint.create({ attendance: shift._id, at: shift.clockInAt, ...place }),
      FaceProfile.updateOne({ employee }, { failedAttempts: 0 }),
    ]);
    res.status(201).json({ shift });
  } catch (err: any) {
    next(err?.code === 11000 ? new AppError("You are already clocked in", 409) : err);
  }
};

// POST /api/attendance/clock-out  { lat, lng, accuracy }  (works without a location too)
export const clockOut = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const place = parsePlace(req.body);
    const now = new Date();
    const shift = await Attendance.findOneAndUpdate(
      { employee: req.user!.id, open: true },
      { open: false, clockOutAt: now, clockOutPlace: place },
      { returnDocument: "after" }
    );
    if (!shift) throw new AppError("You are not clocked in", 409);
    if (place) await LocationPoint.create({ attendance: shift._id, at: now, ...place });
    res.json({ shift });
  } catch (err) {
    next(err);
  }
};

// POST /api/attendance/:id/points  { points: [{ at, lat, lng, accuracy }] }  (also after clock out, for points saved offline)
export const addPoints = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const raw = req.body?.points;
    if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_POINTS) {
      throw new AppError(`Send 1 to ${MAX_POINTS} points`, 400);
    }
    const shift = await Attendance.findOne({ _id: req.params.id, employee: req.user!.id });
    if (!shift) throw new AppError("Shift not found", 404);

    // Location is only kept for working time
    const from = shift.clockInAt.getTime();
    const to = (shift.clockOutAt ?? new Date()).getTime() + 60_000;
    const points = raw.flatMap((p) => {
      const place = parsePlace(p);
      const at = new Date(p?.at);
      return place && at.getTime() >= from && at.getTime() <= to ? [{ attendance: shift._id, at, ...place }] : [];
    });
    if (points.length) {
      await LocationPoint.bulkWrite(
        points.map((p) => ({
          updateOne: { filter: { attendance: p.attendance, at: p.at }, update: { $setOnInsert: p }, upsert: true },
        })),
        { ordered: false }
      );
    }
    res.json({ saved: points.length });
  } catch (err) {
    next(err);
  }
};

// GET /api/attendance/my
export const getMyShifts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shifts = await Attendance.find({ employee: req.user!.id })
      .select("open clockInAt clockOutAt autoClosed status")
      .sort({ clockInAt: -1 })
      .limit(30);
    res.json(shifts);
  } catch (err) {
    next(err);
  }
};

// GET /api/attendance?from=&to=  or  ?status=review  (HR)
export const getShifts = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter: Record<string, unknown> = { company: req.user!.company };
    if (req.query.status === "review") {
      filter.status = "review";
    } else {
      const from = new Date(String(req.query.from));
      const to = new Date(String(req.query.to));
      if (isNaN(from.getTime()) || isNaN(to.getTime())) throw new AppError("Choose a date", 400);
      // Someone still at work since yesterday belongs in today's list as well
      filter.clockInAt = { $lt: to };
      filter.$or = [{ clockInAt: { $gte: from } }, { clockOutAt: { $gte: from } }];
      if (to.getTime() > Date.now()) (filter.$or as unknown[]).push({ open: true });
    }
    const shifts = await Attendance.find(filter).populate("employee", "name department").sort({ clockInAt: -1 }).limit(500);
    res.json(shifts);
  } catch (err) {
    next(err);
  }
};

// GET /api/attendance/:id  (HR: photos and route of one shift)
export const getShift = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shift = await Attendance.findOne({ _id: req.params.id, company: req.user!.company }).populate<{
      employee: { _id: string; name: string; department: string } | null;
    }>("employee", "name department");
    if (!shift) throw new AppError("Shift not found", 404);

    const [points, photos, registered] = await Promise.all([
      LocationPoint.find({ attendance: shift._id }).select("-_id at lat lng accuracy").sort({ at: 1 }).lean(),
      FacePhoto.find({ attendance: shift._id }).select("_id").sort({ _id: 1 }).lean(),
      FacePhoto.findOne({ employee: shift.employee?._id, attendance: null }).select("_id").lean(),
    ]);
    res.json({
      shift,
      photos: photos.map((p) => p._id),
      registeredPhoto: registered?._id ?? null,
      route: summarizeRoute(points, shift.clockInAt, shift.clockOutAt ?? new Date()),
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/attendance/:id/review  { decision: "approved" | "rejected" }  (HR)
export const reviewShift = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { decision } = req.body ?? {};
    if (decision !== "approved" && decision !== "rejected") throw new AppError("Decision must be approved or rejected", 400);
    const shift: IAttendance | null = await Attendance.findOneAndUpdate(
      { _id: req.params.id, company: req.user!.company, status: "review" },
      { status: decision, reviewedBy: req.user!.id, reviewedAt: new Date() },
      { returnDocument: "after" }
    );
    if (!shift) throw new AppError("Shift not found, or already reviewed", 404);
    res.json({ shift });
  } catch (err) {
    next(err);
  }
};
