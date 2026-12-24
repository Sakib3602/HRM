// প্রতিটা role এর জন্য একটা করে demo user বানায়। আপাতত password = email (শুধু development এর জন্য)
// রান করার কমান্ড: npm run seed
// বারবার চালানো নিরাপদ: user আগে থেকে থাকলে সেটা বদলায় না, skip করে

import dotenv from "dotenv";
dotenv.config();

import bcrypt from "bcryptjs";
import mongoose, { Types } from "mongoose";
import { connectDB } from "../config/db";
import { User, UserRole } from "../models/User/User";

const COMPANY = "Genesys";

const findOrCreate = async (
  role: UserRole,
  name: string,
  email: string,
  department: string,
  userCreatedBy?: Types.ObjectId
) => {
  const exists = await User.findOne({ email });
  if (exists) {
    console.log(`⏭️  ${role}: already exists, skipped (${email})`);
    return exists;
  }

  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(email, 12),
    role,
    department,
    company: COMPANY,
    employmentStatus: "permanent",
    mustChangePassword: true,
    onboarding: { percent: 100, completedAt: new Date(), stages: [], notes: [] },
    userCreatedBy,
  });
  console.log(`✅ ${role}: created — email & password: ${email}`);
  return user;
};

const run = async () => {
  // password অনুমান করা সহজ, তাই production এ চলবে না
  if (process.env.NODE_ENV === "production") {
    throw new Error("Seed is disabled in production");
  }

  await connectDB();

  const hr = await findOrCreate("hr", "Demo HR", "hr@hrm.test", "Human Resources");
  // HR শুধু নিজের বানানো user দের Manage Employees এ দেখে, তাই userCreatedBy = hr
  await findOrCreate("employee", "Demo Employee", "employee@hrm.test", "Operations", hr._id);

  await mongoose.disconnect();
  process.exit(0);
};

run().catch((err) => {
  console.error("❌ Seed failed:", err);
  process.exit(1);
});
