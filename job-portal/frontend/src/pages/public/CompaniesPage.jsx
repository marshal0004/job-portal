import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Search } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { getCompanies } from '../../api/jobs';
import { useDebounce } from '../../hooks/useDebounce';

function CompaniesListPage() {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    setLoading(true);
    getCompanies({ q: debouncedSearch, page, page_size: 12 })
      .then((res) => {
        setCompanies(res.data.items || res.data || []);
        setTotalPages(res.data.total_pages || res.data.pages || 1);
      })
      .catch(() => setCompanies([]))
      .finally(() => setLoading(false));
  }, [debouncedSearch, page]);

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Companies</h1>
          <p className="text-gray-500 mt-1">Discover top companies hiring now</p>
        </div>
        <div className="w-full sm:w-72">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search companies..."
              className="pl-10"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <PageLoader />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No companies found"
          description="Try adjusting your search."
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {companies.map((company) => (
              <Link key={company.id} to={`/companies/${company.id}`}>
                <Card className="hover:shadow-md hover:border-blue-200 transition-all h-full">
                  <CardContent>
                    <div className="flex items-center gap-3 mb-3">
                      {company.logo ? (
                        <img
                          src={company.logo}
                          alt=""
                          className="h-12 w-12 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-blue-50 flex items-center justify-center">
                          <Building2 className="h-6 w-6 text-blue-600" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-semibold text-gray-900 truncate hover:text-blue-600 transition-colors">
                          {company.name}
                        </h3>
                        {company.industry && (
                          <Badge className="mt-0.5">{company.industry}</Badge>
                        )}
                      </div>
                    </div>
                    {company.location && (
                      <p className="text-sm text-gray-500">{company.location}</p>
                    )}
                    {company.description && (
                      <p className="text-sm text-gray-400 mt-2 line-clamp-2">
                        {company.description}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

export { CompaniesListPage };
