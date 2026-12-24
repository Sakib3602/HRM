// Runs the Human face models in a worker thread, so the API keeps answering while a face is checked
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { parentPort } from "worker_threads";
import sharp from "sharp";

export interface FaceReading {
  embedding: number[];
  width: number; // share of the picture width, 0..1
  yaw: number; // degrees, negative = the person turns to their own left
  pitch: number; // degrees, negative = looks up
  real: number;
  live: number;
}

// Human loads its models with fetch, and Node's fetch cannot read file:// addresses
const webFetch = globalThis.fetch;
globalThis.fetch = (async (input: any, init?: any) => {
  const url = String(input?.url ?? input);
  if (!url.startsWith("file://")) return webFetch(input, init);
  const type = url.endsWith(".json") ? "application/json" : "application/octet-stream";
  return new Response(new Uint8Array(fs.readFileSync(fileURLToPath(url))), { headers: { "content-type": type } });
}) as typeof fetch;

const humanDist = path.dirname(require.resolve("@vladmandic/human"));
const wasmDist = path.dirname(require.resolve("@tensorflow/tfjs-backend-wasm"));
const { default: Human } = require(path.join(humanDist, "human.node-wasm.js"));

const human = new Human({
  backend: "wasm",
  wasmPath: `${wasmDist}/`,
  modelBasePath: `file://${path.join(humanDist, "../models")}/`,
  debug: false,
  async: false,
  cacheSensitivity: 0,
  cacheModels: false,
  filter: { enabled: false },
  gesture: { enabled: false },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  segmentation: { enabled: false },
  face: {
    enabled: true,
    detector: { rotation: true, maxDetected: 2, minConfidence: 0.4, skipFrames: 0 },
    mesh: { enabled: true },
    iris: { enabled: false },
    emotion: { enabled: false },
    description: { enabled: true },
    antispoof: { enabled: true },
    liveness: { enabled: true },
  },
});
const ready = human.load();

class UnreadablePhoto extends Error {}

const degrees = (radians: number) => (radians * 180) / Math.PI;

const read = async (jpeg: Uint8Array): Promise<FaceReading[]> => {
  await ready;
  const { data, info } = await sharp(jpeg, { limitInputPixels: 20_000_000 })
    .rotate()
    .resize(640, 640, { fit: "inside" })
    .removeAlpha()
    .toColourspace("srgb")
    .raw()
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw new UnreadablePhoto("The photo could not be read");
    });
  const tensor = human.tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3], "int32");
  try {
    const result = await human.detect(tensor);
    if (result.error) throw new Error(result.error);
    return result.face
      .filter((f: any) => f.embedding && f.rotation)
      .map((f: any) => ({
        embedding: Array.from(f.embedding as number[]),
        width: f.size[0] / info.width,
        yaw: degrees(f.rotation.angle.yaw),
        pitch: degrees(f.rotation.angle.pitch),
        real: f.real ?? 0,
        live: f.live ?? 0,
      }))
      .sort((a: FaceReading, b: FaceReading) => b.width - a.width);
  } finally {
    human.tf.dispose(tensor);
  }
};

// One job at a time: Human keeps state between calls
let queue: Promise<void> = Promise.resolve();
parentPort!.on("message", ({ id, photos }: { id: number; photos: Uint8Array[] }) => {
  queue = queue.then(async () => {
    try {
      const readings: FaceReading[][] = [];
      for (const photo of photos) readings.push(await read(photo));
      parentPort!.postMessage({ id, readings });
    } catch (err) {
      parentPort!.postMessage({
        id,
        error: err instanceof Error ? err.message : "Face check failed",
        statusCode: err instanceof UnreadablePhoto ? 400 : 500,
      });
    }
  });
});
