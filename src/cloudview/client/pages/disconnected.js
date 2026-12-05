import { h } from "https://esm.sh/preact@10.26.4";
import htm from "https://esm.sh/htm@3.1.1";

const html = htm.bind(h);

export function DisconnectedPage() {
  return html`
    <main class="disconnected">DISCONNECTED</main>
  `;
}
