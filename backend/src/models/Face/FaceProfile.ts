import { Schema, model, Document, Types } from "mongoose";

export type FaceStatus = "pending" | "approved" | "rejected";

export interface IFaceProfile extends Document {
  employee: Types.ObjectId;
  company: string;
  embeddings: number[][];
  status: FaceStatus;
  failedAttempts: number;
  consentAt: Date;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const faceProfileSchema = new Schema<IFaceProfile>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    company: { type: String, required: true, index: true },
    // select: false, so face data never ends up in an API response by accident
    embeddings: { type: [[Number]], required: true, select: false },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    failedAttempts: { type: Number, default: 0 },
    consentAt: { type: Date, required: true },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
  },
  { timestamps: true, versionKey: false }
);

export const FaceProfile = model<IFaceProfile>("FaceProfile", faceProfileSchema);
