import { useState } from 'react';
import { jobsAPI } from '../../api/jobs';
import { Share2, Linkedin, Twitter, Facebook, Mail, Link as LinkIcon } from 'lucide-react';
import { toast } from 'sonner';

const PLATFORMS = [
  { key: 'linkedin', icon: Linkedin, label: 'LinkedIn', color: 'hover:bg-blue-50 hover:text-blue-700' },
  { key: 'twitter', icon: Twitter, label: 'Twitter', color: 'hover:bg-sky-50 hover:text-sky-700' },
  { key: 'facebook', icon: Facebook, label: 'Facebook', color: 'hover:bg-blue-50 hover:text-blue-800' },
  { key: 'email', icon: Mail, label: 'Email', color: 'hover:bg-gray-50 hover:text-gray-700' },
  { key: 'copy_link', icon: LinkIcon, label: 'Copy Link', color: 'hover:bg-gray-50 hover:text-gray-700' },
];

export default function SocialShare({ jobId, jobTitle }) {
  const [open, setOpen] = useState(false);

  const share = async (platform) => {
    const url = window.location.href;
    const text = `Check out this job: ${jobTitle}`;

    try {
      await jobsAPI.shareJob(jobId, platform);
    } catch {}

    switch (platform) {
      case 'linkedin':
        window.open(`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`, '_blank', 'width=600,height=400');
        break;
      case 'twitter':
        window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`, '_blank', 'width=600,height=400');
        break;
      case 'facebook':
        window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank', 'width=600,height=400');
        break;
      case 'email':
        window.open(`mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent(url)}`);
        break;
      case 'copy_link':
        await navigator.clipboard.writeText(url);
        toast.success('Link copied to clipboard');
        break;
    }
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors text-sm"
      >
        <Share2 className="w-4 h-4" /> Share
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 bg-white rounded-xl shadow-xl border border-gray-100 py-1 min-w-[160px]">
            {PLATFORMS.map(p => (
              <button
                key={p.key}
                onClick={() => share(p.key)}
                className={`w-full text-left px-4 py-2.5 text-sm text-gray-600 flex items-center gap-2.5 transition-colors ${p.color}`}
              >
                <p.icon className="w-4 h-4" /> {p.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
