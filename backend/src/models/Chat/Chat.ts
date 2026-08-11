import { Schema, model, Document, Types } from "mongoose";

export interface IChat extends Document {
  isGroup: boolean;               // true হলে group chat, false হলে 1-on-1 direct chat
  groupName?: string;             // শুধু group chat এর জন্য
  groupAdmin?: Types.ObjectId;    // group বানানো HR, শুধু group chat এর জন্য
  participants: Types.ObjectId[]; 
  company: string;
  lastMessage?: Types.ObjectId;  
  createdAt?: Date;
  updatedAt?: Date;
}

const chatSchema = new Schema<IChat>(
  {
    isGroup: { type: Boolean, default: false },
    groupName: { type: String, default: "" },
    groupAdmin: { type: Schema.Types.ObjectId, ref: "User" },
    participants: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
    company: { type: String, required: true },
    lastMessage: { type: Schema.Types.ObjectId, ref: "Message" },
  },
  { timestamps: true, versionKey: false }
);

export const Chat = model<IChat>("Chat", chatSchema);