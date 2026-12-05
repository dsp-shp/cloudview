import { useEffect, useRef } from "https://esm.sh/preact@10.26.4/hooks";
import { parentPath, routeUrl } from "../utils.js";

export function useKeyboardNavigation({
  unlocked, openedImage, logout, openInFinder, closePreview, stepMedia,
  selectedPath, setSelectedPath, setHideSelection, entries, path, navigate,
  openEntry, typeSearchRef,
}) {
  const keyboardCursorRef = useRef(null);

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
        // Keep the keyboard cursor even when Escape hides the visible highlight.
        const cursorPath = selectedPath || keyboardCursorRef.current;
        const selectedIndex = nodes.findIndex(node => node.dataset.entryPath === cursorPath);
        const selectNode = node => {
          if (!node) return;
          keyboardCursorRef.current = node.dataset.entryPath;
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
  }, [
    openedImage, entries, path, selectedPath, unlocked, logout, openInFinder,
    closePreview, stepMedia, setSelectedPath, setHideSelection, navigate, openEntry, typeSearchRef,
  ]);
}
