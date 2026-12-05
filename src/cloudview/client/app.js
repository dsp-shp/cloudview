import { h, render } from "https://esm.sh/preact@10.26.4";
import { useEffect, useRef, useState } from "https://esm.sh/preact@10.26.4/hooks";
import { parentPath, readRoute, retryPreview, routeUrl } from "./utils.js";
import * as api from "./api.js";
import {IconFolder} from "./icons/folder.js";


function App() {
  const [route, setRoute] = useState(readRoute());
  const [entries, setEntries] = useState([]);
  const [selectedPath, setSelectedPath] = useState(null);
  const [hideSelection, setHideSelection] = useState(false);
  const [listStale, setListStale] = useState(false);
  const [location, setLocation] = useState("/");
  const [error, setError] = useState("");
  const [openedImage, setOpenedImage] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [unlocked, setUnlocked] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [disconnected, setDisconnected] = useState(false);
  const [password, setPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [unlockSuccess, setUnlockSuccess] = useState("");
  const [shake, setShake] = useState(false);
  const videoController = useRef(null);
  const fullscreenImageRef = useRef(null);
  const logoutInProgressRef = useRef(false);
  const logoutPointerRef = useRef(false);
  const sessionChannelRef = useRef(null);
  const lockSessionRef = useRef(null);
  const selectedEntryRef = useRef(null);
  const returnScrollPathRef = useRef(null);
  const directoryPathRef = useRef(null);
  const initialRoutePendingRef = useRef(true);
  const typeSearchRef = useRef({ text: "", time: 0 });
  const previewTouchStartRef = useRef(null);
  const normalViewportScaleRef = useRef(window.visualViewport?.scale ?? 1);
  const path = route.path;
  const fullscreenStatus = openedImage?.preview_path
    ? openedImage.preview_status : openedImage?.status;

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/service-worker.js", { scope: "/" }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateViewport = () => {
      // Let the browser scale the fullscreen content during pinch zoom. Updating
      // these dimensions while zoomed would counteract the browser's scaling.
      if (viewport.scale > normalViewportScaleRef.current + 0.01) return;
      const root = document.documentElement;
      root.style.setProperty("--visual-viewport-top", `${viewport.offsetTop}px`);
      root.style.setProperty("--visual-viewport-left", `${viewport.offsetLeft}px`);
      root.style.setProperty("--visual-viewport-width", `${viewport.width}px`);
      root.style.setProperty("--visual-viewport-height", `${viewport.height}px`);
    };
    let orientationTimer;
    const updateAfterOrientation = () => {
      window.clearTimeout(orientationTimer);
      orientationTimer = window.setTimeout(updateViewport, 250);
    };
    updateViewport();
    viewport.addEventListener("resize", updateViewport);
    viewport.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);
    window.addEventListener("orientationchange", updateAfterOrientation);
    return () => {
      viewport.removeEventListener("resize", updateViewport);
      viewport.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("orientationchange", updateAfterOrientation);
      window.clearTimeout(orientationTimer);
    };
  }, []);

  useEffect(() => {
    const image = fullscreenImageRef.current;
    const container = image?.parentElement;
    if (!image || !container) return;
    const fitImage = () => {
      if (!image.naturalWidth || !image.naturalHeight) return;
      const { width, height } = container.getBoundingClientRect();
      const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
      image.style.width = `${image.naturalWidth * scale}px`;
      image.style.height = `${image.naturalHeight * scale}px`;
    };
    if (image.complete) fitImage();
    image.addEventListener("load", fitImage);
    const observer = new ResizeObserver(fitImage);
    observer.observe(container);
    return () => {
      image.removeEventListener("load", fitImage);
      observer.disconnect();
    };
  }, [openedImage?.path]);

  // useEffect(() => {
  //   let lastSuccess = Date.now();
  //   let checking = false;
  //   const timer = window.setInterval(async () => {
  //     if (Date.now() - lastSuccess >= 15000) {
  //       setDisconnected(true);
  //       window.clearInterval(timer);
  //       return;
  //     }
  //     if (checking) return;
  //     checking = true;
  //     const controller = new AbortController();
  //     const timeout = window.setTimeout(() => controller.abort(), 4000);
  //     try {
  //       const response = await api.health(controller.signal);
  //       if (response.ok) lastSuccess = Date.now();
  //     } catch (_) {
  //       // The next interval checks whether the 15 second outage limit was reached.
  //     } finally {
  //       window.clearTimeout(timeout);
  //       checking = false;
  //     }
  //   }, 5000);
  //   return () => window.clearInterval(timer);
  // }, []);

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
      .catch(() => { })
      .finally(() => {
        if (!cancelled) setSessionChecked(true);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("service-session");
    sessionChannelRef.current = channel;
    channel.onmessage = event => {
      if (event.data?.type === "logout") lockSessionRef.current?.();
    };
    return () => {
      channel.close();
      if (sessionChannelRef.current === channel) sessionChannelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    let checking = false;
    const checkSession = async () => {
      if (checking) return;
      checking = true;
      try {
        const response = await api.session();
        const session = await response.json();
        if (active && response.ok && !session.unlocked) lockSessionRef.current?.();
      } catch (_) {
        // Keep the current view during brief network interruptions.
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(checkSession, 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [unlocked]);

  function navigate(nextPath, replace = false) {
    typeSearchRef.current = { text: "", time: 0 };
    videoController.current?.abort();
    videoController.current = null;
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(nextPath));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(nextPath));
    setRoute({ path: nextPath });
    setSelectedPath(null);
    setHideSelection(false);
    setOpenedImage(null);
    setVideoUrl("");
    setVideoLoading(false);
    setVideoProgress(0);
  }

  function openEntry(entry, replace = false) {
    typeSearchRef.current = { text: "", time: 0 };
    videoController.current?.abort();
    videoController.current = null;
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(entry.path));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(entry.path));
    selectedEntryRef.current = entry;
    setRoute({ path: entry.path });
    setSelectedPath(entry.path);
    setHideSelection(false);
    setOpenedImage(entry);
    setVideoUrl("");
    setVideoLoading(false);
    setVideoProgress(0);
  }

  function closePreview() {
    const selection = openedImage;
    returnScrollPathRef.current = selection?.path || null;
    videoController.current?.abort();
    videoController.current = null;
    document.activeElement?.blur?.();
    if (window.history.state?.serviceRoute) window.history.back();
    else {
      navigate(parentPath(path));
    }
    setSelectedPath(selection?.path || null);
    setHideSelection(true);
    setVideoUrl("");
    setVideoLoading(false);
  }

  function stepMedia(direction) {
    if (!openedImage) return;
    const media = [
      ...entries.filter(entry => entry.is_image),
      ...entries.filter(entry => entry.is_video),
    ];
    const index = media.findIndex(entry => entry.path === openedImage.path);
    if (index < 0 || media.length < 2) return;
    const next = media[(index + direction + media.length) % media.length];
    openEntry(next, true);
  }

  function lockSession() {
    videoController.current?.abort();
    videoController.current = null;
    logoutInProgressRef.current = false;
    selectedEntryRef.current = null;
    directoryPathRef.current = null;
    window.history.replaceState({ serviceRoute: true }, "", routeUrl(""));
    setRoute({ path: "" });
    setUnlocked(false);
    setPassword("");
    setUnlockError("");
    setUnlockSuccess("");
    setUnlocking(false);
    setEntries([]);
    setSelectedPath(null);
    setListStale(false);
    setLocation("/");
    setOpenedImage(null);
    setVideoUrl("");
    setVideoLoading(false);
    setVideoProgress(0);
    setError("");
  }
  lockSessionRef.current = lockSession;

  function logout() {
    if (logoutInProgressRef.current) return;
    logoutInProgressRef.current = true;
    videoController.current?.abort();
    videoController.current = null;
    sessionChannelRef.current?.postMessage({ type: "logout" });
    lockSession();
    api.abortPendingRequests();
    // Drop outstanding browser requests before putting logout at the head of the queue.
    api.logout().catch(() => {});
    window.setTimeout(() => window.location.reload(), 0);
  }

  useEffect(() => {
    const onPopState = () => {
      videoController.current?.abort();
      videoController.current = null;
      setRoute(readRoute());
      setOpenedImage(null);
      setSelectedPath(returnScrollPathRef.current || null);
      setHideSelection(Boolean(returnScrollPathRef.current));
      setVideoUrl("");
      setVideoProgress(0);
      setVideoLoading(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    if (openedImage || !returnScrollPathRef.current) return;
    const targetPath = returnScrollPathRef.current;
    returnScrollPathRef.current = null;
    const frame = window.requestAnimationFrame(() => {
      const selected = [...document.querySelectorAll("[data-entry-path]")]
        .find(node => node.dataset.entryPath === targetPath);
      selected?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [openedImage, entries, path, unlocked]);

  useEffect(() => {
    const onKeyDown = event => {
      if (unlocked && event.ctrlKey && event.key.toLowerCase() === "c") {
        event.preventDefault();
        logout();
        return;
      }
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
          event.preventDefault();
          stepMedia(event.key === "ArrowRight" ? 1 : -1);
        }
      } else if (unlocked && !["INPUT", "TEXTAREA", "SELECT"].includes(event.target?.tagName)) {
        const nodes = [...document.querySelectorAll("[data-entry-path]")];
        const selectedIndex = nodes.findIndex(node => node.dataset.entryPath === selectedPath);
        const selectNode = node => {
          if (!node) return;
          setSelectedPath(node.dataset.entryPath);
          setHideSelection(false);
          node.scrollIntoView({ block: "nearest", inline: "nearest" });
        };

        if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
          if (!nodes.length) return;
          typeSearchRef.current = { text: "", time: 0 };
          event.preventDefault();
          if (selectedIndex < 0) {
            selectNode(nodes[0]);
            return;
          }
          const current = nodes[selectedIndex];
          const list = current.closest("ul");
          const isGrid = list && !list.classList.contains("folder-list")
            && getComputedStyle(list).display === "grid";
          const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
          if (horizontal && !isGrid) return;
          const currentRect = current.getBoundingClientRect();
          const currentX = currentRect.left + currentRect.width / 2;
          const currentY = currentRect.top + currentRect.height / 2;
          const direction = {
            ArrowUp: [0, -1], ArrowDown: [0, 1],
            ArrowLeft: [-1, 0], ArrowRight: [1, 0],
          }[event.key];
          const candidates = nodes.map((node, index) => {
            if (index === selectedIndex) return null;
            const rect = node.getBoundingClientRect();
            const dx = rect.left + rect.width / 2 - currentX;
            const dy = rect.top + rect.height / 2 - currentY;
            const primary = horizontal ? dx * direction[0] : dy * direction[1];
            if (primary <= 0) return null;
            const secondary = horizontal ? Math.abs(dy) : Math.abs(dx);
            return { node, index, score: secondary * 1000 + primary };
          }).filter(Boolean).sort((a, b) => a.score - b.score);
          const fallbackIndex = selectedIndex + (event.key === "ArrowRight" ? 1 : -1);
          selectNode(candidates[0]?.node || (horizontal && isGrid ? nodes[fallbackIndex] : null));
        } else if (event.key === "Enter") {
          const entry = entries.find(item => item.path === selectedPath);
          if (!entry) return;
          typeSearchRef.current = { text: "", time: 0 };
          event.preventDefault();
          if (event.metaKey || event.ctrlKey) {
            window.open(routeUrl(entry.path), "_blank", "noopener,noreferrer");
          } else if (entry.is_dir) navigate(entry.path);
          else openEntry(entry);
        } else if (/^[a-z]$/i.test(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey) {
          const letter = event.key.toLocaleLowerCase();
          const now = Date.now();
          const previous = typeSearchRef.current;
          let query = now - previous.time <= 1000 ? previous.text + letter : letter;
          const findMatch = value => nodes.find(node =>
            (node.dataset.entryLabel || "").trim().toLocaleLowerCase().startsWith(value));
          let match = findMatch(query);
          if (!match && query.length > 1) {
            query = letter;
            match = findMatch(query);
          }
          typeSearchRef.current = { text: query, time: now };
          if (!match) return;
          event.preventDefault();
          selectNode(match);
        } else if (event.key === "Escape" && selectedPath) {
          event.preventDefault();
          typeSearchRef.current = { text: "", time: 0 };
          setSelectedPath(null);
          setHideSelection(false);
        } else if (event.key === "Escape" && path) {
          event.preventDefault();
          navigate(parentPath(path));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [openedImage, entries, path, selectedPath, unlocked]);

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
    const resolveInitialFile = initialRoutePendingRef.current;
    initialRoutePendingRef.current = false;
    const findInParent = async () => {
      if (!path) return null;
      const parent = parentPath(path);
      let response = await api.listDirectory(parent, { cached: true });
      let data = await response.json();
      let selected = data.entries?.find(entry => entry.path === path);
      while (response.ok && data.loading && data.entries.length === 0 && !cancelled) {
        await new Promise(resolve => window.setTimeout(resolve, 500));
        response = await api.listDirectory(parent, { cached: true });
        data = await response.json();
        selected = data.entries?.find(entry => entry.path === path);
      }
      if (cancelled || !response.ok || data.inaccessible) return null;
      if (selected && !selected.is_dir) return { type: "file", data, selected };
      return null;
    };
    setError("");
    setOpenedImage(null);
    setEntries([]);
    setListStale(false);
    api.listDirectory(path)
      .then(async response => {
        const data = await response.json();
        if (!response.ok) {
          const file = await findInParent();
          if (file) return file;
          throw new Error(data.detail || "Could not read directory");
        }
        if (resolveInitialFile) {
          const file = await findInParent();
          if (file) return file;
        }
        return { type: "directory", data };
      })
      .catch(async error => {
        if (!path) throw error;
        const file = await findInParent();
        if (file) return file;
        throw error;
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
          const data = await response.json();
          if (cancelled) return;
          if (!response.ok) {
            if (path) {
              const parent = parentPath(path);
              let parentResponse = await api.listDirectory(parent, { cached: true });
              let parentData = await parentResponse.json();
              while (parentResponse.ok && parentData.loading && !cancelled) {
                await new Promise(resolve => window.setTimeout(resolve, 500));
                parentResponse = await api.listDirectory(parent, { cached: true });
                parentData = await parentResponse.json();
              }
              if (cancelled) return;
              if (parentResponse.ok) {
                const selected = parentData.entries.find(entry => entry.path === path && !entry.is_dir);
                if (selected) {
                  directoryPathRef.current = parent;
                  setLocation(parentData.display_path);
                  setEntries(parentData.entries);
                  setListStale(Boolean(parentData.stale));
                  setOpenedImage(selected);
                  return;
                }
              }
            }
            setError(data.detail || "Could not read directory");
            setListStale(false);
            return;
          }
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
  if (!sessionChecked) return null;

  if (!unlocked) return h("main", { class: "login" },
    h("form", { onSubmit: submitPassword },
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
          minWidth: "0",
          maxWidth: "100%",
          boxSizing: "border-box",
          textAlign: "center",
          transition: "width 0.1s, color 0.2s",
          display: "block",
          margin: "0 auto",
          background: "transparent",
          caretColor: "transparent",
        }
      }),
    ),
  );

  return h("main", {
    onClick: event => {
      if (!event.target.closest?.("[data-entry-path]")) {
        setSelectedPath(null);
        setHideSelection(false);
      }
    }
  },
    !openedImage && h("section", { class: "browser" },
      h("div", { id: "location" }, location),
      h("div", { id: "error", role: "alert" }, error),
      h("div", { id: "entries" },
        listStale && entries.length === 0 && h("p", { role: "status" }, "Loading directory…"),
        groups.map(group =>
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
              : h("span", {
              class: "placeholder",
              "aria-hidden": "true",
              innerHTML: entry.is_dir
                ? IconFolder
                : isVideo ? "🎬" : "📄"
            });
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
            const selected = !hideSelection && selectedPath === entry.path;
            return h("li", { class: "card", key: entry.path },
              h("a", {
                class: `${entry.is_dir ? "entry folder-entry" : "entry"}${selected ? " selected" : ""}`,
                href: routeUrl(entry.path),
                title: entry.is_dir ? entry.label : entry.name,
                "aria-label": `${selected ? "Selected" : "Select"} ${entry.is_dir ? "folder" : "file"}: ${entry.label}`,
                "aria-pressed": selected,
                "data-entry-path": entry.path,
                "data-entry-label": entry.label,
                onClick: event => {
                  if (event.button !== 0) return;
                  if (event.shiftKey) {
                    event.preventDefault();
                    typeSearchRef.current = { text: "", time: 0 };
                    setSelectedPath(entry.path);
                    setHideSelection(false);
                    return;
                  }
                  if (event.metaKey || event.ctrlKey || event.altKey) return;
                  event.preventDefault();
                  typeSearchRef.current = { text: "", time: 0 };
                  if (entry.is_dir) navigate(entry.path);
                  else openEntry(entry);
                },
              }, contents, entry.is_dir && h("span", { class: "entry-label" }, entry.label)));
          })),
          ),
        ),
      ),
      h("div", { id: "logout"},
        h("button", {
          type: "button",
          "aria-label": "Log out",
          title: "Log out",
          onPointerDown: event => {
            if (event.pointerType !== "touch") return;
            logoutPointerRef.current = true;
            window.setTimeout(() => { logoutPointerRef.current = false; }, 750);
            logout();
          },
          onClick: () => {
            if (logoutPointerRef.current) return;
            logout();
          }
        }, "⏼")
      )
    ),
    openedImage && h("div", {
      class: "fullscreen",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": openedImage.label,
      onClick: event => { if (event.target === event.currentTarget) closePreview(); },
      onTouchStart: event => {
        previewTouchStartRef.current = window.visualViewport?.scale > normalViewportScaleRef.current + 0.01 || event.touches.length !== 1
          ? null
          : { x: event.touches[0].clientX, y: event.touches[0].clientY };
      },
      onTouchCancel: () => {
        previewTouchStartRef.current = null;
      },
      onTouchEnd: event => {
        const start = previewTouchStartRef.current;
        previewTouchStartRef.current = null;
        if (!start || event.changedTouches.length !== 1 ||
          window.visualViewport?.scale > normalViewportScaleRef.current + 0.01) return;
        const dx = event.changedTouches[0].clientX - start.x;
        const dy = event.changedTouches[0].clientY - start.y;
        if (dy > 80 && dy > Math.abs(dx) * 1.25) {
          closePreview();
          return;
        }
        if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          stepMedia(dx < 0 ? 1 : -1);
        }
      },
    },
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
                ref: fullscreenImageRef,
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
            videoLoading && h("span", { class: "download-state", role: "status" },
              h("span", { class: "spinner", "aria-hidden": "true" }), `Loading video… ${videoProgress}%`),
            !videoLoading && (!openedImage.preview_path ||
              ["ready", "failed"].includes(openedImage.preview_status)) && h("button", {
              class: "play",
              type: "button",
              "aria-label": "Play video",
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
              "▶",
            ),
            error && h("div", { class: "video-error", role: "alert" }, error),
          )
        : fullscreenStatus === "failed"
          ? h("div", { class: "download-state", role: "alert" },
            openedImage.preview_error || openedImage.error || "Could not load preview")
        : openedImage.preview_path
          ? h("div", { class: "fullscreen-image" },
            h("img", {
              ref: fullscreenImageRef,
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
          )
          : h("div", { class: "fullscreen-image" },
            h("span", { class: "placeholder", "aria-hidden": "true" }, "📄"),
            h("div", null, openedImage.label)),
    ),
  );
}

render(h(App), document.getElementById("app"));
