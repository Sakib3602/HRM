import { Request, Response, NextFunction } from "express";
import sharp from "sharp";
import { AppError } from "../middleware/errorHandler";
import { readFaces } from "../face/faceEngine";
import { findProblem } from "../face/faceRules";
import type { FaceStep } from "../models/Face/FaceChallenge";
import { FacePhoto } from "../models/Face/FacePhoto";
import { FaceProfile } from "../models/Face/FaceProfile";

const ENROLL_STEPS: FaceStep[] = ["left", "right"];

export const photosFrom = (req: Request) => ((req.files as Express.Multer.File[] | undefined) ?? []).map((f) => f.buffer);

// Smaller copy for HR to look at. sharp also drops the camera metadata
export const shrink = (photo: Buffer) => sharp(photo).rotate().resize(480, 480, { fit: "inside" }).jpeg({ quality: 75 }).toBuffer();

// GET /api/face/me
export const getMyFace = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const profile = await FaceProfile.findOne({ employee: req.user!.id }).select("status");
    res.json({ status: profile?.status ?? "none", steps: ENROLL_STEPS });
  } catch (err) {
    next(err);
  }
};

// POST /api/face  (employee registers their face)
export const enrollFace = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, company } = req.user!;
    if (req.body?.consent !== "true") throw new AppError("Please agree before you register your face", 400);

    const existing = await FaceProfile.findOne({ employee: id }).select("status");
    if (existing?.status === "approved") throw new AppError("Your face is already registered. Ask HR to reset it first", 409);

    const photos = photosFrom(req);
    const readings = await readFaces(photos);
    const problem = findProblem(readings, ENROLL_STEPS);
    if (problem) throw new AppError(problem, 422);

    const front = await shrink(photos[0]);
    await FacePhoto.deleteMany({ employee: id, attendance: null });
    await FacePhoto.create({ employee: id, company, data: front });
    await FaceProfile.findOneAndUpdate(
      { employee: id },
      {
        $set: {
          company,
          embeddings: readings.map((faces) => faces[0].embedding),
          status: "pending",
          failedAttempts: 0,
          consentAt: new Date(),
        },
        $unset: { reviewedBy: 1, reviewedAt: 1 },
      },
      { upsert: true }
    );
    res.status(201).json({ status: "pending" });
  } catch (err) {
    next(err);
  }
};

// GET /api/face  (HR: every registered face in the company)
export const getFaces = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const company = req.user!.company;
    const profiles = await FaceProfile.find({ company, status: { $ne: "rejected" } })
      .select("employee status updatedAt")
      .populate("employee", "name department")
      .sort({ updatedAt: -1 })
      .lean();
    const photos = await FacePhoto.find({ company, attendance: null }).select("employee").lean();
    const photoOf = new Map(photos.map((p) => [String(p.employee), p._id]));
    res.json(
      profiles.filter((p) => p.employee).map((p) => ({ ...p, photo: photoOf.get(String((p.employee as any)._id)) ?? null }))
    );
  } catch (err) {
    next(err);
  }
};

// PATCH /api/face/:employeeId  { decision: "approved" | "rejected" }  (rejecting an approved face resets it)
export const reviewFace = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { decision } = req.body ?? {};
    if (decision !== "approved" && decision !== "rejected") throw new AppError("Decision must be approved or rejected", 400);

    const profile = await FaceProfile.findOneAndUpdate(
      { employee: req.params.employeeId, company: req.user!.company, ...(decision === "approved" && { status: "pending" }) },
      {
        status: decision,
        reviewedBy: req.user!.id,
        reviewedAt: new Date(),
        failedAttempts: 0,
        ...(decision === "rejected" && { embeddings: [] }),
      },
      { returnDocument: "after" }
    ).select("employee status");
    if (!profile) throw new AppError("Face not found, or already handled", 404);
    if (decision === "rejected") await FacePhoto.deleteMany({ employee: profile.employee, attendance: null });
    res.json(profile);
  } catch (err) {
    next(err);
  }
};

// GET /api/face/photos/:id  (HR, own company only)
export const getFacePhoto = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const photo = await FacePhoto.findOne({ _id: req.params.id, company: req.user!.company });
    if (!photo) throw new AppError("Photo not found, or already deleted", 404);
    res.set("Cache-Control", "private, no-store").type("image/jpeg").send(photo.data);
  } catch (err) {
    next(err);
  }
};
