import { useState, useRef, useEffect } from 'react';
import { Share2, Linkedin, Twitter, Facebook, Mail, Link2, Check } from 'lucide-react';
import { jobsAPI } from '../../api/jobs';
import { toast } from 'sonner';

const SHARE_PLATFORMS = [
  {
    name: 'LinkedIn',
    icon: Linkedin,
    color: 'text-blue-700 hover:bg-blue-50',
    getUrl: (url, title) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
  },
  {
    name: 'Twitter',
    icon: Twitter,
    color: 'text-sky-600 hover:bg-sky-50',
    getUrl: (url, title) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
  },
  {
    name: 'Facebook',
    icon: Facebook,
    color: 'text-blue-600 hover:bg-blue-50',
    getUrl: (url, title) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
  },
  {
    name: 'Email',
    icon: Mail,
    color: 'text-gray-600 hover:bg-gray-50',
    getUrl: (url, title) => `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`Check out this job: ${url}`)}`,
  },
];

export default function SocialShare({ jobId, jobTitle }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const jobUrl = typeof window !== 'undefined' ? `${window.location.origin}/portal/jobs/${jobId}` : '';

  const handleShare = async (platform) => {
    const platformConfig = SHARE_PLATFORMS.find(p => p.name === platform);
    if (!platformConfig) return;

    try {
      await jobsAPI.shareJob(jobId, platform.toLowerCase());
    } catch {
      // silently fail - sharing should still work even if tracking fails
    }

    const shareUrl = platformConfig.getUrl(jobUrl, jobTitle);
    window.open(shareUrl, '_blank', 'width=600,height=400');
    setOpen(false);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(jobUrl);
      setCopied(true);
      try { await jobsAPI.shareJob(jobId, 'copy'); } catch {}
      toast.success('Link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy link');
    }
    setOpen(false);
  };

  return (
    <div ref={dropdownRef} className="relative inline-block">
      <button
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
      >
        <Share2 className="w-4 h-4" />
        <span className="hidden sm:inline">Share</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50">
          {SHARE_PLATFORMS.map((platform) => (
            <button
              key={platform.name}
              onClick={() => handleShare(platform.name)}
              className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors ${platform.color}`}
            >
              <platform.icon className="w-4 h-4" />
              {platform.name}
            </button>
          ))}
          <div className="border-t border-gray-100 my-1" />
          <button
            onClick={handleCopyLink}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-green-600" /> : <Link2 className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy Link'}
          </button>
        </div>
      )}
    </div>
  );
}
