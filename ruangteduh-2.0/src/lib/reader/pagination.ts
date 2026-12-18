export function paginateContent(content: string, limit = 1050): string[] {
  const safeLimit = Number.isFinite(limit) ? Math.max(120, Math.floor(limit)) : 1050;
  const normalizedContent = content.trim();
  const paragraphs = normalizedContent.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
  const pages: string[] = [];
  let page = "";

  for (const paragraph of paragraphs.length ? paragraphs : [normalizedContent]) {
    let remaining = paragraph;
    while (remaining.length > safeLimit) {
      const cut = remaining.lastIndexOf(" ", safeLimit);
      const point = cut > safeLimit * 0.55 ? cut : safeLimit;
      const segment = remaining.slice(0, point).trim();
      if (page) {
        pages.push(page);
        page = "";
      }
      if (segment) pages.push(segment);
      remaining = remaining.slice(point).trim();
    }

    if ((page + "\n\n" + remaining).trim().length > safeLimit && page) {
      pages.push(page);
      page = remaining;
    } else {
      page = [page, remaining].filter(Boolean).join("\n\n");
    }
  }

  if (page) pages.push(page);
  return pages.length ? pages : ["Belum ada isi untuk karya ini."];
}
