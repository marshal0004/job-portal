import { useState, useEffect, useRef } from 'react';
import { Search, MapPin } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import { jobsAPI } from '../../api/jobs';

export default function AutocompleteSearch({ onSearch, initialQuery = '', initialLocation = '' }) {
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);
  const [suggestions, setSuggestions] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef(null);

  const debouncedQuery = useDebounce(query, 300);

  useEffect(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) {
      setSuggestions([]);
      return;
    }
    setLoading(true);
    jobsAPI.getSuggestions(debouncedQuery)
      .then((res) => {
        setSuggestions(res.data.suggestions || res.data || []);
      })
      .catch(() => setSuggestions([]))
      .finally(() => setLoading(false));
  }, [debouncedQuery]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e) => {
    if (!showDropdown || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const suggestion = suggestions[activeIndex];
      if (suggestion.title) setQuery(suggestion.title);
      if (suggestion.location) setLocation(suggestion.location);
      setShowDropdown(false);
      setActiveIndex(-1);
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
      setActiveIndex(-1);
    }
  };

  const handleSuggestionClick = (suggestion) => {
    if (suggestion.title) setQuery(suggestion.title);
    if (suggestion.location) setLocation(suggestion.location);
    setShowDropdown(false);
    setActiveIndex(-1);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setShowDropdown(false);
    onSearch?.(query, location);
  };

  return (
    <form onSubmit={handleSubmit} ref={wrapperRef} className="w-full relative">
      <div className="flex flex-col sm:flex-row gap-2 bg-white/95 backdrop-blur-md rounded-2xl p-2 shadow-xl border border-gray-100">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowDropdown(true);
              setActiveIndex(-1);
            }}
            onFocus={() => { if (suggestions.length > 0) setShowDropdown(true); }}
            onKeyDown={handleKeyDown}
            placeholder="Job title, keyword, or company"
            className="w-full pl-10 pr-4 py-3 bg-transparent text-gray-900 placeholder-gray-400 outline-none text-base rounded-xl hover:bg-gray-50 transition-colors"
            autoComplete="off"
          />
        </div>
        <div className="hidden sm:block w-px bg-gray-200 my-2" />
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-gray-50 transition-colors">
          <MapPin className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City or Remote"
            className="w-full bg-transparent text-gray-900 placeholder-gray-400 outline-none text-base"
            autoComplete="off"
          />
        </div>
        <button
          type="submit"
          className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 shrink-0"
        >
          <Search className="w-4 h-4" />
          <span className="hidden sm:inline">Search</span>
        </button>
      </div>

      {/* Suggestions Dropdown */}
      {showDropdown && suggestions.length > 0 && (
        <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50 max-h-72 overflow-y-auto">
          {suggestions.map((suggestion, index) => (
            <button
              key={index}
              type="button"
              onClick={() => handleSuggestionClick(suggestion)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                index === activeIndex ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-gray-50 text-gray-700'
              }`}
            >
              <Search className="w-4 h-4 text-gray-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-sm truncate">
                  {suggestion.title || suggestion.text || suggestion}
                </p>
                {suggestion.location && (
                  <p className="text-xs text-gray-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3" /> {suggestion.location}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Loading indicator */}
      {loading && debouncedQuery && (
        <div className="absolute right-16 top-1/2 -translate-y-1/2">
          <div className="w-4 h-4 border-2 border-gray-200 border-t-indigo-600 rounded-full animate-spin" />
        </div>
      )}
    </form>
  );
}
