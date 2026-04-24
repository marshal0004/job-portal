import { useState, useEffect, useCallback } from 'react';
import { resumeBuilderAPI } from '../../api/resumeBuilder';
import { toast } from 'sonner';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import EmptyState from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import ResumeForm from '../../components/resume/ResumeForm';
import AtsScoreGauge from '../../components/resume/AtsScoreGauge';
import {
  FileText, Plus, Star, Trash2, Edit, Eye, Zap,
  Award, Globe
} from 'lucide-react';
import { cn } from '../../lib/utils';

const TEMPLATE_LABELS = {
  professional: 'Professional',
  modern: 'Modern',
  minimal: 'Minimal',
  creative: 'Creative',
};

const TEMPLATE_COLORS = {
  professional: 'info',
  modern: 'primary',
  minimal: 'default',
  creative: 'purple',
};

export default function ResumeBuilderPage() {
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingResume, setEditingResume] = useState(null);
  const [previewResume, setPreviewResume] = useState(null);
  const [saving, setSaving] = useState(false);
  const [atsScores, setAtsScores] = useState({});
  const [calculatingAts, setCalculatingAts] = useState({});
  const [atsGaugeResume, setAtsGaugeResume] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadResumes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await resumeBuilderAPI.getResumes();
      const list = res.data?.items || res.data || [];
      setResumes(list);
      list.forEach(r => {
        if (r.ats_score != null) {
          setAtsScores(prev => ({ ...prev, [r.id]: r.ats_score }));
        }
      });
    } catch {
      toast.error('Failed to load resumes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadResumes();
  }, [loadResumes]);

  const handleCreate = () => {
    setEditingResume(null);
    setShowFormModal(true);
  };

  const handleEdit = (resume) => {
    setEditingResume(resume);
    setShowFormModal(true);
  };

  const handleCancelForm = () => {
    setShowFormModal(false);
    setEditingResume(null);
  };

  const handleSave = async (data) => {
    setSaving(true);
    try {
      if (editingResume?.id) {
        await resumeBuilderAPI.updateResume(editingResume.id, data);
        toast.success('Resume updated successfully');
      } else {
        await resumeBuilderAPI.createResume(data);
        toast.success('Resume created successfully');
      }
      setShowFormModal(false);
      setEditingResume(null);
      loadResumes();
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save resume');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await resumeBuilderAPI.deleteResume(deleteTarget);
      toast.success('Resume deleted');
      setDeleteTarget(null);
      loadResumes();
    } catch {
      toast.error('Failed to delete resume');
    } finally {
      setDeleting(false);
    }
  };

  const handleSetPrimary = async (id) => {
    try {
      await resumeBuilderAPI.setPrimary(id);
      toast.success('Primary resume updated');
      loadResumes();
    } catch {
      toast.error('Failed to set primary resume');
    }
  };

  const handleCalculateAts = async (resume) => {
    const id = resume.id;
    setCalculatingAts(prev => ({ ...prev, [id]: true }));
    try {
      const res = await resumeBuilderAPI.calculateAtsScore(id);
      const score = res.data?.score ?? res.data?.ats_score ?? 0;
      setAtsScores(prev => ({ ...prev, [id]: score }));
      // Show the gauge modal with the calculated score
      setAtsGaugeResume({ ...resume, ats_score: score });
      toast.success(`ATS Score: ${score}/100`);
    } catch {
      toast.error('Failed to calculate ATS score');
    } finally {
      setCalculatingAts(prev => ({ ...prev, [id]: false }));
    }
  };

  const getAtsColor = (score) => {
    if (score >= 70) return 'success';
    if (score >= 50) return 'warning';
    return 'danger';
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900">My Resumes</h1>
          <p className="text-gray-500 mt-1">Build and optimize ATS-friendly resumes</p>
        </div>
        <Button onClick={handleCreate}>
          <Plus className="w-4 h-4 mr-2" /> Create New Resume
        </Button>
      </div>

      {/* Resume List */}
      {resumes.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resumes yet"
          description="Create your first ATS-friendly resume to start applying with confidence."
          action={<Button onClick={handleCreate}><Plus className="w-4 h-4 mr-2" /> Create Resume</Button>}
        />
      ) : (
        <div className="space-y-4">
          {resumes.map(resume => {
            const score = atsScores[resume.id] ?? resume.ats_score;
            const isPrimary = resume.is_primary;
            const isCalculating = calculatingAts[resume.id];

            return (
              <div
                key={resume.id}
                className={cn(
                  'bg-white rounded-xl border p-5 transition-all hover:shadow-md',
                  isPrimary ? 'border-sky-200 shadow-sm' : 'border-gray-200'
                )}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className={cn(
                      'flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center',
                      isPrimary ? 'bg-sky-100' : 'bg-gray-100'
                    )}>
                      <FileText className={cn('w-5 h-5', isPrimary ? 'text-sky-600' : 'text-gray-500')} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-gray-900 truncate">{resume.title}</h3>
                        {isPrimary && (
                          <Badge variant="primary">
                            <Star className="w-3 h-3 mr-0.5" /> Primary
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <Badge variant={TEMPLATE_COLORS[resume.template] || 'default'}>
                          {TEMPLATE_LABELS[resume.template] || resume.template}
                        </Badge>
                        {score != null && (
                          <Badge variant={getAtsColor(score)}>
                            ATS: {score}/100
                          </Badge>
                        )}
                        {resume.skills?.length > 0 && (
                          <span className="text-xs text-gray-400">{resume.skills.length} skills</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => score != null ? setAtsGaugeResume({ ...resume, ats_score: score }) : handleCalculateAts(resume)}
                      loading={isCalculating}
                    >
                      <Zap className="w-3.5 h-3.5 mr-1" />
                      {score != null ? 'View ATS' : 'ATS Score'}
                    </Button>

                    <Button variant="ghost" size="sm" onClick={() => setPreviewResume(resume)} title="Preview">
                      <Eye className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(resume)} title="Edit">
                      <Edit className="w-4 h-4" />
                    </Button>
                    {!isPrimary && (
                      <Button variant="ghost" size="sm" onClick={() => handleSetPrimary(resume.id)} title="Set as primary">
                        <Star className="w-4 h-4" />
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(resume.id)} title="Delete">
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ─── Create / Edit Modal ─── */}
      <Modal
        isOpen={showFormModal}
        onClose={handleCancelForm}
        title={editingResume ? 'Edit Resume' : 'Create New Resume'}
        size="xl"
      >
        <div className="max-h-[75vh] overflow-y-auto pr-1">
          <ResumeForm
            initialData={editingResume}
            onSave={handleSave}
            onCancel={handleCancelForm}
            saving={saving}
          />
        </div>
      </Modal>

      {/* ─── Preview Modal ─── */}
      {previewResume && (
        <Modal
          isOpen={!!previewResume}
          onClose={() => setPreviewResume(null)}
          title={previewResume.title || 'Resume Preview'}
          size="xl"
        >
          <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-1">
            <div className="text-center border-b border-gray-100 pb-4">
              <h2 className="text-xl font-bold text-gray-900">{previewResume.title}</h2>
              <Badge variant={TEMPLATE_COLORS[previewResume.template] || 'default'} className="mt-2">
                {TEMPLATE_LABELS[previewResume.template] || previewResume.template}
              </Badge>
            </div>

            {previewResume.summary && (
              <div>
                <h3 className="text-sm font-semibold text-sky-600 uppercase tracking-wider mb-2">Professional Summary</h3>
                <p className="text-sm text-gray-700 leading-relaxed">{previewResume.summary}</p>
              </div>
            )}

            {previewResume.skills?.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-sky-600 uppercase tracking-wider mb-2">Skills</h3>
                <div className="flex flex-wrap gap-2">
                  {previewResume.skills.map(skill => (
                    <span key={skill} className="px-3 py-1 bg-sky-50 text-sky-700 rounded-full text-xs font-medium border border-sky-100">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {previewResume.experience?.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-sky-600 uppercase tracking-wider mb-3">Experience</h3>
                <div className="space-y-4">
                  {previewResume.experience.map((exp, i) => (
                    <div key={i} className="border-l-2 border-sky-200 pl-4">
                      <h4 className="font-semibold text-gray-900">{exp.title}</h4>
                      <p className="text-sm text-sky-600">{exp.company}</p>
                      <p className="text-xs text-gray-400">{exp.start_date} — {exp.end_date || 'Present'}</p>
                      {exp.description && <p className="text-sm text-gray-600 mt-1">{exp.description}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewResume.education?.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-sky-600 uppercase tracking-wider mb-3">Education</h3>
                <div className="space-y-3">
                  {previewResume.education.map((edu, i) => (
                    <div key={i} className="border-l-2 border-emerald-200 pl-4">
                      <h4 className="font-semibold text-gray-900">{edu.degree}</h4>
                      <p className="text-sm text-emerald-600">{edu.school}</p>
                      <p className="text-xs text-gray-400">{edu.start_date} — {edu.end_date || 'Present'}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewResume.certifications?.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-sky-600 uppercase tracking-wider mb-2">Certifications</h3>
                <div className="space-y-2">
                  {previewResume.certifications.map((cert, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-yellow-500" />
                      <span className="text-sm text-gray-700">{cert.name}{cert.issuer ? ` — ${cert.issuer}` : ''}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewResume.projects?.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-sky-600 uppercase tracking-wider mb-2">Projects</h3>
                <div className="space-y-2">
                  {previewResume.projects.map((proj, i) => (
                    <div key={i} className="p-3 bg-gray-50 rounded-lg">
                      <h4 className="font-semibold text-gray-900 text-sm">{proj.name}</h4>
                      {proj.description && <p className="text-sm text-gray-600 mt-0.5">{proj.description}</p>}
                      {proj.url && <a href={proj.url} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-600 hover:underline">{proj.url}</a>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {previewResume.languages?.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-sky-600 uppercase tracking-wider mb-2">Languages</h3>
                <div className="flex flex-wrap gap-3">
                  {previewResume.languages.map((lang, i) => (
                    <div key={i} className="flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-lg border border-gray-100">
                      <Globe className="w-3.5 h-3.5 text-gray-400" />
                      <span className="text-sm text-gray-700 font-medium">{lang.name}</span>
                      <Badge variant="default">{lang.proficiency}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* ─── ATS Score Gauge Modal ─── */}
      <Modal
        isOpen={!!atsGaugeResume}
        onClose={() => setAtsGaugeResume(null)}
        title="ATS Compatibility Score"
        size="sm"
      >
        {atsGaugeResume && (
          <div className="flex flex-col items-center py-4 space-y-4">
            <AtsScoreGauge score={atsGaugeResume.ats_score ?? atsScores[atsGaugeResume.id] ?? 0} size="lg" />
            <div className="text-center">
              <h3 className="font-semibold text-gray-900">{atsGaugeResume.title}</h3>
              <Badge variant={TEMPLATE_COLORS[atsGaugeResume.template] || 'default'} className="mt-1">
                {TEMPLATE_LABELS[atsGaugeResume.template] || atsGaugeResume.template}
              </Badge>
            </div>
            <div className="w-full bg-gray-50 rounded-xl p-4 text-sm text-gray-600 space-y-1">
              <p className="font-medium text-gray-700">Tips to improve your score:</p>
              <ul className="list-disc list-inside space-y-0.5 text-xs">
                <li>Add more relevant skills to match job descriptions</li>
                <li>Include quantifiable achievements in experience</li>
                <li>Use standard section headings (Experience, Education)</li>
                <li>Add a professional summary with key keywords</li>
              </ul>
            </div>
            <Button variant="outline" onClick={() => setAtsGaugeResume(null)} className="w-full">
              Close
            </Button>
          </div>
        )}
      </Modal>

      {/* ─── Delete Confirm Dialog ─── */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Resume"
        message="Are you sure you want to delete this resume? This action cannot be undone."
        confirmLabel="Delete"
        loading={deleting}
      />
    </div>
  );
}
