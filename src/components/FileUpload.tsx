import { useRef, useState } from 'react';
import type { UploadedPolicy } from '@/types';
import { fileToUploadedPolicy, humanFileSize } from '@/lib/fileUtils';

interface Props {
  value: UploadedPolicy | null;
  onChange: (p: UploadedPolicy | null) => void;
}

export default function FileUpload({ value, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    setError(null);
    const file = files?.[0];
    if (!file) return;
    try {
      const uploaded = await fileToUploadedPolicy(file);
      onChange(uploaded);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the file.');
    }
  }

  if (value) {
    return (
      <div className="file-chip">
        <span aria-hidden>📄</span>
        <div>
          <div className="name">{value.fileName}</div>
          <div className="meta">
            {humanFileSize(value.sizeBytes)} · ready to analyse
          </div>
        </div>
        <button
          type="button"
          className="btn-link"
          onClick={() => onChange(null)}
        >
          Remove
        </button>
      </div>
    );
  }

  return (
    <div>
      <div
        className={`dropzone${drag ? ' drag' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) =>
          (e.key === 'Enter' || e.key === ' ') && inputRef.current?.click()
        }
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <div className="big">Drop your policy here or click to upload</div>
        <div className="sub">
          PDF or image (PNG/JPG/WEBP), up to 15 MB · optional
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => handleFiles(e.target.files)}
      />
      {error && (
        <div className="pin-status err" style={{ marginTop: 8 }}>
          {error}
        </div>
      )}
    </div>
  );
}
