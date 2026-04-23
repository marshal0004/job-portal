import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { articlesAPI } from '../../api/articles';
import { Button } from '../../components/ui/Button';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import useAuthStore from '../../store/authStore';
import {
  PenLine, Image, Tag, Eye, Save, Send, ArrowLeft, X,
  FileText, Bold, Italic, List, Quote, Code, Heading2, Heading3, Link as LinkIcon
} from 'lucide-react';
import { toast } from 'sonner';

const TOOLBAR_ACTIONS = [
  { icon: Heading2, label: 'Heading', before: '<h2>', after: '</h2>' },
  { icon: Heading3, label: 'Subheading', before: '<h3>', after: '</h3>' },
  { icon: Bold, label: 'Bold', before: '<strong>', after: '</strong>' },
  { icon: Italic, label: 'Italic', before: '<em>', after: '</em>' },
  { icon: List, label: 'List', before: '<ul>\n<li>', after: '</li>\n</ul>' },
  { icon: Quote, label: 'Quote', before: '<blockquote>', after: '</blockquote>' },
  { icon: Code, label: 'Code', before: '<code>', after: '</code>' },
  { icon: LinkIcon, label: 'Link', before: '<a href="">', after: '</a>' },
];

export default function WriteArticlePage() {
  const navigate = useNavigate();
  const { article_id } = useParams();
  const { isAuthenticated, userRole } = useAuthStore();
  const isEditing = !!article_id;

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [form, setForm] = useState({
    title: '',
    content: '',
    cover_image: '',
    tags: '',
    status: 'draft',
  });
  const [tagInput, setTagInput] = useState('');
  const [tagChips, setTagChips] = useState([]);
  const [charCount, setCharCount] = useState(0);

  useEffect(() => {
    if (!isAuthenticated || userRole !== 'JOB_SEEKER') {
      navigate('/login');
      return;
    }
    if (isEditing) {
      articlesAPI.getArticle(article_id)
        .then((res) => {
          const a = res.data;
          setForm({
            title: a.title || '',
            content: a.content || '',
            cover_image: a.cover_image || '',
            tags: a.tags || '',
            status: a.status || 'draft',
          });
          setCharCount((a.content || '').replace(/<[^>]*>/g, '').length);
          if (a.tags) {
            const parsed = Array.isArray(a.tags) ? a.tags : a.tags.split(',').map(t => t.trim()).filter(Boolean);
            setTagChips(parsed);
          }
        })
        .catch(() => {
          toast.error('Failed to load article');
          navigate('/articles');
        })
        .finally(() => setLoading(false));
    }
  }, [article_id, isAuthenticated, userRole, navigate]);

  useEffect(() => {
    setCharCount(form.content.replace(/<[^>]*>/g, '').length);
  }, [form.content]);

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !tagChips.includes(tag)) {
      const newChips = [...tagChips, tag];
      setTagChips(newChips);
      setForm({ ...form, tags: newChips.join(',') });
    }
    setTagInput('');
  };

  const removeTag = (tag) => {
    const newChips = tagChips.filter((t) => t !== tag);
    setTagChips(newChips);
    setForm({ ...form, tags: newChips.join(',') });
  };

  const handleTagKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTag();
    }
  };

  const insertFormatting = (before, after) => {
    const textarea = document.getElementById('article-content');
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = form.content.substring(start, end);
    const newContent =
      form.content.substring(0, start) +
      before +
      (selectedText || 'Text') +
      after +
      form.content.substring(end);
    setForm({ ...form, content: newContent });
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + before.length, start + before.length + (selectedText || 'Text').length);
    }, 0);
  };

  const handleSave = async (status) => {
    if (!form.title.trim()) {
      toast.error('Please enter a title');
      return;
    }
    if (!form.content.trim()) {
      toast.error('Please enter some content');
      return;
    }

    setSaving(true);
    try {
      const data = {
        title: form.title,
        content: form.content,
        cover_image: form.cover_image || null,
        tags: form.tags,
        status,
      };

      if (isEditing) {
        await articlesAPI.updateArticle(article_id, data);
        toast.success(status === 'published' ? 'Article published!' : 'Draft saved!');
        navigate(`/articles/${article_id}`);
      } else {
        const res = await articlesAPI.createArticle(data);
        toast.success(status === 'published' ? 'Article published!' : 'Draft saved!');
        navigate(`/articles/${res.data.id || res.data.article_id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to save article');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader />;

  const wordCount = form.content.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean).length;
  const readTime = Math.max(1, Math.ceil(wordCount / 200));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
              <PenLine className="w-6 h-6 text-emerald-600" />
              {isEditing ? 'Edit Article' : 'Write an Article'}
            </h1>
            <p className="text-gray-500 text-sm mt-0.5">
              Share your insights with the community
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Status indicator */}
          <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
            form.status === 'published' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
          }`}>
            {form.status === 'published' ? 'Published' : 'Draft'}
          </span>
          <button
            onClick={() => setPreview(!preview)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              preview
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Eye className="w-4 h-4" />
            {preview ? 'Edit' : 'Preview'}
          </button>
        </div>
      </div>

      {preview ? (
        /* Preview Mode */
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {form.cover_image && (
            <div className="h-64 w-full overflow-hidden">
              <img src={form.cover_image} alt="" className="w-full h-full object-cover" onError={(e) => e.target.style.display = 'none'} />
            </div>
          )}
          <div className="p-6 lg:p-8">
            {tagChips.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4">
                {tagChips.map((t) => (
                  <span key={t} className="px-2.5 py-0.5 bg-emerald-100 text-emerald-700 rounded-full text-xs font-medium">
                    {t}
                  </span>
                ))}
              </div>
            )}
            <h1 className="text-3xl font-bold text-gray-900 mb-4">{form.title || 'Untitled Article'}</h1>
            <div
              className="prose prose-sm max-w-none text-gray-700"
              dangerouslySetInnerHTML={{ __html: form.content || '<p class="text-gray-400">No content yet...</p>' }}
            />
          </div>
        </div>
      ) : (
        /* Edit Mode */
        <div className="space-y-5">
          {/* Title */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600" />
              Article Title
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Enter a compelling title..."
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-lg font-semibold focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              maxLength={200}
            />
            <p className="text-xs text-gray-400 mt-1">{form.title.length}/200 characters</p>
          </div>

          {/* Cover Image */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <Image className="w-4 h-4 text-emerald-600" />
              Cover Image URL
            </label>
            <input
              type="url"
              value={form.cover_image}
              onChange={(e) => setForm({ ...form, cover_image: e.target.value })}
              placeholder="https://example.com/image.jpg"
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
            />
            {form.cover_image && (
              <div className="mt-3 h-40 rounded-xl overflow-hidden border border-gray-100 relative">
                <img
                  src={form.cover_image}
                  alt="Cover preview"
                  className="w-full h-full object-cover"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
                <button
                  onClick={() => setForm({ ...form, cover_image: '' })}
                  className="absolute top-2 right-2 p-1 bg-white/80 rounded-full hover:bg-white transition-colors"
                >
                  <X className="w-4 h-4 text-gray-600" />
                </button>
              </div>
            )}
          </div>

          {/* Content with Toolbar */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <PenLine className="w-4 h-4 text-emerald-600" />
              Content
            </label>

            {/* Formatting Toolbar */}
            <div className="flex flex-wrap gap-1 mb-3 p-2 bg-gray-50 rounded-lg border border-gray-100">
              {TOOLBAR_ACTIONS.map(({ icon: Icon, label, before, after }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => insertFormatting(before, after)}
                  className="p-2 rounded-md hover:bg-white hover:shadow-sm transition-colors text-gray-500 hover:text-emerald-600"
                  title={label}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>

            <textarea
              id="article-content"
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              placeholder="Write your article content here... You can use HTML tags for formatting."
              rows={20}
              className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none resize-y font-mono leading-relaxed"
            />
            <div className="flex items-center justify-between mt-2">
              <p className="text-xs text-gray-400">
                {wordCount} words &middot; ~{readTime} min read &middot; {charCount} characters
              </p>
              <p className="text-xs text-gray-400">
                HTML formatting supported
              </p>
            </div>
          </div>

          {/* Tags */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
              <Tag className="w-4 h-4 text-emerald-600" />
              Tags
            </label>
            <p className="text-xs text-gray-400 mb-3">Add tags to help readers find your article</p>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Type a tag and press Enter..."
                className="flex-1 px-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
              <Button variant="outline" size="sm" onClick={addTag} type="button">
                Add
              </Button>
            </div>
            {tagChips.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {tagChips.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg text-sm font-medium"
                  >
                    {tag}
                    <button
                      onClick={() => removeTag(tag)}
                      className="ml-0.5 hover:text-emerald-900"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-sm font-medium text-gray-700">Status:</label>
                <div className="flex items-center bg-gray-100 rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, status: 'draft' })}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      form.status === 'draft'
                        ? 'bg-white text-gray-900 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, status: 'published' })}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                      form.status === 'published'
                        ? 'bg-white text-emerald-700 shadow-sm'
                        : 'text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    Published
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => handleSave('draft')}
                  disabled={saving}
                >
                  <Save className="w-4 h-4 mr-1" />
                  Save Draft
                </Button>
                <Button
                  onClick={() => handleSave('published')}
                  disabled={saving}
                  loading={saving}
                >
                  <Send className="w-4 h-4 mr-1" />
                  Publish
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
