import { Schema, model, Document, Types } from "mongoose";

export interface IChecklistItems {
  ppeChecked: boolean;
  vehicleChecked: boolean;
  toolsChecked: boolean;
  workAreaSafe: boolean;
  firstAidAvailable: boolean;
}

export interface IChecklist extends Document {
  jobNumber: string;
  employee: Types.ObjectId;
  company: string;
  siteAddress: string;
  items: IChecklistItems;
  comments?: string;
  submittedAt: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

const checklistItemsSchema = new Schema<IChecklistItems>(
  {
    ppeChecked: { type: Boolean, default: false },
    vehicleChecked: { type: Boolean, default: false },
    toolsChecked: { type: Boolean, default: false },
    workAreaSafe: { type: Boolean, default: false },
    firstAidAvailable: { type: Boolean, default: false },
  },
  { _id: false }
);

const checklistSchema = new Schema<IChecklist>(
  {
    jobNumber: { type: String, required: true, unique: true },
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true },
    company: { type: String, required: true },
    siteAddress: { type: String, required: true },
    items: { type: checklistItemsSchema, required: true },
    comments: { type: String, default: "" },
    submittedAt: { type: Date, default: Date.now },
    
  },
  { timestamps: true, versionKey: false }
);

export const Checklist = model<IChecklist>("Checklist", checklistSchema);