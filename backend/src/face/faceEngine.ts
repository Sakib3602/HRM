import path from "path";
import { Worker } from "worker_threads";
import { AppError } from "../middleware/errorHandler";
import type { FaceReading } from "./faceWorker";

type Job = { resolve: (r: FaceReading[][]) => void; reject: (e: Error) => void };

let worker: Worker | null = null;
let nextId = 0;
const jobs = new Map<number, Job>();

const failAll = (error: Error) => {
  worker = null; // the next photo starts a new worker
  jobs.forEach((job) => job.reject(error));
  jobs.clear();
};

const getWorker = () => {
  if (worker) return worker;
  const dev = __filename.endsWith(".ts");
  const started = new Worker(path.join(__dirname, dev ? "faceWorker.ts" : "faceWorker.js"), {
    execArgv: dev ? ["-r", "ts-node/register/transpile-only"] : [],
  });
  started.on("message", ({ id, readings, error, statusCode }) => {
    const job = jobs.get(id);
    jobs.delete(id);
    if (error) job?.reject(new AppError(error, statusCode));
    else job?.resolve(readings);
  });
  started.on("error", failAll);
  started.on("exit", (code) => worker === started && failAll(new Error(`Face worker stopped (${code})`)));
  started.unref();
  worker = started;
  return started;
};

/** Faces found in each photo, the largest face first */
export const readFaces = (photos: Buffer[]): Promise<FaceReading[][]> =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    jobs.set(id, { resolve, reject });
    getWorker().postMessage({ id, photos });
  });
