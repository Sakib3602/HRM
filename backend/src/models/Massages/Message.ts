import { Schema, model, Document, Types } from "mongoose";


export interface IAttachment {
  url: string;
  publicId: string;
  fileType: string; 
  fileName: string;
}

export interface IMessage extends Document {
  chat: Types.ObjectId;
  sender: Types.ObjectId;
  text: string;
  attachments: IAttachment[]; 
  readBy: Types.ObjectId[];  
  createdAt?: Date;
  updatedAt?: Date;
}

const attachmentSchema = new Schema<IAttachment>(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    fileType: { type: String, required: true },
    fileName: { type: String, required: true },
  },
  { _id: false }
);

const messageSchema = new Schema<IMessage>(
  {
    chat: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
    sender: { type: Schema.Types.ObjectId, ref: "User", required: true },
    text: { type: String, default: "" },
    attachments: { type: [attachmentSchema], default: [] },
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true, versionKey: false }
);

export const Message = model<IMessage>("Message", messageSchema);