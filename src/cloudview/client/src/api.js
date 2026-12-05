const pendingRequests = new Set();

function request(url, options = {}) {
  const controller = new AbortController();
  const parentSignal = options.signal;
  const abortFromParent = () => controller.abort(parentSignal.reason);
  if (parentSignal?.aborted) abortFromParent();
  else parentSignal?.addEventListener("abort", abortFromParent, { once: true });
  pendingRequests.add(controller);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => {
    pendingRequests.delete(controller);
    parentSignal?.removeEventListener("abort", abortFromParent);
  });
}

export function abortPendingRequests() {
  for (const controller of pendingRequests) controller.abort();
  pendingRequests.clear();
}

function queryPath(path) {
  return encodeURIComponent(path);
}

export function session() {
  return request("/api/session", { cache: "no-store" });
}

export function health(signal) {
  return request("/api/health", { cache: "no-store", signal });
}

export function listDirectory(path, { cached = false } = {}) {
  const cacheParam = cached ? "&cached=true" : "";
  return request(`/api/list?path=${queryPath(path)}${cacheParam}`);
}

export function downloadStatus(path) {
  return request(`/api/status?path=${queryPath(path)}`);
}

export function unlock(password) {
  return request("/api/unlock", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
}

export function logout() {
  return request("/logout", { method: "POST", priority: "high" });
}

export function openInFinder(path) {
  return request(`/api/open-in-finder?path=${queryPath(path)}`, { method: "POST" });
}

export function startVideo(path, signal) {
  return request(`/api/video/jobs?path=${queryPath(path)}`, { method: "POST", signal });
}

export function videoJob(jobId, signal) {
  return request(`/api/video/jobs/${encodeURIComponent(jobId)}`, { signal });
}
