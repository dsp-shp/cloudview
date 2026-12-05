import { h, render } from "https://esm.sh/preact@10.26.4";
import htm from "https://esm.sh/htm@3.1.1";
import { LoginPage } from "./pages/login.js";
import { BrowserPage } from "./pages/browser.js";
import { PreviewPage } from "./pages/preview.js";
import { DisconnectedPage } from "./pages/disconnected.js";
import { useEffect, useRef, useState } from "https://esm.sh/preact@10.26.4/hooks";
import { useSession } from "./hooks/use-session.js";
import { useDirectory } from "./hooks/use-directory.js";
import { useNavigation } from "./hooks/use-navigation.js";
import { useKeyboardNavigation } from "./hooks/use-keyboard-navigation.js";
import { useVideo } from "./hooks/use-video.js";
import { readRoute, retryPreview, routeUrl } from "./utils.js";
import * as api from "./api.js";

const html = htm.bind(h);

function App() {
  const [route, setRoute] = useState(readRoute());
  const [selectedPath, setSelectedPath] = useState(null);
  const [hideSelection, setHideSelection] = useState(false);
  const [error, setError] = useState("");
  const [openedImage, setOpenedImage] = useState(null);
  const [disconnected, setDisconnected] = useState(false);
  const fullscreenImageRef = useRef(null);
  const logoutPointerRef = useRef(false);
  const selectedEntryRef = useRef(null);
  const previewTouchStartRef = useRef(null);
  const normalViewportScaleRef = useRef(window.visualViewport?.scale ?? 1);
  const fullscreenStatus = openedImage?.preview_path
    ? openedImage.preview_status : openedImage?.status;

  const path = route.path;
  const video = useVideo({ setError });
  const session = useSession({ onLock: resetAppState, onLogout: video.abort });
  const {
    unlocked, sessionChecked, password, setPassword, unlockError, setUnlockError,
    unlockSuccess, shake, submitPassword, logout,
  } = session;
  const directory = useDirectory({ path, unlocked, openedImage, setOpenedImage, setError, selectedEntryRef });
  const { entries, setEntries, listStale, location } = directory;
  const navigation = useNavigation({
    route, setRoute, openedImage, setOpenedImage, setSelectedPath,
    setHideSelection, entries, unlocked, video, selectedEntryRef,
  });
  const { navigate, openEntry, closePreview, stepMedia, typeSearchRef } = navigation;
  const { videoUrl, videoLoading, videoProgress, loadVideo } = video;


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

  function resetAppState() {
    directory.reset();
    setError("");
    navigation.reset();
  }

  useKeyboardNavigation({
    unlocked, openedImage, logout, openInFinder, closePreview, stepMedia,
    selectedPath, setSelectedPath, setHideSelection, entries, path, navigate,
    openEntry, typeSearchRef,
  });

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

  if (disconnected) return html`
    <${DisconnectedPage} />
  `;
  if (!sessionChecked) return null;

  if (!unlocked) return html`
    <${LoginPage}
      password=${password}
      setPassword=${setPassword}
      unlockError=${unlockError}
      setUnlockError=${setUnlockError}
      unlockSuccess=${unlockSuccess}
      shake=${shake}
      submitPassword=${submitPassword}
    />
  `;

  return html`
    <main onClick=${event => {
      if (!event.target.closest?.("[data-entry-path]")) {
        setSelectedPath(null);
        setHideSelection(false);
      }
    }}>
    ${!openedImage && html`
      <${BrowserPage}
      location=${location} error=${error} entries=${entries} listStale=${listStale} groups=${groups}
      setEntries=${setEntries} hideSelection=${hideSelection} selectedPath=${selectedPath}
      typeSearchRef=${typeSearchRef} navigate=${navigate} openEntry=${openEntry} routeUrl=${routeUrl}
      retryPreview=${retryPreview} logoutPointerRef=${logoutPointerRef} logout=${logout}
      />
    `}
    ${openedImage && html`
      <${PreviewPage}
      openedImage=${openedImage} videoUrl=${videoUrl} videoLoading=${videoLoading} videoProgress=${videoProgress}
      fullscreenStatus=${fullscreenStatus} fullscreenImageRef=${fullscreenImageRef} retryPreview=${retryPreview}
      loadVideo=${loadVideo} setEntries=${setEntries} setOpenedImage=${setOpenedImage} closePreview=${closePreview}
      stepMedia=${stepMedia} previewTouchStartRef=${previewTouchStartRef}
      normalViewportScaleRef=${normalViewportScaleRef} error=${error}
      />
    `}
    </main>
  `;
}

render(html`
  <${App} />
`, document.getElementById("app"));
