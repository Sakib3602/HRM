import { Schema, model, Document, Types } from "mongoose";

const KEEP_DAYS = 90;

export interface ILocationPoint extends Document {
  attendance: Types.ObjectId;
  at: Date;
  lat: number;
  lng: number;
  accuracy: number;
}

const locationPointSchema = new Schema<ILocationPoint>(
  {
    attendance: { type: Schema.Types.ObjectId, ref: "Attendance", required: true },
    at: { type: Date, required: true, index: { expireAfterSeconds: KEEP_DAYS * 24 * 60 * 60 } },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    accuracy: { type: Number, required: true },
  },
  { versionKey: false }
);

// The phone resends points when it is unsure they arrived, this keeps them single
locationPointSchema.index({ attendance: 1, at: 1 }, { unique: true });

export const LocationPoint = model<ILocationPoint>("LocationPoint", locationPointSchema);
