import { Sun, Moon } from 'lucide-react';
import useThemeStore from '../../store/themeStore';

export default function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useThemeStore();
  const isDark = theme === 'dark';

  return (
    <button
      onClick={toggleTheme}
      className={`
        relative inline-flex items-center justify-center
        w-9 h-9 rounded-lg
        text-gray-500 hover:text-indigo-600
        hover:bg-gray-100 dark:hover:bg-gray-800
        dark:text-gray-400 dark:hover:text-indigo-400
        transition-all duration-300 ease-in-out
        focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2
        dark:focus:ring-offset-gray-900
        ${className}
      `}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      <span className="relative w-5 h-5">
        <Sun
          className={`
            absolute inset-0 w-5 h-5
            transition-all duration-300 ease-in-out
            ${isDark ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 rotate-90 scale-50'}
          `}
        />
        <Moon
          className={`
            absolute inset-0 w-5 h-5
            transition-all duration-300 ease-in-out
            ${isDark ? 'opacity-0 -rotate-90 scale-50' : 'opacity-100 rotate-0 scale-100'}
          `}
        />
      </span>
    </button>
  );
}
