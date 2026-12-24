import { Schema, model, Document, Types } from "mongoose";

export const PHOTO_DAYS = 30;

export interface IFacePhoto extends Document {
  employee: Types.ObjectId;
  company: string;
  attendance?: Types.ObjectId | null; // null = the registration photo
  data: Buffer;
  expiresAt?: Date | null;
}

const facePhotoSchema = new Schema<IFacePhoto>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    company: { type: String, required: true },
    attendance: { type: Schema.Types.ObjectId, ref: "Attendance", default: null, index: true },
    data: { type: Buffer, required: true },
    // MongoDB removes the photo at this time. The registration photo has none: HR compares against it
    expiresAt: { type: Date, default: null, index: { expireAfterSeconds: 0 } },
  },
  { versionKey: false }
);

export const FacePhoto = model<IFacePhoto>("FacePhoto", facePhotoSchema);
