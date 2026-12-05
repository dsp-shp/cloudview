import { useEffect, useRef } from "https://esm.sh/preact@10.26.4/hooks";
import { parentPath, readRoute, routeUrl } from "../utils.js";

export function useNavigation({
  route, setRoute, openedImage, setOpenedImage, setSelectedPath,
  setHideSelection, entries, unlocked, video, selectedEntryRef,
}) {
  const path = route.path;
  const typeSearchRef = useRef({ text: "", time: 0 });
  const returnScrollPathRef = useRef(null);

  function navigate(nextPath, replace = false) {
    typeSearchRef.current = { text: "", time: 0 };
    video.reset();
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(nextPath));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(nextPath));
    setRoute({ path: nextPath });
    setSelectedPath(null);
    setHideSelection(false);
    setOpenedImage(null);
  }

  function openEntry(entry, replace = false) {
    typeSearchRef.current = { text: "", time: 0 };
    video.reset();
    if (replace) window.history.replaceState({ serviceRoute: true }, "", routeUrl(entry.path));
    else window.history.pushState({ serviceRoute: true }, "", routeUrl(entry.path));
    selectedEntryRef.current = entry;
    setRoute({ path: entry.path });
    setSelectedPath(entry.path);
    setHideSelection(false);
    setOpenedImage(entry);
  }

  function closePreview() {
    const selection = openedImage;
    returnScrollPathRef.current = selection?.path || null;
    video.close();
    document.activeElement?.blur?.();
    if (window.history.state?.serviceRoute) window.history.back();
    else navigate(parentPath(path));
    setSelectedPath(selection?.path || null);
    setHideSelection(true);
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

  function reset() {
    video.reset();
    selectedEntryRef.current = null;
    setRoute({ path: "" });
    setSelectedPath(null);
    setHideSelection(false);
    setOpenedImage(null);
    window.history.replaceState({ serviceRoute: true }, "", routeUrl(""));
  }

  useEffect(() => {
    const onPopState = () => {
      video.reset();
      setRoute(readRoute());
      setOpenedImage(null);
      setSelectedPath(returnScrollPathRef.current || null);
      setHideSelection(Boolean(returnScrollPathRef.current));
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

  return { path, navigate, openEntry, closePreview, stepMedia, reset, typeSearchRef };
}
