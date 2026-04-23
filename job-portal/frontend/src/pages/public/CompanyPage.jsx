import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Building2, MapPin, Globe, Users, ArrowLeft, Briefcase, Heart, Target, Award, TrendingUp, MessageSquare, Star, Zap, ChevronRight } from 'lucide-react';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import JobCard from '../../components/jobs/JobCard';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { jobsAPI } from '../../api/jobs';
import { reviewsAPI } from '../../api/reviews';
import { interviewsAPI } from '../../api/interviews';
import { toast } from 'sonner';

export default function CompanyPage() {
  const { id } = useParams();
  const [company, setCompany] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [reviewSummary, setReviewSummary] = useState(null);
  const [interviewSummary, setInterviewSummary] = useState(null);
  const [topReviews, setTopReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      jobsAPI.getCompany(id),
      jobsAPI.search({ company_id: id, page_size: 10 }),
      reviewsAPI.getReviewSummary(id).catch(() => ({ data: null })),
      reviewsAPI.getCompanyReviews(id, { page: 1, page_size: 3 }).catch(() => ({ data: { items: [] } })),
      interviewsAPI.getInterviewSummary(id).catch(() => ({ data: null })),
    ])
      .then(([companyRes, jobsRes, reviewSummaryRes, reviewsRes, interviewSummaryRes]) => {
        setCompany(companyRes.data);
        setJobs(jobsRes.data.items || jobsRes.data || []);
        setReviewSummary(reviewSummaryRes.data);
        setTopReviews(reviewsRes.data.items || []);
        setInterviewSummary(interviewSummaryRes.data);
      })
      .catch(() => toast.error('Failed to load company'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <PageLoader />;
  if (!company) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center">
        <EmptyState icon={Building2} title="Company not found" />
        <Link to="/companies">
          <Button variant="outline" className="mt-4">
            <ArrowLeft className="h-4 w-4 mr-1" /> Back to Companies
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/companies"
        className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Companies
      </Link>

      {/* Company Header */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 lg:p-8 mb-8">
        <div className="flex items-start gap-4">
          {company.logo ? (
            <img src={company.logo} alt={company.name} className="h-16 w-16 rounded-xl object-cover" />
          ) : (
            <div className="h-16 w-16 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
              <Building2 className="h-8 w-8 text-blue-600" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-bold text-gray-900">{company.name}</h1>
            {company.industry && (
              <Badge className="mt-1">{company.industry}</Badge>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-4 mt-4 text-sm text-gray-500">
          {company.location && (
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{company.location}</span>
          )}
          {company.website && (
            <a href={company.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-blue-600 hover:underline">
              <Globe className="h-4 w-4" /> Website
            </a>
          )}
          {company.size && (
            <span className="flex items-center gap-1"><Users className="h-4 w-4" />{company.size} employees</span>
          )}
        </div>

        {company.description && (
          <p className="mt-4 text-gray-600 leading-relaxed">{company.description}</p>
        )}
      </div>

      {/* Company Stats Section */}
      {(reviewSummary || interviewSummary) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {reviewSummary?.average_rating !== undefined && (
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                <span className="text-2xl font-bold text-gray-900">{reviewSummary.average_rating?.toFixed(1) || '—'}</span>
              </div>
              <p className="text-xs text-gray-500">{reviewSummary.total_reviews || 0} reviews</p>
            </div>
          )}
          {interviewSummary && (
            <>
              <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
                <div className="text-2xl font-bold text-indigo-600 mb-1">{interviewSummary.avg_rounds || '—'}</div>
                <p className="text-xs text-gray-500">Avg Interview Rounds</p>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
                <div className="text-2xl font-bold text-emerald-600 mb-1">{interviewSummary.offer_rate ? `${interviewSummary.offer_rate}%` : '—'}</div>
                <p className="text-xs text-gray-500">Offer Rate</p>
              </div>
            </>
          )}
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <div className="text-2xl font-bold text-purple-600 mb-1">{jobs.length}</div>
            <p className="text-xs text-gray-500">Active Jobs</p>
          </div>
        </div>
      )}

      {/* Enhanced Company Profile Details */}
      {(company.mission || company.values || company.culture || company.benefits || company.tech_stack) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {company.mission && (
            <Card>
              <CardContent>
                <div className="flex items-center gap-2 mb-3">
                  <Target className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-semibold text-gray-900">Mission</h3>
                </div>
                <p className="text-sm text-gray-600 leading-relaxed">{company.mission}</p>
              </CardContent>
            </Card>
          )}
          {company.values && (
            <Card>
              <CardContent>
                <div className="flex items-center gap-2 mb-3">
                  <Heart className="w-5 h-5 text-pink-600" />
                  <h3 className="font-semibold text-gray-900">Values</h3>
                </div>
                <p className="text-sm text-gray-600 leading-relaxed">{company.values}</p>
              </CardContent>
            </Card>
          )}
          {company.culture && (
            <Card>
              <CardContent>
                <div className="flex items-center gap-2 mb-3">
                  <Zap className="w-5 h-5 text-yellow-600" />
                  <h3 className="font-semibold text-gray-900">Culture</h3>
                </div>
                <p className="text-sm text-gray-600 leading-relaxed">{company.culture}</p>
              </CardContent>
            </Card>
          )}
          {company.benefits && (
            <Card>
              <CardContent>
                <div className="flex items-center gap-2 mb-3">
                  <Award className="w-5 h-5 text-emerald-600" />
                  <h3 className="font-semibold text-gray-900">Benefits</h3>
                </div>
                <div className="text-sm text-gray-600 leading-relaxed">
                  {Array.isArray(company.benefits) ? (
                    <div className="flex flex-wrap gap-2">
                      {company.benefits.map((benefit, i) => (
                        <span key={i} className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-medium">{benefit}</span>
                      ))}
                    </div>
                  ) : (
                    <p>{company.benefits}</p>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
          {company.tech_stack && (
            <Card className="md:col-span-2">
              <CardContent>
                <div className="flex items-center gap-2 mb-3">
                  <TrendingUp className="w-5 h-5 text-blue-600" />
                  <h3 className="font-semibold text-gray-900">Tech Stack</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(Array.isArray(company.tech_stack) ? company.tech_stack : JSON.parse(company.tech_stack || '[]')).map((tech, i) => (
                    <span key={i} className="px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-xs font-medium">{tech}</span>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Interview Reviews Section */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-indigo-600" />
            Interview Reviews
            {interviewSummary?.total_reviews > 0 && (
              <span className="text-sm font-normal text-gray-400">({interviewSummary.total_reviews})</span>
            )}
          </h2>
          <Link
            to={`/interview-reviews?employer_id=${id}`}
            className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
          >
            View all <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        {interviewSummary?.total_reviews > 0 ? (
          <Card>
            <CardContent>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-indigo-600">{interviewSummary.average_difficulty?.toFixed(1) || '—'}</div>
                  <p className="text-xs text-gray-500">Avg Difficulty</p>
                </div>
                <div>
                  <div className="text-2xl font-bold text-emerald-600">{interviewSummary.offer_rate ? `${interviewSummary.offer_rate}%` : '—'}</div>
                  <p className="text-xs text-gray-500">Offer Rate</p>
                </div>
                <div>
                  <div className="text-2xl font-bold text-purple-600">{interviewSummary.avg_rounds || '—'}</div>
                  <p className="text-xs text-gray-500">Avg Rounds</p>
                </div>
              </div>
              <Link to={`/interview-reviews?employer_id=${id}`} className="block mt-4 text-center">
                <Button variant="outline" size="sm" className="w-full">
                  Read Interview Reviews
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="text-center py-6">
              <MessageSquare className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">No interview reviews yet</p>
              <Link to={`/interview-reviews?employer_id=${id}`}>
                <Button variant="outline" size="sm" className="mt-3">
                  Be the First to Review
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Top Employee Reviews */}
      {topReviews.length > 0 && (
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              Employee Reviews
            </h2>
            <Link to={`/reviews?company_id=${id}`} className="inline-flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-700 font-medium">
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="space-y-3">
            {topReviews.map((review) => (
              <Card key={review.id}>
                <CardContent>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold">
                        {(review.reviewer_name || 'A').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{review.reviewer_name || 'Anonymous'}</p>
                        <p className="text-xs text-gray-400">{review.job_title}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      <span className="text-sm font-bold text-gray-900">{review.rating}</span>
                    </div>
                  </div>
                  {review.title && <h4 className="font-medium text-gray-800 text-sm mb-1">{review.title}</h4>}
                  {review.review_text && <p className="text-xs text-gray-600 line-clamp-2">{review.review_text}</p>}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Active Jobs */}
      <div>
        <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
          <Briefcase className="h-5 w-5" />
          Active Jobs ({jobs.length})
        </h2>
        {jobs.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No active jobs"
            description="This company doesn't have any active job listings right now."
          />
        ) : (
          <div className="grid gap-4">
            {jobs.map((job) => (
              <Link key={job.id} to={`/jobs/${job.id}`}>
                <JobCard job={job} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
