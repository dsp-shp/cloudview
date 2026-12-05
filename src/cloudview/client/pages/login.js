import { h } from "https://esm.sh/preact@10.26.4";

export function LoginPage({ password, setPassword, unlockError, setUnlockError, unlockSuccess, shake, submitPassword }) {
  return h("main", { class: "login" },
    h("form", { onSubmit: submitPassword },
      h("input", {
        id: "password",
        className: shake ? "shake-error" : "",
        type: "password",
        value: password,
        required: true,
        autoFocus: true,
        autoComplete: "current-password",
        onInput: (e) => {
          setPassword(e.currentTarget.value);
          if (unlockError) setUnlockError(false);
        },
        onBlur: (e) => {
          const input = e.currentTarget;
          setTimeout(() => input.focus(), 0);
        },
        placeholder: "PASSWORD",
        style: {
          fontWeight: 1000,
          color: unlockSuccess ? "#00ff00" : unlockError ? "#ff3b30" : "#ffffff",
          minWidth: "0",
          maxWidth: "100%",
          boxSizing: "border-box",
          textAlign: "center",
          transition: "width 0.1s, color 0.2s",
          display: "block",
          margin: "0 auto",
          background: "transparent",
          caretColor: "transparent",
        }
      }),
    ),
  );
}
