import { h } from "https://esm.sh/preact@10.26.4";
import htm from "https://esm.sh/htm@3.1.1";

const html = htm.bind(h);

export function PreviewPage(props) {
  const { openedImage, videoUrl, videoLoading, videoProgress, fullscreenStatus, fullscreenImageRef, retryPreview, loadVideo, setEntries, setOpenedImage, closePreview, stepMedia, previewTouchStartRef, normalViewportScaleRef, error } = props;
  return html`
    <div
    class="fullscreen"
    role="dialog"
    aria-modal="true"
    aria-label=${openedImage.label}
    onClick=${event => { if (event.target === event.currentTarget) closePreview(); }}
    onTouchStart=${event => {
      previewTouchStartRef.current = window.visualViewport?.scale > normalViewportScaleRef.current + 0.01 || event.touches.length !== 1
        ? null
        : { x: event.touches[0].clientX, y: event.touches[0].clientY };
    }}
    onTouchCancel=${() => { previewTouchStartRef.current = null; }}
    onTouchEnd=${event => {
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
    }}
  >
    ${openedImage.is_video
      ? videoUrl
        ? html`
          <video class="video-stage" src=${videoUrl} autoPlay controls playsInline></video>
        `
        : html`
          <div class="video-stage">
            ${openedImage.preview_path && openedImage.preview_status === "ready"
              ? html`
                <img
                  ref=${fullscreenImageRef}
                  src=${`/api/image?path=${encodeURIComponent(openedImage.preview_path)}`}
                  alt=${openedImage.label}
                  onError=${event => retryPreview(event, `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`)}
                />
              `
              : openedImage.preview_status === "failed"
                ? html`
                  <span class="video-error" role="alert">${openedImage.preview_error || "Could not load video preview"}</span>
                `
                : openedImage.preview_path
                  ? html`
                    <span class="download-state" role="status"><span class="spinner" aria-hidden="true"></span>Loading preview…</span>
                  `
                  : html`
                    <span class="placeholder" aria-hidden="true">🎬</span>
                  `}
            ${videoLoading && html`
              <span class="download-state" role="status"><span class="spinner" aria-hidden="true"></span>Loading video… ${videoProgress}%</span>
            `}
            ${!videoLoading && (!openedImage.preview_path || ["ready", "failed"].includes(openedImage.preview_status)) && html`
              <button
              class="play"
              type="button"
              aria-label="Play video"
              onClick=${() => loadVideo(openedImage)}
            >
              <svg class="progress-ring" viewBox="0 0 100 100" aria-hidden="true">
                <circle class="progress-track" cx="50" cy="50" r="45"></circle>
                <circle
                  class="progress-value"
                  cx="50"
                  cy="50"
                  r="45"
                  stroke-dashoffset=${283 - (2.83 * videoProgress)}
                ></circle>
              </svg>
              ▶
              </button>
            `}
            ${error && html`
              <div class="video-error" role="alert">${error}</div>
            `}
          </div>
        `
      : fullscreenStatus === "failed"
        ? html`
          <div class="download-state" role="alert">${openedImage.preview_error || openedImage.error || "Could not load preview"}</div>
        `
        : openedImage.preview_path
          ? html`
            <div class="fullscreen-image">
              <img
                ref=${fullscreenImageRef}
                src=${`/api/image?path=${encodeURIComponent(openedImage.preview_path)}`}
                alt=${openedImage.label}
                onError=${event => {
                  const statusKey = "preview_status";
                  setEntries(current => current.map(item => item.path === openedImage.path
                    ? { ...item, [statusKey]: "downloading" }
                    : item));
                  setOpenedImage(current => current?.path === openedImage.path
                    ? { ...current, [statusKey]: "downloading" }
                    : current);
                  retryPreview(event, `/api/image?path=${encodeURIComponent(openedImage.preview_path)}`);
                }}
              />
              ${fullscreenStatus && fullscreenStatus !== "ready" && html`
                <div class="download-state" role="status">
                <span class="spinner" aria-hidden="true"></span>
                ${openedImage.preview_status === "decrypting" ? "Decrypting preview…" : `Loading preview… ${openedImage.preview_progress ?? openedImage.progress ?? 0}%`}
                </div>
              `}
            </div>
          `
          : html`
            <div class="fullscreen-image">
              <span class="placeholder" aria-hidden="true">📄</span>
              <div>${openedImage.label}</div>
            </div>
          `}
    </div>
  `;
}
