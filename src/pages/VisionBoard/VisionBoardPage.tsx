import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Maximize2, Trash2, Image as ImageIcon } from 'lucide-react';
import { Card } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';

interface VisionItem {
  id: string;
  type: 'IMAGE' | 'TEXT_CARD' | 'STICKER';
  category: string;
  title?: string | null;
  caption?: string | null;
  imageUrl?: string | null;
  bgColor: string;
  sticker?: string | null;
  width: number;
}

export function VisionBoardPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [fullscreenItem, setFullscreenItem] = useState<VisionItem | null>(null);

  const [type, setType] = useState<'IMAGE' | 'TEXT_CARD'>('TEXT_CARD');
  const [category, setCategory] = useState('LIFESTYLE');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [bgColor, setBgColor] = useState('#FCE4ED');
  const [sticker, setSticker] = useState('୨୧');
  const [width, setWidth] = useState(1);
  const [uploading, setUploading] = useState(false);

  const { data } = useQuery({
    queryKey: ['vision-board'],
    queryFn: () => api.get<{ items: VisionItem[] }>('/vision-board'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/vision-board', {
        type,
        category,
        title: title || null,
        caption: caption || null,
        imageUrl: imageUrl || null,
        bgColor,
        sticker,
        width,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vision-board'] });
      setModalOpen(false);
      setTitle('');
      setCaption('');
      setImageUrl('');
      addToast({ title: 'Pinned to Vision Board ୨୧' });
    },
  });

  const resizeMutation = useMutation({
    mutationFn: (item: VisionItem) =>
      api.put(`/vision-board/${item.id}`, { width: item.width === 1 ? 2 : 1 }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vision-board'] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/vision-board/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vision-board'] });
      addToast({ title: 'Card removed' });
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post<{ url: string }>('/upload', fd);
      setImageUrl(res.url);
      setType('IMAGE');
    } finally {
      setUploading(false);
    }
  };

  const items = (data?.items || []).filter(
    (i) => categoryFilter === 'ALL' || i.category === categoryFilter,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {['ALL', 'CAREER', 'FITNESS', 'TRAVEL', 'EDUCATION', 'LIFESTYLE', 'DREAMS'].map((c) => (
            <button
              key={c}
              onClick={() => setCategoryFilter(c)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                categoryFilter === c
                  ? 'bg-[#D94F89] text-white'
                  : 'bg-white border border-[#F2D7E2] text-[#493641]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Pin Dream Card
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Curate your Vision Board ୨୧"
          description="Pin inspiring images, affirmations, and dream aesthetics across Career, Travel, and Lifestyle."
          actionLabel="Add Vision Card"
          onAction={() => setModalOpen(true)}
          icon={<ImageIcon className="h-6 w-6" />}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 auto-rows-min">
          {items.map((item) => (
            <Card
              key={item.id}
              hoverable
              style={{ backgroundColor: item.type === 'TEXT_CARD' ? item.bgColor : '#FFFFFF' }}
              className={`overflow-hidden flex flex-col justify-between p-4 ${
                item.width === 2 ? 'sm:col-span-2' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <Badge variant="soft">
                    {item.sticker} {item.category}
                  </Badge>
                  <div className="flex gap-1">
                    <button
                      onClick={() => resizeMutation.mutate(item)}
                      className="rounded-lg px-2 py-0.5 text-[10px] bg-white/80 border border-[#F2D7E2] hover:text-[#D94F89]"
                    >
                      {item.width === 2 ? '1x' : '2x'}
                    </button>
                    <button
                      onClick={() => setFullscreenItem(item)}
                      className="rounded-lg p-1 text-[#927A87] hover:text-[#D94F89]"
                      aria-label="Full screen"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => deleteMutation.mutate(item.id)}
                      className="rounded-lg p-1 text-[#927A87] hover:text-rose-600"
                      aria-label="Delete card"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt={item.title || 'Vision board inspiration'}
                    className="mb-3 h-48 w-full rounded-xl object-cover"
                  />
                )}

                {item.title && (
                  <h3 className="font-display text-lg font-bold text-[#493641]">{item.title}</h3>
                )}
                {item.caption && (
                  <p className="mt-1 font-quote text-lg text-[#493641]/90">{item.caption}</p>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Pin to Vision Board ୨୧">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Card Type"
              value={type}
              onChange={(e) => setType(e.target.value as 'IMAGE' | 'TEXT_CARD')}
            >
              <option value="TEXT_CARD">Quote / Affirmation Card</option>
              <option value="IMAGE">Image Card</option>
            </Select>
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="LIFESTYLE">Lifestyle</option>
              <option value="CAREER">Career</option>
              <option value="FITNESS">Fitness</option>
              <option value="TRAVEL">Travel</option>
              <option value="EDUCATION">Education</option>
              <option value="DREAMS">Personal Dreams</option>
            </Select>
          </div>

          <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Paris Autumn 2027" />
          <Textarea label="Caption / Quote" value={caption} onChange={(e) => setCaption(e.target.value)} />

          {type === 'IMAGE' && (
            <div className="space-y-2">
              <Input
                label="Image URL"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
              />
              <label className="block text-xs text-[#927A87]">
                Or upload an image {uploading && '(uploading...)'}:
                <input type="file" accept="image/*" onChange={handleFileUpload} className="mt-1 block text-xs" />
              </label>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <Select label="Sticker" value={sticker} onChange={(e) => setSticker(e.target.value)}>
              <option value="୨୧">Ribbon ୨୧</option>
              <option value="🌸">Blossom 🌸</option>
              <option value="✨">Sparkles ✨</option>
              <option value="🍓">Strawberry 🍓</option>
              <option value="🩰">Ballet 🩰</option>
            </Select>
            <Select label="Card Color" value={bgColor} onChange={(e) => setBgColor(e.target.value)}>
              <option value="#FCE4ED">Soft Pink</option>
              <option value="#F8CFE0">Baby Pink</option>
              <option value="#FFF5F8">Blush Cream</option>
              <option value="#FFFFFF">Pure White</option>
            </Select>
            <Select label="Size" value={String(width)} onChange={(e) => setWidth(Number(e.target.value))}>
              <option value="1">Standard (1x)</option>
              <option value="2">Wide (2x)</option>
            </Select>
          </div>

          <Button type="submit" className="w-full" isLoading={createMutation.isPending}>
            Pin Card ୨୧
          </Button>
        </form>
      </Modal>

      <Modal
        open={Boolean(fullscreenItem)}
        onClose={() => setFullscreenItem(null)}
        title={fullscreenItem?.title || 'Vision Inspiration'}
        maxWidth="2xl"
      >
        {fullscreenItem?.imageUrl && (
          <img
            src={fullscreenItem.imageUrl}
            alt={fullscreenItem.title || ''}
            className="w-full rounded-2xl object-contain max-h-[65vh] mb-4"
          />
        )}
        <p className="font-quote text-2xl text-[#493641] text-center">{fullscreenItem?.caption}</p>
      </Modal>
    </div>
  );
}
