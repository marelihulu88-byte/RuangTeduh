import { useEffect, useRef, useState, type FormEvent } from "react";
import { getPublicDevelopmentWorks, getDevelopmentDataset } from "./data/repository";
import { getPublicWorks, getPublicWork, getPublicAuthor, registerAccount, loginAccount, getAccountMe, getMyDrafts, saveMyDraft, deleteMyDraft, submitMyDraft, getOwnerModerationQueue, decideOwnerModeration, getMyNotifications, markMyNotificationRead, getMyWorkStatuses, updateMyProfile, getMyFollowedAuthors, setAuthorFollow, getPublicCommunity, addWorkComment, rateWork as saveWorkRating, deleteWorkComment, reportComment, getAdminReports, decideReport } from "./lib/api/services";
import type { AuthorProfile, Work, WorkRevision } from "./data/types";
import type { PublicAuthorProfile } from "./lib/api/contracts";
import { paginateContent } from "./lib/reader/pagination";
import type { DevelopmentAccount } from "./data/mockAuth";

type LocalDraft = {
  id: string;
  title: string;
  category: string;
  mood: string;
  content: string;
  updatedAt: string;
};

type LocalSubmission = LocalDraft & {
  authorId: string;
  authorPenName: string;
  status: "pending" | "approved" | "changes_requested";
  reviewNote: string;
  submittedAt: string;
};

const DRAFT_KEY = "ruangteduh-2-dev-writer-drafts";
const SUBMISSION_KEY = "ruangteduh-2-dev-submissions";
const FAVORITES_KEY = "ruangteduh-2-dev-favorites";
const HISTORY_KEY = "ruangteduh-2-dev-reading-history";
const BOOKMARKS_KEY = "ruangteduh-2-dev-bookmarks";
const COLLECTIONS_KEY = "ruangteduh-2-dev-collections";
const PREFERENCES_KEY = "ruangteduh-2-dev-reading-preferences";
const FOLLOWS_KEY = "ruangteduh-2-dev-follows";
const NOTIFICATIONS_KEY = "ruangteduh-2-dev-notifications";
const MOOD_ARCHIVE_KEY = "ruangteduh-2-dev-mood-archive";
const AUDIO_PREFS_KEY = "ruangteduh-2-dev-audio-preferences";
type AudioMode = "golden-piano" | "soft-piano" | "rain-window" | "forest-rain" | "midnight-calm";
type AmbientEngine = { context: AudioContext; musicGain: GainNode; natureGain: GainNode; stop: () => void };
function createAmbientEngine(mode: AudioMode, musicVolume: number, natureVolume: number, mixRain: boolean): AmbientEngine {
  const context = new window.AudioContext();
  const master = context.createGain(); master.gain.value = 0.72; master.connect(context.destination);
  const musicGain = context.createGain(); musicGain.gain.value = musicVolume; musicGain.connect(master);
  const natureGain = context.createGain(); natureGain.gain.value = natureVolume; natureGain.connect(master);
  const oscillators: OscillatorNode[] = [];
  let noiseSource: AudioBufferSourceNode | null = null;
  if (mode === "rain-window" || mode === "forest-rain" || mode === "midnight-calm" || mixRain) {
    const length = context.sampleRate * 3;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) channel[i] = (Math.random() * 2 - 1) * 0.32;
    noiseSource = context.createBufferSource(); noiseSource.buffer = buffer; noiseSource.loop = true;
    const filter = context.createBiquadFilter(); filter.type = mode === "forest-rain" ? "bandpass" : "lowpass";
    filter.frequency.value = mode === "forest-rain" ? 1250 : mode === "midnight-calm" ? 360 : 850; filter.Q.value = 0.55;
    noiseSource.connect(filter); filter.connect(natureGain); noiseSource.start();
  }
  const notes = mode === "golden-piano" ? [261.63,329.63,392,523.25] : mode === "soft-piano" ? [220,261.63,329.63,440] : mode === "midnight-calm" ? [130.81,196,261.63] : mode === "forest-rain" ? [196,246.94,293.66] : [174.61,220,261.63];
  notes.forEach((frequency,index) => {
    const oscillator=context.createOscillator(), envelope=context.createGain();
    oscillator.type=mode==="soft-piano"||mode==="golden-piano"?"triangle":"sine"; oscillator.frequency.value=frequency;
    envelope.gain.value=(mode==="soft-piano"||mode==="golden-piano"?0.018:0.012)/(index+1);
    oscillator.connect(envelope); envelope.connect(musicGain); oscillator.start(); oscillators.push(oscillator);
  });
  return { context,musicGain,natureGain,stop:()=>{ oscillators.forEach(o=>{try{o.stop();}catch{/* stopped */}}); try{noiseSource?.stop();}catch{/* stopped */} void context.close(); } };
}

type CommunityComment = { id: string; workId: string; parentId: string | null; authorId: string; isMine?: boolean; authorName: string; content: string; createdAt: string; reported?: boolean; hidden?: boolean; status?: string };
type AdminTab = "overview" | "publication" | "community" | "homepage" | "mood" | "settings";
type CommunityReport = { id: string; commentId: string; reporterId: string; reason: string; createdAt: string; comment?: { id: string; authorName: string; content: string; status: string } | null };
type MemberNotification = { id: string; type: "comment" | "reply" | "publication" | "revision" | "follow" | "security"; title: string; message: string; createdAt: string; read: boolean };

type ReadingRecord = { workId: string; lastPage: number; lastReadAt: string };
type BookmarkRecord = { workId: string; page: number; createdAt: string };
type PersonalCollection = { id: string; name: string; workIds: string[]; createdAt: string };

function readPreferences(): { atmosphere: string; fontSize: number } {
  if (!import.meta.env.DEV || typeof window === "undefined") return { atmosphere: "Golden Afternoon", fontSize: 18 };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PREFERENCES_KEY) || "{}") as { atmosphere?: string; fontSize?: number };
    const allowed = ["Golden Afternoon", "Purple Sunset", "Midnight Blue", "Rainy Midnight"];
    return {
      atmosphere: allowed.includes(parsed.atmosphere ?? "") ? parsed.atmosphere! : "Golden Afternoon",
      fontSize: typeof parsed.fontSize === "number" && parsed.fontSize >= 15 && parsed.fontSize <= 25 ? parsed.fontSize : 18,
    };
  } catch { return { atmosphere: "Golden Afternoon", fontSize: 18 }; }
}

function readLocalArray<T,>(key: string): T[] {
  if (!import.meta.env.DEV || typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value as T[] : [];
  } catch { return []; }
}


const atmospheres = [
  { name: "Golden Afternoon", note: "Hangat seperti cahaya sore", tone: "afternoon" },
  { name: "Purple Sunset", note: "Lembut menjelang senja", tone: "sunset" },
  { name: "Midnight Blue", note: "Tenang di bawah langit malam", tone: "midnight" },
  { name: "Rainy Midnight", note: "Teduh bersama suara hujan", tone: "rain" }
];

function readLocalSubmissions(): LocalSubmission[] {
  if (!import.meta.env.DEV || typeof window === "undefined") return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SUBMISSION_KEY) || "[]");
    return Array.isArray(parsed) ? parsed as LocalSubmission[] : [];
  } catch { return []; }
}

function readLocalDrafts(): LocalDraft[] {
  if (!import.meta.env.DEV || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed as LocalDraft[] : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [selectedAtmosphere, setSelectedAtmosphere] = useState(() => readPreferences().atmosphere);
  const [drafts, setDrafts] = useState<LocalDraft[]>(readLocalDrafts);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Cerita");
  const [mood, setMood] = useState("Golden Afternoon");
  const [body, setBody] = useState("");
  const [saveMessage, setSaveMessage] = useState("Draf akun tersimpan di Spreadsheet Development");
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [account, setAccount] = useState<DevelopmentAccount | null>(null);
  const [submissions, setSubmissions] = useState<LocalSubmission[]>(readLocalSubmissions);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profilePenName, setProfilePenName] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(null);
  const [profileAvatarData, setProfileAvatarData] = useState<string>("");
  const [profileCoverUrl, setProfileCoverUrl] = useState<string | null>(null);
  const [profileCoverData, setProfileCoverData] = useState<string>(""); // Uploaded separately to the Development-only Drive folder.
  const [reviewMode, setReviewMode] = useState(false);
  const [adminPortalOpen, setAdminPortalOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>("overview");
  const [cmsHeroTitle, setCmsHeroTitle] = useState("Setiap cerita");
  const [cmsHeroAccent, setCmsHeroAccent] = useState("layak punya tempat.");
  const [cmsHeroIntro, setCmsHeroIntro] = useState("Tempat untuk membaca perlahan, menulis dengan leluasa, dan menemukan cerita yang terasa dekat.");
  const [cmsAnnouncement, setCmsAnnouncement] = useState("");
  const [moodQuote, setMoodQuote] = useState("Tidak semua perjalanan harus berlari. Beberapa hal tumbuh justru ketika kita berani berjalan perlahan.");
  const [moodReflection, setMoodReflection] = useState("Hal sederhana apa yang ingin kamu syukuri hari ini?");
  const [moodQuoteDraft, setMoodQuoteDraft] = useState("Tidak semua perjalanan harus berlari. Beberapa hal tumbuh justru ketika kita berani berjalan perlahan.");
  const [moodReflectionDraft, setMoodReflectionDraft] = useState("Hal sederhana apa yang ingin kamu syukuri hari ini?");
  const [moodRecommendedWorkId, setMoodRecommendedWorkId] = useState("work-demo-001");
  const [moodArchive, setMoodArchive] = useState<{ date: string; quote: string; reflection: string }[]>(() => readLocalArray(MOOD_ARCHIVE_KEY));
  const [adminMessage, setAdminMessage] = useState("");
  const [myWorkStatuses, setMyWorkStatuses] = useState<Awaited<ReturnType<typeof getMyWorkStatuses>>["items"]>([]);
  const [ownerQueue, setOwnerQueue] = useState<Awaited<ReturnType<typeof getOwnerModerationQueue>>["items"]>([]);
  const [ownerQueueLoading, setOwnerQueueLoading] = useState(false);
  const [ownerDecisionBusy, setOwnerDecisionBusy] = useState<string | null>(null);
  const [profileMessage, setProfileMessage] = useState("");
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => readLocalArray<string>(FAVORITES_KEY));
  const [readingHistory, setReadingHistory] = useState<ReadingRecord[]>(() => readLocalArray<ReadingRecord>(HISTORY_KEY));
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>(() => readLocalArray<BookmarkRecord>(BOOKMARKS_KEY));
  const [collections, setCollections] = useState<PersonalCollection[]>(() => readLocalArray<PersonalCollection>(COLLECTIONS_KEY));
  const [newCollectionName, setNewCollectionName] = useState("");
  const [readingWorkId, setReadingWorkId] = useState<string | null>(null);
  const [readingPage, setReadingPage] = useState(0);
  const [readerTocOpen, setReaderTocOpen] = useState(false);
  const [readerFullscreen, setReaderFullscreen] = useState(false);
  const readerWindowRef = useRef<HTMLElement | null>(null);
  const [readerFontSize, setReaderFontSize] = useState(() => readPreferences().fontSize);
  const [communityComments, setCommunityComments] = useState<CommunityComment[]>([]);
  const [followedAuthorIds, setFollowedAuthorIds] = useState<string[]>([]);
  const [followBusyAuthorId, setFollowBusyAuthorId] = useState<string | null>(null);
  const [ratings, setRatings] = useState<Record<string, Record<string, number>>>({});
  const [ratingSummaries, setRatingSummaries] = useState<Record<string, { average: number; count: number }>>({});
  const [communityReports, setCommunityReports] = useState<CommunityReport[]>([]);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [communityMessage, setCommunityMessage] = useState("");
  const [notifications, setNotifications] = useState<MemberNotification[]>(() => readLocalArray<MemberNotification>(NOTIFICATIONS_KEY));
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [discoveryQuery, setDiscoveryQuery] = useState("");
  const [discoveryCategory, setDiscoveryCategory] = useState("Semua kategori");
  const [discoveryMood, setDiscoveryMood] = useState("Semua suasana");
  const [quietMode, setQuietMode] = useState(false);
  const [mixRain, setMixRain] = useState(false);
  const [audioMode, setAudioMode] = useState<AudioMode>(() => {
    if (!import.meta.env.DEV || typeof window === "undefined") return "golden-piano";
    try { const value = JSON.parse(window.localStorage.getItem(AUDIO_PREFS_KEY) || "{}") as { mode?: AudioMode }; return ["golden-piano","soft-piano","rain-window","forest-rain","midnight-calm"].includes(value.mode ?? "") ? value.mode! : "golden-piano"; } catch { return "golden-piano"; }
  });
  const [musicVolume, setMusicVolume] = useState(0.25);
  const [natureVolume, setNatureVolume] = useState(0.35);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioMessage, setAudioMessage] = useState("Suara dibuat langsung di perangkat; tidak ada lagu berhak cipta yang diputar.");
  const audioEngineRef = useRef<AmbientEngine | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [authOpen, setAuthOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [penName, setPenName] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [apiWorks, setApiWorks] = useState<Work[] | null>(null);
  const [apiAuthors, setApiAuthors] = useState<AuthorProfile[]>([]);
  const [apiRevisions, setApiRevisions] = useState<WorkRevision[]>([]);
  const [catalogueStatus, setCatalogueStatus] = useState<"loading" | "connected" | "fallback">("loading");
  const [readerLoading, setReaderLoading] = useState(false);
  const [apiLoadingCount, setApiLoadingCount] = useState(0);
  const [apiLoadingSlow, setApiLoadingSlow] = useState(false);
  const [writerEditorFocused, setWriterEditorFocused] = useState(false);
  const [publicAuthor, setPublicAuthor] = useState<PublicAuthorProfile | null>(null);
  const [publicAuthorLoading, setPublicAuthorLoading] = useState(false);
  const [publicAuthorError, setPublicAuthorError] = useState("");
  const [readerError, setReaderError] = useState("");
  const mockDataset = getDevelopmentDataset();
  const works = apiWorks ?? getPublicDevelopmentWorks();
  const authors = apiWorks !== null ? apiAuthors : mockDataset.authors;
  const revisions = apiWorks !== null ? apiRevisions : mockDataset.revisions;
  const readingWork = works.find((work) => work.id === readingWorkId) ?? null;
  const readingRevision = readingWork ? revisions.find((revision) => revision.id === readingWork.publishedRevisionId) : null;
  const readerPages = readingRevision
    ? readingRevision.chapters?.length
      ? readingRevision.chapters.flatMap((chapter) => paginateContent(chapter.content).map((content) => ({ chapterId: chapter.id, chapterTitle: chapter.title, content })))
      : paginateContent(readingRevision.content).map((content) => ({ chapterId: "chapter-main", chapterTitle: "Naskah", content }))
    : [];
  const discoveryCategories = ["Semua kategori", ...Array.from(new Set(works.map((work) => work.category)))];
  const discoveryMoods = ["Semua suasana", ...atmospheres.map((item) => item.name)];
  const visibleWorks = works.filter((work) => {
    const author = authors.find((item) => item.id === work.authorId);
    const revision = revisions.find((item) => item.id === work.publishedRevisionId);
    const query = discoveryQuery.trim().toLocaleLowerCase("id-ID");
    const haystack = [work.title, work.summary, work.category, work.mood, author?.penName ?? "", revision?.content ?? ""].join(" ").toLocaleLowerCase("id-ID");
    return (!query || haystack.includes(query)) && (discoveryCategory === "Semua kategori" || work.category === discoveryCategory) && (discoveryMood === "Semua suasana" || work.mood === discoveryMood);
  });
  const communityWorkIds = visibleWorks.map((work) => work.id).join("|");

  useEffect(() => {
    const handleApiLoading = (event: Event) => {
      const detail = (event as CustomEvent<{ active: number }>).detail;
      setApiLoadingCount(Math.max(0, detail?.active ?? 0));
    };
    window.addEventListener("rt2:api-loading", handleApiLoading);
    return () => window.removeEventListener("rt2:api-loading", handleApiLoading);
  }, []);

  useEffect(() => {
    if (apiLoadingCount === 0) { setApiLoadingSlow(false); return; }
    setApiLoadingSlow(false);
    const timer = window.setTimeout(() => setApiLoadingSlow(true), 5000);
    return () => window.clearTimeout(timer);
  }, [apiLoadingCount]);

  useEffect(() => {
    if (apiWorks === null) { setCommunityComments([]); return; }
    const ids = communityWorkIds.split("|").filter(Boolean);
    if (!ids.length) { setCommunityComments([]); return; }
    let active = true;
    Promise.all(ids.map(async (id) => ({ id, data: await getPublicCommunity(id) }))).then((results) => {
      if (!active) return;
      setCommunityComments(results.flatMap(({ data }) => data.comments.map((item) => ({ ...item, reported: false, hidden: false }))));
      setRatingSummaries(Object.fromEntries(results.map(({ id, data }) => [id, { average: data.rating.average, count: data.rating.count }])));
      if (account?.id) setRatings((current) => {
        const next = { ...current };
        results.forEach(({ id, data }) => { if (data.rating.myRating) next[id] = { ...(next[id] || {}), [account.id]: data.rating.myRating! }; });
        return next;
      });
    }).catch((error) => { if (active) setCommunityMessage(error instanceof Error ? error.message : "Percakapan gagal dimuat dari server."); });
    return () => { active = false; };
  }, [communityWorkIds, account?.id, apiWorks]);

  useEffect(() => {
    if (account?.role !== "owner" || adminTab !== "community") return;
    let active = true;
    getAdminReports().then((result) => {
      if (!active) return;
      setCommunityReports(result.items.map((item) => ({
        id: item.id, commentId: item.targetId, reporterId: "", reason: item.reason, createdAt: item.createdAt, comment: item.comment
      })));
      const reportedComments = result.items.filter((item) => item.comment).map((item) => ({
        id: item.comment!.id, workId: "", parentId: null, authorId: "", authorName: item.comment!.authorName,
        content: item.comment!.content, createdAt: item.createdAt, hidden: item.comment!.status === "hidden"
      }));
      setCommunityComments((current) => [...current.filter((item) => !reportedComments.some((reported) => reported.id === item.id)), ...reportedComments]);
    }).catch((error) => { if (active) setAdminMessage(error instanceof Error ? error.message : "Laporan komunitas gagal dimuat."); });
    return () => { active = false; };
  }, [account?.role, adminTab]);

  useEffect(() => {
    let active = true;
    getAccountMe().then((remote) => {
      if (!active) return;
      const nextAccount: DevelopmentAccount = { id: remote.id, email: remote.email, penName: remote.penName, bio: remote.bio, role: remote.role === "owner" ? "owner" : "member" };
      setAccount(nextAccount);
      setProfilePenName(nextAccount.penName);
      setProfileBio(nextAccount.bio);
      setProfileAvatarUrl(remote.avatarUrl ?? null);
      setProfileCoverUrl(remote.coverUrl ?? null);
    }).catch(() => { /* No active Development session. */ });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!account?.id) {
      setFollowedAuthorIds([]);
      setFollowBusyAuthorId(null);
      return;
    }
    let active = true;
    getMyFollowedAuthors().then((result) => {
      if (active) setFollowedAuthorIds(result.authorIds);
    }).catch(() => {
      if (active) setCommunityMessage("Daftar penulis yang diikuti gagal dimuat. Coba muat ulang halaman.");
    });
    return () => { active = false; };
  }, [account?.id]);

  useEffect(() => {
    if (!account?.id) {
      setMyWorkStatuses([]);
      return;
    }
    let active = true;
    getMyWorkStatuses().then((result) => {
      if (active) setMyWorkStatuses(result.items);
    }).catch(() => {
      if (active) setSaveMessage("Status karya belum dapat dimuat dari Spreadsheet Development.");
    });
    return () => { active = false; };
  }, [account?.id]);

  useEffect(() => {
    if (!account?.id) {
      setNotifications([]);
      return;
    }
    let active = true;
    getMyNotifications().then((result) => {
      if (!active) return;
      setNotifications(result.items.map((item) => ({
        id: item.id,
        type: item.type === "publication_approved" ? "publication" : item.type === "publication_update" ? "revision" : "publication",
        title: item.title,
        message: item.message,
        createdAt: item.createdAt,
        read: Boolean(item.readAt),
      })));
    }).catch((error) => {
      if (active) setSaveMessage(error instanceof Error ? error.message : "Notifikasi belum dapat dimuat dari server.");
    });
    return () => { active = false; };
  }, [account?.id]);

  useEffect(() => {
    if (!adminPortalOpen || adminTab !== "publication" || account?.role !== "owner") return;
    let active = true;
    setOwnerQueueLoading(true);
    getOwnerModerationQueue().then((result) => {
      if (active) setOwnerQueue(result.items);
    }).catch((error) => {
      if (active) setAdminMessage(error instanceof Error ? error.message : "Antrean karya gagal dimuat.");
    }).finally(() => {
      if (active) setOwnerQueueLoading(false);
    });
    return () => { active = false; };
  }, [adminPortalOpen, adminTab, account?.id, account?.role]);

  useEffect(() => {
    let active = true;
    getPublicWorks({ page: 1, pageSize: 50 }).then((result) => {
      if (!active) return;
      const authorMap = new Map<string, AuthorProfile>();
      const mappedWorks: Work[] = result.items.map((item) => {
        const penName = item.authorPenName || "Penulis RuangTeduh";
        const authorId = item.authorId || `remote-author-${encodeURIComponent(penName)}`;
        if (!authorMap.has(authorId)) authorMap.set(authorId, { id: authorId, userId: "", penName, bio: item.authorBio || "", avatarUrl: item.authorAvatarUrl || null });
        return { id: item.id, authorId, title: item.title, summary: item.summary, category: item.category || "Cerita", mood: item.mood || "Golden Afternoon", visibility: "public", status: "published", publishedRevisionId: `remote-revision-${item.id}`, updatedAt: item.publishedAt };
      });
      setApiAuthors(Array.from(authorMap.values()));
      setApiWorks(mappedWorks);
      setCatalogueStatus("connected");
    }).catch(() => {
      if (!active) return;
      setApiWorks(null);
      setCatalogueStatus("fallback");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!account) return;
    let active = true;
    setSaveMessage("Memuat draf dari Spreadsheet Development…");
    getMyDrafts().then((result) => {
      if (!active) return;
      setDrafts(result.items);
      setSaveMessage("Draf akun berhasil dimuat dari Spreadsheet");
    }).catch(() => {
      if (active) setSaveMessage("Draf gagal dimuat. Periksa koneksi lalu coba masuk kembali.");
    });
    return () => { active = false; };
  }, [account?.id]);

  // Save writer drafts to the authenticated Development account, not browser storage.
  useEffect(() => {
    if (!account || (!title.trim() && !body.trim())) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setSaveMessage("Menyimpan draf ke Spreadsheet Development…");
      try {
        const result = await saveMyDraft({
          ...(activeDraftId ? { id: activeDraftId } : {}),
          title: title.trim(),
          category,
          mood,
          content: body,
        }, false);
        if (!active) return;
        const saved = result.draft;
        setActiveDraftId(saved.id);
        setDrafts((current) => [saved, ...current.filter((draft) => draft.id !== saved.id)]);
        setSaveMessage("Draf berhasil disimpan ke Spreadsheet Development");
      } catch (error) {
        if (active) setSaveMessage(error instanceof Error ? error.message : "Draf belum berhasil disimpan. Coba lagi.");
      }
    }, 900);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [account?.id, activeDraftId, title, category, mood, body]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    try { window.localStorage.setItem(SUBMISSION_KEY, JSON.stringify(submissions)); } catch { /* local preview only */ }
  }, [submissions]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    try {
      window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ atmosphere: selectedAtmosphere, fontSize: readerFontSize }));
    } catch { /* development-only preferences */ }
  }, [selectedAtmosphere, readerFontSize]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    try { window.localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify({ mode: audioMode, musicVolume, natureVolume, mixRain })); } catch { /* local only */ }
  }, [audioMode, musicVolume, natureVolume, mixRain]);

  useEffect(() => () => { audioEngineRef.current?.stop(); }, []);
  const stopAmbientAudio = () => { audioEngineRef.current?.stop(); audioEngineRef.current = null; setAudioPlaying(false); };
  const toggleAmbientAudio = async () => {
    if (audioEngineRef.current) { stopAmbientAudio(); return; }
    try { const engine=createAmbientEngine(audioMode,musicVolume,natureVolume,mixRain); audioEngineRef.current=engine; await engine.context.resume(); setAudioPlaying(true); setAudioMessage("Suasana audio aktif. Tekan jeda kapan saja."); }
    catch { audioEngineRef.current?.stop(); audioEngineRef.current=null; setAudioPlaying(false); setAudioMessage("Audio tidak tersedia di browser ini. Coba browser terbaru dan tekan Putar lagi."); }
  };
  useEffect(() => {
    if (!audioEngineRef.current) return;
    audioEngineRef.current.musicGain.gain.setTargetAtTime(musicVolume,audioEngineRef.current.context.currentTime,0.15);
    audioEngineRef.current.natureGain.gain.setTargetAtTime(natureVolume,audioEngineRef.current.context.currentTime,0.15);
  }, [musicVolume,natureVolume]);
  useEffect(() => { if (audioEngineRef.current) stopAmbientAudio(); }, [audioMode]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    try {
      window.localStorage.setItem(FOLLOWS_KEY, JSON.stringify(followedAuthorIds));
      window.localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications));
      window.localStorage.setItem(MOOD_ARCHIVE_KEY, JSON.stringify(moodArchive));
    } catch { /* development-only preferences */ }
  }, [followedAuthorIds, notifications, moodArchive]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteIds));
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(readingHistory));
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
      window.localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(collections));
    } catch { /* development-only reading data */ }
  }, [favoriteIds, readingHistory, bookmarks, collections]);

  useEffect(() => {
    if (!readingWorkId) return;
    const handleReaderKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReadingWorkId(null);
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        const delta = event.key === "ArrowRight" ? 1 : -1;
        const nextPage = Math.max(0, Math.min(readingPage + delta, Math.max(0, readerPages.length - 1)));
        setReadingPage(nextPage);
        setReadingHistory((current) => [{ workId: readingWorkId, lastPage: nextPage, lastReadAt: new Date().toISOString() }, ...current.filter((item) => item.workId !== readingWorkId)]);
      }
    };
    window.addEventListener("keydown", handleReaderKeys);
    return () => window.removeEventListener("keydown", handleReaderKeys);
  }, [readingWorkId, readingPage, readerPages.length]);

  useEffect(() => {
    if (!account || (!title.trim() && !body.trim())) return;
    const timeout = window.setTimeout(() => {
      setSaveMessage("Menyimpan draf ke Spreadsheet…");
      saveMyDraft({ id: activeDraftId ?? undefined, title, category, mood, content: body }, false)
        .then(({ draft }) => {
          setActiveDraftId(draft.id);
          setDrafts((current) => {
            const exists = current.some((item) => item.id === draft.id);
            return exists
              ? current.map((item) => item.id === draft.id ? draft : item)
              : [draft, ...current];
          });
          setSaveMessage("Tersimpan di Spreadsheet Development");
        })
        .catch(() => setSaveMessage("Draf belum tersimpan. Periksa koneksi lalu coba lagi."));
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [account?.id, title, category, mood, body, activeDraftId]);

  const toggleReaderFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await readerWindowRef.current?.requestFullscreen();
        setReaderFullscreen(Boolean(document.fullscreenElement));
      } else {
        await document.exitFullscreen();
        setReaderFullscreen(false);
      }
    } catch {
      setAudioMessage("Mode layar penuh tidak didukung oleh browser ini.");
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => setReaderFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const loadRemoteWorkDetail = async (workId: string) => {
    if (apiWorks === null || apiRevisions.some((item) => item.workId === workId && (item.content || item.chapters?.length))) return;
    setReaderLoading(true);
    setReaderError("");
    try {
      const detail = await getPublicWork(workId);
      const revision: WorkRevision = {
        id: `remote-revision-${detail.id}`,
        workId: detail.id,
        revisionNumber: 1,
        content: detail.content || "",
        chapters: detail.chapters.map((chapter) => ({ id: chapter.id, title: chapter.title, content: chapter.content })),
        reviewStatus: "approved",
        createdAt: detail.publishedAt || new Date().toISOString(),
      };
      setApiRevisions((current) => [...current.filter((item) => item.workId !== workId), revision]);
    } catch {
      setReaderError("Naskah belum dapat dimuat dari server. Silakan tutup lalu coba lagi.");
    } finally {
      setReaderLoading(false);
    }
  };

  const openReader = (workId: string, resume = false) => {
    const record = readingHistory.find((item) => item.workId === workId);
    const startPage = resume && record ? record.lastPage : 0;
    setReadingWorkId(workId);
    setReadingPage(startPage);
    void loadRemoteWorkDetail(workId);
    const now = new Date().toISOString();
    setReadingHistory((current) => [{ workId, lastPage: startPage, lastReadAt: now }, ...current.filter((item) => item.workId !== workId)]);
  };

  const openPublicAuthor = async (authorId: string) => {
    if (!authorId || authorId.startsWith("remote-author-")) return;
    setPublicAuthor(null);
    setPublicAuthorError("");
    setPublicAuthorLoading(true);
    try {
      const profile = await getPublicAuthor(authorId);
      setPublicAuthor(profile);
    } catch (error) {
      setPublicAuthorError(error instanceof Error ? error.message : "Profil penulis belum dapat dimuat.");
    } finally {
      setPublicAuthorLoading(false);
    }
  };

  const updateReadingPage = (nextPage: number) => {
    if (!readingWorkId) return;
    const safePage = Math.max(0, Math.min(nextPage, Math.max(0, readerPages.length - 1)));
    setReadingPage(safePage);
    setReadingHistory((current) => [{ workId: readingWorkId, lastPage: safePage, lastReadAt: new Date().toISOString() }, ...current.filter((item) => item.workId !== readingWorkId)]);
  };

  const openReaderAtPage = (workId: string, page: number) => {
    const now = new Date().toISOString();
    setReadingWorkId(workId);
    setReadingPage(page);
    void loadRemoteWorkDetail(workId);
    setReadingHistory((current) => [{ workId, lastPage: page, lastReadAt: now }, ...current.filter((item) => item.workId !== workId)]);
  };

  const pushNotification = (type: MemberNotification["type"], title: string, message: string) => {
    setNotifications((current) => [{ id: `notice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, type, title, message, createdAt: new Date().toISOString(), read: false }, ...current].slice(0, 60));
  };

  const refreshNotifications = async () => {
    if (!account) return;
    try {
      const result = await getMyNotifications();
      setNotifications(result.items.map((item) => ({
        id: item.id,
        type: item.type === "publication_approved" ? "publication" : item.type === "publication_update" ? "revision" : "publication",
        title: item.title,
        message: item.message,
        createdAt: item.createdAt,
        read: Boolean(item.readAt),
      })));
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Notifikasi belum dapat dimuat dari Spreadsheet Development.");
    }
  };

  const markNotificationRead = async (id: string) => {
    try {
      await markMyNotificationRead(id);
      setNotifications((current) => current.map((item) => item.id === id ? { ...item, read: true } : item));
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Status notifikasi belum berhasil diperbarui.");
    }
  };
  const markAllNotificationsRead = async () => {
    try {
      await markMyNotificationRead("*");
      setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Notifikasi belum berhasil ditandai dibaca.");
    }
  };

  const requireCommunityAccount = () => {
    if (account) return true;
    setAuthOpen(true);
    setAuthMode("register");
    setAuthMessage("Masuk atau daftar untuk ikut berinteraksi di komunitas.");
    setCommunityMessage("Kamu perlu masuk untuk menggunakan fitur komunitas.");
    return false;
  };

  const addCommunityComment = async (workId: string, parentId: string | null = null) => {
    if (!requireCommunityAccount()) return;
    const value = (parentId ? replyInputs[parentId] : commentInputs[workId])?.trim() ?? "";
    if (value.length < 2 || value.length > 600) { setCommunityMessage("Komentar harus berisi 2–600 karakter."); return; }
    try {
      await addWorkComment(workId, value, parentId || undefined);
      const latest = await getPublicCommunity(workId);
      setCommunityComments((current) => [...current.filter((item) => item.workId !== workId), ...latest.comments.map((item) => ({ ...item, reported: false, hidden: false }))]);
      if (parentId) setReplyInputs((current) => ({ ...current, [parentId]: "" }));
      else setCommentInputs((current) => ({ ...current, [workId]: "" }));
      setReplyTo(null);
      setCommunityMessage("Komentar berhasil disimpan ke Spreadsheet Development.");
    } catch (error) { setCommunityMessage(error instanceof Error ? error.message : "Komentar gagal disimpan."); }
  };

  const rateWork = async (workId: string, score: number) => {
    if (!requireCommunityAccount()) return;
    try {
      await saveWorkRating(workId, score);
      const latest = await getPublicCommunity(workId);
      setRatingSummaries((current) => ({ ...current, [workId]: { average: latest.rating.average, count: latest.rating.count } }));
      setRatings((current) => ({ ...current, [workId]: { ...(current[workId] ?? {}), [account!.id]: score } }));
      setCommunityMessage("Rating berhasil disimpan ke Spreadsheet Development.");
    } catch (error) { setCommunityMessage(error instanceof Error ? error.message : "Rating gagal disimpan."); }
  };

  const toggleFollow = async (authorId: string) => {
    if (!requireCommunityAccount() || followBusyAuthorId) return;
    const alreadyFollowing = followedAuthorIds.includes(authorId);
    setFollowBusyAuthorId(authorId);
    try {
      const result = await setAuthorFollow(authorId, !alreadyFollowing);
      setFollowedAuthorIds((current) => result.following
        ? (current.includes(authorId) ? current : [...current, authorId])
        : current.filter((id) => id !== authorId));
      setCommunityMessage(result.following ? "Penulis berhasil diikuti dan tersimpan di akunmu." : "Kamu berhenti mengikuti penulis ini.");
    } catch (error) {
      setCommunityMessage(error instanceof Error ? error.message : "Status mengikuti penulis gagal disimpan.");
    } finally {
      setFollowBusyAuthorId(null);
    }
  };

  const deleteOwnCommunityComment = async (commentId: string) => {
    if (!account) return;
    try {
      await deleteWorkComment(commentId);
      setCommunityComments((current) => current.filter((item) => item.id !== commentId));
      setCommunityMessage("Komentar berhasil dihapus dari Spreadsheet Development.");
    } catch (error) { setCommunityMessage(error instanceof Error ? error.message : "Komentar gagal dihapus."); }
  };

  const reportCommunityComment = async (commentId: string) => {
    if (!requireCommunityAccount()) return;
    try {
      await reportComment(commentId, "Perlu ditinjau moderator");
      setCommunityMessage("Laporan berhasil dikirim ke antrean moderasi Owner.");
    } catch (error) { setCommunityMessage(error instanceof Error ? error.message : "Laporan gagal dikirim."); }
  };

  const moderateCommunityReport = async (reportId: string, decision: "hide" | "restore" | "dismiss" | "delete") => {
    try {
      await decideReport(reportId, decision, "");
      const latest = await getAdminReports();
      setCommunityReports(latest.items.map((item) => ({ id: item.id, commentId: item.targetId, reporterId: "", reason: item.reason, createdAt: item.createdAt, comment: item.comment })));
      const publicIds = communityWorkIds.split("|").filter(Boolean);
      const refreshed = await Promise.all(publicIds.map(async (workId) => ({ workId, data: await getPublicCommunity(workId) })));
      setCommunityComments(refreshed.flatMap(({ data }) => data.comments.map((item) => ({ ...item, reported: false, hidden: false }))));
      setRatingSummaries(Object.fromEntries(refreshed.map(({ workId, data }) => [workId, { average: data.rating.average, count: data.rating.count }])));
      setAdminMessage("Keputusan moderasi tersimpan di Spreadsheet Development.");
    } catch (error) { setAdminMessage(error instanceof Error ? error.message : "Keputusan moderasi gagal disimpan."); }
  };

  const toggleFavorite = (workId: string) => {
    setFavoriteIds((current) => current.includes(workId) ? current.filter((id) => id !== workId) : [workId, ...current]);
  };

  const createPersonalCollection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!requireCommunityAccount()) return;
    const name = newCollectionName.trim();
    if (name.length < 2 || name.length > 32) return;
    if (collections.some((item) => item.name.toLocaleLowerCase("id-ID") === name.toLocaleLowerCase("id-ID"))) return;
    setCollections((current) => [{ id: `collection-${Date.now()}`, name, workIds: [], createdAt: new Date().toISOString() }, ...current]);
    setNewCollectionName("");
  };

  const toggleCollectionWork = (collectionId: string, workId: string) => {
    if (!requireCommunityAccount()) return;
    setCollections((current) => current.map((item) => item.id !== collectionId ? item : {
      ...item,
      workIds: item.workIds.includes(workId) ? item.workIds.filter((id) => id !== workId) : [...item.workIds, workId],
    }));
  };

  const toggleBookmark = () => {
    if (!readingWorkId) return;
    const exists = bookmarks.some((item) => item.workId === readingWorkId && item.page === readingPage);
    setBookmarks((current) => exists
      ? current.filter((item) => !(item.workId === readingWorkId && item.page === readingPage))
      : [...current, { workId: readingWorkId, page: readingPage, createdAt: new Date().toISOString() }]);
  };

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthMessage("Menghubungi layanan akun Development…");
    try {
      if (authMode === "register") {
        const result = await registerAccount({ email: authEmail, password: authPassword, penName });
        setAuthPassword("");
        setAuthMessage(result.message + " Periksa kotak masuk dan folder spam.");
        return;
      }
      const result = await loginAccount({ email: authEmail, password: authPassword });
      const nextAccount: DevelopmentAccount = { id: result.account.id, email: result.account.email, penName: result.account.penName, bio: result.account.bio, role: result.account.role === "owner" ? "owner" : "member" };
      setAccount(nextAccount);
      setProfilePenName(nextAccount.penName);
      setProfileBio(nextAccount.bio);
      setProfileAvatarUrl(result.account.avatarUrl ?? null);
      setProfileCoverUrl(result.account.coverUrl ?? null);
      setProfileAvatarData("");
      setAuthPassword("");
      setAuthMessage("");
      setAuthOpen(false);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Tidak dapat memproses akun.");
    }
  };

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!account) return;
    const cleanName = profilePenName.trim();
    const cleanBio = profileBio.trim();
    if (cleanName.length < 2 || cleanName.length > 40) {
      setProfileMessage("Nama pena harus 2–40 karakter.");
      return;
    }
    if (cleanBio.length > 240) {
      setProfileMessage("Bio maksimal 240 karakter.");
      return;
    }
    setProfileMessage("Menyimpan profil ke Spreadsheet Development…");
    try {
      const saved = await updateMyProfile({ penName: cleanName, bio: cleanBio, ...(profileAvatarData ? { avatarData: profileAvatarData } : {}), ...(profileCoverData ? { coverData: profileCoverData } : {}) });
      setAccount({ ...account, penName: saved.penName, bio: saved.bio });
      setProfilePenName(saved.penName);
      setProfileBio(saved.bio);
      setProfileAvatarUrl(saved.avatarUrl ?? null);
      setProfileCoverUrl(saved.coverUrl ?? null);
      setProfileAvatarData("");
      setProfileCoverData("");
      setProfileMessage("Profil, foto, dan sampul berhasil disimpan ke Google Drive Development.");
      setProfileOpen(false);
    } catch (error) {
      setProfileMessage(error instanceof Error ? error.message : "Profil belum berhasil disimpan. Coba lagi.");
    }
  };

  const submitCurrentWork = async () => {
    if (!account) {
      setAuthOpen(true);
      setAuthMode("register");
      setAuthMessage("Daftar atau masuk terlebih dahulu untuk mengirim karya.");
      return;
    }
    if (title.trim().length < 3 || body.trim().length < 30) {
      setSaveMessage("Isi judul minimal 3 karakter dan tulisan minimal 30 karakter.");
      return;
    }
    try {
      setSaveMessage("Menyimpan dan mengajukan tulisan ke moderasi Development…");
      const saved = await saveMyDraft({
        ...(activeDraftId ? { id: activeDraftId } : {}),
        title: title.trim(),
        category,
        mood,
        content: body.trim(),
      });
      await submitMyDraft(saved.draft.id);
      setActiveDraftId(null);
      setDrafts((current) => current.filter((draft) => draft.id !== saved.draft.id));
      setSaveMessage("Tulisan berhasil diajukan dan tersimpan di antrean pemeriksaan Admin.");
      pushNotification("publication", "Tulisan masuk antrean pemeriksaan", `“${title.trim()}” menunggu pemeriksaan Admin.`);
    } catch (error) {
      setSaveMessage(error instanceof Error ? error.message : "Tulisan belum berhasil diajukan. Coba lagi.");
    }
  };

  const decideOwnerQueueItem = async (id: string, decision: "approve" | "request_changes" | "reject") => {
    setOwnerDecisionBusy(id);
    setAdminMessage("");
    try {
      await decideOwnerModeration({ id, decision });
      setOwnerQueue((current) => current.filter((item) => item.id !== id));
      setAdminMessage(decision === "approve"
        ? "Karya disetujui dan diterbitkan. Perubahan tersimpan di Spreadsheet Development."
        : decision === "request_changes"
          ? "Permintaan revisi tersimpan di Spreadsheet Development."
          : "Penolakan tersimpan di Spreadsheet Development.");
      if (decision === "approve") {
        const refreshed = await getPublicWorks({ page: 1, pageSize: 50 });
        const authorMap = new Map<string, AuthorProfile>();
        const mappedWorks: Work[] = refreshed.items.map((item) => {
          const penName = item.authorPenName || "Penulis RuangTeduh";
          const authorId = item.authorId || `remote-author-${encodeURIComponent(penName)}`;
          if (!authorMap.has(authorId)) authorMap.set(authorId, { id: authorId, userId: "", penName, bio: item.authorBio || "", avatarUrl: item.authorAvatarUrl || null });
          return { id: item.id, authorId, title: item.title, summary: item.summary, category: item.category || "Cerita", mood: item.mood || "Golden Afternoon", visibility: "public", status: "published", publishedRevisionId: `remote-revision-${item.id}`, updatedAt: item.publishedAt };
        });
        setApiAuthors(Array.from(authorMap.values()));
        setApiWorks(mappedWorks);
      }
    } catch (error) {
      setAdminMessage(error instanceof Error ? error.message : "Keputusan belum tersimpan. Coba lagi.");
    } finally {
      setOwnerDecisionBusy(null);
    }
  };

  const decideSubmission = (id: string, decision: "approved" | "changes_requested") => {
    const selected = submissions.find((item) => item.id === id);
    if (selected && selected.authorId === account?.id) pushNotification(decision === "approved" ? "publication" : "revision", decision === "approved" ? "Karyamu disetujui" : "Karyamu perlu revisi", decision === "approved" ? `“${selected.title}” disetujui dalam simulasi.` : `“${selected.title}” memerlukan perbaikan dalam simulasi.`);
    setSubmissions((current) => current.map((item) =>
      item.id === id ? {
        ...item,
        status: decision,
        reviewNote: decision === "approved" ? "Disetujui dalam simulasi Development." : "Mohon perjelas alur dan rapikan penyuntingan sebelum dikirim ulang.",
      } : item
    ));
  };

  const signOut = () => {
    setAccount(null);
    setAuthOpen(false);
    setAuthMessage("Kamu telah keluar dari sesi uji coba.");
  };

  const startNewDraft = () => {
    setActiveDraftId(null);
    setTitle("");
    setCategory("Cerita");
    setMood(selectedAtmosphere);
    setBody("");
    setSaveMessage("Draf baru — mulai menulis");
  };

  const openDraft = (draft: LocalDraft) => {
    setActiveDraftId(draft.id);
    setTitle(draft.title);
    setCategory(draft.category);
    setMood(draft.mood);
    setBody(draft.content);
    setSaveMessage("Draf dibuka dari Spreadsheet Development");
  };

  const deleteDraft = async (id: string) => {
    if (!account) {
      setSaveMessage("Masuk terlebih dahulu untuk menghapus draf akun.");
      return;
    }
    try {
      await deleteMyDraft(id);
      setDrafts((current) => current.filter((draft) => draft.id !== id));
      if (activeDraftId === id) startNewDraft();
      setSaveMessage("Draf dihapus dari Spreadsheet Development");
    } catch {
      setSaveMessage("Draf belum berhasil dihapus. Coba lagi.");
    }
  };

  return (
    <main className="app-shell" data-atmosphere={selectedAtmosphere.toLowerCase().replaceAll(" ", "-")} data-quiet={quietMode}>
      {apiLoadingCount > 0 && !writerEditorFocused && <div className="rt2-loading-screen" role="status" aria-live="polite"><div className="rt2-loading-card"><div className="rt2-loading-mark">rt</div><div className="rt2-loading-orbit"><span /><span /><span /></div><p className="eyebrow">RUANGTEDUH · DEVELOPMENT</p><h2>{apiLoadingSlow ? "Kami sedang menghubungkan ruangmu." : "Menyiapkan ruang teduh."}</h2><p>{apiLoadingSlow ? "Server membutuhkan sedikit waktu. Mohon tunggu, jangan tekan tombol berulang kali." : "Menghubungkan dengan aman ke ruang baca dan tulismu."}</p><div className="rt2-loading-track"><span /></div><small>{apiLoadingSlow ? "Koneksi masih diproses…" : "Memeriksa koneksi…"}</small></div></div>}
      <header className="topbar">
        <a className="brand" href="/" aria-label="RuangTeduh beranda">
          <span className="brand-mark">rt</span>
          <span>ruangteduh</span>
        </a>
        <div className="header-actions">
          <span className="dev-label">2.0 · DEVELOPMENT</span>
          <a className="account-chip" href="#cerita-pilihan">Jelajahi karya</a>
          {account ? (
            <>
              <button type="button" className="account-chip notification-trigger" aria-expanded={notificationOpen} onClick={() => { const next = !notificationOpen; setNotificationOpen(next); if (next) void refreshNotifications(); }}>Notifikasi {notifications.filter((item) => !item.read).length > 0 && <span className="notification-count">{notifications.filter((item) => !item.read).length}</span>}</button>
              <button type="button" className="account-chip" onClick={() => setProfileOpen((open) => !open)}>Profil</button>
              <button type="button" className="account-chip" onClick={signOut} title="Keluar dari akun uji coba">
                {account.penName} · Keluar
              </button>
            </>
          ) : (
            <button type="button" className="account-chip" onClick={() => { setAuthOpen((open) => !open); setAuthMessage(""); }}>
              Masuk / Daftar
            </button>
          )}
        </div>
      </header>

      {notificationOpen && account && (
        <section className="notification-panel" aria-label="Pusat notifikasi anggota">
          <div className="notification-heading"><div><p className="eyebrow">PUSAT NOTIFIKASI</p><h2>Kabar untukmu.</h2><p>{notifications.filter((item) => !item.read).length} belum dibaca</p></div><div className="notification-actions"><button type="button" onClick={markAllNotificationsRead}>Tandai semua dibaca</button><button type="button" aria-label="Tutup notifikasi" onClick={() => setNotificationOpen(false)}>×</button></div></div>
          {notifications.length === 0 ? <p className="empty-drafts">Belum ada kabar. Aktivitas akunmu akan muncul di sini.</p> : <div className="notification-list">{notifications.map((item) => <article className={`notification-item ${item.read ? "is-read" : "is-unread"}`} key={item.id}><span className={`notification-icon notification-${item.type}`}>{item.type === "reply" || item.type === "comment" ? "✎" : item.type === "revision" ? "↻" : item.type === "security" ? "⌑" : item.type === "follow" ? "♡" : "✧"}</span><div><strong>{item.title}</strong><p>{item.message}</p><time>{new Date(item.createdAt).toLocaleString("id-ID")}</time></div>{!item.read && <button type="button" className="notification-read" onClick={() => markNotificationRead(item.id)}>Tandai dibaca</button>}</article>)}</div>}
          <p className="studio-disclaimer">Notifikasi dimuat dari Spreadsheet Development dan status baca disimpan pada akunmu.</p>
        </section>
      )}

      {(publicAuthorLoading || publicAuthorError || publicAuthor) && (
        <section className="public-author-overlay" role="dialog" aria-modal="true" aria-label="Profil penulis">
          <div className="public-author-panel">
            <button type="button" className="auth-close public-author-close" aria-label="Tutup profil" onClick={() => { setPublicAuthor(null); setPublicAuthorError(""); }}>×</button>
            {publicAuthorLoading && <p className="auth-caption">Memuat profil penulis…</p>}
            {publicAuthorError && <p className="auth-caption" role="alert">{publicAuthorError}</p>}
            {publicAuthor && <>
              <div className="public-author-cover" style={publicAuthor.coverUrl ? { backgroundImage: `linear-gradient(90deg,rgba(17,31,43,.82),rgba(17,31,43,.2)),url("${publicAuthor.coverUrl}")` } : undefined}>
                <div className="public-author-cover-glow" />
                <span className="public-author-cover-kicker">RUANGTEDUH · AUTHOR EDITION</span>
                <span className="public-author-cover-mark">RT.</span>
                <div className="public-author-cover-caption"><span>SEBUAH RUANG UNTUK BERCERITA</span><strong>Setiap penulis punya dunia.</strong></div>
              </div>
              <div className="public-author-identity">
                <div className="public-author-heading">
                  {publicAuthor.avatarUrl ? <img src={publicAuthor.avatarUrl} alt={`Foto ${publicAuthor.penName}`} /> : <span>{publicAuthor.penName.slice(0,1).toUpperCase()}</span>}
                  <div><p className="eyebrow">PENULIS RUANGTEDUH</p><h2>{publicAuthor.penName}</h2><p>{publicAuthor.bio || "Menulis dan berbagi cerita di RuangTeduh."}</p></div>
                </div>
              </div>
              <div className="public-author-actions">
                <button
                  type="button"
                  className={followedAuthorIds.includes(publicAuthor.id) ? "public-author-follow is-following" : "public-author-follow"}
                  aria-pressed={followedAuthorIds.includes(publicAuthor.id)}
                  disabled={followBusyAuthorId === publicAuthor.id}
                  onClick={() => void toggleFollow(publicAuthor.id)}
                >
                  <span aria-hidden="true">{followedAuthorIds.includes(publicAuthor.id) ? "✓" : "+"}</span>
                  {followBusyAuthorId === publicAuthor.id ? "Menyimpan…" : followedAuthorIds.includes(publicAuthor.id) ? "Mengikuti penulis" : "Ikuti penulis"}
                </button>
                <span>{account ? "Daftar penulis tersimpan di akun dan Spreadsheet Development." : "Masuk untuk mengikuti penulis dan menyimpan daftar di akunmu."}</span>
              </div>
              <div className="public-author-stat-grid">
                <article><span>KARYA TERBIT</span><strong>{publicAuthor.publishedWorksCount}</strong><small>Tulisan yang tersedia untuk dibaca</small></article>
                <article><span>JENIS TULISAN</span><strong>{new Set(publicAuthor.works.map((work) => work.category).filter(Boolean)).size}</strong><small>Kategori karya yang dijelajahi</small></article>
                <article><span>KOLEKSI</span><strong>{publicAuthor.works.length}</strong><small>Karya dalam profil ini</small></article>
              </div>
              <div className="public-author-library-heading"><div><p className="eyebrow">THE AUTHOR'S LIBRARY</p><h3 className="public-author-works-title">Karya pilihan.</h3><p>Jelajahi tulisan yang telah dibagikan penulis ini.</p></div><span>{publicAuthor.works.length} TULISAN</span></div>
              {publicAuthor.works.length ? <div className="public-author-works">{publicAuthor.works.map((work, index) => <article key={work.id}><div className="public-author-work-topline"><span>{work.category || "Tulisan"}</span><span>NO. {String(index + 1).padStart(2, "0")}</span></div><h4>{work.title}</h4><span className="public-author-work-summary">{work.summary || "Sebuah tulisan dari ruang kreatif penulis."}</span><div className="public-author-work-footer"><span>{work.publishedAt ? new Date(work.publishedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "RuangTeduh"}</span><button type="button" className="reader-link" onClick={() => { setPublicAuthor(null); openReader(work.id); }}>Baca karya <span aria-hidden="true">↗</span></button></div></article>)}</div> : <p className="auth-caption">Belum ada karya publik yang diterbitkan.</p>}
            </>}
          </div>
        </section>
      )}

      {profileOpen && account && (
        <section className="auth-panel profile-panel" aria-label="Pengaturan profil penulis">
          <div className="auth-heading">
            <div><p className="eyebrow">PROFIL PENULIS</p><h2>Identitas ceritamu.</h2><p className="auth-caption">Nama pena tampil untuk pembaca; email tetap privat.</p></div>
            <button type="button" className="auth-close" aria-label="Tutup" onClick={() => setProfileOpen(false)}>×</button>
          </div>
          <form className="auth-form" onSubmit={saveProfile}>
            <label className="field-label" htmlFor="profile-cover">Sampul profil penulis</label>
            <div className="profile-cover-editor" style={profileCoverData || profileCoverUrl ? { backgroundImage: `linear-gradient(90deg,rgba(17,31,43,.72),rgba(17,31,43,.08)),url("${profileCoverData || profileCoverUrl}")` } : undefined}>
              <span>RUANGTEDUH · AUTHOR EDITION</span><strong>Setiap penulis punya dunia.</strong>
            </div>
            <div className="profile-avatar-actions">
              <input id="profile-cover" className="studio-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
                const file = event.target.files?.[0]; if (!file) return;
                if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setProfileMessage("Pilih sampul JPG, PNG, atau WebP."); event.target.value = ""; return; }
                if (file.size > 2 * 1024 * 1024) { setProfileMessage("Ukuran sampul maksimal 2 MB."); event.target.value = ""; return; }
                try {
                  const dataUrl = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Sampul tidak dapat dibaca.")); reader.onerror = () => reject(new Error("Sampul tidak dapat dibaca.")); reader.readAsDataURL(file); });
                  const image = await new Promise<HTMLImageElement>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error("Format gambar tidak dapat diproses.")); img.src = dataUrl; });
                  const canvas = document.createElement("canvas"); const scale = Math.min(1, 1600 / image.width, 700 / image.height); canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
                  const context = canvas.getContext("2d"); if (!context) throw new Error("Peramban tidak mendukung pemrosesan gambar.");
                  context.drawImage(image, 0, 0, canvas.width, canvas.height); const compressed = canvas.toDataURL("image/jpeg", 0.76);
                  if (compressed.length > 1100000) throw new Error("Sampul masih terlalu besar. Pilih gambar lain.");
                  setProfileCoverData(compressed); setProfileMessage("Sampul siap disimpan. Tekan Simpan profil.");
                } catch (error) { setProfileMessage(error instanceof Error ? error.message : "Sampul gagal diproses."); }
                event.target.value = "";
              }} />
              <p className="auth-caption">Gambar JPG, PNG, atau WebP · maksimal 2 MB. Diperkecil otomatis.</p>
              {profileCoverData && <button type="button" className="discovery-reset" onClick={() => setProfileCoverData("")}>Batalkan sampul baru</button>}
            </div>
            <label className="field-label" htmlFor="profile-avatar">Foto profil</label>
            <div className="profile-avatar-editor">
              {profileAvatarData || profileAvatarUrl ? <img className="profile-avatar-preview" src={profileAvatarData || profileAvatarUrl || ""} alt="Pratinjau foto profil" /> : <span className="profile-avatar-fallback">{profilePenName.slice(0, 1).toUpperCase()}</span>}
              <div className="profile-avatar-actions">
                <input id="profile-avatar" className="studio-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
                  const file = event.target.files?.[0];
                  if (!file) return;
                  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { setProfileMessage("Pilih foto JPG, PNG, atau WebP."); event.target.value = ""; return; }
                  if (file.size > 2 * 1024 * 1024) { setProfileMessage("Ukuran foto maksimal 2 MB."); event.target.value = ""; return; }
                  try {
                    const dataUrl = await new Promise<string>((resolve, reject) => {
                      const reader = new FileReader();
                      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Foto tidak dapat dibaca."));
                      reader.onerror = () => reject(new Error("Foto tidak dapat dibaca."));
                      reader.readAsDataURL(file);
                    });
                    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
                      const img = new Image();
                      img.onload = () => resolve(img);
                      img.onerror = () => reject(new Error("Format foto tidak dapat diproses."));
                      img.src = dataUrl;
                    });
                    const canvas = document.createElement("canvas");
                    const scale = Math.min(1, 640 / Math.max(image.width, image.height));
                    canvas.width = Math.max(1, Math.round(image.width * scale));
                    canvas.height = Math.max(1, Math.round(image.height * scale));
                    const context = canvas.getContext("2d");
                    if (!context) throw new Error("Peramban tidak mendukung pemrosesan foto.");
                    context.drawImage(image, 0, 0, canvas.width, canvas.height);
                    const compressed = canvas.toDataURL("image/jpeg", 0.78);
                    if (compressed.length > 1100000) throw new Error("Foto masih terlalu besar. Pilih foto lain.");
                    setProfileAvatarData(compressed);
                    setProfileMessage("Foto siap disimpan. Tekan Simpan profil.");
                  } catch (error) {
                    setProfileMessage(error instanceof Error ? error.message : "Foto gagal diproses.");
                  }
                  event.target.value = "";
                }} />
                <p className="auth-caption">JPG, PNG, atau WebP · maksimal 2 MB. Foto akan diperkecil otomatis.</p>
                {profileAvatarData && <button type="button" className="discovery-reset" onClick={() => setProfileAvatarData("")}>Batalkan foto baru</button>}
              </div>
            </div>
            <label className="field-label" htmlFor="profile-penname">Nama pena</label>
            <input id="profile-penname" className="studio-input" value={profilePenName} onChange={(event) => setProfilePenName(event.target.value)} minLength={2} maxLength={40} required />
            <label className="field-label" htmlFor="profile-bio">Bio singkat</label>
            <textarea id="profile-bio" className="studio-input profile-bio" value={profileBio} onChange={(event) => setProfileBio(event.target.value)} maxLength={240} placeholder="Ceritakan sedikit tentang dirimu sebagai penulis…" />
            <div className="editor-footer"><span>{profileBio.length}/240 karakter</span><span>Email privat: {account.email}</span></div>
            {profileMessage && <p className="auth-caption" role="status">{profileMessage}</p>}
            <button type="submit" className="primary-button auth-submit">Simpan profil</button>
          </form>
        </section>
      )}

      {authOpen && !account && (
        <section className="auth-panel" aria-label="Akun anggota uji coba">
          <div className="auth-heading">
            <div>
              <p className="eyebrow">AKUN RUANGTEDUH</p>
              <h2>{authMode === "register" ? "Buat ruang untuk ceritamu." : "Selamat datang kembali."}</h2>
              <p className="auth-caption">Akun Development terhubung ke server. Verifikasi email diperlukan sebelum masuk.</p>
            </div>
            <button type="button" className="auth-close" aria-label="Tutup" onClick={() => setAuthOpen(false)}>×</button>
          </div>
          <div className="auth-tabs">
            <button type="button" className={authMode === "register" ? "active" : ""} onClick={() => { setAuthMode("register"); setAuthMessage(""); }}>Daftar</button>
            <button type="button" className={authMode === "login" ? "active" : ""} onClick={() => { setAuthMode("login"); setAuthMessage(""); }}>Masuk</button>
          </div>
          <form className="auth-form" onSubmit={submitAuth}>
            {authMode === "register" && (
              <>
                <label className="field-label" htmlFor="auth-penname">Nama pena</label>
                <input id="auth-penname" className="studio-input" value={penName} onChange={(event) => setPenName(event.target.value)} required minLength={2} maxLength={40} placeholder="Nama yang tampil untuk pembaca" />
              </>
            )}
            <label className="field-label" htmlFor="auth-email">Email</label>
            <input id="auth-email" type="email" autoComplete="email" className="studio-input" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required placeholder="nama@email.com" />
            <label className="field-label" htmlFor="auth-password">Kata sandi</label>
            <input id="auth-password" type="password" autoComplete={authMode === "register" ? "new-password" : "current-password"} className="studio-input" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} required minLength={10} maxLength={128} placeholder="Minimal 10 karakter" />
            {authMessage && <p className="auth-error" role="alert">{authMessage}</p>}
            <button type="submit" className="primary-button auth-submit">{authMode === "register" ? "Buat akun" : "Masuk"}</button>
          </form>
          <p className="auth-footnote">Jangan gunakan kata sandi asli. Gunakan email yang dapat kamu akses untuk menerima tautan verifikasi. Gunakan kata sandi khusus Development, bukan kata sandi akun penting.</p>
        </section>
      )}

      <section className="hero">
        <p className="eyebrow">SEBUAH RUANG UNTUK CERITA</p>
        <h1>{cmsHeroTitle}<br /><em>{cmsHeroAccent}</em></h1>
        <p className="intro">{cmsHeroIntro}</p>
        <div className="hero-actions">
          <a className="primary-button" href="#studio">Mulai menulis</a>
          <span className="safe-note">Pratinjau pengembangan · memakai data fiktif</span>
        </div>
      </section>
      {cmsAnnouncement.trim() && <section className="homepage-announcement" aria-label="Pengumuman"><p className="eyebrow">PENGUMUMAN RUANGTEDUH</p><p>{cmsAnnouncement}</p></section>}

      <section className="atmosphere-section" aria-labelledby="atmosphere-title">
        <div>
          <p className="eyebrow">PILIH SUASANA</p>
          <h2 id="atmosphere-title">Cerita punya waktunya sendiri.</h2>
          <p className="section-note">Pilih suasana untuk mengubah nuansa ruang baca.</p>
        </div>
        <div className="atmosphere-grid">
          {atmospheres.map((item) => (
            <button
              type="button"
              className={`atmosphere-card ${item.tone} ${selectedAtmosphere === item.name ? "selected" : ""}`}
              key={item.name}
              aria-pressed={selectedAtmosphere === item.name}
              onClick={() => setSelectedAtmosphere(item.name)}
            >
              <span className="card-dot" aria-hidden="true" />
              <h3>{item.name}</h3>
              <p>{item.note}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="audio-sanctuary" aria-labelledby="audio-title">
        <div className="audio-intro"><p className="eyebrow">RUANG HENING · AUDIO EXPERIENCE</p><h2 id="audio-title">Temukan tenangmu sendiri.</h2><p>Suasana suara sintetis orisinal yang dibuat langsung di browser. Putar hanya saat kamu menekan tombol.</p></div>
        <div className="audio-console">
          <div className="audio-mode-grid">
            {([{id:"golden-piano",title:"Golden Hour Piano",detail:"Nada piano orisinal"},{id:"soft-piano",title:"Soft Piano",detail:"Nada lembut orisinal"},{id:"rain-window",title:"Rain on Window",detail:"Rintik hujan sintetis"},{id:"forest-rain",title:"Forest Rain",detail:"Suasana alam sintetis"},{id:"midnight-calm",title:"Midnight Calm",detail:"Dengung malam tenang"}] as {id:AudioMode;title:string;detail:string}[]).map(item=><button type="button" key={item.id} className={`audio-mode-card ${audioMode===item.id?"active":""}`} aria-pressed={audioMode===item.id} onClick={()=>setAudioMode(item.id)}><strong>{item.title}</strong><span>{item.detail}</span></button>)}
          </div>
          <div className="audio-mix-controls">
            <label className="audio-volume"><span>Volume nada</span><input type="range" min="0" max="0.7" step="0.01" value={musicVolume} onChange={event=>setMusicVolume(Number(event.target.value))}/><output>{Math.round(musicVolume/0.7*100)}%</output></label>
            <label className="audio-volume"><span>Volume alam</span><input type="range" min="0" max="0.7" step="0.01" value={natureVolume} onChange={event=>setNatureVolume(Number(event.target.value))}/><output>{Math.round(natureVolume/0.7*100)}%</output></label>
          </div>
          <label className="audio-mix-toggle"><input type="checkbox" checked={mixRain} onChange={event=>setMixRain(event.target.checked)}/><span>Campur suara hujan lembut</span></label>
          <div className="audio-actions"><button type="button" className="primary-button audio-play" onClick={()=>void toggleAmbientAudio()}>{audioPlaying?"Ⅱ Jeda suasana":"▶ Putar suasana"}</button><button type="button" className={`quiet-mode-button ${quietMode?"active":""}`} onClick={()=>readingWork ? setQuietMode(value=>!value) : setAudioMessage("Buka salah satu karya terlebih dahulu untuk masuk ke Ruang Hening.")}>{quietMode?"Keluar Ruang Hening":"Masuk Ruang Hening"}</button>{audioPlaying&&<button type="button" className="audio-stop" onClick={stopAmbientAudio}>Matikan audio</button>}</div>
          <p className="audio-status" role="status">{audioMessage}</p><p className="audio-legal-note">Ini bukan rekaman “Golden Hour” milik JVKE. Untuk memakai lagu atau aransemen tersebut diperlukan lisensi/izin. Audio di sini adalah bunyi sintetis orisinal.</p>
        </div>
      </section>

      <section className="mood-section" aria-labelledby="mood-title">
        <div className="mood-copy">
          <p className="eyebrow">MOOD OF THE DAY</p>
          <h2 id="mood-title">Hari ini, beri dirimu ruang untuk bernapas.</h2>
          <blockquote>“{moodQuote}”</blockquote>
          <p className="mood-reflection">Pertanyaan kecil: {moodReflection}</p>
        </div>
        <div className="mood-side">
          <span className="mood-day">{new Date().toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}</span>
          <strong>{selectedAtmosphere}</strong>
          <span>Suasana pilihanmu hari ini</span>
          {works.find((work) => work.id === moodRecommendedWorkId) && <button type="button" className="mood-recommendation" onClick={() => openReader(moodRecommendedWorkId)}>Baca rekomendasi hari ini →</button>}
        </div>
      </section>

      <section className="stories-section" id="cerita-pilihan" aria-labelledby="stories-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">JENDELA CERITA</p>
            <h2 id="stories-title">Temukan yang ingin kamu baca.</h2>
          </div>
          <span className="preview-count">{works.length} karya publik</span>
        </div>
        <div className="discovery-controls" aria-label="Pencarian dan filter karya">
          <label className="discovery-search"><span>Cari cerita atau penulis</span><input className="studio-input" type="search" value={discoveryQuery} onChange={(event) => setDiscoveryQuery(event.target.value)} placeholder="Judul, isi cerita, nama pena, kata kunci…" /></label>
          <label className="discovery-filter"><span>Kategori</span><select className="studio-input" value={discoveryCategory} onChange={(event) => setDiscoveryCategory(event.target.value)}>{discoveryCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="discovery-filter"><span>Suasana</span><select className="studio-input" value={discoveryMood} onChange={(event) => setDiscoveryMood(event.target.value)}>{discoveryMoods.map((item) => <option key={item}>{item}</option>)}</select></label>
          <button type="button" className="discovery-reset" onClick={() => { setDiscoveryQuery(""); setDiscoveryCategory("Semua kategori"); setDiscoveryMood("Semua suasana"); }}>Reset</button>
        </div>
        <p className="discovery-result-count" role="status">{catalogueStatus === "loading" ? "Menghubungkan ke katalog Development…" : catalogueStatus === "connected" ? "Terhubung ke katalog publik Development." : "Server belum terjangkau — menampilkan data contoh."} Menampilkan {visibleWorks.length} dari {works.length} karya publik.</p>
        <div className="story-grid">
          {visibleWorks.map((work) => {
            const author = authors.find((item) => item.id === work.authorId);
            return (
              <article className="story-card" key={work.id}>
                <p className="story-category">{work.category} · {work.mood}</p>
                <h3>{work.title}</h3>
                <p className="story-summary">{work.summary}</p>
                <p className="story-author">Oleh {author?.id && !author.id.startsWith("remote-author-") ? <button type="button" className="author-profile-link" onClick={() => void openPublicAuthor(author.id)}>{author?.penName ?? "Penulis RuangTeduh"}</button> : (author?.penName ?? "Penulis RuangTeduh")}</p>
                <div className="story-actions">
                  <button type="button" className="reader-link" onClick={() => openReader(work.id)}>Baca karya</button>
                  <button type="button" className={`favorite-button ${favoriteIds.includes(work.id) ? "is-favorite" : ""}`} aria-pressed={favoriteIds.includes(work.id)} onClick={() => toggleFavorite(work.id)}>{favoriteIds.includes(work.id) ? "♥ Tersimpan" : "♡ Favorit"}</button>
                </div>
                <div className="story-community">
                  <div className="community-author-row">
                    <span>Penulis: {author?.id && !author.id.startsWith("remote-author-") ? <button type="button" className="author-profile-link" onClick={() => void openPublicAuthor(author.id)}>{author?.penName ?? "Penulis RuangTeduh"}</button> : (author?.penName ?? "Penulis RuangTeduh")}</span>
                    {author && <button type="button" className="follow-button" aria-pressed={followedAuthorIds.includes(author.id)} onClick={() => toggleFollow(author.id)}>{followedAuthorIds.includes(author.id) ? "✓ Mengikuti" : "+ Ikuti penulis"}</button>}
                  </div>
                  <div className="rating-row">
                    <span>Penilaian pembaca</span>
                    <div className="rating-stars" aria-label="Beri penilaian 1 sampai 5 bintang">
                      {[1,2,3,4,5].map((score) => <button type="button" key={score} aria-label={`${score} bintang`} aria-pressed={Boolean(account && ratings[work.id]?.[account.id] === score)} onClick={() => rateWork(work.id, score)}>{(account && (ratings[work.id]?.[account.id] ?? 0) >= score) ? "★" : "☆"}</button>)}
                    </div>
                    <span>{ratingSummaries[work.id]?.count ? `${ratingSummaries[work.id].average.toFixed(1)} · ${ratingSummaries[work.id].count} penilaian` : "Belum ada penilaian"}</span>
                  </div>
                  <div className="comment-list">
                    {(communityComments.filter((comment) => comment.workId === work.id && !comment.parentId && !comment.hidden)).map((comment) => (
                      <div className="community-comment" key={comment.id}>
                        <div className="comment-meta"><strong>{comment.authorName}</strong><span>{new Date(comment.createdAt).toLocaleDateString("id-ID")}</span></div>
                        <p>{comment.content}</p>
                        <div className="comment-tools">
                          <button type="button" onClick={() => { if (requireCommunityAccount()) setReplyTo(replyTo === comment.id ? null : comment.id); }}>Balas</button>
                          {account && comment.isMine && <button type="button" onClick={() => deleteOwnCommunityComment(comment.id)}>Hapus</button>}{account && !comment.isMine && <button type="button" onClick={() => reportCommunityComment(comment.id)}>Laporkan</button>}
                        </div>
                        {communityComments.filter((reply) => reply.parentId === comment.id && !reply.hidden).map((reply) => <div className="community-reply" key={reply.id}><div className="comment-meta"><strong>{reply.authorName}</strong><span>Balasan</span></div><p>{reply.content}</p></div>)}
                        {replyTo === comment.id && <div className="reply-form"><textarea className="studio-input" rows={2} maxLength={600} value={replyInputs[comment.id] ?? ""} onChange={(event) => setReplyInputs((current) => ({ ...current, [comment.id]: event.target.value }))} placeholder="Tulis balasan…" /><button type="button" className="reader-link" onClick={() => addCommunityComment(work.id, comment.id)}>Kirim balasan</button></div>}
                      </div>
                    ))}
                    {communityComments.filter((comment) => comment.workId === work.id && !comment.parentId).length === 0 && <p className="no-comments">Belum ada komentar. Mulai percakapan yang hangat.</p>}
                  </div>
                  <div className="comment-compose">
                    <textarea className="studio-input" rows={2} maxLength={600} value={commentInputs[work.id] ?? ""} onChange={(event) => setCommentInputs((current) => ({ ...current, [work.id]: event.target.value }))} placeholder={account ? "Tulis komentar yang baik…" : "Masuk untuk ikut berkomentar"} />
                    <button type="button" className="reader-link" onClick={() => addCommunityComment(work.id)}>Kirim komentar</button>
                  </div>
                </div>
              </article>
            );
          })}
          {visibleWorks.length === 0 && <p className="empty-drafts">Belum ada karya yang cocok. Coba kata kunci atau filter lain.</p>}
        </div>
      </section>

      <section className="community-section" aria-labelledby="community-title">
        <div className="section-heading">
          <div><p className="eyebrow">KOMUNITAS RUANGTEDUH</p><h2 id="community-title">Tumbuh bersama penulis lain.</h2><p className="section-note">Ikuti penulis, beri apresiasi, dan bangun percakapan yang saling menghargai.</p></div>
          <span className="preview-count">{followedAuthorIds.length} penulis diikuti</span>
        </div>
        {communityMessage && <p className="community-feedback" role="status">{communityMessage}</p>}
      </section>

      <section className="library-section" aria-labelledby="library-title">
        <div className="section-heading">
          <div><p className="eyebrow">RUANG BACA PRIBADI</p><h2 id="library-title">Perpustakaanmu.</h2><p className="section-note">Favorit, riwayat membaca, dan penanda halaman tersimpan di browser ini.</p></div>
        </div>
        <div className="library-grid">
          <div className="library-panel">
            <h3><span>Favorit</span><span>{favoriteIds.length}</span></h3>
            {favoriteIds.length === 0 && <p className="empty-drafts">Belum ada karya favorit. Simpan karya dari jendela cerita.</p>}
            {favoriteIds.map((id) => {
              const work = works.find((item) => item.id === id);
              return work ? <button type="button" className="library-item" key={id} onClick={() => openReader(id)}><strong>{work.title}</strong><span>Buka bacaan →</span></button> : null;
            })}
          </div>
          <div className="library-panel">
            <h3><span>Terakhir dibaca</span><span>{readingHistory.length}</span></h3>
            {readingHistory.length === 0 && <p className="empty-drafts">Riwayat bacaanmu akan muncul di sini.</p>}
            {readingHistory.slice(0, 5).map((record) => {
              const work = works.find((item) => item.id === record.workId);
              return work ? <button type="button" className="library-item" key={record.workId} onClick={() => openReader(record.workId, true)}><strong>{work.title}</strong><span>Lanjut halaman {record.lastPage + 1} →</span></button> : null;
            })}
          </div>
          <div className="library-panel">
            <h3><span>Penanda halaman</span><span>{bookmarks.length}</span></h3>
            {bookmarks.length === 0 && <p className="empty-drafts">Tandai halaman saat membaca untuk kembali nanti.</p>}
            {bookmarks.map((mark) => {
              const work = works.find((item) => item.id === mark.workId);
              return work ? <button type="button" className="library-item" key={`${mark.workId}-${mark.page}`} onClick={() => openReaderAtPage(mark.workId, mark.page)}><strong>{work.title}</strong><span>Halaman {mark.page + 1} →</span></button> : null;
            })}
          </div>
          <div className="library-panel collection-panel">
            <h3><span>Koleksi pribadi</span><span>{collections.length}</span></h3>
            <form className="collection-create" onSubmit={createPersonalCollection}><input className="studio-input" value={newCollectionName} onChange={event => setNewCollectionName(event.target.value)} maxLength={32} minLength={2} placeholder="Nama koleksi baru…" aria-label="Nama koleksi baru" required/><button type="submit" className="reader-link">Buat</button></form>
            {collections.length===0&&<p className="empty-drafts">Buat koleksi untuk mengelompokkan bacaan favoritmu.</p>}
            {collections.map(collection=><div className="collection-entry" key={collection.id}><strong>{collection.name}</strong><span>{collection.workIds.length} karya</span><div className="collection-work-list">{works.map(work=><button type="button" key={work.id} className={collection.workIds.includes(work.id)?"in-collection":""} onClick={()=>toggleCollectionWork(collection.id,work.id)}>{collection.workIds.includes(work.id)?"✓ ":"＋ "}{work.title}</button>)}</div></div>)}
          </div>
        </div>
      </section>

      {readingWork && (
        <div className="reader-overlay" role="dialog" aria-modal="true" aria-labelledby="reader-title">
          <section className="reader-window" ref={readerWindowRef}>
            <header className="reader-toolbar">
              <div><p className="eyebrow">RUANG BACA</p><h2 id="reader-title">{readingWork.title}</h2></div>
              <button type="button" className="reader-control" onClick={() => setReaderTocOpen(value => !value)}>Daftar isi</button>
              <button type="button" className="reader-control" onClick={() => void toggleReaderFullscreen()}>{readerFullscreen ? "Keluar layar penuh" : "Layar penuh"}</button>
              <button type="button" className="reader-close" aria-label="Tutup pembaca" onClick={() => { setReadingWorkId(null); setQuietMode(false); }}>×</button>
            </header>
            {readerTocOpen && <nav className="reader-toc" aria-label="Daftar isi"><strong>Daftar isi</strong>{(readingRevision?.chapters ?? [{ id: "chapter-main", title: "Naskah", content: readingRevision?.content ?? "" }]).map((chapter) => <button type="button" key={chapter.id} onClick={() => { const pageIndex = readerPages.findIndex((page) => page.chapterId === chapter.id); updateReadingPage(Math.max(0, pageIndex)); setReaderTocOpen(false); }}>{chapter.title}<span>→</span></button>)}</nav>}
            <div className="reader-cover">
              <span className="reader-cover-mark">rt</span>
              <p className="reader-cover-kicker">RUANGTEDUH · EDISI DIGITAL</p>
              <h3>{readingWork.title}</h3>
              <p>Oleh {authors.find((item) => item.id === readingWork.authorId)?.penName ?? "Penulis RuangTeduh"}</p>
              <span className="reader-cover-bottom">{readingWork.category} · {readingWork.mood}</span>
            </div>
            <div className="reader-book">
              <div className="reader-book-meta">{readingWork.category} · {readingWork.mood}</div>
              <div className="reader-page" style={{ fontSize: `${readerFontSize}px` }}>
                {readerLoading ? "Memuat naskah dari database Development…" : readerError ? readerError : readerPages.length ? <><h3 className="reader-chapter-title">{readerPages[readingPage]?.chapterTitle}</h3><p>{readerPages[readingPage]?.content}</p></> : "Naskah belum tersedia untuk pratinjau."}
              </div>
              <div className="reader-page-number">{readingPage + 1} / {Math.max(1, readerPages.length)}</div>
            </div>
            <div className="reader-controls">
              <button type="button" className="reader-control" disabled={readingPage === 0} onClick={() => updateReadingPage(readingPage - 1)}>← Sebelumnya</button>
              <div className="font-controls"><button type="button" aria-label="Perkecil huruf" disabled={readerFontSize <= 15} onClick={() => setReaderFontSize((size) => Math.max(15, size - 1))}>A−</button><span>{readerFontSize}px</span><button type="button" aria-label="Perbesar huruf" disabled={readerFontSize >= 25} onClick={() => setReaderFontSize((size) => Math.min(25, size + 1))}>A+</button></div>
              <button type="button" className="reader-control" disabled={readingPage >= readerPages.length - 1} onClick={() => updateReadingPage(readingPage + 1)}>Berikutnya →</button>
            </div>
            <div className="reader-bottom">
              <button type="button" className="reader-control" onClick={()=>setQuietMode(value=>!value)}>{quietMode?"Keluar Ruang Hening":"Ruang Hening"}</button>
              <button type="button" className="reader-control" onClick={toggleBookmark}>{bookmarks.some((item) => item.workId === readingWork.id && item.page === readingPage) ? "Hapus penanda" : "Tandai halaman"}</button>
              <span>Posisi bacaan disimpan otomatis di perangkat ini.</span>
            </div>
            <p className="reader-disclaimer">Pratinjau reader Development. Penomoran halaman dihitung otomatis dari naskah contoh.</p>
          </section>
        </div>
      )}

      {account && (
        <section className="member-dashboard" aria-label="Dashboard anggota">
          <div className="member-dashboard-heading"><div><p className="eyebrow">DASHBOARD ANGGOTA</p><h2>Ruangmu, {account.penName}.</h2><p>Ringkasan aktivitas menulismu.</p></div><button type="button" className="account-chip" onClick={() => { setNotificationOpen(true); void refreshNotifications(); }}>Buka notifikasi</button></div>
          <div className="member-stat-grid">
            <article><span>Draf tersimpan</span><strong>{drafts.length}</strong></article>
            <article><span>Karya dikirim</span><strong>{submissions.filter((item) => item.authorId === account.id).length}</strong></article>
            <article><span>Karya favorit</span><strong>{favoriteIds.length}</strong></article>
            <article><span>Penulis diikuti</span><strong>{followedAuthorIds.length}</strong></article>
          </div>
          <div className="member-latest"><strong>Aktivitas terbaru</strong>{notifications.slice(0,3).length ? notifications.slice(0,3).map((item) => <p key={item.id}>{item.title} <span>· {new Date(item.createdAt).toLocaleDateString("id-ID")}</span></p>) : <p>Belum ada aktivitas. Mulai menulis atau jelajahi komunitas.</p>}</div>
        </section>
      )}

      {account && (
        <section className="member-welcome">
          <div>
            <p className="eyebrow">RUANG ANGGOTA</p>
            <h2>Horas, {account.penName}.</h2>
            <p>Peran: Anggota · Profil penulis Development</p>
          </div>
          <span className="profile-initial">{account.penName.slice(0, 1).toUpperCase()}</span>
        </section>
      )}

      {account && (
        <section className="member-welcome profile-summary">
          <div className="profile-summary-identity">{profileAvatarUrl ? <img className="profile-summary-avatar" src={profileAvatarUrl} alt="Foto profil" /> : <span className="profile-avatar-fallback">{account.penName.slice(0, 1).toUpperCase()}</span>}<div><p className="eyebrow">PROFIL PENULIS</p><h2>{account.penName}</h2><p>{account.bio || "Bio belum ditambahkan."}</p><span className="profile-private">Email privat · {account.email}</span></div></div>
          <button type="button" className="account-chip" onClick={() => setProfileOpen(true)}>Edit profil</button>
        </section>
      )}

      <section className="studio-section" id="studio" aria-labelledby="studio-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">RUANG PRIBADI PENULIS</p>
            <h2 id="studio-title">Writer Studio.</h2>
            <p className="section-note">Tuliskan ide tanpa takut kehilangan draf.</p>
            {!account && <p className="studio-disclaimer">Mode tamu: draf tidak disimpan ke akun. Masuk atau daftar untuk menyimpan tulisan ke Spreadsheet.</p>}
          </div>
          <button type="button" className="primary-button" onClick={startNewDraft}>+ Draf baru</button>
        </div>
        <div className="studio-layout">
          <aside className="draft-sidebar" aria-label="Daftar draf akun">
            <div className="draft-sidebar-heading">
              <strong>Draf saya</strong><span>{drafts.length}</span>
            </div>
            {drafts.length === 0 && <p className="empty-drafts">Belum ada draf. Mulai tulis ceritamu.</p>}
            {drafts.map((draft) => (
              <div className={`draft-row ${activeDraftId === draft.id ? "active" : ""}`} key={draft.id}>
                <button type="button" className="draft-open" onClick={() => openDraft(draft)}>
                  <strong>{draft.title.trim() || "Tanpa judul"}</strong>
                  <span>{new Date(draft.updatedAt).toLocaleString("id-ID")}</span>
                </button>
                <button type="button" className="draft-delete" aria-label={`Hapus ${draft.title || "draf"}`} onClick={() => deleteDraft(draft.id)}>×</button>
              </div>
            ))}
          </aside>
          <div className="editor-panel">
            <div className="editor-topline">
              <span className="editor-status"><i /> {saveMessage}</span>
              <span className="local-only">SPREADSHEET DEVELOPMENT</span>
            </div>
            <label className="field-label" htmlFor="draft-title">Judul karya</label>
            <input id="draft-title" className="studio-input title-input" value={title} onFocus={() => setWriterEditorFocused(true)} onBlur={() => setWriterEditorFocused(false)} onChange={(event) => setTitle(event.target.value)} placeholder="Beri judul pada ceritamu…" maxLength={120} />
            <div className="field-row">
              <div>
                <label className="field-label" htmlFor="draft-category">Kategori</label>
                <select id="draft-category" className="studio-input" value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option>Cerita</option><option>Puisi</option><option>Refleksi</option><option>Esai</option><option>Pengalaman</option>
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="draft-mood">Suasana</label>
                <select id="draft-mood" className="studio-input" value={mood} onChange={(event) => setMood(event.target.value)}>
                  {atmospheres.map((item) => <option key={item.name}>{item.name}</option>)}
                </select>
              </div>
            </div>
            <label className="field-label" htmlFor="draft-content">Isi tulisan</label>
            <textarea id="draft-content" className="studio-input editor-textarea" value={body} onFocus={() => setWriterEditorFocused(true)} onBlur={() => setWriterEditorFocused(false)} onChange={(event) => setBody(event.target.value)} placeholder="Mulailah dari satu kalimat kecil…" />
            <div className="editor-footer">
              <span>{body.trim() ? body.trim().split(/\s+/).length : 0} kata</span>
              <span>Draf belum dikirim untuk moderasi</span>
            </div>
            <div className="editor-actions">
              <button type="button" className="primary-button" onClick={submitCurrentWork}>Kirim untuk ditinjau</button>
              <span>Setelah dikirim, karya menunggu persetujuan sebelum dipublikasikan.</span>
            </div>
          </div>
        </div>
        <p className="studio-disclaimer">Draf akun disimpan otomatis ke Spreadsheet Development setelah kamu berhenti mengetik sejenak. Kamu dapat membukanya kembali setelah login. Pengiriman untuk moderasi akan diaktifkan pada tahap berikutnya.</p>
      </section>

      {account && (
        <section className="moderation-section" aria-labelledby="my-work-status-title">
          <div className="section-heading">
            <div><p className="eyebrow">RUANG KARYA SAYA</p><h2 id="my-work-status-title">Status karya.</h2><p className="section-note">Status dibaca langsung dari Spreadsheet Development.</p></div>
            <button type="button" className="account-chip" onClick={() => getMyWorkStatuses().then((result) => setMyWorkStatuses(result.items)).catch(() => setSaveMessage("Status karya gagal diperbarui."))}>Perbarui status</button>
          </div>
          <div className="submission-list">
            {myWorkStatuses.length === 0 ? <p className="empty-drafts">Belum ada karya pada akun ini.</p> : myWorkStatuses.map((item) => {
              const labels: Record<string, string> = { draft: "Draf", pending_review: "Menunggu tinjauan", published: "Diterbitkan", revision_requested: "Perlu revisi", rejected: "Ditolak" };
              return <article className="submission-card" key={item.id}><div className="submission-main"><strong>{item.title}</strong><p>Status: {labels[item.status] || item.status}</p>{item.reviewNote && <p>Catatan Owner: {item.reviewNote}</p>}<small>Diperbarui: {item.updatedAt ? new Date(item.updatedAt).toLocaleString("id-ID") : "—"}</small></div></article>;
            })}
          </div>
        </section>
      )}

      <section className="moderation-section" aria-labelledby="moderation-title">
        <div className="section-heading">
          <div><p className="eyebrow">ALUR PENERBITAN</p><h2 id="moderation-title">Status karya & moderasi.</h2><p className="section-note">Karya baru tidak langsung tampil untuk umum.</p></div>
          <button type="button" className="account-chip" onClick={() => setReviewMode((value) => !value)}>{reviewMode ? "Tutup simulasi Admin" : "Buka simulasi Admin"}</button>
        </div>
        <div className="submission-list">
          {submissions.length === 0 && <p className="empty-drafts">Belum ada karya yang dikirim dari sesi uji coba ini.</p>}
          {submissions.map((item) => (
            <article className="submission-card" key={item.id}>
              <div className="submission-main">
                <span className={`status-pill status-${item.status}`}>{item.status === "pending" ? "Menunggu tinjauan" : item.status === "approved" ? "Disetujui (simulasi)" : "Perlu revisi"}</span>
                <h3>{item.title}</h3>
                <p>{item.category} · {item.mood} · Oleh {item.authorPenName}</p>
                {item.reviewNote && <p className="review-note">{item.reviewNote}</p>}
              </div>
              {reviewMode && item.status === "pending" && (
                <div className="review-actions">
                  <button type="button" className="review-approve" onClick={() => decideSubmission(item.id, "approved")}>Setujui</button>
                  <button type="button" className="review-request" onClick={() => decideSubmission(item.id, "changes_requested")}>Minta revisi</button>
                </div>
              )}
            </article>
          ))}
        </div>
        {reviewMode && <p className="studio-disclaimer">Simulasi keputusan Admin untuk pengujian antarmuka saja. Ini bukan autentikasi Admin dan tidak menerbitkan karya ke publik.</p>}
      </section>


      {adminPortalOpen && account?.role === "owner" && (
        <section className="luxury-admin" aria-label="Pratinjau Portal Owner RuangTeduh">
          <div className="luxury-admin-top">
            <div><p className="eyebrow">RUANGTEDUH · OWNER CONSOLE</p><h2>Portal Pengelola.</h2><p>Pratinjau antarmuka Luxury Edition untuk satu akun Owner.</p></div>
            <button type="button" className="account-chip" onClick={() => setAdminPortalOpen(false)}>Tutup portal</button>
          </div>
          <div className="admin-preview-warning">AKSES OWNER TERVERIFIKASI — Antrean Karya terhubung ke Spreadsheet Development. Menu pengelolaan lain masih berupa pratinjau.</div>
          <div className="luxury-admin-layout">
            <nav className="admin-sidebar" aria-label="Menu portal Owner">
              <button type="button" className={adminTab === "overview" ? "active" : ""} onClick={() => setAdminTab("overview")}>Ringkasan</button>
              <button type="button" className={adminTab === "publication" ? "active" : ""} onClick={() => setAdminTab("publication")}>Antrean karya</button>
              <button type="button" className={adminTab === "community" ? "active" : ""} onClick={() => setAdminTab("community")}>Moderasi komunitas</button>
              <button type="button" className={adminTab === "homepage" ? "active" : ""} onClick={() => setAdminTab("homepage")}>Konten beranda</button>
              <button type="button" className={adminTab === "mood" ? "active" : ""} onClick={() => setAdminTab("mood")}>Mood of the Day</button>
              <button type="button" className={adminTab === "settings" ? "active" : ""} onClick={() => setAdminTab("settings")}>Pengaturan</button>
            </nav>
            <div className="admin-workspace">
              {adminTab === "overview" && <div><p className="eyebrow">OVERVIEW</p><h3>Selamat datang, Penjaga Ruang.</h3><div className="admin-stat-grid"><article><span>Antrean tinjauan</span><strong>{submissions.filter(item => item.status === "pending").length}</strong></article><article><span>Laporan komunitas</span><strong>{communityReports.length}</strong></article><article><span>Komentar tersimpan</span><strong>{communityComments.length}</strong></article><article><span>Draf lokal</span><strong>{drafts.length}</strong></article></div><p className="admin-workspace-note">Angka berasal dari data simulasi pada browser ini, bukan statistik anggota sebenarnya.</p></div>}
              {adminTab === "publication" && <div><p className="eyebrow">PUBLICATION DESK</p><h3>Antrean penerbitan.</h3><p className="admin-workspace-note">Data dibaca langsung dari tab POSTS. Persetujuan akan menerbitkan karya ke katalog publik.</p>{ownerQueueLoading ? <p className="empty-drafts">Memuat antrean dari Spreadsheet…</p> : ownerQueue.length === 0 ? <p className="empty-drafts">Tidak ada karya menunggu tinjauan.</p> : ownerQueue.map(item => <article className="admin-queue-card" key={item.id}><div><strong>{item.title}</strong><p>{item.authorName} · {item.category} · {item.mood}</p><p>{item.content.slice(0, 260)}{item.content.length > 260 ? "…" : ""}</p><small>Diajukan: {item.submittedAt ? new Date(item.submittedAt).toLocaleString("id-ID") : "—"}</small></div><div className="review-actions"><button type="button" className="review-approve" disabled={ownerDecisionBusy === item.id} onClick={() => void decideOwnerQueueItem(item.id, "approve")}>Setujui & terbitkan</button><button type="button" className="review-request" disabled={ownerDecisionBusy === item.id} onClick={() => void decideOwnerQueueItem(item.id, "request_changes")}>Minta revisi</button><button type="button" className="review-request" disabled={ownerDecisionBusy === item.id} onClick={() => void decideOwnerQueueItem(item.id, "reject")}>Tolak</button></div></article>)}</div>}
              {adminTab === "community" && <div><p className="eyebrow">COMMUNITY SAFETY</p><h3>Moderasi percakapan.</h3><p className="admin-workspace-note">Laporan dibaca dari Spreadsheet Development. Setiap keputusan dicatat oleh server.</p>{communityReports.length === 0 && <p className="empty-drafts">Belum ada laporan komentar terbuka.</p>}{communityReports.map(report => { const comment = report.comment ?? communityComments.find(item => item.id === report.commentId); return <article className="admin-queue-card" key={report.id}><div><strong>{comment?.authorName ?? "Komentar dilaporkan"}</strong><p>{comment?.content ?? "Konten komentar tidak tersedia."}</p><small>Alasan: {report.reason} · {report.createdAt ? new Date(report.createdAt).toLocaleString("id-ID") : "—"}</small></div><div className="review-actions">{comment?.status === "hidden" ? <button type="button" className="review-request" onClick={() => void moderateCommunityReport(report.id, "restore")}>Pulihkan</button> : <button type="button" className="review-request" onClick={() => void moderateCommunityReport(report.id, "hide")}>Sembunyikan</button>}<button type="button" className="review-request" onClick={() => void moderateCommunityReport(report.id, "delete")}>Hapus komentar</button><button type="button" className="review-approve" onClick={() => void moderateCommunityReport(report.id, "dismiss")}>Tutup laporan</button></div></article>; })}</div>}
              {adminTab === "homepage" && <form className="admin-cms-form" onSubmit={event => { event.preventDefault(); setAdminMessage("Konten beranda diperbarui untuk pratinjau browser ini."); }}><p className="eyebrow">HOMEPAGE STUDIO</p><h3>Atur pesan utama beranda.</h3><label>Judul utama<input className="studio-input" value={cmsHeroTitle} onChange={event => setCmsHeroTitle(event.target.value)} maxLength={48} /></label><label>Kalimat aksen<input className="studio-input" value={cmsHeroAccent} onChange={event => setCmsHeroAccent(event.target.value)} maxLength={60} /></label><label>Deskripsi<textarea className="studio-input" value={cmsHeroIntro} onChange={event => setCmsHeroIntro(event.target.value)} maxLength={240} rows={3} /></label><label>Pengumuman<textarea className="studio-input" value={cmsAnnouncement} onChange={event => setCmsAnnouncement(event.target.value)} maxLength={500} rows={3} placeholder="Tulis pengumuman untuk pratinjau…" /></label><button type="submit" className="primary-button">Simpan pratinjau</button>{cmsAnnouncement && <p className="admin-announcement-preview"><strong>Pratinjau pengumuman:</strong> {cmsAnnouncement}</p>}</form>}
              {adminTab === "mood" && <form className="admin-cms-form" onSubmit={event => { event.preventDefault(); setMoodQuote(moodQuoteDraft.trim()); setMoodReflection(moodReflectionDraft.trim()); setMoodArchive(current => [{ date: new Date().toISOString(), quote: moodQuoteDraft.trim(), reflection: moodReflectionDraft.trim() }, ...current].slice(0, 90)); setAdminMessage("Mood of the Day disimpan ke arsip simulasi lokal."); }}><p className="eyebrow">DAILY EDITORIAL</p><h3>Kelola Mood of the Day.</h3><label>Kutipan harian<textarea className="studio-input" value={moodQuoteDraft} onChange={event => setMoodQuoteDraft(event.target.value)} maxLength={360} rows={3} required /></label><label>Pertanyaan refleksi<input className="studio-input" value={moodReflectionDraft} onChange={event => setMoodReflectionDraft(event.target.value)} maxLength={180} required /></label><label>Bacaan rekomendasi<select className="studio-input" value={moodRecommendedWorkId} onChange={event => setMoodRecommendedWorkId(event.target.value)}>{works.map(work => <option key={work.id} value={work.id}>{work.title}</option>)}</select></label><button type="submit" className="primary-button">Terbitkan pratinjau hari ini</button><div className="mood-archive-preview"><strong>Arsip lokal · {moodArchive.length} entri</strong>{moodArchive.slice(0,5).map((entry,index)=><article key={entry.date+index}><time>{new Date(entry.date).toLocaleDateString("id-ID")}</time><p>“{entry.quote}”</p></article>)}</div></form>}
              {adminTab === "settings" && <div><p className="eyebrow">SYSTEM SETTINGS</p><h3>Pengaturan sistem.</h3><div className="admin-setting-row"><div><strong>Mode pemeliharaan</strong><p>Belum terhubung ke layanan produksi.</p></div><span className="status-pill status-pending">Belum terhubung</span></div><div className="admin-setting-row"><div><strong>Pengalaman audio</strong><p>Profil pilihan: {audioMode.replaceAll("-", " ")}.</p></div><span className="status-pill status-approved">Pratinjau lokal</span></div><div className="admin-setting-row"><div><strong>Database & backup</strong><p>Integrasi dan pemulihan disiapkan setelah backend Development siap.</p></div><span className="status-pill status-pending">Belum terhubung</span></div></div>}
              {adminMessage && <p className="admin-feedback" role="status">{adminMessage}</p>}
            </div>
          </div>
        </section>
      )}
      {account?.role === "owner" && <div className="admin-preview-launch"><button type="button" className="account-chip" onClick={() => { setAdminPortalOpen(value => !value); setAdminTab("overview"); }}>{adminPortalOpen ? "Tutup Portal Owner" : "Portal Owner"}</button></div>}

      <footer className="footer">
        <span>RuangTeduh 2.0</span>
        <span>Fondasi pengembangan · belum untuk publik</span>
      </footer>
    </main>
  );
}
