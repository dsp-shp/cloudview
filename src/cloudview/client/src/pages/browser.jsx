import { h } from "https://esm.sh/preact@10.26.4";
import { IconFolder } from "../icons/folder.js";

export function BrowserPage(props) {
  const {
    location, error, entries, listStale, groups, setEntries, hideSelection, selectedPath,
    setSelectedPath, setHideSelection, typeSearchRef, navigate, openEntry, routeUrl,
    retryPreview, logoutPointerRef, logout,
  } = props;

  return (
    <section class="browser">
      <div id="location">{location}</div>
      <div id="error" role="alert">{error}</div>
      <div id="entries" class={!hideSelection && selectedPath ? "has-selection" : ""}>
        {listStale && entries.length === 0 && <p role="status">Loading directory…</p>}
        {groups.map(group => (
          <section class="entry-group" key={group.title}>
            <h2 class="group-title">{group.title} · {group.entries.length}</h2>
            <ul class={group.title === "Folders" ? "entry-grid folder-list" : "entry-grid"}>
              {group.entries.map(entry => {
                const isVideo = entry.is_video;
                const previewUrl = entry.preview_path
                  ? `/api/image?path=${encodeURIComponent(entry.preview_path)}${entry.is_image ? "&size=thumbnail" : ""}` : "";
                const previewReady = entry.preview_status
                  ? entry.preview_status === "ready"
                  : entry.status === "ready";
                const preview = [
                  <span
                    class="placeholder"
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: entry.is_dir ? IconFolder : entry.is_image ? "🖼️" : isVideo ? "🎬" : "📄" }}
                  />,
                  entry.preview_path && <img
                      src={previewUrl}
                      alt={entry.label}
                      loading="lazy"
                      onError={event => {
                        event.currentTarget.parentElement.classList.remove("has-image");
                        const statusKey = entry.is_image ? "status" : "preview_status";
                        const progressKey = entry.is_image ? "progress" : "preview_progress";
                        setEntries(current => current.map(item => item.path === entry.path
                          ? { ...item, [statusKey]: "downloading", [progressKey]: item[progressKey] || 0 }
                          : item));
                        retryPreview(event, previewUrl);
                      }}
                      onLoad={event => {
                        event.currentTarget.dataset.retries = "0";
                        event.currentTarget.parentElement.classList.add("has-image");
                      }}
                    />,
                ];
                const active = status => ["queued", "downloading", "decrypting"].includes(status);
                const failed = entry.status === "failed" || entry.preview_status === "failed";
                const pending = active(entry.status) || active(entry.preview_status) || failed;
                const progress = entry.preview_path && !previewReady
                  ? entry.preview_progress : entry.progress;
                const downloadState = failed ? "Download failed" :
                  entry.status === "decrypting" || entry.preview_status === "decrypting" ? "Decrypting…" :
                    entry.status === "queued" || entry.preview_status === "queued" ? "Waiting to download…" : `Downloading… ${progress || 0}%`;
                const selected = !hideSelection && selectedPath === entry.path;

                return (
                  <li class="card" key={entry.path}>
                    <a
                      class={`${entry.is_dir ? "entry folder-entry" : "entry"}${selected ? " selected" : ""}`}
                      href={routeUrl(entry.path)}
                      title={entry.is_dir ? entry.label : entry.name}
                      aria-label={`${selected ? "Selected" : "Select"} ${entry.is_dir ? "folder" : "file"}: ${entry.label}`}
                      aria-pressed={selected}
                      data-entry-path={entry.path}
                      data-entry-label={entry.label}
                      onClick={event => {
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
                      }}
                    >
                      <span class="preview">
                        {preview}
                        {pending && <span class="download-state" role="status">
                          <span class="spinner" aria-hidden="true" />
                          {downloadState}
                        </span>}
                      </span>
                      {entry.is_dir && <span class="entry-label">{entry.label}</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <div id="logout">
        <button
          type="button"
          aria-label="Log out"
          title="Log out"
          onPointerDown={event => {
            if (event.pointerType !== "touch") return;
            logoutPointerRef.current = true;
            window.setTimeout(() => { logoutPointerRef.current = false; }, 750);
            logout();
          }}
          onClick={() => {
            if (logoutPointerRef.current) return;
            logout();
          }}
        >⏼</button>
      </div>
    </section>
  );
}
