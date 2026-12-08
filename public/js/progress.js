// The thin bar at the top. It runs while a page or a request is loading.
const MINIMUM_MS = 350; // short enough not to slow anyone, long enough to be seen

let bar;
let running = 0;
let startedAt = 0;
let finish;

function show(state) {
  if (!bar) {
    bar = document.createElement('div');
    bar.setAttribute('aria-hidden', 'true');
    document.body.append(bar);
  }
  bar.className = `topbar ${state}`;
}

export function startProgress() {
  clearTimeout(finish);
  if (running++ === 0) {
    startedAt = performance.now();
    show('');
    void document.body.offsetWidth; // so the animation starts from the left again
    show('loading');
  }
}

export function endProgress() {
  if (running === 0 || --running > 0) return;
  finish = setTimeout(() => show('done'), Math.max(0, MINIMUM_MS - (performance.now() - startedAt)));
}

// Start the bar as soon as someone follows a link to another page.
export function watchNavigation() {
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || link.target || link.hasAttribute('download')) return;
    const to = new URL(link.href, location.href);
    if (to.origin !== location.origin || (to.pathname === location.pathname && to.search === location.search)) return;
    startProgress();
  });
  // Going back can restore a page with the bar half way: put it away.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      running = 0;
      show('done');
    }
  });
}
