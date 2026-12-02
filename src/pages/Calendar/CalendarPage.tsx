import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import { Plus, Trash2, MapPin } from 'lucide-react';
import { format } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select, Textarea } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { api } from '@/services/api';
import { useAuthStore } from '@/store/authStore';
import { useUIStore } from '@/store/uiStore';
import { DEFAULT_TIMEZONE, getLocalDateKey } from '@/utils/dateTime';
import type { CalendarEvent } from '@/types';

const CATEGORY_COLORS: Record<string, string> = {
  PERSONAL: '#D94F89',
  COLLEGE: '#E98BB1',
  GYM: '#EC4899',
  APPOINTMENT: '#A855F7',
  DEADLINE: '#E11D48',
  STUDY: '#F472B6',
};

export function CalendarPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const tz = useAuthStore((s) => s.user?.profile?.timezone) || DEFAULT_TIMEZONE;

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CalendarEvent['category']>('PERSONAL');
  const [startAt, setStartAt] = useState('');
  const [endAt, setEndAt] = useState('');
  const [location, setLocation] = useState('');
  const [reminderMins, setReminderMins] = useState('15');

  const { data } = useQuery({
    queryKey: ['events'],
    queryFn: () => api.get<{ events: CalendarEvent[] }>('/events'),
  });

  const toLocalDateTimeInput = (isoStr: string) => {
    const d = new Date(isoStr);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const openNewEventModal = (dateStr?: string) => {
    const base = dateStr ? dateStr.slice(0, 10) : getLocalDateKey(new Date(), tz);
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('PERSONAL');
    setStartAt(`${base}T09:00`);
    setEndAt(`${base}T10:00`);
    setLocation('');
    setReminderMins('15');
    setModalOpen(true);
  };

  const openEditEventModal = (ev: CalendarEvent) => {
    setEditing(ev);
    setTitle(ev.title);
    setDescription(ev.description || '');
    setCategory(ev.category);
    setStartAt(toLocalDateTimeInput(ev.startAt));
    setEndAt(toLocalDateTimeInput(ev.endAt));
    setLocation(ev.location || '');
    setReminderMins(String(ev.reminderMins ?? 15));
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title,
        description: description || null,
        category,
        color: CATEGORY_COLORS[category] || '#D94F89',
        startAt: new Date(startAt).toISOString(),
        endAt: new Date(endAt).toISOString(),
        location: location || null,
        reminderMins: Number(reminderMins || 15),
      };
      return editing ? api.put(`/events/${editing.id}`, payload) : api.post('/events', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      setModalOpen(false);
      addToast({ title: editing ? 'Event updated' : 'Event added to Calendar ୨୧' });
    },
  });

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, start, end }: { id: string; start: string; end: string }) =>
      api.put(`/events/${id}`, { startAt: start, endAt: end }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      addToast({ title: 'Event rescheduled' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/events/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
      setModalOpen(false);
      addToast({ title: 'Event removed' });
    },
  });

  const events = (data?.events || []).filter(
    (e) => categoryFilter === 'ALL' || e.category === categoryFilter,
  );

  const today = getLocalDateKey(new Date(), tz);
  const todaysAgenda = events.filter((e) => getLocalDateKey(new Date(e.startAt), tz) === today);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {['ALL', 'PERSONAL', 'COLLEGE', 'GYM', 'STUDY', 'APPOINTMENT', 'DEADLINE'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#D94F89] text-white'
                  : 'bg-white border border-[#F2D7E2] text-[#493641] hover:bg-[#FCE4ED]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <Button size="sm" onClick={() => openNewEventModal()}>
          <Plus className="h-4 w-4" />
          Add Event
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-4 sm:p-5 lg:col-span-9">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
            }}
            editable
            selectable
            events={events.map((e) => ({
              id: e.id,
              title: e.title,
              start: e.startAt,
              end: e.endAt,
              backgroundColor: e.color || CATEGORY_COLORS[e.category] || '#D94F89',
              borderColor: e.color || CATEGORY_COLORS[e.category] || '#D94F89',
            }))}
            dateClick={(arg) => openNewEventModal(arg.dateStr)}
            eventClick={(info) => {
              const found = events.find((e) => e.id === info.event.id);
              if (found) openEditEventModal(found);
            }}
            eventDrop={(info) => {
              if (!info.event.start) return;
              const start = info.event.start.toISOString();
              const end = (
                info.event.end || new Date(info.event.start.getTime() + 3600000)
              ).toISOString();
              rescheduleMutation.mutate({ id: info.event.id, start, end });
            }}
            height="auto"
          />
        </Card>

        <div className="space-y-4 lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Today&apos;s Agenda</CardTitle>
              <Badge>{todaysAgenda.length}</Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {todaysAgenda.length > 0 ? (
                todaysAgenda.map((ev) => (
                  <div
                    key={ev.id}
                    onClick={() => openEditEventModal(ev)}
                    className="rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] p-3 cursor-pointer hover:border-[#D94F89]"
                  >
                    <p className="text-[11px] font-semibold text-[#D94F89]">
                      {format(new Date(ev.startAt), 'h:mm a')}
                    </p>
                    <p className="text-sm font-medium text-[#493641]">{ev.title}</p>
                    {ev.location && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-[#927A87]">
                        <MapPin className="h-3 w-3" /> {ev.location}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#927A87]">Nothing scheduled today. Click any date to add!</p>
              )}
            </CardContent>
          </Card>

          <Card className="p-4">
            <p className="text-xs font-semibold text-[#493641]">Integrations</p>
            <p className="mt-1 text-xs text-[#927A87]">
              Google Calendar two-way sync is planned as a future optional integration.
            </p>
          </Card>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Event' : 'Schedule Event ୨୧'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <Input
            label="Event Title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Pilates / Study Group / Dentist"
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as CalendarEvent['category'])}
            >
              <option value="PERSONAL">Personal</option>
              <option value="COLLEGE">College Timetable</option>
              <option value="GYM">Gym Schedule</option>
              <option value="STUDY">Study Session</option>
              <option value="APPOINTMENT">Appointment</option>
              <option value="DEADLINE">Deadline</option>
            </Select>
            <Input
              label="Reminder (mins before)"
              type="number"
              value={reminderMins}
              onChange={(e) => setReminderMins(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input
              label="Starts"
              type="datetime-local"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
            />
            <Input
              label="Ends"
              type="datetime-local"
              required
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
            />
          </div>

          <Input
            label="Location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Room 302 or Zoom"
          />

          <Textarea
            label="Notes"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="flex items-center justify-between pt-2">
            {editing ? (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => deleteMutation.mutate(editing.id)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={saveMutation.isPending}>
                Save Event
              </Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
