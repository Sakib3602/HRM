import {Checklist} from "../models/Checklist/Checklist";


export const generateJobNumber = async (): Promise<string> => {
  let jobNumber = "";
  let isUnique = false;

  while (!isUnique) {
    const random = Math.floor(1000 + Math.random() * 9000); 
    jobNumber = `JB-${random}`;

    const exists = await Checklist.findOne({ jobNumber });
    if (!exists) isUnique = true;
  }

  return jobNumber;
};