import { useState } from 'react';
import { jobsAPI } from '../../api/jobs';
import { Share2, Mail, Link as LinkIcon } from 'lucide-react';

// Lucide removed brand icons; use simple SVGs instead
function LinkedinIcon(props) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>;
}
function TwitterIcon(props) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>;
}
function FacebookIcon(props) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>;
}
import { toast } from 'sonner';

const PLATFORMS = [
  { key: 'linkedin', icon: LinkedinIcon, label: 'LinkedIn', color: 'hover:bg-blue-50 hover:text-blue-700' },
  { key: 'twitter', icon: TwitterIcon, label: 'Twitter', color: 'hover:bg-sky-50 hover:text-sky-700' },
  { key: 'facebook', icon: FacebookIcon, label: 'Facebook', color: 'hover:bg-blue-50 hover:text-blue-800' },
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
