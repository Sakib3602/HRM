import { Schema, model, Document, Types } from "mongoose";

export type ActivityType = "Meetings" | "Calls" | "Emails Sent" | "Site Visits" | "Deliveries" | "Follow-ups";

export interface IOfficeActivity extends Document {
  employee: Types.ObjectId;
  company: string;
  date: Date;
  activityType: ActivityType;
  count: number;
  note?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const officeActivitySchema = new Schema<IOfficeActivity>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true },
    company: { type: String, required: true },
    date: { type: Date, required: true },
    activityType: {
      type: String,
      enum: ["Meetings", "Calls", "Emails Sent", "Site Visits", "Deliveries", "Follow-ups"],
      required: true,
    },
    count: { type: Number, required: true, min: 1 },
    note: { type: String, default: "" },
  },
  { timestamps: true, versionKey: false }
);

export const OfficeActivity = model<IOfficeActivity>("OfficeActivity", officeActivitySchema);