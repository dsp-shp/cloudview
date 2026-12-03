function queryPath(path) {
  return encodeURIComponent(path);
}

export function session() {
  return fetch("/api/session", { cache: "no-store" });
}

export function health(signal) {
  return fetch("/api/health", { cache: "no-store", signal });
}

export function listDirectory(path, { cached = false } = {}) {
  const cacheParam = cached ? "&cached=true" : "";
  return fetch(`/api/list?path=${queryPath(path)}${cacheParam}`);
}

export function downloadStatus(path) {
  return fetch(`/api/status?path=${queryPath(path)}`);
}

export function unlock(password) {
  return fetch("/api/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

export function logout() {
  return fetch(`/logout`, { method: "POST" });
}

export function openInFinder(path) {
  return fetch(`/api/open-in-finder?path=${queryPath(path)}`, { method: "POST" });
}

export function startVideo(path, signal) {
  return fetch(`/api/video/jobs?path=${queryPath(path)}`, { method: "POST", signal });
}

export function videoJob(jobId, signal) {
  return fetch(`/api/video/jobs/${encodeURIComponent(jobId)}`, { signal });
}
