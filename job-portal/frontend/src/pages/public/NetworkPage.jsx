import { useState, useEffect, useRef } from 'react';
import { Sidebar } from '../../components/layout/Sidebar';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { ConnectionCard } from '../../components/network/ConnectionCard';
import { SuggestionCard } from '../../components/network/SuggestionCard';
import { connectionsAPI } from '../../api/connections';
import { Search, Users, UserPlus, Building2, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce';
import { toast } from 'sonner';

function SkeletonCard() {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 animate-pulse">
      <div className="flex items-start gap-3">
        <div className="w-12 h-12 rounded-full bg-gray-200 flex-shrink-0" />
        <div className="flex-1 min-w-0 space-y-2">
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-3 bg-gray-200 rounded w-1/2" />
        </div>
        <div className="h-8 w-20 bg-gray-200 rounded-lg" />
      </div>
    </div>
  );
}

function SuggestionSkeleton() {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 animate-pulse">
      <div className="flex flex-col items-center text-center">
        <div className="w-14 h-14 rounded-full bg-gray-200 mb-3" />
        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2" />
        <div className="h-3 bg-gray-200 rounded w-1/2 mb-3" />
        <div className="h-8 w-full bg-gray-200 rounded-lg" />
      </div>
    </div>
  );
}

const industries = [
  'Technology', 'Finance', 'Healthcare', 'Education', 'Marketing',
  'Design', 'Engineering', 'Sales', 'Consulting', 'Media',
];

export default function NetworkPage() {
  const [pending, setPending] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [connections, setConnections] = useState([]);
  const [totalCount, setTotalCount] = useState(0);

  const [pendingLoading, setPendingLoading] = useState(true);
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);
  const [connectionsLoading, setConnectionsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 300);

  const [showAllPending, setShowAllPending] = useState(false);
  const [showAllSuggestions, setShowAllSuggestions] = useState(false);

  // Keep search ref in sync for event handler access
  const searchRef = useRef(debouncedSearch);
  useEffect(() => { searchRef.current = debouncedSearch; });

  // Initial data fetch
  useEffect(() => {
    let cancelled = false;

    connectionsAPI.getPending()
      .then((res) => { if (!cancelled) setPending(res.data.items || res.data || []); })
      .catch(() => { if (!cancelled) toast.error('Failed to load invitations'); })
      .finally(() => { if (!cancelled) setPendingLoading(false); });

    connectionsAPI.getSuggestions({ limit: 20 })
      .then((res) => { if (!cancelled) setSuggestions(res.data.items || res.data || []); })
      .catch(() => { if (!cancelled) toast.error('Failed to load suggestions'); })
      .finally(() => { if (!cancelled) setSuggestionsLoading(false); });

    connectionsAPI.getConnections({})
      .then((res) => {
        if (!cancelled) {
          const items = res.data.items || res.data || [];
          setConnections(items);
          setTotalCount(res.data.total || items.length);
        }
      })
      .catch(() => { if (!cancelled) toast.error('Failed to load connections'); })
      .finally(() => { if (!cancelled) setConnectionsLoading(false); });

    return () => { cancelled = true; };
  }, []);

  // Re-fetch connections when search changes
  useEffect(() => {
    const params = {};
    if (debouncedSearch) params.search = debouncedSearch;
    let cancelled = false;
    connectionsAPI.getConnections(params)
      .then((res) => {
        if (!cancelled) {
          const items = res.data.items || res.data || [];
          setConnections(items);
          setTotalCount(res.data.total || items.length);
          setConnectionsLoading(false);
        }
      })
      .catch(() => { if (!cancelled) { toast.error('Failed to load connections'); setConnectionsLoading(false); } });
    return () => { cancelled = true; };
  }, [debouncedSearch]);

  // Handle actions from ConnectionCard
  const handlePendingAction = (action, id) => {
    if (action === 'accepted' || action === 'rejected') {
      setPending((prev) => prev.filter((p) => (p.id || p.connection_id) !== id));
      if (action === 'accepted') {
        // Refresh connections and suggestions
        setConnectionsLoading(true);
        connectionsAPI.getConnections({ search: searchRef.current })
          .then((res) => {
            const items = res.data.items || res.data || [];
            setConnections(items);
            setTotalCount(res.data.total || items.length);
          })
          .catch(() => toast.error('Failed to load connections'))
          .finally(() => setConnectionsLoading(false));
        connectionsAPI.getSuggestions({ limit: 20 })
          .then((res) => setSuggestions(res.data.items || res.data || []))
          .catch(() => {});
      }
    }
  };

  const handleSuggestionConnect = (personId) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === personId ? { ...s, status: 'pending' } : s))
    );
  };

  const handleConnectionRemove = (action, id) => {
    if (action === 'removed') {
      setConnections((prev) => prev.filter((c) => (c.id || c.connection_id) !== id));
      setTotalCount((prev) => Math.max(0, prev - 1));
    }
  };

  const displayedPending = showAllPending ? pending : pending.slice(0, 4);
  const displayedSuggestions = showAllSuggestions ? suggestions : suggestions.slice(0, 6);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex gap-8">
        {/* Sidebar */}
        <Sidebar />

        {/* Main content */}
        <div className="flex-1 min-w-0">
          {/* Page header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">My Network</h1>
              <p className="text-gray-500 mt-1">Manage your connections and grow your network</p>
            </div>
          </div>

          {/* Pending Invitations */}
          {pendingLoading ? (
            <div className="mb-8">
              <h2 className="text-lg font-semibold text-gray-900 mb-3">Pending Invitations</h2>
              <div className="space-y-3">
                {[1, 2, 3].map((i) => <SkeletonCard key={i} />)}
              </div>
            </div>
          ) : pending.length > 0 ? (
            <div className="mb-8">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CardTitle>Pending Invitations</CardTitle>
                    <Badge variant="primary">{pending.length}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {displayedPending.map((person) => (
                    <ConnectionCard
                      key={person.id || person.connection_id}
                      person={person}
                      context="pending"
                      onAction={handlePendingAction}
                    />
                  ))}
                  {pending.length > 4 && (
                    <button
                      onClick={() => setShowAllPending(!showAllPending)}
                      className="flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium mt-2"
                    >
                      {showAllPending ? (
                        <>Show less <ChevronUp className="h-4 w-4" /></>
                      ) : (
                        <>Show all {pending.length} invitations <ChevronDown className="h-4 w-4" /></>
                      )}
                    </button>
                  )}
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* People You May Know */}
          <div className="mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-indigo-500" />
                  <CardTitle>People You May Know</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {suggestionsLoading ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {[1, 2, 3, 4, 5, 6].map((i) => <SuggestionSkeleton key={i} />)}
                  </div>
                ) : suggestions.length === 0 ? (
                  <EmptyState
                    icon={UserPlus}
                    title="No suggestions yet"
                    description="Check back later for new people to connect with"
                  />
                ) : (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {displayedSuggestions.map((person) => (
                        <SuggestionCard
                          key={person.id}
                          person={person}
                          onConnect={handleSuggestionConnect}
                        />
                      ))}
                    </div>
                    {suggestions.length > 6 && (
                      <button
                        onClick={() => setShowAllSuggestions(!showAllSuggestions)}
                        className="flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium mt-4"
                      >
                        {showAllSuggestions ? (
                          <>Show less <ChevronUp className="h-4 w-4" /></>
                        ) : (
                          <>Show all suggestions <ChevronDown className="h-4 w-4" /></>
                        )}
                      </button>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* My Connections */}
          <div>
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CardTitle>My Connections</CardTitle>
                  <Badge variant="default">{totalCount}</Badge>
                </div>
                {/* Search */}
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search connections..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 placeholder:text-gray-400"
                  />
                </div>
              </CardHeader>
              <CardContent>
                {connectionsLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => <SkeletonCard key={i} />)}
                  </div>
                ) : connections.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title={searchQuery ? 'No matching connections' : 'No connections yet'}
                    description={
                      searchQuery
                        ? `No connections found for "${searchQuery}"`
                        : 'Start connecting with people to grow your network'
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {connections.map((person) => (
                      <ConnectionCard
                        key={person.id || person.connection_id}
                        person={person}
                        context="connection"
                        onAction={handleConnectionRemove}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Right sidebar */}
        <aside className="hidden xl:block w-72 flex-shrink-0">
          <div className="sticky top-20 space-y-5">
            {/* Quick stats */}
            <Card>
              <CardContent className="p-5">
                <h3 className="text-sm font-semibold text-gray-900 mb-4">Network Stats</h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Users className="h-4 w-4 text-indigo-500" />
                      Total Connections
                    </div>
                    <span className="text-sm font-semibold text-gray-900">{totalCount}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <UserPlus className="h-4 w-4 text-amber-500" />
                      Pending Requests
                    </div>
                    <span className="text-sm font-semibold text-gray-900">{pending.length}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Browse by industry */}
            <Card>
              <CardContent className="p-5">
                <h3 className="text-sm font-semibold text-gray-900 mb-3">Browse by Industry</h3>
                <div className="space-y-1.5">
                  {industries.map((industry) => (
                    <button
                      key={industry}
                      className="flex items-center gap-2 w-full text-sm text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg px-2.5 py-1.5 transition-colors text-left"
                    >
                      <Building2 className="h-3.5 w-3.5 text-gray-400" />
                      {industry}
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </aside>
      </div>
    </div>
  );
}
