import { Schema, model, Document, Types } from "mongoose";

export type IncidentSeverity = "Low" | "Medium" | "High" | "Critical";
export type IncidentStatus = "open" | "resolved";

export interface IIncidentReport extends Document {
  reporter: Types.ObjectId;
  reporterName: string; 
  severity: IncidentSeverity;
  location: string;
  whatHappened: string;
  immediateActionTaken?: string;
  status: IncidentStatus; 
  company: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const incidentReportSchema = new Schema<IIncidentReport>(
  {
    reporter: { type: Schema.Types.ObjectId, ref: "User", required: true },
    reporterName: { type: String, required: true },
    severity: { type: String, enum: ["Low", "Medium", "High", "Critical"], default: "Low" },
    location: { type: String, required: true, trim: true },
    whatHappened: { type: String, required: true, trim: true },
    immediateActionTaken: { type: String, default: "" },
    status: { type: String, enum: ["open", "resolved"], default: "open" },
    company: { type: String, required: true },
  },
  { timestamps: true, versionKey: false }
);

export const IncidentReport = model<IIncidentReport>("IncidentReport", incidentReportSchema);