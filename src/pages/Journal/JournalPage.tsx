import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Heart, Lock, Search, Trash2, BookHeart } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatDate } from '@/utils/formatters';

interface JournalEntry {
  id: string;
  title: string;
  content: string;
  entryType: string;
  mood: string;
  tags: string[];
  isFavorite: boolean;
  isPrivate: boolean;
  entryDate: string;
}

export function JournalPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [search, setSearch] = useState('');
  const [filterFav, setFilterFav] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [entryType, setEntryType] = useState('DAILY');
  const [mood, setMood] = useState('PEACEFUL');
  const [tagsText, setTagsText] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const { data } = useQuery({
    queryKey: ['journal'],
    queryFn: () => api.get<{ entries: JournalEntry[] }>('/journal'),
  });

  const createEntry = useMutation({
    mutationFn: () =>
      api.post('/journal', {
        title,
        content,
        entryType,
        mood,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        isPrivate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['journal'] });
      setModalOpen(false);
      setTitle('');
      setContent('');
      setTagsText('');
      addToast({ title: 'Journal entry saved 💌', description: '+15 pts earned.' });
    },
  });

  const toggleFavorite = useMutation({
    mutationFn: (id: string) => api.patch(`/journal/${id}/favorite`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['journal'] }),
  });

  const deleteEntry = useMutation({
    mutationFn: (id: string) => api.delete(`/journal/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['journal'] }),
  });

  const entries = (data?.entries || []).filter((e) => {
    const matchSearch =
      !search.trim() ||
      e.title.toLowerCase().includes(search.toLowerCase()) ||
      e.content.toLowerCase().includes(search.toLowerCase());
    const matchFav = !filterFav || e.isFavorite;
    return matchSearch && matchFav;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#927A87]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search memories..."
              className="h-9 w-full rounded-xl border border-[#F2D7E2] bg-white pl-9 pr-3 text-sm"
            />
          </div>
          <Button
            size="sm"
            variant={filterFav ? 'primary' : 'outline'}
            onClick={() => setFilterFav((f) => !f)}
          >
            <Heart className="h-3.5 w-3.5" /> Favorites
          </Button>
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Write Entry
        </Button>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title="Dear Diary ୨୧"
          description="Capture morning thoughts, gratitude lists, or quiet evening reflections."
          actionLabel="Write First Entry"
          onAction={() => setModalOpen(true)}
          icon={<BookHeart className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {entries.map((entry) => (
            <Card key={entry.id} hoverable>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Badge>{entry.entryType}</Badge>
                    <Badge variant="soft">{entry.mood}</Badge>
                    {entry.isPrivate && (
                      <Badge variant="lavender">
                        <Lock className="h-3 w-3" /> Private
                      </Badge>
                    )}
                  </div>
                  <CardTitle>{entry.title}</CardTitle>
                  <p className="text-[11px] text-[#927A87] mt-0.5">
                    {formatDate(entry.entryDate, 'MMMM d, yyyy')}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleFavorite.mutate(entry.id)}
                    className={`p-1.5 rounded-lg ${
                      entry.isFavorite ? 'text-[#D94F89]' : 'text-[#927A87]'
                    }`}
                    aria-label="Favorite entry"
                  >
                    <Heart className={`h-4 w-4 ${entry.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                  <button
                    onClick={() => deleteEntry.mutate(entry.id)}
                    className="p-1.5 rounded-lg text-[#927A87] hover:text-rose-600"
                    aria-label="Delete entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm leading-relaxed text-[#493641] whitespace-pre-line">
                  {entry.content}
                </p>
                {Array.isArray(entry.tags) && entry.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {entry.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-[#FFF5F8] border border-[#F2D7E2] px-2.5 py-0.5 text-[10px] text-[#927A87]"
                      >
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Write Journal Entry 💌" maxWidth="xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createEntry.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Slow Sunday Reflections" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Entry Type" value={entryType} onChange={(e) => setEntryType(e.target.value)}>
              <option value="DAILY">Daily Diary</option>
              <option value="MORNING">Morning Pages</option>
              <option value="NIGHT">Night Reflection</option>
              <option value="GRATITUDE">Gratitude</option>
              <option value="MONTHLY">Monthly Review</option>
            </Select>
            <Select label="Mood" value={mood} onChange={(e) => setMood(e.target.value)}>
              <option value="PEACEFUL">Peaceful 🌸</option>
              <option value="GRATEFUL">Grateful ✨</option>
              <option value="EXCITED">Excited ୨୧</option>
              <option value="REFLECTIVE">Reflective ☕</option>
            </Select>
          </div>
          <Textarea
            label="Your Thoughts"
            required
            className="min-h-[140px]"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Today I felt grateful for..."
          />
          <Input
            label="Tags (comma-separated)"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="gratitude, growth, study"
          />
          <label className="flex items-center gap-2 text-xs text-[#493641]">
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
            Mark as private entry
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createEntry.isPending}>
              Save Entry
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
