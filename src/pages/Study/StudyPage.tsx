import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Play,
  Pause,
  RotateCcw,
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Trash2,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ProgressBar } from '@/components/common/ProgressRing';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatDate, formatRelativeDate } from '@/utils/formatters';

interface StudyOverview {
  subjects: Array<{
    id: string;
    name: string;
    code?: string | null;
    semester?: string | null;
    targetHours: number;
    topics: Array<{ id: string; title: string; isCompleted: boolean; needsRevision: boolean }>;
    studySessions: Array<{ durationMins: number }>;
  }>;
  assignments: Array<{
    id: string;
    title: string;
    dueDate: string;
    status: string;
    priority: string;
    subject?: { name: string } | null;
  }>;
  exams: Array<{
    id: string;
    title: string;
    examDate: string;
    room?: string | null;
    subject?: { name: string } | null;
  }>;
  sessions: Array<{
    id: string;
    mode: string;
    durationMins: number;
    sessionDate: string;
    subject?: { name: string } | null;
  }>;
}

export function StudyPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  // Pomodoro state
  const [pomoMode, setPomoMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');

  // Modals
  const [subjectModal, setSubjectModal] = useState(false);
  const [assignmentModal, setAssignmentModal] = useState(false);
  const [examModal, setExamModal] = useState(false);
  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({});

  // Form states
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subSemester, setSubSemester] = useState('Sem 6');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDate, setAssignDate] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDate, setExamDate] = useState('');

  const { data } = useQuery({
    queryKey: ['study'],
    queryFn: () => api.get<StudyOverview>('/study'),
  });

  const logSessionMutation = useMutation({
    mutationFn: (mins: number) =>
      api.post('/study/sessions', {
        subjectId: selectedSubjectId || null,
        mode: 'POMODORO',
        durationMins: mins,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ title: 'Study session saved! 📚', description: '+20 pts earned.' });
    },
  });

  useEffect(() => {
    if (!isRunning) return;
    if (secondsLeft <= 0) {
      setIsRunning(false);
      if (pomoMode === 'focus') {
        logSessionMutation.mutate(25);
      } else {
        addToast({ title: 'Break finished! Ready for next focus block ୨୧' });
      }
      return;
    }
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [isRunning, secondsLeft, pomoMode, addToast]);

  const switchMode = (mode: 'focus' | 'short' | 'long') => {
    setIsRunning(false);
    setPomoMode(mode);
    setSecondsLeft(mode === 'focus' ? 25 * 60 : mode === 'short' ? 5 * 60 : 15 * 60);
  };

  const createSubject = useMutation({
    mutationFn: () =>
      api.post('/study/subjects', { name: subName, code: subCode, semester: subSemester }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study'] });
      setSubjectModal(false);
      setSubName('');
      setSubCode('');
      addToast({ title: 'Subject added 📚' });
    },
  });

  const createTopic = useMutation({
    mutationFn: ({ subjectId, title }: { subjectId: string; title: string }) =>
      api.post(`/study/subjects/${subjectId}/topics`, { title }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['study'] });
      setTopicInputs((p) => ({ ...p, [vars.subjectId]: '' }));
    },
  });

  const toggleTopic = useMutation({
    mutationFn: ({ topicId, field }: { topicId: string; field: 'isCompleted' | 'needsRevision' }) =>
      api.patch(`/study/topics/${topicId}/toggle`, { field }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study'] }),
  });

  const createAssignment = useMutation({
    mutationFn: () =>
      api.post('/study/assignments', {
        title: assignTitle,
        dueDate: new Date(assignDate).toISOString(),
        subjectId: selectedSubjectId || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study'] });
      setAssignmentModal(false);
      setAssignTitle('');
      addToast({ title: 'Assignment added' });
    },
  });

  const updateAssignment = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/study/assignments/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study'] }),
  });

  const createExam = useMutation({
    mutationFn: () =>
      api.post('/study/exams', {
        title: examTitle,
        examDate: new Date(examDate).toISOString(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study'] });
      setExamModal(false);
      setExamTitle('');
      addToast({ title: 'Exam added to timetable' });
    },
  });

  const deleteSubject = useMutation({
    mutationFn: (id: string) => api.delete(`/study/subjects/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study'] }),
  });

  const deleteAssignment = useMutation({
    mutationFn: (id: string) => api.delete(`/study/assignments/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study'] }),
  });

  const deleteExam = useMutation({
    mutationFn: (id: string) => api.delete(`/study/exams/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['study'] }),
  });

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6">
      {/* Pomodoro Focus Widget */}
      <Card className="p-6 bg-white">
        <div className="grid gap-6 md:grid-cols-2 items-center">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'focus', label: '25m Focus' },
                { id: 'short', label: '5m Break' },
                { id: 'long', label: '15m Long Break' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => switchMode(m.id as typeof pomoMode)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium cursor-pointer ${
                    pomoMode === m.id
                      ? 'bg-[#D94F89] text-white'
                      : 'bg-[#FFF5F8] border border-[#F2D7E2] text-[#493641]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="font-display text-5xl font-bold tracking-tight text-[#493641]">
              {mins}:{secs}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => setIsRunning((r) => !r)}>
                {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {isRunning ? 'Pause' : 'Start Focus'}
              </Button>
              <Button variant="outline" onClick={() => switchMode(pomoMode)}>
                <RotateCcw className="h-4 w-4" /> Reset
              </Button>
              <Button
                variant="secondary"
                onClick={() => logSessionMutation.mutate(25)}
                isLoading={logSessionMutation.isPending}
              >
                Log 25m Session
              </Button>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-[#F2D7E2] bg-[#FFF5F8] p-4">
            <Select
              label="Studying Subject"
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
            >
              <option value="">General Study</option>
              {(data?.subjects || []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <p className="text-xs font-semibold text-[#493641] pt-1">Recent Sessions</p>
            <div className="space-y-1.5 max-h-28 overflow-y-auto">
              {(data?.sessions || []).slice(0, 4).map((s) => (
                <div key={s.id} className="flex justify-between text-xs text-[#927A87]">
                  <span>
                    {s.subject?.name || 'General'} ({s.durationMins}m)
                  </span>
                  <span>{formatDate(s.sessionDate, 'MMM d')}</span>
                </div>
              ))}
              {(!data?.sessions || data.sessions.length === 0) && (
                <p className="text-xs text-[#927A87]">No study sessions logged yet.</p>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Subjects & Syllabus Topics */}
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">Subjects &amp; Syllabus</h2>
        <Button size="sm" onClick={() => setSubjectModal(true)}>
          <Plus className="h-4 w-4" /> Add Subject
        </Button>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        {(data?.subjects || []).map((subj) => {
          const doneTopics = subj.topics.filter((t) => t.isCompleted).length;
          const pct = subj.topics.length
            ? Math.round((doneTopics / subj.topics.length) * 100)
            : 0;
          return (
            <Card key={subj.id}>
              <CardHeader>
                <div>
                  <div className="flex items-center gap-2">
                    {subj.code && <Badge variant="soft">{subj.code}</Badge>}
                    {subj.semester && <Badge>{subj.semester}</Badge>}
                  </div>
                  <CardTitle className="mt-1 flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[#D94F89]" />
                    {subj.name}
                  </CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#D94F89]">{pct}%</span>
                  <button
                    onClick={() => deleteSubject.mutate(subj.id)}
                    aria-label={`Delete ${subj.name}`}
                    className="text-[#927A87] hover:text-rose-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <ProgressBar value={pct} height="sm" />
                <div className="space-y-1.5">
                  {subj.topics.map((topic) => (
                    <div key={topic.id} className="flex items-center justify-between text-sm">
                      <button
                        onClick={() =>
                          toggleTopic.mutate({ topicId: topic.id, field: 'isCompleted' })
                        }
                        className="flex items-center gap-2 text-left cursor-pointer"
                      >
                        {topic.isCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-[#D94F89]" />
                        ) : (
                          <Circle className="h-4 w-4 text-[#E98BB1]" />
                        )}
                        <span className={topic.isCompleted ? 'line-through text-[#927A87]' : ''}>
                          {topic.title}
                        </span>
                      </button>
                      <button
                        onClick={() =>
                          toggleTopic.mutate({ topicId: topic.id, field: 'needsRevision' })
                        }
                        className={`text-[10px] px-2 py-0.5 rounded-full cursor-pointer ${
                          topic.needsRevision
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-[#FFF5F8] text-[#927A87]'
                        }`}
                      >
                        {topic.needsRevision ? 'Revise' : 'Mark Revise'}
                      </button>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const val = topicInputs[subj.id]?.trim();
                    if (val) createTopic.mutate({ subjectId: subj.id, title: val });
                  }}
                  className="flex gap-2 pt-2"
                >
                  <input
                    value={topicInputs[subj.id] || ''}
                    onChange={(e) =>
                      setTopicInputs((p) => ({ ...p, [subj.id]: e.target.value }))
                    }
                    placeholder="Add unit or topic..."
                    className="h-8 flex-1 rounded-lg border border-[#F2D7E2] px-3 text-xs focus:border-[#D94F89] focus:outline-none"
                  />
                  <Button type="submit" size="sm" variant="secondary">
                    Add
                  </Button>
                </form>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Assignments & Exam Countdowns */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Assignments</CardTitle>
            <Button size="sm" variant="secondary" onClick={() => setAssignmentModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.assignments || []).map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between rounded-xl border border-[#F2D7E2] p-3"
              >
                <div>
                  <p className="text-sm font-semibold">{a.title}</p>
                  <p className="text-xs text-[#927A87]">Due {formatRelativeDate(a.dueDate)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={a.status}
                    onChange={(e) => updateAssignment.mutate({ id: a.id, status: e.target.value })}
                    className="h-8 rounded-lg border border-[#F2D7E2] bg-[#FFF5F8] px-2 text-xs font-medium"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="SUBMITTED">Submitted</option>
                  </select>
                  <button
                    onClick={() => deleteAssignment.mutate(a.id)}
                    aria-label={`Delete ${a.title}`}
                    className="text-[#927A87] hover:text-rose-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#D94F89]" />
              Exam Countdown
            </CardTitle>
            <Button size="sm" variant="secondary" onClick={() => setExamModal(true)}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.exams || []).map((ex) => {
              const daysLeft = Math.ceil(
                (new Date(ex.examDate).getTime() - Date.now()) / 86400000,
              );
              return (
                <div
                  key={ex.id}
                  className="flex items-center justify-between rounded-xl border border-[#F2D7E2] bg-[#FFF5F8]/60 p-3"
                >
                  <div>
                    <p className="text-sm font-semibold">{ex.title}</p>
                    <p className="text-xs text-[#927A87]">{formatDate(ex.examDate)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={daysLeft <= 7 ? 'primary' : 'pink'}>
                      {daysLeft >= 0 ? `${daysLeft}d left` : 'Completed'}
                    </Badge>
                    <button
                      onClick={() => deleteExam.mutate(ex.id)}
                      aria-label={`Delete ${ex.title}`}
                      className="text-[#927A87] hover:text-rose-600 p-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Modals */}
      <Modal open={subjectModal} onClose={() => setSubjectModal(false)} title="Add Subject">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSubject.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Subject Name" required value={subName} onChange={(e) => setSubName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Code" value={subCode} onChange={(e) => setSubCode(e.target.value)} placeholder="CS301" />
            <Input label="Semester" value={subSemester} onChange={(e) => setSubSemester(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" isLoading={createSubject.isPending}>Save Subject</Button>
        </form>
      </Modal>

      <Modal open={assignmentModal} onClose={() => setAssignmentModal(false)} title="Add Assignment">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createAssignment.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Title" required value={assignTitle} onChange={(e) => setAssignTitle(e.target.value)} />
          <Input label="Due Date" type="date" required value={assignDate} onChange={(e) => setAssignDate(e.target.value)} />
          <Button type="submit" className="w-full">Save Assignment</Button>
        </form>
      </Modal>

      <Modal open={examModal} onClose={() => setExamModal(false)} title="Add Exam">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createExam.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Exam Title" required value={examTitle} onChange={(e) => setExamTitle(e.target.value)} />
          <Input label="Exam Date" type="date" required value={examDate} onChange={(e) => setExamDate(e.target.value)} />
          <Button type="submit" className="w-full">Save Exam</Button>
        </form>
      </Modal>
    </div>
  );
}
