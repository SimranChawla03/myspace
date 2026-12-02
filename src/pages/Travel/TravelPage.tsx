import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Plane, MapPin, CheckSquare, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { EmptyState } from '@/components/common/EmptyState';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatCurrency, formatDate } from '@/utils/formatters';

interface Trip {
  id: string;
  destination: string;
  country: string;
  status: 'BUCKET_LIST' | 'UPCOMING' | 'VISITED';
  startDate?: string | null;
  flightInfo?: string | null;
  hotelInfo?: string | null;
  budget?: number | null;
  packingList?: Array<{ item: string; packed: boolean }> | null;
  notes?: string | null;
}

export function TravelPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const [filter, setFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const [destination, setDestination] = useState('');
  const [country, setCountry] = useState('');
  const [status, setStatus] = useState<Trip['status']>('BUCKET_LIST');
  const [startDate, setStartDate] = useState('');
  const [budget, setBudget] = useState('');
  const [hotelInfo, setHotelInfo] = useState('');
  const [packingText, setPackingText] = useState('');

  const { data } = useQuery({
    queryKey: ['travel'],
    queryFn: () => api.get<{ trips: Trip[] }>('/travel'),
  });

  const createTrip = useMutation({
    mutationFn: () =>
      api.post('/travel', {
        destination,
        country,
        status,
        startDate: startDate ? new Date(startDate).toISOString() : null,
        budget: budget ? Number(budget) : null,
        hotelInfo: hotelInfo || null,
        packingList: packingText
          .split('\n')
          .map((i) => i.trim())
          .filter(Boolean)
          .map((i) => ({ item: i, packed: false })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['travel'] });
      setModalOpen(false);
      setDestination('');
      setCountry('');
      setPackingText('');
      addToast({ title: 'Trip added to Travel Planner ✈️' });
    },
  });

  const togglePackItem = useMutation({
    mutationFn: ({ trip, idx }: { trip: Trip; idx: number }) => {
      const next = (trip.packingList || []).map((p, i) =>
        i === idx ? { ...p, packed: !p.packed } : p,
      );
      return api.put(`/travel/${trip.id}`, { packingList: next });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['travel'] }),
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: Trip['status'] }) =>
      api.put(`/travel/${id}`, { status: nextStatus }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['travel'] }),
  });

  const deleteTrip = useMutation({
    mutationFn: (id: string) => api.delete(`/travel/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['travel'] }),
  });

  const trips = (data?.trips || []).filter((t) => filter === 'ALL' || t.status === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {['ALL', 'BUCKET_LIST', 'UPCOMING', 'VISITED'].map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                filter === s
                  ? 'bg-[#D94F89] text-white'
                  : 'bg-white border border-[#F2D7E2] text-[#493641]'
              }`}
            >
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="h-4 w-4" /> Add Destination
        </Button>
      </div>

      {trips.length === 0 ? (
        <EmptyState
          title="Pack your pastel suitcase ✈️"
          description="Save dream destinations, upcoming itineraries, and packing checklists."
          actionLabel="Add Destination"
          onAction={() => setModalOpen(true)}
          icon={<Plane className="h-6 w-6" />}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {trips.map((trip) => (
            <Card key={trip.id} hoverable>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2">
                    <Badge>{trip.status.replace('_', ' ')}</Badge>
                    {trip.budget && <Badge variant="soft">{formatCurrency(trip.budget)}</Badge>}
                  </div>
                  <CardTitle className="mt-1 flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-[#D94F89]" />
                    {trip.destination}, {trip.country}
                  </CardTitle>
                </div>
                <button
                  onClick={() => deleteTrip.mutate(trip.id)}
                  className="text-[#927A87] hover:text-rose-600 p-1"
                  aria-label="Delete trip"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </CardHeader>
              <CardContent className="space-y-3">
                {trip.startDate && (
                  <p className="text-xs text-[#927A87]">Departure: {formatDate(trip.startDate)}</p>
                )}
                {trip.hotelInfo && (
                  <p className="text-xs text-[#493641]">Stay: {trip.hotelInfo}</p>
                )}
                {trip.packingList && trip.packingList.length > 0 && (
                  <div className="space-y-1.5 border-t border-[#F2D7E2] pt-2">
                    <p className="text-[11px] font-semibold text-[#927A87] flex items-center gap-1">
                      <CheckSquare className="h-3 w-3" /> Packing Checklist
                    </p>
                    {trip.packingList.map((p, idx) => (
                      <button
                        key={idx}
                        onClick={() => togglePackItem.mutate({ trip, idx })}
                        className="flex items-center gap-2 text-xs text-left cursor-pointer"
                      >
                        <span>{p.packed ? '☑' : '☐'}</span>
                        <span className={p.packed ? 'line-through text-[#927A87]' : ''}>
                          {p.item}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="pt-2">
                  <select
                    value={trip.status}
                    onChange={(e) =>
                      updateStatus.mutate({
                        id: trip.id,
                        nextStatus: e.target.value as Trip['status'],
                      })
                    }
                    className="h-8 rounded-lg border border-[#F2D7E2] bg-[#FFF5F8] px-2 text-xs"
                  >
                    <option value="BUCKET_LIST">Bucket List</option>
                    <option value="UPCOMING">Upcoming</option>
                    <option value="VISITED">Visited</option>
                  </select>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Plan a Trip ✈️">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTrip.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Input label="City / Destination" required value={destination} onChange={(e) => setDestination(e.target.value)} />
            <Input label="Country" required value={country} onChange={(e) => setCountry(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value as Trip['status'])}>
              <option value="BUCKET_LIST">Bucket List</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="VISITED">Visited</option>
            </Select>
            <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input label="Budget" type="number" value={budget} onChange={(e) => setBudget(e.target.value)} />
          </div>
          <Input label="Hotel / Stay Info" value={hotelInfo} onChange={(e) => setHotelInfo(e.target.value)} />
          <Textarea
            label="Packing List (one per line)"
            value={packingText}
            onChange={(e) => setPackingText(e.target.value)}
            placeholder={'Passport\nSunscreen\nFilm camera'}
          />
          <Button type="submit" className="w-full">Save Destination</Button>
        </form>
      </Modal>
    </div>
  );
}
