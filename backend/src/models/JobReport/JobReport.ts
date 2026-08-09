import { Schema, model, Document, Types } from "mongoose";

export type JobReportStatus = "submitted" | "reviewed";

export interface IJobReport extends Document {
  jobNumber: string;
  customerName: string;
  startTime: string;
  finishTime: string;
  siteAddress: string;
  workCompleted: string;
  equipmentUsed?: string;
  issuesRecommendations?: string;
  status: JobReportStatus; 
  employee: Types.ObjectId;
  company: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const jobReportSchema = new Schema<IJobReport>(
  {
    jobNumber: { type: String, required: true, index: true }, // একই দিনের একাধিক Job Report এ একই jobNumber থাকতে পারে (Checklist থেকে আসে)
    customerName: { type: String, required: true, trim: true },
    startTime: { type: String, required: true },
    finishTime: { type: String, required: true },
    siteAddress: { type: String, required: true, trim: true },
    workCompleted: { type: String, required: true, trim: true },
    equipmentUsed: { type: String, default: "" },
    issuesRecommendations: { type: String, default: "" },
    status: { type: String, enum: ["submitted", "reviewed"], default: "submitted" },
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true },
    company: { type: String, required: true },
  },
  { timestamps: true, versionKey: false }
);

export const JobReport = model<IJobReport>("JobReport", jobReportSchema);