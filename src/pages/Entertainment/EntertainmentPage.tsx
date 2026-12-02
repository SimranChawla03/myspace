import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Shuffle, Star, Heart, Trash2, Clapperboard } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';

interface MediaItem {
  id: string;
  mediaType: 'MOVIE' | 'SERIES' | 'BOOK' | 'PLAYLIST';
  title: string;
  creator?: string | null;
  status: 'WANT_TO_WATCH' | 'WATCHING' | 'COMPLETED' | 'DROPPED';
  rating?: number | null;
  isFavorite: boolean;
  externalLink?: string | null;
}

export function EntertainmentPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [typeFilter, setTypeFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [picked, setPicked] = useState<MediaItem | null>(null);

  const [mediaType, setMediaType] = useState<MediaItem['mediaType']>('MOVIE');
  const [title, setTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [status, setStatus] = useState<MediaItem['status']>('WANT_TO_WATCH');
  const [rating, setRating] = useState('5');

  const { data } = useQuery({
    queryKey: ['entertainment'],
    queryFn: () => api.get<{ items: MediaItem[] }>('/entertainment'),
  });

  const createMedia = useMutation({
    mutationFn: () =>
      api.post('/entertainment', {
        mediaType,
        title,
        creator: creator || null,
        status,
        rating: Number(rating),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['entertainment'] });
      setModalOpen(false);
      setTitle('');
      setCreator('');
      addToast({ title: 'Added to Watchlist ୨୧' });
    },
  });

  const updateMedia = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      api.patch(`/entertainment/${id}`, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entertainment'] }),
  });

  const deleteMedia = useMutation({
    mutationFn: (id: string) => api.delete(`/entertainment/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['entertainment'] }),
  });

  const items = (data?.items || []).filter(
    (i) => typeFilter === 'ALL' || i.mediaType === typeFilter,
  );

  const pickRandom = () => {
    const pool = items.filter((i) => i.status === 'WANT_TO_WATCH');
    const source = pool.length > 0 ? pool : items;
    if (source.length === 0) return;
    setPicked(source[Math.floor(Math.random() * source.length)]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['ALL', 'MOVIE', 'SERIES', 'BOOK', 'PLAYLIST'].map((t) => (
            <button
              key={t}
              onClick={() => setTypeFilter(t)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                typeFilter === t
                  ? 'bg-[#D94F89] text-white'
                  : 'bg-white border border-[#F2D7E2] text-[#493641]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={pickRandom}>
            <Shuffle className="h-3.5 w-3.5" /> Random Pick
          </Button>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Media
          </Button>
        </div>
      </div>

      {picked && (
        <Card className="p-4 bg-[#FCE4ED]/60 border-[#D94F89]">
          <p className="text-xs font-semibold text-[#D94F89]">Tonight&apos;s Cozy Pick ୨୧</p>
          <p className="font-display text-lg font-bold text-[#493641]">
            {picked.title} ({picked.mediaType})
          </p>
        </Card>
      )}

      {items.length === 0 ? (
        <EmptyState
          title="Cozy Watchlist &amp; Bookshelf 🎀"
          description="Save movies, K-dramas, books, and aesthetic playlists for your downtime."
          actionLabel="Add First Item"
          onAction={() => setModalOpen(true)}
          icon={<Clapperboard className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} hoverable>
              <CardHeader>
                <div>
                  <Badge>{item.mediaType}</Badge>
                  <CardTitle className="mt-1">{item.title}</CardTitle>
                  {item.creator && <p className="text-xs text-[#927A87]">{item.creator}</p>}
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() =>
                      updateMedia.mutate({
                        id: item.id,
                        payload: { isFavorite: !item.isFavorite },
                      })
                    }
                    className={`p-1 ${item.isFavorite ? 'text-[#D94F89]' : 'text-[#927A87]'}`}
                    aria-label="Favorite"
                  >
                    <Heart className={`h-4 w-4 ${item.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    onClick={() => deleteMedia.mutate(item.id)}
                    className="p-1 text-[#927A87] hover:text-rose-600"
                    aria-label="Delete media"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="flex items-center justify-between">
                <select
                  value={item.status}
                  onChange={(e) =>
                    updateMedia.mutate({ id: item.id, payload: { status: e.target.value } })
                  }
                  className="h-8 rounded-lg border border-[#F2D7E2] bg-[#FFF5F8] px-2 text-xs"
                >
                  <option value="WANT_TO_WATCH">Want to Watch/Read</option>
                  <option value="WATCHING">In Progress</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="DROPPED">Dropped</option>
                </select>
                {item.rating && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-[#D94F89]">
                    <Star className="h-3.5 w-3.5 fill-current" /> {item.rating}/5
                  </span>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add to Watchlist / Reading List">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMedia.mutate();
          }}
          className="space-y-4"
        >
          <Select label="Type" value={mediaType} onChange={(e) => setMediaType(e.target.value as MediaItem['mediaType'])}>
            <option value="MOVIE">Movie</option>
            <option value="SERIES">Web Series</option>
            <option value="BOOK">Book</option>
            <option value="PLAYLIST">Music Playlist</option>
          </Select>
          <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input label="Director / Author / Artist" value={creator} onChange={(e) => setCreator(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as MediaItem['status'])}>
              <option value="WANT_TO_WATCH">Want to Watch/Read</option>
              <option value="WATCHING">Currently Watching</option>
              <option value="COMPLETED">Completed</option>
            </Select>
            <Input label="Rating (1-5)" type="number" min={1} max={5} value={rating} onChange={(e) => setRating(e.target.value)} />
          </div>
          <Button type="submit" className="w-full">Save Item</Button>
        </form>
      </Modal>
    </div>
  );
}
