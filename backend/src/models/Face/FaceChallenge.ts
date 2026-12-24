import { Schema, model, Document, Types } from "mongoose";

export const FACE_STEPS = ["left", "right", "up"] as const;
export type FaceStep = (typeof FACE_STEPS)[number];

export interface IFaceChallenge extends Document {
  employee: Types.ObjectId;
  steps: FaceStep[];
  expiresAt: Date;
}

const faceChallengeSchema = new Schema<IFaceChallenge>(
  {
    employee: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    steps: { type: [String], enum: FACE_STEPS, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { versionKey: false }
);

export const FaceChallenge = model<IFaceChallenge>("FaceChallenge", faceChallengeSchema);
