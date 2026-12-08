// Small helpers shared by every page. Data only ever becomes textContent.
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...[children].flat().filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

// The one place money is formatted: 250000 shows as ₦2,500.
export function formatMoney(cents) {
  if (cents === null) return 'No tickets yet';
  if (cents === 0) return 'Free';
  return `₦${(cents / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`;
}

export function formatDate(iso) {
  return new Date(iso).toLocaleString('en-NG', {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  });
}

export function dateTile(event) {
  const date = new Date(event.startsAt);
  const colour = [...event.title].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 4;
  return el('div', { class: `tile tile-${colour}`, 'aria-hidden': 'true' }, [
    el('span', { text: date.toLocaleString('en-NG', { month: 'short' }) }),
    el('strong', { text: String(date.getDate()) }),
  ]);
}

// Calls onEnd once when time runs out. Stops itself if the element is gone.
export function countdown(until, onEnd = () => {}) {
  const node = el('span', { class: 'countdown' });
  let timer;
  const tick = () => {
    const seconds = Math.max(0, Math.ceil((Date.parse(until) - Date.now()) / 1000));
    node.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (seconds === 0) {
      clearInterval(timer);
      onEnd();
    }
  };
  tick();
  timer = setInterval(() => (node.isConnected ? tick() : clearInterval(timer)), 1000);
  return node;
}
