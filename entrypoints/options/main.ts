import { browser } from 'wxt/browser';
import './style.css';
const input = document.querySelector<HTMLInputElement>('#auto-open')!;
const link = document.querySelector<HTMLAnchorElement>('#download')!;
let objectUrl: string | undefined;
async function render() {
  const s = (await browser.runtime.sendMessage({
    kind: 'GET_SUMMARY',
    schemaVersion: 1,
  })) as { autoOpenEnabled: boolean; diagnosticCount: number } | null;
  if (!s) throw new Error('Unavailable');
  input.checked = s.autoOpenEnabled;
  document.querySelector('#count')!.textContent =
    s.diagnosticCount + ' sự kiện cục bộ';
}
function report() {
  document.querySelector('#error')!.textContent =
    'Không kết nối được nền hỗ trợ.';
}
input.addEventListener('change', () => {
  void browser.runtime
    .sendMessage({
      kind: 'SET_AUTO_OPEN',
      schemaVersion: 1,
      value: input.checked,
    })
    .then(render)
    .catch(report);
});
document.querySelector('#clear')!.addEventListener('click', () => {
  void browser.runtime
    .sendMessage({ kind: 'CLEAR_DIAGNOSTICS', schemaVersion: 1 })
    .then(async () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      link.hidden = true;
      await render();
    })
    .catch(report);
});
document.querySelector('#export')!.addEventListener('click', () => {
  void browser.runtime
    .sendMessage({ kind: 'EXPORT_DIAGNOSTICS', schemaVersion: 1 })
    .then((result: { json: string }) => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(
        new Blob([result.json], { type: 'application/json' }),
      );
      link.href = objectUrl;
      link.download = 'vote-assist-diagnostics.json';
      link.hidden = false;
    })
    .catch(report);
});
window.addEventListener('pagehide', () => {
  if (objectUrl) URL.revokeObjectURL(objectUrl);
});
void render().catch(report);
