import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ShoppingBag, ExternalLink, Check, Trash2 } from 'lucide-react';
import { Card, CardContent } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatCurrency } from '@/utils/formatters';

interface WishlistItem {
  id: string;
  title: string;
  category: string;
  price?: number | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  productUrl?: string | null;
  isPurchased: boolean;
}

export function WishlistPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [catFilter, setCatFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('CLOTHES');
  const [price, setPrice] = useState('');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [productUrl, setProductUrl] = useState('');

  const { data } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get<{ items: WishlistItem[] }>('/wishlist'),
  });

  const createItem = useMutation({
    mutationFn: () =>
      api.post('/wishlist', {
        title,
        category,
        price: price ? Number(price) : null,
        priority,
        productUrl: productUrl || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      setModalOpen(false);
      setTitle('');
      setPrice('');
      setProductUrl('');
      addToast({ title: 'Saved to Wishlist 🛍️' });
    },
  });

  const togglePurchased = useMutation({
    mutationFn: (id: string) => api.patch(`/wishlist/${id}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishlist'] }),
  });

  const deleteItem = useMutation({
    mutationFn: (id: string) => api.delete(`/wishlist/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishlist'] }),
  });

  const items = (data?.items || []).filter(
    (i) => catFilter === 'ALL' || i.category === catFilter,
  );
  const wishlistTotal = items
    .filter((i) => !i.isPurchased)
    .reduce((sum, i) => sum + (i.price || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['ALL', 'CLOTHES', 'SHOES', 'ACCESSORIES', 'SKINCARE', 'BEAUTY', 'ELECTRONICS', 'BOOKS'].map(
            (c) => (
              <button
                key={c}
                onClick={() => setCatFilter(c)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  catFilter === c
                    ? 'bg-[#D94F89] text-white'
                    : 'bg-white border border-[#F2D7E2] text-[#493641]'
                }`}
              >
                {c}
              </button>
            ),
          )}
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="pink">Pending Total: {formatCurrency(wishlistTotal)}</Badge>
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Wish
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Your Curated Wishlist ୨୧"
          description="Keep track of clothes, skincare, books, and little treats with budgets and priority."
          actionLabel="Add Wishlist Item"
          onAction={() => setModalOpen(true)}
          icon={<ShoppingBag className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item.id} hoverable className="p-4">
              <CardContent className="p-0 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex gap-1.5 mb-1">
                      <Badge variant="soft">{item.category}</Badge>
                      <Badge variant={item.priority === 'HIGH' ? 'primary' : 'pink'}>
                        {item.priority}
                      </Badge>
                    </div>
                    <h3
                      className={`font-display text-lg font-semibold ${
                        item.isPurchased ? 'line-through text-[#927A87]' : ''
                      }`}
                    >
                      {item.title}
                    </h3>
                  </div>
                  <button
                    onClick={() => deleteItem.mutate(item.id)}
                    className="text-[#927A87] hover:text-rose-600 p-1"
                    aria-label="Delete wishlist item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#F2D7E2]">
                  <span className="font-semibold text-sm text-[#D94F89]">
                    {item.price ? formatCurrency(item.price) : 'Price TBD'}
                  </span>
                  <div className="flex items-center gap-2">
                    {item.productUrl && (
                      <a
                        href={item.productUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[#927A87] hover:text-[#D94F89]"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant={item.isPurchased ? 'secondary' : 'outline'}
                      onClick={() => togglePurchased.mutate(item.id)}
                    >
                      <Check className="h-3.5 w-3.5" />
                      {item.isPurchased ? 'Purchased' : 'Mark Bought'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add to Wishlist 🛍️">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createItem.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Item Name" required value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-3 gap-3">
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {['CLOTHES', 'SHOES', 'ACCESSORIES', 'SKINCARE', 'BEAUTY', 'ELECTRONICS', 'BOOKS'].map(
                (c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ),
              )}
            </Select>
            <Input label="Price" type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
            <Select label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as WishlistItem['priority'])}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </Select>
          </div>
          <Input label="Product Link" value={productUrl} onChange={(e) => setProductUrl(e.target.value)} placeholder="https://..." />
          <Button type="submit" className="w-full">Save to Wishlist</Button>
        </form>
      </Modal>
    </div>
  );
}
