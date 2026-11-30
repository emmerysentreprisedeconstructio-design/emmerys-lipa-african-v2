import { useRef, useState, type ChangeEvent } from 'react';
import { initialsOf } from '../../lib/format';
import { supabase } from '../../lib/supabase';

interface AvatarUploaderProps {
  userId: string;
  fullName: string;
  avatarUrl: string | null;
  onUploaded: (url: string) => void;
}

const MAX_BYTES = 2 * 1024 * 1024;

export default function AvatarUploader({
  userId,
  fullName,
  avatarUrl,
  onUploaded,
}: AvatarUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');
    if (!file.type.startsWith('image/')) {
      setError('Choisis une image (JPG, PNG ou WebP).');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image trop lourde : 2 Mo maximum.');
      return;
    }

    setUploading(true);
    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${userId}/avatar-${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: data.publicUrl })
        .eq('id', userId);
      if (updateError) throw updateError;

      onUploaded(data.publicUrl);
    } catch (unexpected) {
      console.error(unexpected);
      setError('La photo n’a pas pu être envoyée. Réessaie.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        aria-label="Changer ma photo de profil"
        className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-4 border-[#FFC800] bg-[#0B0B0B] shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FFC800]/50 sm:h-28 sm:w-28"
      >
        {avatarUrl ? (
          <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-3xl font-black text-[#FFC800]">
            {initialsOf(fullName)}
          </span>
        )}
        <span className="absolute inset-x-0 bottom-0 bg-black/70 py-1 text-xs font-bold text-[#FFC800] opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
          {uploading ? 'Envoi…' : 'Changer'}
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => void handleFile(event)}
        className="hidden"
      />
      {error && (
        <p role="alert" className="mt-2 max-w-[12rem] text-center text-xs font-semibold text-[#B3261E]">
          {error}
        </p>
      )}
    </div>
  );
}
