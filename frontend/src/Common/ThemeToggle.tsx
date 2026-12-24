import { useSyncExternalStore } from 'react';
import { FiMoon, FiSun } from 'react-icons/fi';

const root = document.documentElement;

// The class on <html> is the single source of truth, so every toggle on the page stays in step
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
};
const isDarkNow = () => root.classList.contains('dark');

const ThemeToggle = () => {
  const isDark = useSyncExternalStore(subscribe, isDarkNow);
  const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  const toggle = () => {
    const nextDark = !isDarkNow();
    root.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem('theme', nextDark ? 'dark' : 'light');
    } catch {
      // storage blocked: the theme still changes for this visit
    }
  };

  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="icon-btn">
      {isDark ? <FiSun size={18} /> : <FiMoon size={18} />}
    </button>
  );
};

export default ThemeToggle;
