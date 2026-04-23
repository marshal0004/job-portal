import { useState, useCallback } from 'react';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Plus, Trash2, X, FileText, Sparkles, AlignLeft, Palette } from 'lucide-react';
import { cn } from '../../lib/utils';

const TEMPLATES = [
  { id: 'professional', name: 'Professional', icon: FileText, desc: 'Classic corporate style', color: 'bg-sky-50 border-sky-300 text-sky-700' },
  { id: 'modern', name: 'Modern', icon: Sparkles, desc: 'Clean & contemporary', color: 'bg-teal-50 border-teal-300 text-teal-700' },
  { id: 'minimal', name: 'Minimal', icon: AlignLeft, desc: 'Simple & focused', color: 'bg-gray-50 border-gray-300 text-gray-700' },
  { id: 'creative', name: 'Creative', icon: Palette, desc: 'Stand out design', color: 'bg-purple-50 border-purple-300 text-purple-700' },
];

const PROFICIENCY_OPTIONS = ['Beginner', 'Intermediate', 'Advanced', 'Fluent', 'Native'];

const emptyExperience = () => ({ company: '', title: '', start_date: '', end_date: '', description: '' });
const emptyEducation = () => ({ school: '', degree: '', start_date: '', end_date: '' });
const emptyCertification = () => ({ name: '', issuer: '', date: '' });
const emptyProject = () => ({ name: '', description: '', url: '' });
const emptyLanguage = () => ({ name: '', proficiency: 'Intermediate' });

export default function ResumeForm({ initialData, onSave, onCancel, saving }) {
  const [form, setForm] = useState({
    title: '',
    template: 'professional',
    summary: '',
    skills: [],
    experience: [emptyExperience()],
    education: [emptyEducation()],
    certifications: [],
    projects: [],
    languages: [],
    ...initialData,
  });
  const [skillInput, setSkillInput] = useState('');
  const [activeSection, setActiveSection] = useState('template');

  const updateField = useCallback((field, value) => {
    setForm(prev => ({ ...prev, [field]: value }));
  }, []);

  const updateArrayItem = useCallback((field, index, data) => {
    setForm(prev => {
      const arr = [...prev[field]];
      arr[index] = { ...arr[index], ...data };
      return { ...prev, [field]: arr };
    });
  }, []);

  const addArrayItem = useCallback((field, emptyFn) => {
    setForm(prev => ({ ...prev, [field]: [...prev[field], emptyFn()] }));
  }, []);

  const removeArrayItem = useCallback((field, index) => {
    setForm(prev => ({
      ...prev,
      [field]: prev[field].filter((_, i) => i !== index),
    }));
  }, []);

  const addSkill = useCallback(() => {
    const skill = skillInput.trim();
    if (skill && !form.skills.includes(skill)) {
      updateField('skills', [...form.skills, skill]);
      setSkillInput('');
    }
  }, [skillInput, form.skills, updateField]);

  const removeSkill = useCallback((skill) => {
    updateField('skills', form.skills.filter(s => s !== skill));
  }, [form.skills, updateField]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(form);
  };

  const sections = [
    { id: 'template', label: 'Template' },
    { id: 'summary', label: 'Summary' },
    { id: 'skills', label: 'Skills' },
    { id: 'experience', label: 'Experience' },
    { id: 'education', label: 'Education' },
    { id: 'certifications', label: 'Certifications' },
    { id: 'projects', label: 'Projects' },
    { id: 'languages', label: 'Languages' },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Title */}
      <Input
        label="Resume Title"
        id="resume-title"
        value={form.title}
        onChange={(e) => updateField('title', e.target.value)}
        placeholder="e.g. My Software Engineer Resume"
        required
      />

      {/* Section Navigation */}
      <div className="flex flex-wrap gap-1 border-b border-gray-100 pb-2">
        {sections.map(s => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveSection(s.id)}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded-lg transition-colors',
              activeSection === s.id
                ? 'bg-sky-100 text-sky-700'
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Template Selector */}
      {activeSection === 'template' && (
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Choose a Template</label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {TEMPLATES.map(t => {
              const Icon = t.icon;
              const isSelected = form.template === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updateField('template', t.id)}
                  className={cn(
                    'flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all text-center',
                    isSelected
                      ? `${t.color} border-current shadow-sm`
                      : 'border-gray-200 hover:border-gray-300 text-gray-600'
                  )}
                >
                  <Icon className="w-8 h-8" />
                  <span className="text-sm font-semibold">{t.name}</span>
                  <span className="text-[10px] opacity-70">{t.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Professional Summary */}
      {activeSection === 'summary' && (
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">Professional Summary</label>
          <textarea
            value={form.summary}
            onChange={(e) => updateField('summary', e.target.value)}
            rows={5}
            placeholder="Write a brief professional summary highlighting your key achievements, experience, and career goals..."
            className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-y"
          />
          <p className="text-xs text-gray-400">A strong summary improves your ATS score. Aim for 2-3 sentences.</p>
        </div>
      )}

      {/* Skills */}
      {activeSection === 'skills' && (
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">Skills</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSkill(); } }}
              placeholder="Type a skill and press Enter"
              className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
            <Button type="button" variant="outline" size="md" onClick={addSkill}>
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {form.skills.map(skill => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 px-3 py-1 bg-sky-50 text-sky-700 rounded-full text-sm font-medium border border-sky-100"
              >
                {skill}
                <button type="button" onClick={() => removeSkill(skill)} className="hover:text-red-500 transition-colors">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            {form.skills.length === 0 && (
              <p className="text-sm text-gray-400">No skills added yet. Add your key skills to improve ATS matching.</p>
            )}
          </div>
        </div>
      )}

      {/* Experience */}
      {activeSection === 'experience' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700">Work Experience</label>
            <Button type="button" variant="outline" size="sm" onClick={() => addArrayItem('experience', emptyExperience)}>
              <Plus className="w-4 h-4 mr-1" /> Add Experience
            </Button>
          </div>
          {form.experience.map((exp, i) => (
            <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-3 relative">
              {form.experience.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeArrayItem('experience', i)}
                  className="absolute top-3 right-3 text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input label="Job Title" value={exp.title} onChange={(e) => updateArrayItem('experience', i, { title: e.target.value })} placeholder="Senior Software Engineer" />
                <Input label="Company" value={exp.company} onChange={(e) => updateArrayItem('experience', i, { company: e.target.value })} placeholder="Acme Corp" />
                <Input label="Start Date" type="month" value={exp.start_date} onChange={(e) => updateArrayItem('experience', i, { start_date: e.target.value })} />
                <Input label="End Date" type="month" value={exp.end_date} onChange={(e) => updateArrayItem('experience', i, { end_date: e.target.value })} placeholder="Leave blank if current" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={exp.description}
                  onChange={(e) => updateArrayItem('experience', i, { description: e.target.value })}
                  rows={3}
                  placeholder="Describe your responsibilities and achievements..."
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-y"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Education */}
      {activeSection === 'education' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700">Education</label>
            <Button type="button" variant="outline" size="sm" onClick={() => addArrayItem('education', emptyEducation)}>
              <Plus className="w-4 h-4 mr-1" /> Add Education
            </Button>
          </div>
          {form.education.map((edu, i) => (
            <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-3 relative">
              {form.education.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeArrayItem('education', i)}
                  className="absolute top-3 right-3 text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input label="School" value={edu.school} onChange={(e) => updateArrayItem('education', i, { school: e.target.value })} placeholder="MIT" />
                <Input label="Degree" value={edu.degree} onChange={(e) => updateArrayItem('education', i, { degree: e.target.value })} placeholder="B.S. Computer Science" />
                <Input label="Start Date" type="month" value={edu.start_date} onChange={(e) => updateArrayItem('education', i, { start_date: e.target.value })} />
                <Input label="End Date" type="month" value={edu.end_date} onChange={(e) => updateArrayItem('education', i, { end_date: e.target.value })} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Certifications */}
      {activeSection === 'certifications' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700">Certifications</label>
            <Button type="button" variant="outline" size="sm" onClick={() => addArrayItem('certifications', emptyCertification)}>
              <Plus className="w-4 h-4 mr-1" /> Add Certification
            </Button>
          </div>
          {form.certifications.length === 0 && (
            <p className="text-sm text-gray-400 py-4 text-center">No certifications added. Click "Add Certification" to get started.</p>
          )}
          {form.certifications.map((cert, i) => (
            <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-3 relative">
              <button
                type="button"
                onClick={() => removeArrayItem('certifications', i)}
                className="absolute top-3 right-3 text-gray-400 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <Input label="Certification Name" value={cert.name} onChange={(e) => updateArrayItem('certifications', i, { name: e.target.value })} placeholder="AWS Solutions Architect" />
                <Input label="Issuing Organization" value={cert.issuer} onChange={(e) => updateArrayItem('certifications', i, { issuer: e.target.value })} placeholder="Amazon Web Services" />
                <Input label="Date" type="month" value={cert.date} onChange={(e) => updateArrayItem('certifications', i, { date: e.target.value })} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Projects */}
      {activeSection === 'projects' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700">Projects</label>
            <Button type="button" variant="outline" size="sm" onClick={() => addArrayItem('projects', emptyProject)}>
              <Plus className="w-4 h-4 mr-1" /> Add Project
            </Button>
          </div>
          {form.projects.length === 0 && (
            <p className="text-sm text-gray-400 py-4 text-center">No projects added. Showcase your work to stand out!</p>
          )}
          {form.projects.map((proj, i) => (
            <div key={i} className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-3 relative">
              <button
                type="button"
                onClick={() => removeArrayItem('projects', i)}
                className="absolute top-3 right-3 text-gray-400 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Input label="Project Name" value={proj.name} onChange={(e) => updateArrayItem('projects', i, { name: e.target.value })} placeholder="E-commerce Platform" />
                <Input label="URL" value={proj.url} onChange={(e) => updateArrayItem('projects', i, { url: e.target.value })} placeholder="https://github.com/..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  value={proj.description}
                  onChange={(e) => updateArrayItem('projects', i, { description: e.target.value })}
                  rows={2}
                  placeholder="Brief description of the project..."
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 resize-y"
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Languages */}
      {activeSection === 'languages' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-700">Languages</label>
            <Button type="button" variant="outline" size="sm" onClick={() => addArrayItem('languages', emptyLanguage)}>
              <Plus className="w-4 h-4 mr-1" /> Add Language
            </Button>
          </div>
          {form.languages.length === 0 && (
            <p className="text-sm text-gray-400 py-4 text-center">No languages added. Add languages you speak.</p>
          )}
          {form.languages.map((lang, i) => (
            <div key={i} className="flex items-end gap-3">
              <div className="flex-1">
                <Input label="Language" value={lang.name} onChange={(e) => updateArrayItem('languages', i, { name: e.target.value })} placeholder="Spanish" />
              </div>
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-700 mb-1">Proficiency</label>
                <select
                  value={lang.proficiency}
                  onChange={(e) => updateArrayItem('languages', i, { proficiency: e.target.value })}
                  className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500"
                >
                  {PROFICIENCY_OPTIONS.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => removeArrayItem('languages', i)}
                className="text-gray-400 hover:text-red-500 transition-colors pb-2"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-between pt-4 border-t border-gray-100">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {initialData?.id ? 'Update Resume' : 'Create Resume'}
        </Button>
      </div>
    </form>
  );
}
