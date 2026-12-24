import type { FaceStep } from "../models/Face/FaceChallenge";
import type { FaceReading } from "./faceWorker";

/*
 * Measured on the public LFW photos (120 people, 3 registration photos each, 42,840 wrong-person tries):
 * 0.64 lets in 1% of wrong people, 0.69 lets in 0.1% and refuses the right person 14% of the time on one try.
 * Those are press photos. Measure again with your own staff before changing this.
 */
export const matchThreshold = () => Number(process.env.FACE_MATCH_THRESHOLD) || 0.68;

// The turned photos must show the same person as the front photo, on average. Same LFW measurement:
// 0.575 lets in 0.8% of wrong people and refuses 12% of right ones, there with photos from different days
const SAME_SESSION = 0.575;
const TURN = 14;
const LOOK_UP = 9;

export const cosine = (a: number[], b: number[]) => {
  let dot = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
};

/** Similarity between a face and the average of the registered ones */
export const matchScore = (face: number[], registered: number[][]) => {
  if (!registered.length || registered.some((r) => r.length !== face.length)) return 0;
  return cosine(face, face.map((_, i) => registered.reduce((sum, r) => sum + r[i], 0) / registered.length));
};

const moved = (step: FaceStep, front: FaceReading, face: FaceReading) => {
  if (step === "left") return face.yaw - front.yaw <= -TURN;
  if (step === "right") return face.yaw - front.yaw >= TURN;
  return face.pitch - front.pitch <= -LOOK_UP;
};

/** Checks one front photo plus one photo per step. Returns the problem, or null when all is well */
export const findProblem = (photos: FaceReading[][], steps: FaceStep[]): string | null => {
  if (photos.length !== steps.length + 1) return "Some photos are missing";
  if (photos.some((faces) => faces.length === 0)) return "No clear face in the photo. Find better light and try again";
  // Somebody far behind is fine, a second face of similar size is not
  if (photos.some((faces) => faces[1] && faces[1].width > faces[0].width * 0.6)) return "Only one person can be in the photo";

  const [front, ...turned] = photos.map((faces) => faces[0]);
  if (front.width < 0.15) return "Move closer to the camera";
  if (Math.abs(front.yaw) > 14 || Math.abs(front.pitch) > 20) return "Look straight at the camera for the first photo";
  if (front.real < 0.3 || front.live < 0.5) return "This does not look like a live face. Take off masks and avoid strong light behind you";
  if (turned.some((face, i) => !moved(steps[i], front, face))) return "The head movement was not clear. Try again and turn a little more";
  const alike = turned.reduce((sum, face) => sum + cosine(front.embedding, face.embedding), 0) / turned.length;
  if (alike < SAME_SESSION) return "The photos do not show the same face";
  return null;
};
