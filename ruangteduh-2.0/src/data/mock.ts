import type { DevelopmentDataset } from "./types";

// Entirely fictional sample records. Never replace these with production exports.
export const developmentDataset: DevelopmentDataset = {
  authors: [
    {
      id: "author-demo-001",
      userId: "user-demo-001",
      penName: "Senja Kecil",
      bio: "Menulis tentang hal-hal sederhana yang sering luput diperhatikan.",
      avatarUrl: null,
    },
    {
      id: "author-demo-002",
      userId: "user-demo-002",
      penName: "Awan Pulang",
      bio: "Mengumpulkan cerita tentang rumah, hujan, dan perjalanan.",
      avatarUrl: null,
    },
  ],
  works: [
    {
      id: "work-demo-001",
      authorId: "author-demo-001",
      title: "Surat untuk Sore yang Tenang",
      summary: "Catatan pendek tentang menerima jeda dan memberi ruang bagi diri sendiri.",
      category: "Refleksi",
      mood: "Golden Afternoon",
      visibility: "public",
      status: "published",
      publishedRevisionId: "revision-demo-001",
      updatedAt: "2026-12-01T09:00:00.000Z",
    },
    {
      id: "work-demo-002",
      authorId: "author-demo-002",
      title: "Hujan di Ujung Jendela",
      summary: "Sebuah cerita yang masih menunggu sentuhan terakhir sebelum dibagikan.",
      category: "Cerita",
      mood: "Rainy Midnight",
      visibility: "private",
      status: "submitted",
      publishedRevisionId: null,
      updatedAt: "2026-12-02T13:30:00.000Z",
    },
  ],
  revisions: [
    {
      id: "revision-demo-001",
      workId: "work-demo-001",
      revisionNumber: 1,
      content: "Sore mengajarkan bahwa tidak semua hal harus diselesaikan dengan tergesa-gesa. Ada kalanya kita hanya perlu duduk, menarik napas, dan membiarkan hari menjadi tenang.",
      chapters: [
        { id: "chapter-demo-001", title: "Jeda yang Kita Butuhkan", content: "Sore mengajarkan bahwa tidak semua hal harus diselesaikan dengan tergesa-gesa. Ada kalanya kita hanya perlu duduk, menarik napas, dan membiarkan hari menjadi tenang.\n\nKita sering mengira bahwa bergerak cepat adalah satu-satunya cara untuk sampai. Padahal, jeda juga bagian dari perjalanan." },
        { id: "chapter-demo-002", title: "Cahaya yang Tersisa", content: "Ketika matahari perlahan turun, cahaya terakhir tetap menemukan jalan untuk menyentuh jendela. Begitu pula harapan; ia tidak selalu datang dengan suara keras.\n\nKadang ia hadir sebagai keberanian kecil untuk mencoba sekali lagi esok hari." }
      ],
      reviewStatus: "approved",
      createdAt: "2026-12-01T08:30:00.000Z",
    },
    {
      id: "revision-demo-002",
      workId: "work-demo-002",
      revisionNumber: 1,
      content: "Rintik hujan mengetuk kaca, sementara sebuah cerita perlahan menemukan bentuknya.",
      reviewStatus: "pending",
      createdAt: "2026-12-02T13:00:00.000Z",
    },
  ],
  comments: [
    {
      id: "comment-demo-001",
      workId: "work-demo-001",
      authorId: "author-demo-002",
      parentId: null,
      content: "Tulisan yang hangat. Terima kasih sudah membagikannya.",
      status: "visible",
      createdAt: "2026-12-02T10:00:00.000Z",
    },
  ],
};
