import { h } from "https://esm.sh/preact@10.26.4";

export function PreviewPage(props) {
  const { openedImage, videoUrl, videoLoading, videoProgress, fullscreenStatus, fullscreenImageRef, retryPreview, loadVideo, setEntries, setOpenedImage, closePreview, stepMedia, previewTouchStartRef, normalViewportScaleRef, error } = props;
  return h("div", {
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
  );
}
