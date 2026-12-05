const migratedWritings = [
  {
    slug: "article1.html",
    title: "在末日便利店打烊之前",
    genre: "短篇 · 都市奇幻",
    date: "2025-11-20",
    excerpt: "城市停电的那一晚，只有这家便利店的灯还亮着。顾客们发现，货架上卖的，已经不是正常人会买的东西……",
    status: "正文节选",
    hasBody: true,
  },
  {
    slug: "article2.html",
    title: "给未来室友的 108 条宿舍守则",
    genre: "随笔 · 日常向",
    date: "2025-10-01",
    excerpt: "如果大学宿舍可以提前签订「合租灵魂条约」，也许很多友情可以少死几次。这是一份认真的不正经指南。",
    status: "仅有简介",
    hasBody: false,
  },
] as const;

export const writings = migratedWritings.filter((work) => work.hasBody);

export function getWriting(slug: string) {
  return writings.find((writing) => writing.slug === slug);
}

export const archivedConvenienceStoreBody = [
  "城市停电的那一晚，只有这家便利店的灯还亮着。 小张照常在凌晨三点刷货架标签，贴到「世界末日特价」那一排的时候， 他以为只是隔壁店长又搞了什么新鲜营销。",
  "直到第一个顾客走进来，递上来的不是现金，也不是手机，而是一张皱巴巴的「愿望清单」。 清单上写着：\n① 请让我再见她一面。\n② 如果不能，再让我忘掉所有和她有关的事。",
  "## 01 · 世界末日商品区",
].join("\n\n");
