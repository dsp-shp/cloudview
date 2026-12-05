import { useRef, useState } from "https://esm.sh/preact@10.26.4/hooks";
import * as api from "../api.js";

export function useVideo({ setError }) {
  const [videoUrl, setVideoUrl] = useState("");
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const controllerRef = useRef(null);

  function abort() {
    controllerRef.current?.abort();
    controllerRef.current = null;
  }

  function reset() {
    abort();
    setVideoUrl("");
    setVideoLoading(false);
    setVideoProgress(0);
  }

  function close() {
    abort();
    setVideoUrl("");
    setVideoLoading(false);
  }

  async function loadVideo(entry) {
    const controller = new AbortController();
    controllerRef.current = controller;
    setError("");
    setVideoLoading(true);
    setVideoProgress(0);
    try {
      const startResponse = await api.startVideo(entry.path, controller.signal);
      if (!startResponse.ok) {
        const data = await startResponse.json();
        throw new Error(data.detail || "Could not load video");
      }
      const { job_id: jobId, video_url: readyVideoUrl } = await startResponse.json();
      if (readyVideoUrl) {
        setVideoProgress(100);
        setVideoUrl(readyVideoUrl);
        return;
      }

      while (!controller.signal.aborted) {
        const statusResponse = await api.videoJob(jobId, controller.signal);
        const status = await statusResponse.json();
        if (!statusResponse.ok) throw new Error(status.detail || "Could not get video status");
        setVideoProgress(status.progress);
        if (status.status === "failed") throw new Error(status.error || "Could not prepare video");
        if (status.status === "ready") {
          setVideoUrl(status.video_url);
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      if (controllerRef.current === controller) controllerRef.current = null;
      setVideoLoading(false);
    }
  }

  return { videoUrl, videoLoading, videoProgress, abort, reset, close, loadVideo };
}
