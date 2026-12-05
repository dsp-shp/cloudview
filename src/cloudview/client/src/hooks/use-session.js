import { useEffect, useRef, useState } from "https://esm.sh/preact@10.26.4/hooks";
import * as api from "../api.js";

export function useSession({ onLock, onLogout }) {
  const [unlocked, setUnlocked] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [password, setPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const [unlockSuccess, setUnlockSuccess] = useState("");
  const [shake, setShake] = useState(false);
  const logoutInProgressRef = useRef(false);
  const sessionChannelRef = useRef(null);
  const lockSessionRef = useRef(null);
  const onLockRef = useRef(onLock);
  const onLogoutRef = useRef(onLogout);
  onLockRef.current = onLock;
  onLogoutRef.current = onLogout;

  function triggerError() {
    setUnlockError(true);
    setShake(true);
    setTimeout(() => setShake(false), 350);
  }

  function lockSession() {
    logoutInProgressRef.current = false;
    setUnlocked(false);
    setPassword("");
    setUnlockError("");
    setUnlockSuccess("");
    setUnlocking(false);
    onLockRef.current?.();
  }
  lockSessionRef.current = lockSession;

  function logout() {
    if (logoutInProgressRef.current) return;
    logoutInProgressRef.current = true;
    onLogoutRef.current?.();
    sessionChannelRef.current?.postMessage({ type: "logout" });
    lockSession();
    api.abortPendingRequests();
    api.logout().catch(() => {});
    window.setTimeout(() => window.location.reload(), 0);
  }

  async function submitPassword(event) {
    event.preventDefault();
    setUnlockError("");
    setUnlocking(true);
    try {
      const response = await api.unlock(password);
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not unlock service files");
      setUnlockSuccess(true);
      setTimeout(() => setUnlocked(true), 600);
    } catch (err) {
      setUnlockError(err.message);
      triggerError();
    } finally {
      setUnlocking(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    api.session()
      .then(response => response.json())
      .then(session => {
        if (!cancelled && session.unlocked) setUnlocked(true);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setSessionChecked(true);
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel("service-session");
    sessionChannelRef.current = channel;
    channel.onmessage = event => {
      if (event.data?.type === "logout") lockSessionRef.current?.();
    };
    return () => {
      channel.close();
      if (sessionChannelRef.current === channel) sessionChannelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    let active = true;
    let checking = false;
    const checkSession = async () => {
      if (checking) return;
      checking = true;
      try {
        const response = await api.session();
        const session = await response.json();
        if (active && response.ok && !session.unlocked) lockSessionRef.current?.();
      } catch (_) {
        // Keep the current view during brief network interruptions.
      } finally {
        checking = false;
      }
    };
    const timer = window.setInterval(checkSession, 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [unlocked]);

  return {
    unlocked, sessionChecked, password, setPassword, unlocking, unlockError,
    setUnlockError, unlockSuccess, shake, submitPassword, lockSession, logout,
  };
}
