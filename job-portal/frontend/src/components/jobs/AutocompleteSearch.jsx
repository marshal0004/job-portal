import { useState, useRef, useEffect } from 'react';
import { jobsAPI } from '../../api/jobs';
import { Search, MapPin, Briefcase } from 'lucide-react';

export default function AutocompleteSearch({ onSearch, initialQuery = '', initialLocation = '' }) {
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);
  const [suggestions, setSuggestions] = useState({ titles: [], locations: [] });
  const [showDropdown, setShowDropdown] = useState(false);
  const [focused, setFocused] = useState(false);
  const debounceRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchSuggestions = (q) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!q || q.length < 2) {
      setSuggestions({ titles: [], locations: [] });
      return;
    }
    debounceRef.current = setTimeout(() => {
      jobsAPI.getSuggestions(q)
        .then(res => setSuggestions(res.data))
        .catch(() => {});
    }, 300);
  };

  const handleQueryChange = (val) => {
    setQuery(val);
    fetchSuggestions(val);
    setShowDropdown(true);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    setShowDropdown(false);
    onSearch(query, location);
  };

  const selectSuggestion = (type, val) => {
    if (type === 'title') setQuery(val);
    if (type === 'location') setLocation(val);
    setShowDropdown(false);
  };

  const hasSuggestions = suggestions.titles.length > 0 || suggestions.locations.length > 0;

  return (
    <form onSubmit={handleSearch} ref={wrapperRef} className="relative">
      <div className={`bg-white/95 backdrop-blur-md rounded-2xl p-2 flex flex-col sm:flex-row gap-2 transition-all duration-500 ${
        focused ? 'shadow-2xl shadow-indigo-400/40 ring-2 ring-indigo-400/50 scale-[1.01]' : 'shadow-2xl shadow-indigo-900/30'
      }`}>
        <div className="flex-1 flex items-center gap-2 px-4 py-3 rounded-xl hover:bg-gray-50 transition-colors">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            type="text"
            placeholder="Job title, keyword, or company"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            onFocus={() => { setFocused(true); if (hasSuggestions) setShowDropdown(true); }}
            onBlur={() => setFocused(false)}
            className="w-full bg-transparent text-gray-900 placeholder-gray-400 outline-none text-base"
            autoComplete="off"
          />
        </div>
        <div className="hidden sm:block w-px bg-gray-200 my-2" />
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl hover:bg-gray-50 transition-colors">
          <MapPin className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            type="text"
            placeholder="City or Remote"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            className="w-full bg-transparent text-gray-900 placeholder-gray-400 outline-none text-base"
          />
        </div>
        <button type="submit" className="px-8 py-3 bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-xl font-semibold hover:from-indigo-700 hover:to-blue-700 transition-all shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 shrink-0">
          <Search className="w-4 h-4" /> Search
        </button>
      </div>

      {/* Autocomplete Dropdown */}
      {showDropdown && hasSuggestions && (
        <div className="absolute z-50 left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden max-h-80 overflow-y-auto">
          {suggestions.titles.length > 0 && (
            <div className="p-2">
              <p className="px-3 py-1 text-xs font-semibold text-gray-400 uppercase">Job Titles</p>
              {suggestions.titles.map(title => (
                <button key={title} type="button" onMouseDown={() => selectSuggestion('title', title)}
                  className="w-full text-left px-3 py-2 hover:bg-indigo-50 rounded-lg text-sm text-gray-700 flex items-center gap-2 transition-colors">
                  <Briefcase className="w-4 h-4 text-indigo-400" /> {title}
                </button>
              ))}
            </div>
          )}
          {suggestions.locations.length > 0 && (
            <div className="p-2 border-t border-gray-50">
              <p className="px-3 py-1 text-xs font-semibold text-gray-400 uppercase">Locations</p>
              {suggestions.locations.map(loc => (
                <button key={loc} type="button" onMouseDown={() => selectSuggestion('location', loc)}
                  className="w-full text-left px-3 py-2 hover:bg-indigo-50 rounded-lg text-sm text-gray-700 flex items-center gap-2 transition-colors">
                  <MapPin className="w-4 h-4 text-indigo-400" /> {loc}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </form>
  );
}
