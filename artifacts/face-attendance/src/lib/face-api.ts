import * as faceapi from '@vladmandic/face-api';

const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';

let modelsLoaded = false;

export async function loadFaceApiModels() {
  if (modelsLoaded) return;

  try {
    // Force CPU backend — WebGL and WASM are unavailable in proxied/sandboxed environments
    const tf = (faceapi as unknown as { tf: { setBackend: (b: string) => Promise<void>; ready: () => Promise<void> } }).tf;
    if (tf) {
      await tf.setBackend('cpu');
      await tf.ready();
    }

    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]);
    modelsLoaded = true;
  } catch (error) {
    console.error("Error loading face-api models:", error);
    throw error;
  }
}

export async function getFaceDescriptor(videoEl: HTMLVideoElement) {
  if (!modelsLoaded) await loadFaceApiModels();

  const detection = await faceapi.detectSingleFace(videoEl)
    .withFaceLandmarks()
    .withFaceDescriptor();

  return detection;
}
