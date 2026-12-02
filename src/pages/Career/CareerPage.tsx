import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Code2, Briefcase, FolderGit2, ExternalLink, Trash2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Select } from '@/components/common/Input';
import { Modal } from '@/components/common/Modal';
import { ProgressBar } from '@/components/common/ProgressRing';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import { formatDate } from '@/utils/formatters';

interface CareerOverview {
  dsaProblems: Array<{
    id: string;
    title: string;
    topic: string;
    difficulty: string;
    status: string;
    problemUrl?: string | null;
  }>;
  skills: Array<{ id: string; name: string; category: string; proficiency: number; status: string }>;
  projects: Array<{
    id: string;
    title: string;
    techStack?: string | null;
    githubUrl?: string | null;
    liveUrl?: string | null;
    status: string;
  }>;
  applications: Array<{
    id: string;
    company: string;
    position: string;
    status: string;
    appliedAt: string;
  }>;
  interviewQuestions: Array<{ id: string; type: string; question: string; isMastered: boolean }>;
}

export function CareerPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const [tab, setTab] = useState<'dsa' | 'applications' | 'skills' | 'interview'>('dsa');

  const [dsaModal, setDsaModal] = useState(false);
  const [appModal, setAppModal] = useState(false);
  const [skillModal, setSkillModal] = useState(false);
  const [projectModal, setProjectModal] = useState(false);

  // Quick form states
  const [dsaTitle, setDsaTitle] = useState('');
  const [dsaTopic, setDsaTopic] = useState('ARRAYS');
  const [dsaDiff, setDsaDiff] = useState('MEDIUM');
  const [dsaUrl, setDsaUrl] = useState('');

  const [company, setCompany] = useState('');
  const [position, setPosition] = useState('');
  const [appStatus, setAppStatus] = useState('APPLIED');

  const [skillName, setSkillName] = useState('');
  const [skillProf, setSkillProf] = useState('70');

  const [projTitle, setProjTitle] = useState('');
  const [projTech, setProjTech] = useState('');
  const [projGithub, setProjGithub] = useState('');

  const [qText, setQText] = useState('');
  const [qType, setQType] = useState('TECHNICAL');

  const { data } = useQuery({
    queryKey: ['career'],
    queryFn: () => api.get<CareerOverview>('/career'),
  });

  const createDsa = useMutation({
    mutationFn: () =>
      api.post('/career/dsa', {
        title: dsaTitle,
        topic: dsaTopic,
        difficulty: dsaDiff,
        problemUrl: dsaUrl || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career'] });
      setDsaModal(false);
      setDsaTitle('');
      addToast({ title: 'DSA problem added 💻' });
    },
  });

  const updateDsaStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/career/dsa/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career'] }),
  });

  const createApp = useMutation({
    mutationFn: () =>
      api.post('/career/applications', { company, position, status: appStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career'] });
      setAppModal(false);
      setCompany('');
      setPosition('');
      addToast({ title: 'Application tracked ✨' });
    },
  });

  const updateAppStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/career/applications/${id}`, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career'] }),
  });

  const createSkill = useMutation({
    mutationFn: () =>
      api.post('/career/skills', { name: skillName, proficiency: Number(skillProf) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career'] });
      setSkillModal(false);
      setSkillName('');
    },
  });

  const createProject = useMutation({
    mutationFn: () =>
      api.post('/career/projects', {
        title: projTitle,
        techStack: projTech,
        githubUrl: projGithub || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career'] });
      setProjectModal(false);
      setProjTitle('');
    },
  });

  const createQuestion = useMutation({
    mutationFn: () =>
      api.post('/career/interview-questions', { type: qType, question: qText }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['career'] });
      setQText('');
    },
  });

  const toggleQuestion = useMutation({
    mutationFn: (id: string) => api.patch(`/career/interview-questions/${id}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career'] }),
  });

  const deleteDsa = useMutation({
    mutationFn: (id: string) => api.delete(`/career/dsa/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career'] }),
  });

  const deleteApp = useMutation({
    mutationFn: (id: string) => api.delete(`/career/applications/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career'] }),
  });

  const deleteSkill = useMutation({
    mutationFn: (id: string) => api.delete(`/career/skills/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career'] }),
  });

  const deleteProject = useMutation({
    mutationFn: (id: string) => api.delete(`/career/projects/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['career'] }),
  });

  const solvedCount = (data?.dsaProblems || []).filter((p) => p.status === 'SOLVED').length;

  return (
    <div className="space-y-6">
      {/* Top stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">DSA Solved</p>
          <p className="font-display text-2xl font-bold text-[#D94F89]">
            {solvedCount}/{data?.dsaProblems.length ?? 0}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Applications</p>
          <p className="font-display text-2xl font-bold">{data?.applications.length ?? 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Projects</p>
          <p className="font-display text-2xl font-bold">{data?.projects.length ?? 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-[#927A87]">Skills Tracked</p>
          <p className="font-display text-2xl font-bold">{data?.skills.length ?? 0}</p>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'dsa', label: 'DSA Tracker' },
          { id: 'applications', label: 'Job Applications' },
          { id: 'skills', label: 'Skills & Projects' },
          { id: 'interview', label: 'Interview Prep' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium cursor-pointer ${
              tab === t.id
                ? 'bg-[#D94F89] text-white'
                : 'bg-white border border-[#F2D7E2] text-[#493641]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'dsa' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Code2 className="h-5 w-5 text-[#D94F89]" /> DSA Problem Tracker
            </CardTitle>
            <Button size="sm" onClick={() => setDsaModal(true)}>
              <Plus className="h-4 w-4" /> Add Problem
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.dsaProblems || []).map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2D7E2] p-3"
              >
                <div className="flex items-center gap-2.5">
                  <Badge variant="soft">{p.topic}</Badge>
                  <Badge variant={p.difficulty === 'HARD' ? 'danger' : 'pink'}>
                    {p.difficulty}
                  </Badge>
                  <span className="text-sm font-medium">{p.title}</span>
                  {p.problemUrl && (
                    <a
                      href={p.problemUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#D94F89]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={p.status}
                    onChange={(e) => updateDsaStatus.mutate({ id: p.id, status: e.target.value })}
                    className="h-8 rounded-lg border border-[#F2D7E2] bg-[#FFF5F8] px-2 text-xs font-medium"
                  >
                    <option value="TODO">To Do</option>
                    <option value="ATTEMPTED">Attempted</option>
                    <option value="SOLVED">Solved</option>
                    <option value="REVISE">Revise</option>
                  </select>
                  <button
                    onClick={() => deleteDsa.mutate(p.id)}
                    aria-label={`Delete ${p.title}`}
                    className="rounded-lg p-1.5 text-[#927A87] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === 'applications' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-[#D94F89]" /> Job Applications
            </CardTitle>
            <Button size="sm" onClick={() => setAppModal(true)}>
              <Plus className="h-4 w-4" /> Add Application
            </Button>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.applications || []).map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F2D7E2] p-3"
              >
                <div>
                  <p className="text-sm font-semibold">
                    {a.company} — {a.position}
                  </p>
                  <p className="text-xs text-[#927A87]">Applied {formatDate(a.appliedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={a.status}
                    onChange={(e) => updateAppStatus.mutate({ id: a.id, status: e.target.value })}
                    className="h-8 rounded-lg border border-[#F2D7E2] bg-[#FFF5F8] px-2 text-xs font-medium"
                  >
                    <option value="APPLIED">Applied</option>
                    <option value="ASSESSMENT">Assessment</option>
                    <option value="INTERVIEW">Interview</option>
                    <option value="SELECTED">Selected</option>
                    <option value="REJECTED">Rejected</option>
                  </select>
                  <button
                    onClick={() => deleteApp.mutate(a.id)}
                    aria-label={`Delete ${a.company}`}
                    className="rounded-lg p-1.5 text-[#927A87] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {tab === 'skills' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Skills Roadmap</CardTitle>
              <Button size="sm" variant="secondary" onClick={() => setSkillModal(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Skill
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {(data?.skills || []).map((s) => (
                <div key={s.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold">{s.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#D94F89]">{s.proficiency}%</span>
                      <button
                        onClick={() => deleteSkill.mutate(s.id)}
                        aria-label={`Delete ${s.name}`}
                        className="text-[#927A87] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <ProgressBar value={s.proficiency} height="sm" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FolderGit2 className="h-4 w-4 text-[#D94F89]" /> Projects
              </CardTitle>
              <Button size="sm" variant="secondary" onClick={() => setProjectModal(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Project
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {(data?.projects || []).map((pr) => (
                <div key={pr.id} className="rounded-xl border border-[#F2D7E2] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">{pr.title}</p>
                    <div className="flex items-center gap-1.5">
                      <Badge variant="soft">{pr.status}</Badge>
                      <button
                        onClick={() => deleteProject.mutate(pr.id)}
                        aria-label={`Delete ${pr.title}`}
                        className="text-[#927A87] hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {pr.techStack && <p className="text-xs text-[#927A87] mt-1">{pr.techStack}</p>}
                  {pr.githubUrl && (
                    <a
                      href={pr.githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-[#D94F89] hover:underline"
                    >
                      GitHub Repo <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === 'interview' && (
        <Card className="p-5 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (qText.trim()) createQuestion.mutate();
            }}
            className="flex flex-wrap gap-2"
          >
            <select
              value={qType}
              onChange={(e) => setQType(e.target.value)}
              className="h-10 rounded-xl border border-[#F2D7E2] px-3 text-xs"
            >
              <option value="TECHNICAL">Technical</option>
              <option value="HR">HR</option>
              <option value="MOCK">Mock Interview</option>
            </select>
            <input
              value={qText}
              onChange={(e) => setQText(e.target.value)}
              placeholder="Add an interview question to practice..."
              className="h-10 flex-1 rounded-xl border border-[#F2D7E2] px-3 text-sm"
            />
            <Button type="submit">Add</Button>
          </form>
          <div className="space-y-2">
            {(data?.interviewQuestions || []).map((q) => (
              <div
                key={q.id}
                onClick={() => toggleQuestion.mutate(q.id)}
                className="flex items-center justify-between rounded-xl border border-[#F2D7E2] p-3 cursor-pointer hover:bg-[#FFF5F8]"
              >
                <div className="flex items-center gap-2">
                  <Badge variant="soft">{q.type}</Badge>
                  <span className={q.isMastered ? 'line-through text-[#927A87]' : 'text-sm'}>
                    {q.question}
                  </span>
                </div>
                <Badge variant={q.isMastered ? 'success' : 'pink'}>
                  {q.isMastered ? 'Mastered' : 'Practice'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Modals */}
      <Modal open={dsaModal} onClose={() => setDsaModal(false)} title="Add DSA Problem">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createDsa.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Problem Title" required value={dsaTitle} onChange={(e) => setDsaTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Topic" value={dsaTopic} onChange={(e) => setDsaTopic(e.target.value)}>
              {['ARRAYS', 'STRINGS', 'LINKED_LISTS', 'STACKS', 'QUEUES', 'TREES', 'GRAPHS', 'DP'].map(
                (t) => (
                  <option key={t} value={t}>
                    {t.replace('_', ' ')}
                  </option>
                ),
              )}
            </Select>
            <Select label="Difficulty" value={dsaDiff} onChange={(e) => setDsaDiff(e.target.value)}>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </Select>
          </div>
          <Input label="Problem URL" value={dsaUrl} onChange={(e) => setDsaUrl(e.target.value)} />
          <Button type="submit" className="w-full">Save Problem</Button>
        </form>
      </Modal>

      <Modal open={appModal} onClose={() => setAppModal(false)} title="Track Job Application">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createApp.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Company" required value={company} onChange={(e) => setCompany(e.target.value)} />
          <Input label="Position" required value={position} onChange={(e) => setPosition(e.target.value)} />
          <Select label="Status" value={appStatus} onChange={(e) => setAppStatus(e.target.value)}>
            <option value="APPLIED">Applied</option>
            <option value="ASSESSMENT">Assessment</option>
            <option value="INTERVIEW">Interview</option>
            <option value="SELECTED">Selected</option>
          </Select>
          <Button type="submit" className="w-full">Save Application</Button>
        </form>
      </Modal>

      <Modal open={skillModal} onClose={() => setSkillModal(false)} title="Add Skill">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSkill.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Skill Name" required value={skillName} onChange={(e) => setSkillName(e.target.value)} />
          <Input label="Proficiency (%)" type="number" min={0} max={100} value={skillProf} onChange={(e) => setSkillProf(e.target.value)} />
          <Button type="submit" className="w-full">Save Skill</Button>
        </form>
      </Modal>

      <Modal open={projectModal} onClose={() => setProjectModal(false)} title="Add Project">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createProject.mutate();
          }}
          className="space-y-4"
        >
          <Input label="Project Title" required value={projTitle} onChange={(e) => setProjTitle(e.target.value)} />
          <Input label="Tech Stack" value={projTech} onChange={(e) => setProjTech(e.target.value)} />
          <Input label="GitHub Link" value={projGithub} onChange={(e) => setProjGithub(e.target.value)} />
          <Button type="submit" className="w-full">Save Project</Button>
        </form>
      </Modal>
    </div>
  );
}
