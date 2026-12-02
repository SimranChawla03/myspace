import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Mic, Sparkles, RefreshCw, BookA, Check } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/common/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { Input, Textarea } from '@/components/common/Input';
import { api } from '@/services/api';
import { useUIStore } from '@/store/uiStore';

const SPEAKING_TOPICS = [
  'Describe a habit that completely transformed your daily peace.',
  'Walk through a challenging technical project you built and what you learned.',
  'If you could design your ideal slow Sunday morning, what would it look like?',
  'How do you stay calm and structured during high-pressure deadlines?',
  'Explain your favorite computer science concept to a 10-year-old.',
];

export function CommunicationPage() {
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const [topic, setTopic] = useState(SPEAKING_TOPICS[0]);
  const [prepSecs, setPrepSecs] = useState(60);
  const [speakSecs, setSpeakSecs] = useState(120);
  const [activeTimer, setActiveTimer] = useState<'prep' | 'speak' | null>(null);
  const [confidence, setConfidence] = useState(4);
  const [mistakes, setMistakes] = useState('');

  const [word, setWord] = useState('');
  const [meaning, setMeaning] = useState('');
  const [example, setExample] = useState('');

  useEffect(() => {
    if (!activeTimer) return;
    const id = setInterval(() => {
      if (activeTimer === 'prep') {
        setPrepSecs((s) => (s <= 1 ? (setActiveTimer(null), 0) : s - 1));
      } else {
        setSpeakSecs((s) => (s <= 1 ? (setActiveTimer(null), 0) : s - 1));
      }
    }, 1000);
    return () => clearInterval(id);
  }, [activeTimer]);

  const { data } = useQuery({
    queryKey: ['communication'],
    queryFn: () =>
      api.get<{
        speakingLogs: Array<{
          id: string;
          topic: string;
          confidenceRating: number;
          practicedAt: string;
          mistakes?: string | null;
        }>;
        vocabularies: Array<{
          id: string;
          word: string;
          meaning: string;
          example?: string | null;
          isMastered: boolean;
        }>;
      }>('/communication'),
  });

  const savePractice = useMutation({
    mutationFn: () =>
      api.post('/communication/speaking', {
        topic,
        confidenceRating: confidence,
        mistakes: mistakes || null,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communication'] });
      setMistakes('');
      addToast({ title: 'Speaking session logged 🎙️', description: '+15 pts earned.' });
    },
  });

  const addVocab = useMutation({
    mutationFn: () => api.post('/communication/vocabulary', { word, meaning, example }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['communication'] });
      setWord('');
      setMeaning('');
      setExample('');
      addToast({ title: 'Word added to vocabulary ୨୧' });
    },
  });

  const toggleVocab = useMutation({
    mutationFn: (id: string) => api.patch(`/communication/vocabulary/${id}/toggle`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['communication'] }),
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Daily Speaking Studio */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-[#D94F89]" />
              Daily English Speaking Studio
            </CardTitle>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setTopic(SPEAKING_TOPICS[Math.floor(Math.random() * SPEAKING_TOPICS.length)])
              }
            >
              <RefreshCw className="h-3.5 w-3.5" /> Random Topic
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-[#F2D7E2] bg-[#FFF5F8] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D94F89]">
                Speaking Prompt
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-[#493641]">{topic}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#F2D7E2] p-3 text-center">
                <p className="text-xs text-[#927A87]">Prep Timer</p>
                <p className="font-display text-2xl font-bold text-[#493641]">{prepSecs}s</p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2 w-full"
                  onClick={() => {
                    setPrepSecs(60);
                    setActiveTimer(activeTimer === 'prep' ? null : 'prep');
                  }}
                >
                  {activeTimer === 'prep' ? 'Stop' : 'Start 60s Prep'}
                </Button>
              </div>
              <div className="rounded-xl border border-[#F2D7E2] p-3 text-center">
                <p className="text-xs text-[#927A87]">Speaking Timer</p>
                <p className="font-display text-2xl font-bold text-[#D94F89]">{speakSecs}s</p>
                <Button
                  size="sm"
                  className="mt-2 w-full"
                  onClick={() => {
                    setSpeakSecs(120);
                    setActiveTimer(activeTimer === 'speak' ? null : 'speak');
                  }}
                >
                  {activeTimer === 'speak' ? 'Stop' : 'Start 2m Speak'}
                </Button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">
                Confidence Rating: {confidence}/5
              </label>
              <input
                type="range"
                min={1}
                max={5}
                value={confidence}
                onChange={(e) => setConfidence(Number(e.target.value))}
                className="w-full accent-[#D94F89]"
              />
            </div>

            <Textarea
              label="Filler words / mistakes to refine"
              placeholder="e.g., said 'like' too often, work on pacing..."
              value={mistakes}
              onChange={(e) => setMistakes(e.target.value)}
            />

            <Button onClick={() => savePractice.mutate()} isLoading={savePractice.isPending}>
              <Sparkles className="h-4 w-4" /> Log Speaking Session
            </Button>
          </CardContent>
        </Card>

        {/* Vocabulary Tracker */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookA className="h-5 w-5 text-[#D94F89]" />
              Vocabulary &amp; Word of the Day
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addVocab.mutate();
              }}
              className="space-y-2.5 rounded-2xl border border-[#F2D7E2] bg-[#FFF5F8] p-3.5"
            >
              <Input
                label="New Word"
                required
                placeholder="Serendipity"
                value={word}
                onChange={(e) => setWord(e.target.value)}
              />
              <Input
                label="Meaning"
                required
                placeholder="Finding something lovely unexpectedly"
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
              />
              <Input
                label="Example Sentence"
                placeholder="Meeting my mentor was pure serendipity."
                value={example}
                onChange={(e) => setExample(e.target.value)}
              />
              <Button type="submit" size="sm" className="w-full">
                Add to Vocabulary
              </Button>
            </form>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {(data?.vocabularies || []).map((v) => (
                <div
                  key={v.id}
                  onClick={() => toggleVocab.mutate(v.id)}
                  className="rounded-xl border border-[#F2D7E2] p-3 cursor-pointer hover:bg-[#FFF5F8]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-[#493641]">{v.word}</span>
                    <Badge variant={v.isMastered ? 'success' : 'pink'}>
                      {v.isMastered ? (
                        <span className="flex items-center gap-1">
                          <Check className="h-3 w-3" /> Mastered
                        </span>
                      ) : (
                        'Learning'
                      )}
                    </Badge>
                  </div>
                  <p className="text-xs text-[#927A87] mt-0.5">{v.meaning}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
