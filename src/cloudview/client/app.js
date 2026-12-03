import { h, render } from "https://esm.sh/preact@10.26.4";
import { useEffect, useRef, useState } from "https://esm.sh/preact@10.26.4/hooks";
import { parentPath, readRoute, retryPreview, routeUrl } from "./utils.js";
import * as api from "./api.js";

function App() {
  const [route, setRoute] = useState(readRoute());
  const [entries, setEntries] = useState([]);
  const [listStale, setListStale] = useState(false);
  const [location, setLocation] = useState("/");
  const [error, setError] = useState("");
  const [openedImage, setOpenedImage] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [disconnected, setDisconnected] = useState(false);
  const [password, setPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [unlockSuccess, setUnlockSuccess] = useState("");
  const [shake, setShake] = useState(false);
  const videoController = useRef(null);
  const selectedEntryRef = useRef(null);
  const directoryPathRef = useRef(null);
  const path = route.path;
  const fullscreenStatus = openedImage?.preview_path
    ? openedImage.preview_status : openedImage?.status;

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/service-worker.js", { scope: "/" }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    let lastSuccess = Date.now();
    let checking = false;
    const timer = window.setInterval(async () => {
      if (Date.now() - lastSuccess >= 15000) {
        setDisconnected(true);
        window.clearInterval(timer);
        return;
      }
      if (checking) return;
      checking = true;
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4000);
      try {
        const response = await api.health(controller.signal);
        if (response.ok) lastSuccess = Date.now();
      } catch (_) {
        // The next interval checks whether the 15 second outage limit was reached.
      } finally {
        window.clearTimeout(timeout);
        checking = false;
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const triggerError = () => {
    setUnlockError(true);
    setShake(true);
    // Убираем класс тряски через 350мс, чтобы можно было потрясти еще раз
    setTimeout(() => setShake(false), 350);
  };

  useEffect(() => {
    let cancelled = false;
    api.session()
      .then(response => response.json())
      .then(session => {
        if (!cancelled && session.unlocked) setUnlocked(true);
      })
      .catch(() => { });
    return () => { cancelled = true; };
  }, []);

  function navigate(nextPath, replace = false) {
    videoController.current?.abort();
    videoController.current = null;
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(nextPath));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(nextPath));
    setRoute({ path: nextPath });
    setOpenedImage(null);
    setVideoUrl("");
    setVideoLoading(false);
    setVideoProgress(0);
  }

  function openEntry(entry, replace = false) {
    videoController.current?.abort();
    videoController.current = null;
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(entry.path));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(entry.path));
    selectedEntryRef.current = entry;
    setRoute({ path: entry.path });
    setOpenedImage(entry);
    setVideoUrl("");
    setVideoLoading(false);
    setVideoProgress(0);
  }

  function closePreview() {
    videoController.current?.abort();
    videoController.current = null;
    if (window.history.state?.serviceRoute) window.history.back();
    else navigate(parentPath(path));
    setVideoUrl("");
    setVideoLoading(false);
  }

  useEffect(() => {
    const onPopState = () => {
      videoController.current?.abort();
      videoController.current = null;
      setRoute(readRoute());
      setOpenedImage(null);
      setVideoUrl("");
      setVideoProgress(0);
      setVideoLoading(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.metaKey && event.shiftKey && event.key.toLowerCase() === "o") {
        event.preventDefault();
        if (unlocked) openInFinder();
        return;
      }
      if (openedImage) {
        if (event.key === "Escape") {
          event.preventDefault();
          closePreview();
          return;
        }
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          const media = entries.filter(entry => entry.is_image || entry.is_video);
          const index = media.findIndex(entry => entry.path === openedImage.path);
          if (index < 0 || media.length < 2) return;
          event.preventDefault();
          const offset = event.key === "ArrowRight" ? 1 : -1;
          const next = media[(index + offset + media.length) % media.length];
          openEntry(next, true);
        }
      } else if (event.key === "Escape" && path) {
        event.preventDefault();
        navigate(parentPath(path));
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [openedImage, entries, path, unlocked]);

  async function loadVideo(entry) {
    const controller = new AbortController();
    videoController.current = controller;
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
      if (videoController.current === controller) videoController.current = null;
      setVideoLoading(false);
    }
  }

  useEffect(() => {
    if (!unlocked) return;
    const selected = selectedEntryRef.current;
    if (selected?.path === path) {
      selectedEntryRef.current = null;
      setOpenedImage(selected);
      return;
    }
    if (directoryPathRef.current === path) {
      setOpenedImage(null);
      return;
    }
    let cancelled = false;
    setError("");
    setOpenedImage(null);
    setEntries([]);
    setListStale(false);
    api.listDirectory(path)
      .then(async response => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.detail || "Could not read directory");
        return { type: "directory", data };
      })
      .catch(async error => {
        if (!path) throw error;
        const parent = parentPath(path);
        const response = await api.listDirectory(parent);
        const data = await response.json();
        if (!response.ok) throw error;
        if (data.inaccessible) return { type: "directory", data };
        const selected = data.entries.find(entry => entry.path === path && !entry.is_dir);
        if (!selected) throw error;
        return { type: "file", data, selected };
      })
      .then(result => {
        if (cancelled) return;
        directoryPathRef.current = result.type === "file" ? parentPath(path) : path;
        setLocation(result.data.display_path);
        setEntries(result.data.entries);
        setListStale(Boolean(result.data.stale));
        if (result.type === "file") setOpenedImage(result.selected);
      })
      .catch(err => {
        if (cancelled) return;
        setError(err.message);
        setEntries([]);
        setListStale(false);
      });
    return () => { cancelled = true; };
  }, [path, unlocked]);

  useEffect(() => {
    if (!unlocked) return;
    const pending = status => ["queued", "downloading", "decrypting"].includes(status);
    const hasPendingDownloads = entries.some(entry =>
      pending(entry.status) || pending(entry.preview_status));
    const hasDeferredPreviews = entries.some(entry => !entry.is_dir &&
      (entry.is_image || entry.is_video) &&
      (entry.preview_status === "deferred" || (entry.is_video && !entry.preview_path)));
    if (!hasPendingDownloads && !listStale && !hasDeferredPreviews) return;

    // The route contains a file path while its fullscreen preview is open;
    // statuses are grouped by the containing directory path.
    const listPath = openedImage ? parentPath(path) : path;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        if (listStale || hasDeferredPreviews) {
          const response = await api.listDirectory(listPath, { cached: true });
          if (!response.ok) return;
          const data = await response.json();
          if (cancelled) return;
          setEntries(data.entries);
          setLocation(data.display_path);
          setListStale(Boolean(data.stale));
          setOpenedImage(current => current
            ? data.entries.find(item => item.path === current.path) || current
            : current);
          return;
        }
        const response = await api.downloadStatus(listPath);
        if (!response.ok) return;
        const data = await response.json();
        if (cancelled) return;
        const applyStatus = entry => {
          const updated = { ...entry };
          const fileStatus = data.downloads[entry.path];
          if (fileStatus) Object.assign(updated, fileStatus);
          const previewStatus = entry.preview_path && data.downloads[entry.preview_path];
          if (previewStatus) {
            updated.preview_status = previewStatus.status;
            updated.preview_progress = previewStatus.progress;
            updated.preview_error = previewStatus.error;
          }
          return updated;
        };
        setEntries(current => current.map(applyStatus));
        setOpenedImage(current => current ? applyStatus(current) : current);
      } catch (_) { }
    }, hasDeferredPreviews ? 1500 : 500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [entries, listStale, openedImage, path, unlocked]);

  async function submitPassword(event) {
    event.preventDefault();
    setUnlockError("");
    setUnlocking(true);
    try {
      const response = await api.unlock(password);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not unlock service files");
      setUnlockSuccess(true);
      setTimeout(() => {
        setUnlocked(true);
      }, 600);
    } catch (err) {
      setUnlockError(err.message);
      triggerError();
    } finally {
      setUnlocking(false);
    }
  }

  async function openInFinder() {
    setError("");
    try {
      const response = await api.openInFinder(path);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not open folder in Finder");
    } catch (err) {
      setError(err.message);
    }
  }

  const groups = [
    { title: "Folders", entries: entries.filter(entry => entry.is_dir) },
    { title: "Photos", entries: entries.filter(entry => !entry.is_dir && entry.is_image) },
    { title: "Videos", entries: entries.filter(entry => !entry.is_dir && entry.is_video) },
    { title: "Other", entries: entries.filter(entry => !entry.is_dir && !entry.is_image && !entry.is_video) },
  ].filter(group => group.entries.length);

  if (disconnected) return h("main", { class: "disconnected" }, "DISCONNECTED");

  if (!unlocked) return h("main", { class: "login" },
    h("form", { onSubmit: submitPassword },
      // h("h1", null, "Cloudview"),
      // h("label", { for: "password" }, "Enter your password"),
      h("input", {
        id: "password",
        className: shake ? "shake-error" : "",
        type: "password",
        value: password,
        required: true,
        autoFocus: true,
        readOnly: unlocked,
        autoComplete: "current-password",
        onInput: (e) => {
          setPassword(e.currentTarget.value);
          if (unlockError) setUnlockError(false);
        },
        onBlur: (e) => {
          const input = e.currentTarget;
          setTimeout(() => input.focus(), 0);
        },
        placeholder: "PASSWORD",
        style: {
          fontWeight: 1000,
          color: unlockSuccess ? "#00ff00" : unlockError ? "#ff3b30" : "#ffffff",
          width: `${Math.max(10, password.length + 2)}ch`,
          minWidth: "0",
          boxSizing: "content-box",
          textAlign: password.length === 0 ? "right" : "center",
          transition: "width 0.1s, color 0.2s",
          display: "block",
          margin: "0 auto",
          background: "transparent",
        }
      }),
    ),
  );

  return h("main", null,
    !openedImage && h("section", null,
      h("div", { id: "location" }, location),
      h("div", { id: "error", role: "alert" }, error),
      h("div", { id: "entries" }, groups.map(group =>
        h("section", { class: "entry-group", key: group.title },
          h("h2", { class: "group-title" }, `${group.title} · ${group.entries.length}`),
          h("ul", { class: group.title === "Folders" ? "entry-grid folder-list" : "entry-grid" }, group.entries.map(entry => {
            const isVideo = entry.is_video;
            const previewUrl = entry.preview_path
              ? `/api/image?path=${encodeURIComponent(entry.preview_path)}` : "";
            const previewReady = entry.preview_status
              ? entry.preview_status === "ready"
              : entry.status === "ready";
            const preview = entry.preview_path
              ? h("img", {
                src: previewUrl,
                alt: entry.label,
                loading: "lazy",
                onError: event => {
                  const statusKey = entry.is_image ? "status" : "preview_status";
                  const progressKey = entry.is_image ? "progress" : "preview_progress";
                  setEntries(current => current.map(item => item.path === entry.path
                    ? { ...item, [statusKey]: "downloading", [progressKey]: item[progressKey] || 0 }
                    : item));
                  retryPreview(event, previewUrl);
                },
                onLoad: event => { event.currentTarget.dataset.retries = "0"; },
              })
              : h("span", { class: "placeholder", "aria-hidden": "true" }, entry.is_dir ? "📁" : isVideo ? "🎬" : "📄");
            const active = status => ["queued", "downloading", "decrypting"].includes(status);
            const failed = entry.status === "failed" || entry.preview_status === "failed";
            const pending = active(entry.status) || active(entry.preview_status) || failed;
            const progress = entry.preview_path && !previewReady
              ? entry.preview_progress : entry.progress;
            const contents = h("span", { class: "preview" }, preview,
              pending && h("span", { class: "download-state", role: "status" },
                h("span", { class: "spinner", "aria-hidden": "true" }),
                failed ? "Download failed" :
                  entry.status === "decrypting" || entry.preview_status === "decrypting" ? "Decrypting…" :
                    entry.status === "queued" || entry.preview_status === "queued" ? "Waiting to download…" : `Downloading… ${progress || 0}%`));
            return h("li", { class: "card", key: entry.path }, entry.is_dir || entry.preview_path || entry.is_video
              ? h("button", {
                class: entry.is_dir ? "entry folder-entry" : "entry",
                type: "button",
                title: entry.is_dir ? entry.label : entry.name,
                "aria-label": entry.is_dir ? `Open folder: ${entry.label}` : `Open preview: ${entry.label}`,
                onClick: () => {
                  if (entry.is_dir) navigate(entry.path);
                  else openEntry(entry);
                },
              }, contents, entry.is_dir && h("span", { class: "entry-label" }, entry.label))
              : h("div", { class: "entry", title: entry.name }, contents));
          })),
        ),
      )),
    ),
    openedImage && h("div", {
      class: "fullscreen",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": openedImage.label,
      onClick: event => { if (event.target === event.currentTarget) closePreview(); },
    },
      h("button", {
        class: "close",
        type: "button",
        "aria-label": "Close",
        onClick: closePreview,
      }, "×"),
      openedImage.is_video
        ? videoUrl
          ? h("video", {
            class: "video-stage",
            src: videoUrl,
            autoPlay: true,
            controls: true,
            playsInline: true,
          })
          : h("div", { class: "video-stage" },
            openedImage.preview_path && openedImage.preview_status === "ready"
              ? h("img", {
                src: `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`,
                alt: openedImage.label,
                onError: event => retryPreview(event, `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`),
              })
              : openedImage.preview_status === "failed"
                ? h("span", { class: "video-error", role: "alert" },
                  openedImage.preview_error || "Could not load video preview")
                : openedImage.preview_path
                  ? h("span", { class: "download-state", role: "status" },
                    h("span", { class: "spinner", "aria-hidden": "true" }), "Loading preview…")
                  : h("span", { class: "placeholder", "aria-hidden": "true" }, "🎬"),
            h("button", {
              class: "play",
              type: "button",
              disabled: videoLoading,
              "aria-label": videoLoading ? "Loading video" : "Play video",
              onClick: () => loadVideo(openedImage),
            },
              h("svg", { class: "progress-ring", viewBox: "0 0 100 100", "aria-hidden": "true" },
                h("circle", { class: "progress-track", cx: "50", cy: "50", r: "45" }),
                h("circle", {
                  class: "progress-value",
                  cx: "50",
                  cy: "50",
                  r: "45",
                  "stroke-dashoffset": 283 - (2.83 * videoProgress),
                }),
              ),
              videoLoading ? `${videoProgress}%` : "▶",
            ),
            error && h("div", { class: "video-error", role: "alert" }, error),
          )
        : fullscreenStatus === "failed"
          ? h("div", { class: "download-state", role: "alert" },
            openedImage.preview_error || openedImage.error || "Could not load preview")
          : h("div", { class: "fullscreen-image" },
            h("img", {
              src: `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`,
              alt: openedImage.label,
              onError: event => {
                const statusKey = "preview_status";
                setEntries(current => current.map(item => item.path === openedImage.path
                  ? { ...item, [statusKey]: "downloading" }
                  : item));
                setOpenedImage(current => current?.path === openedImage.path
                  ? { ...current, [statusKey]: "downloading" }
                  : current);
                retryPreview(event, `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`);
              },
            }),
            fullscreenStatus && fullscreenStatus !== "ready" && h("div", { class: "download-state", role: "status" },
              h("span", { class: "spinner", "aria-hidden": "true" }),
              openedImage.preview_status === "decrypting" ? "Decrypting preview…" :
                `Loading preview… ${openedImage.preview_progress ?? openedImage.progress ?? 0}%`),
          ),
    ),
  );
}

render(h(App), document.getElementById("app"));
