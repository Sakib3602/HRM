import { Schema, model, Document, Types } from "mongoose";

export interface IPlace {
  lat: number;
  lng: number;
  accuracy: number;
}
export type AttendanceStatus = "verified" | "review" | "approved" | "rejected";

export interface IAttendance extends Document {
  employee: Types.ObjectId;
  company: string;
  open: boolean;
  clockInAt: Date;
  clockInPlace: IPlace;
  clockOutAt?: Date | null;
  clockOutPlace?: IPlace | null;
  autoClosed: boolean;
  status: AttendanceStatus;
  faceScore?: number | null;
  reviewReason?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
}

const placeSchema = new Schema<IPlace>(
  { lat: { type: Number, required: true }, lng: { type: Number, required: true }, accuracy: { type: Number, required: true } },
  { _id: false }
);

const attendanceSchema = new Schema<IAttendance>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true },
    company: { type: String, required: true },
    open: { type: Boolean, default: true },
    clockInAt: { type: Date, required: true },
    clockInPlace: { type: placeSchema, required: true },
    clockOutAt: { type: Date, default: null },
    clockOutPlace: { type: placeSchema, default: null },
    autoClosed: { type: Boolean, default: false },
    status: { type: String, enum: ["verified", "review", "approved", "rejected"], required: true },
    faceScore: { type: Number, default: null },
    reviewReason: { type: String, default: "" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: { type: Date },
  },
  { timestamps: true, versionKey: false }
);

// One open shift per employee, enforced by the database
attendanceSchema.index({ employee: 1 }, { unique: true, partialFilterExpression: { open: true } });
attendanceSchema.index({ company: 1, clockInAt: -1 });

export const Attendance = model<IAttendance>("Attendance", attendanceSchema);
