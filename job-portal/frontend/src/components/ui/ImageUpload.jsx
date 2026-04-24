import { useState, useRef } from 'react';
import { Upload, X, Loader2, Image as ImageIcon } from 'lucide-react';
import { uploadsAPI } from '../../api/uploads';
import { toast } from 'sonner';

/**
 * Reusable image upload component with preview.
 * Uploads to the backend and returns the URL.
 *
 * @param {Object} props
 * @param {string} props.value - Current image URL
 * @param {function} props.onChange - Called with the new URL after upload
 * @param {string} props.folder - Upload subfolder: 'posts', 'logos', 'avatars'
 * @param {string} props.placeholder - Placeholder text
 * @param {boolean} props.disabled
 */
export default function ImageUpload({
  value,
  onChange,
  folder = 'posts',
  placeholder = 'Click or drag to upload an image',
  disabled = false,
}) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;

    // Validate type
    const allowed = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast.error('Invalid image type. Allowed: JPG, PNG, GIF, WebP');
      return;
    }

    // Validate size (5 MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be under 5 MB');
      return;
    }

    setUploading(true);
    try {
      const res = await uploadsAPI.uploadImage(file, folder);
      const url = res.data.url;
      onChange(url);
      toast.success('Image uploaded!');
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    handleFile(file);
    // Reset input so the same file can be selected again
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleRemove = () => {
    onChange('');
  };

  return (
    <div className="space-y-2">
      {/* Drop zone */}
      {!value && (
        <div
          onClick={() => !disabled && !uploading && inputRef.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`
            flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed rounded-xl cursor-pointer transition-colors
            ${dragOver ? 'border-blue-500 bg-blue-50' : 'border-gray-300 hover:border-blue-400 hover:bg-gray-50'}
            ${(disabled || uploading) ? 'opacity-50 cursor-not-allowed' : ''}
          `}
        >
          {uploading ? (
            <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
          ) : (
            <Upload className="w-8 h-8 text-gray-400" />
          )}
          <p className="text-sm text-gray-500">
            {uploading ? 'Uploading...' : placeholder}
          </p>
          <p className="text-xs text-gray-400">JPG, PNG, GIF, WebP (max 5 MB)</p>
        </div>
      )}

      {/* Preview */}
      {value && (
        <div className="relative group rounded-xl overflow-hidden border border-gray-200">
          <img
            src={value}
            alt="Uploaded"
            className="w-full max-h-64 object-cover"
            onError={(e) => { e.target.style.display = 'none'; }}
          />
          {!disabled && (
            <button
              onClick={handleRemove}
              className="absolute top-2 right-2 p-1.5 bg-white/90 rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-50"
              aria-label="Remove image"
            >
              <X className="w-4 h-4 text-red-500" />
            </button>
          )}
        </div>
      )}

      {/* Re-upload button when image exists */}
      {value && !disabled && (
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ImageIcon className="w-4 h-4" />}
          {uploading ? 'Uploading...' : 'Change image'}
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        onChange={handleInputChange}
        className="hidden"
        disabled={disabled || uploading}
      />
    </div>
  );
}
