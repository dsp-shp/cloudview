export function readRoute() {
  return {
    path: window.location.pathname.split("/").filter(Boolean).map(decodeURIComponent).join("/"),
  };
}

export function routeUrl(path) {
  const encodedPath = path.split("/").filter(Boolean).map(encodeURIComponent).join("/");
  return `/${encodedPath}`;
}

export function parentPath(path) {
  return path.split("/").slice(0, -1).join("/");
}

export function retryPreview(event, src) {
  const image = event.currentTarget;
  const retries = Number(image.dataset.retries || 0);
  window.setTimeout(() => {
    if (!image.isConnected) return;
    image.dataset.retries = String(retries + 1);
    image.src = `${src}&retry=${retries + 1}`;
  }, Math.min(500 * (retries + 1), 3000));
}
