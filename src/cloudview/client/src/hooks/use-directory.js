import { useEffect, useRef, useState } from "https://esm.sh/preact@10.26.4/hooks";
import { parentPath } from "../utils.js";
import * as api from "../api.js";

export function useDirectory({ path, unlocked, openedImage, setOpenedImage, setError, selectedEntryRef }) {
  const [entries, setEntries] = useState([]);
  const [listStale, setListStale] = useState(false);
  const [location, setLocation] = useState("/");
  const directoryPathRef = useRef(null);
  const initialRoutePendingRef = useRef(true);

  function reset() {
    directoryPathRef.current = null;
    setEntries([]);
    setListStale(false);
    setLocation("/");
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

  return { entries, setEntries, listStale, location, reset };
}
