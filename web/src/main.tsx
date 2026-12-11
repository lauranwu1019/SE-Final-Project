import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  BookOpen,
  Building2,
  Check,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  Compass,
  Database,
  Flag,
  Layers3,
  MapPin,
  MessageCircle,
  SlidersHorizontal,
  Sprout,
  X,
} from "lucide-react";
import {
  api,
  crisis,
  methodDescriptions,
  methods,
  programAudiences,
  programsList,
  schools,
  sourceLabel,
  sourceNames,
  suggest,
  topics,
  type Dataset,
  type Entry,
} from "./domain";
import "./style.css";

type Meta = {
  cities: Record<string, string[]>;
  count: number;
  snapshot: string;
};
type Results = { items: Entry[]; totalCount: number };
type Modal =
  | "guide"
  | "compare"
  | "sources"
  | "scales"
  | "subsidy"
  | "detail"
  | null;
const empty = { items: [], totalCount: 0 };
const blank = {
  city: "",
  district: "",
  topics: [] as string[],
  methods: [] as string[],
};
function App() {
  const [dataset, setDataset] = useState<Dataset>("official"),
    [filters, setFilters] = useState(blank),
    [page, setPage] = useState(1);
  const [meta, setMeta] = useState<Meta | null>(null),
    [results, setResults] = useState<Results>(empty),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const [modal, setModal] = useState<Modal>(null),
    [selected, setSelected] = useState<Entry | null>(null),
    [programAudience, setProgramAudience] = useState("");
  const [saved, setSaved] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem("atlas-saved") || "[]");
      return Array.isArray(ids) ? ids.filter((i) => typeof i === "string") : [];
    } catch {
      return [];
    }
  });
  const [savedRows, setSavedRows] = useState<Entry[]>([]),
    [saveError, setSaveError] = useState(""),
    [compareLoading, setCompareLoading] = useState(false);
  const [text, setText] = useState(""),
    [excluded, setExcluded] = useState<string[]>([]);
  const [report, setReport] = useState(false),
    [field, setField] = useState("電話"),
    [message, setMessage] = useState(""),
    [receipt, setReceipt] = useState(""),
    [submitting, setSubmitting] = useState(false),
    [formError, setFormError] = useState("");
  const [undo, setUndo] = useState<typeof blank | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const guideTags = suggest(text);
  const suggestedPrograms = programsList.filter((program) =>
    program.cues.length
      ? program.cues.some((cue) =>
          text.toLocaleLowerCase().includes(cue.toLocaleLowerCase()),
        )
      : guideTags.some((tag) => program.topics.includes(tag.tag)),
  );
  const update = (f: Partial<typeof blank>) => {
    setFilters((v) => ({ ...v, ...f }));
    setPage(1);
    setUndo(null);
  };
  const reset = () => {
    setUndo(filters);
    setFilters(blank);
    setPage(1);
  };
  const switchData = (d: Dataset) => {
    if (dataset === d) return;
    setDataset(d);
    setFilters(blank);
    setPage(1);
    setMeta(null);
    setResults(empty);
    setUndo(null);
  };
  useEffect(() => {
    const controller = new AbortController();
    const qs = new URLSearchParams({ dataset, page: String(page) });
    for (const [k, v] of Object.entries(filters)) {
      if (k === "topics") filters.topics.forEach((t) => qs.append("topics", t));
      else if (k === "methods")
        filters.methods.forEach((method) => qs.append("methods", method));
      else if (v) qs.set(k, String(v));
    }
    setLoading(true);
    setError("");
    Promise.all([
      api<Meta>("catalog/" + dataset, { signal: controller.signal }),
      api<Results>("resources/search?" + qs, { signal: controller.signal }),
    ])
      .then(([m, r]) => {
        if (!controller.signal.aborted) {
          setMeta(m);
          setResults(r);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted) {
          setError(e.message);
          setResults(empty);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [dataset, page, filters, retry]);
  useEffect(() => {
    if (modal && !dialog.current?.open) dialog.current?.showModal();
    if (!modal && dialog.current?.open) dialog.current.close();
  }, [modal]);
  useEffect(() => {
    if (modal !== "compare") return;
    let active = true;
    setSaveError("");
    setCompareLoading(true);
    Promise.all(
      saved.map((id) => api<Entry>("resources/" + encodeURIComponent(id))),
    )
      .then((rows) => {
        if (active) setSavedRows(rows);
      })
      .catch(() => {
        if (active) setSaveError("部分收藏無法載入，請重試或清除收藏。");
      })
      .finally(() => {
        if (active) setCompareLoading(false);
      });
    return () => {
      active = false;
    };
  }, [modal, saved, retry]);
  const persist = (ids: string[]) => {
    setSaved(ids);
    try {
      localStorage.setItem("atlas-saved", JSON.stringify(ids));
    } catch {
      setSaveError("此瀏覽器無法永久儲存收藏。");
    }
  };
  const toggle = (id: string) =>
    persist(
      saved.includes(id) ? saved.filter((i) => i !== id) : [...saved, id],
    );
  const openDetail = useCallback((r: Entry) => {
    setSelected(r);
    setModal("detail");
    setReport(false);
    setMessage("");
    setReceipt("");
    setFormError("");
    setField("電話");
  }, []);
  const jump = () =>
    document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || submitting) return;
    setSubmitting(true);
    setFormError("");
    try {
      const r = await api<{ receipt: string }>(
        "resources/" + selected.id + "/corrections",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ field, description: message.trim() }),
        },
      );
      setReceipt(r.receipt);
    } catch (e) {
      setFormError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };
  const filterCount = [
    filters.city,
    filters.district,
    ...filters.topics,
    ...filters.methods,
  ].filter(Boolean).length;
  return (
    <>
      <header>
        <div className="wrap top">
          <a className="brand" href="#">
            <span className="logomark">
              <Sprout size={28} />
            </span>
            心徑<span className="brandSub">心理資源圖鑑</span>
          </a>
          <nav>
            <button className="navActive" onClick={jump}>
              <Compass />
              探索資源
            </button>
            <button onClick={() => setModal("guide")}>
              <MessageCircle />
              尋徑指南
            </button>
            <button onClick={() => setModal("scales")}>
              <ClipboardList />
              心情自評
            </button>
            <button onClick={() => setModal("subsidy")}>
              <Building2 />
              補助方案
            </button>
          </nav>
          <button className="saved" onClick={() => setModal("compare")}>
            <Bookmark />
            我的收藏 <b>{saved.length}</b>
          </button>
        </div>
      </header>
      <main className="wrap">
        <section className="hero">
          <div className="heroText">
            <div className="heroIntro">
              <span />
              心理諮商資源指南
            </div>
            <h1>
              找到適合你的
              <br />
              <em>心理支持。</em>
            </h1>
            <p>從所在地與關心的議題出發，探索心理諮商資源。</p>
            <button className="primary" onClick={() => setModal("guide")}>
              <MessageCircle size={17} />
              從我的情境開始 <ArrowRight size={16} />
            </button>
          </div>
        </section>
        <section id="explore">
          <div className="sectionHead">
            <div>
              <div className="sectionRule" />
              <h2>探索諮商資源</h2>
            </div>
            <div className="segment">
              <button
                aria-pressed={dataset === "official"}
                onClick={() => switchData("official")}
              >
                <Database />
                官方盤點
              </button>
              <button
                aria-pressed={dataset === "demo"}
                onClick={() => switchData("demo")}
              >
                <Layers3 />
                課堂示範
              </button>
            </div>
          </div>
          <div className="layout">
            <aside>
              <div className="sideHead">
                <h3>
                  <SlidersHorizontal />
                  篩選條件
                </h3>
                <button className="textBtn" onClick={reset}>
                  重設
                </button>
              </div>
              <label>
                縣市
                <select
                  aria-label="縣市"
                  value={filters.city}
                  onChange={(e) =>
                    update({ city: e.target.value, district: "" })
                  }
                >
                  <option value="">全部縣市</option>
                  {Object.keys(meta?.cities || {}).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                行政區
                <select
                  aria-label="行政區"
                  disabled={!filters.city}
                  value={filters.district}
                  onChange={(e) => update({ district: e.target.value })}
                >
                  <option value="">全部行政區</option>
                  {meta?.cities[filters.city]?.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <fieldset>
                <legend>關心的議題</legend>
                <div className="tags">
                  {topics.map((t) => (
                    <button
                      key={t}
                      aria-pressed={filters.topics.includes(t)}
                      onClick={() =>
                        update({
                          topics: filters.topics.includes(t)
                            ? filters.topics.filter((v) => v !== t)
                            : [...filters.topics, t],
                        })
                      }
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>治療方式</legend>
                {topics.map((topic) => {
                  const topicMethods = methods.filter(
                    (method) => method.topic === topic,
                  );
                  if (!topicMethods.length) return null;
                  return (
                    <div className="methodGroup" key={topic}>
                      <strong>{topic}</strong>
                      <div className="tags">
                        {topicMethods.map(({ name }) => (
                          <button
                            key={name}
                            aria-pressed={filters.methods.includes(name)}
                            onClick={() =>
                              update({
                                methods: filters.methods.includes(name)
                                  ? filters.methods.filter((v) => v !== name)
                                  : [...filters.methods, name],
                              })
                            }
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </fieldset>
              {undo && (
                <button
                  className="textBtn"
                  onClick={() => {
                    update(undo);
                    setUndo(null);
                  }}
                >
                  復原篩選條件
                </button>
              )}
            </aside>
            <div className="resultPane">
              <div className="resultBar">
                <div>
                  <h3>
                    {dataset === "demo" ? "示範資源" : "資源列表"}{" "}
                    <span className="count" aria-live="polite">
                      {loading ? "…" : results.totalCount}
                    </span>
                  </h3>
                  <small>
                    {dataset === "demo"
                      ? "虛構機構、人物及名額，僅供課堂操作。"
                      : `官方名冊快照 · 涵蓋 ${Object.keys(meta?.cities || {}).length} 個縣市`}
                  </small>
                </div>
              </div>
              {filterCount > 0 && (
                <p className="filterNote">已套用 {filterCount} 個條件</p>
              )}
              {error ? (
                <div role="alert" className="empty">
                  {error}
                  <button onClick={() => setRetry(retry + 1)}>重新載入</button>
                </div>
              ) : loading ? (
                <div role="status" className="empty">
                  正在查詢資源…
                </div>
              ) : (
                <>
                  {results.items.length === 0 ? (
                    <div className="empty">
                      <Compass />
                      <h3>目前沒有符合條件的資源</h3>
                      <p>可放寬條件，或切換至其他資料區。</p>
                      <button
                        className="primary"
                        onClick={() =>
                          filters.topics.length || filters.methods.length
                            ? update({ topics: [], methods: [] })
                            : reset()
                        }
                      >
                        {filters.topics.length || filters.methods.length
                          ? "移除議題與治療方式限制"
                          : "清除篩選條件"}
                      </button>
                    </div>
                  ) : (
                    <div className="cards">
                      {results.items.map((r, i) => (
                        <article key={r.id}>
                          <div className="cardTop">
                            <span className={"cityTag tint" + (i % 3)}>
                              <MapPin />
                              {r.city} · {r.district}
                            </span>
                            <button
                              aria-label={
                                (saved.includes(r.id) ? "取消收藏 " : "收藏 ") +
                                r.name
                              }
                              className="iconButton"
                              aria-pressed={saved.includes(r.id)}
                              onClick={() => toggle(r.id)}
                            >
                              <Bookmark
                                fill={
                                  saved.includes(r.id) ? "currentColor" : "none"
                                }
                              />
                            </button>
                          </div>
                          <h4>
                            <button onClick={() => openDetail(r)}>
                              {r.name}
                            </button>
                          </h4>
                          <div className="cardTags">
                            {r.topics.length ? (
                              r.topics.map((t) => <span key={t}>{t}</span>)
                            ) : (
                              <span>
                                {r.remote
                                  ? "可通訊諮商"
                                  : r.name.includes("治療所")
                                    ? "心理治療所"
                                    : "心理諮商所"}
                              </span>
                            )}
                            {r.methods.map((method) => (
                              <span key={method}>{method}</span>
                            ))}
                            {r.program && <span>{r.quota}</span>}
                          </div>
                          <div className="cardFoot">
                            <small>
                              <span className="dot" />
                              {sourceLabel(r)}
                            </small>
                            <button onClick={() => openDetail(r)}>
                              查看詳情 <ArrowUpRight />
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  {results.totalCount > 8 && (
                    <div className="pages">
                      <button
                        className="outline"
                        disabled={page === 1}
                        onClick={() => setPage(page - 1)}
                        aria-label="上一頁"
                      >
                        <ChevronLeft />
                      </button>
                      第 {page} / {Math.ceil(results.totalCount / 8)} 頁
                      <button
                        className="outline"
                        disabled={page * 8 >= results.totalCount}
                        onClick={() => setPage(page + 1)}
                        aria-label="下一頁"
                      >
                        <ChevronRight />
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <span>
          <Sprout /> 心徑心理資源圖鑑
        </span>
        <button className="textBtn" onClick={() => setModal("sources")}>
          資料來源與使用說明 <ArrowUpRight />
        </button>
      </footer>
      <dialog
        ref={dialog}
        onCancel={() => setModal(null)}
        onClick={(e) => {
          if (e.target === dialog.current) setModal(null);
        }}
        aria-labelledby="dialog-title"
      >
        <div className="modalBody">
          <button
            className="close iconButton"
            aria-label="關閉"
            onClick={() => setModal(null)}
          >
            <X />
          </button>
          {modal === "guide" && (
            <>
              <MessageCircle className="modalIcon" />
              <h2 id="dialog-title">從我的情境開始</h2>
              <p>
                用自己的話描述想找的支持。文字只在這個瀏覽器內比對，不會送出或保存。
              </p>
              <div className="tags">
                {[
                  "孩子最近不想上學",
                  "最近工作壓力很大",
                  "和伴侶溝通有困難",
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setText(s);
                      setExcluded([]);
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <label>
                我的情境
                <textarea
                  aria-label="我的情境"
                  value={text}
                  maxLength={500}
                  onChange={(e) => {
                    setText(e.target.value);
                    setExcluded([]);
                  }}
                  placeholder="例如：我想找能陪孩子談拒學的心理師"
                />
              </label>
              {crisis(text) ? (
                <div className="crisis" role="alert">
                  <h3>現在可以聯絡支持</h3>
                  <p>
                    1925
                    安心專線提供全天候支持。如果你正處於危險中，請立即向當地緊急服務求助。
                  </p>
                  <a href="tel:+8861925?oai_link_source=model_response_hotline">
                    1925
                  </a>
                </div>
              ) : (
                <>
                  {guideTags.map((t) => {
                    const topicKey = "topic:" + t.tag;
                    return (
                      <div className="guideSuggestion" key={t.tag}>
                        <label className="choice">
                          <input
                            type="checkbox"
                            checked={!excluded.includes(topicKey)}
                            onChange={() =>
                              setExcluded(
                                excluded.includes(topicKey)
                                  ? excluded.filter((v) => v !== topicKey)
                                  : [...excluded, topicKey],
                              )
                            }
                          />
                          {t.tag} <small>依據「{t.word}」</small>
                        </label>
                        {t.methods.map((method) => {
                          const methodKey = "method:" + method.name;
                          return (
                            <label
                              className="choice methodChoice"
                              key={method.name}
                            >
                              <input
                                type="checkbox"
                                disabled={excluded.includes(topicKey)}
                                checked={
                                  !excluded.includes(topicKey) &&
                                  !excluded.includes(methodKey)
                                }
                                onChange={() =>
                                  setExcluded(
                                    excluded.includes(methodKey)
                                      ? excluded.filter((v) => v !== methodKey)
                                      : [...excluded, methodKey],
                                  )
                                }
                              />
                              可以詢問心理師是否提供：{method.name}
                              <small>依據「{method.word}」</small>
                              <small className="methodPlain">{method.plain}</small>
                            </label>
                          );
                        })}
                      </div>
                    );
                  })}
                  {suggestedPrograms.length > 0 && (
                    <div className="guidePrograms">
                      <h3>可能適用的方案</h3>
                      <ul>
                        {suggestedPrograms.map((program) => (
                          <li key={program.id}>
                            <a
                              href={program.url}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {program.name} <ArrowUpRight />
                            </a>
                          </li>
                        ))}
                      </ul>
                      <p className="muted">
                        資格與服務內容請以官方公告為準。
                      </p>
                    </div>
                  )}
                  {text && !guideTags.length && (
                    <p>目前沒有比對到標籤，可返回資源列表手動選擇議題。</p>
                  )}
                  <button
                    className="primary"
                    disabled={
                      !guideTags.some(
                        (tag) =>
                          !excluded.includes("topic:" + tag.tag) ||
                          tag.methods.some(
                            (method) =>
                              !excluded.includes("topic:" + tag.tag) &&
                              !excluded.includes("method:" + method.name),
                          ),
                      )
                    }
                    onClick={() => {
                      update({
                        topics: guideTags
                          .map((t) => t.tag)
                          .filter((tag) => !excluded.includes("topic:" + tag)),
                        methods: guideTags.flatMap((tag) =>
                          tag.methods
                            .filter(
                              (method) =>
                                !excluded.includes("topic:" + tag.tag) &&
                                !excluded.includes("method:" + method.name),
                            )
                            .map((method) => method.name),
                        ),
                      });
                      setModal(null);
                      jump();
                    }}
                  >
                    套用至搜尋 <ArrowRight />
                  </button>
                </>
              )}
              <p className="muted">
                本機詞彙比對只協助選擇搜尋條件，無法評估或診斷個人狀況。
                關鍵字不理解否定句；請確認勾選內容符合你的需求。
              </p>
            </>
          )}
          {modal === "subsidy" && (
            <>
              <Building2 className="modalIcon" />
              <h2 id="dialog-title">特定對象方案</h2>
              <p>
                以下僅列官方方案名稱與來源。資格、次數、費用及申請方式請直接查閱官方公告。
              </p>
              <strong className="audiencePrompt">我是…</strong>
              <div className="tags audienceFilters">
                <button
                  aria-pressed={!programAudience}
                  onClick={() => setProgramAudience("")}
                >
                  全部對象
                </button>
                {programAudiences.map((audience) => (
                  <button
                    key={audience}
                    aria-pressed={programAudience === audience}
                    onClick={() => setProgramAudience(audience)}
                  >
                    {audience}
                  </button>
                ))}
              </div>
              <ul className="subsidyList">
                {programsList
                  .filter(
                    (program) =>
                      !programAudience ||
                      program.audienceGroup === programAudience,
                  )
                  .map((program) => (
                    <li key={program.id}>
                      <strong>{program.name}</strong>
                      <p>
                        {program.organization} · 適用對象：{program.audience}
                      </p>
                      <a
                        href={program.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        前往官方資訊 <ArrowUpRight />
                      </a>
                    </li>
                  ))}
              </ul>
              <p className="muted">
                托育人員方案目前未列入：尚未確認可供本清單使用的官方方案連結。
              </p>
            </>
          )}
          {modal === "sources" && (
            <>
              <BookOpen className="modalIcon" />
              <h2 id="dialog-title">資料來源與使用說明</h2>
              <p>
                官方盤點收錄可核對的機構名冊。每筆詳情附來源與快照日期，聯絡前請向機構確認服務現況。
              </p>
              <p>
                議題與治療方式標籤只依機構公開服務內容比對，不代表個別心理師專長；無公開服務說明的機構不會推定標籤。
              </p>
              <ul>
                {Object.entries(sourceNames).map(([id, title]) => (
                  <li key={id}>
                    <a
                      target="_blank"
                      rel="noreferrer"
                      href={"https://data.gov.tw/dataset/" + id}
                    >
                      {title} ↗
                    </a>
                  </li>
                ))}
              </ul>
              <h3>補助與示範資料</h3>
              <p>
                待確認代表來源尚未提供名額資訊。課堂示範使用虛構人物、點位與方案，供練習篩選與比較。
              </p>
            </>
          )}
          {modal === "scales" && (
            <>
              <ClipboardList className="modalIcon" />
              <h2 id="dialog-title">心情自評量表</h2>
              <p>
                三份常用的心情自評量表。作答與計分只在你的瀏覽器裡進行，不會傳到伺服器。
              </p>
              <ul>
                <li>
                  <a href="/scales/bsrs5/">心情溫度計（BSRS-5）</a>
                  ：一般成人，最近一週，6 題
                </li>
                <li>
                  <a href="/scales/gds15/">老年憂鬱量表（GDS-15）</a>
                  ：長者，最近一週，15 題
                </li>
                <li>
                  <a href="/scales/epds/">愛丁堡產後憂鬱量表（EPDS）</a>
                  ：孕產期，最近七天，10 題
                </li>
                <li>
                  <a
                    href="https://www.tip.org.tw/evaluatefree"
                    target="_blank"
                    rel="noreferrer"
                  >
                    華人心理治療基金會免費心理健康檢測 <ArrowUpRight />
                  </a>
                </li>
              </ul>
              <p className="muted">
                結果僅供自我覺察，不能取代專業診斷。分數偏高或心裡不舒服時，可以回到「探索資源」依縣市與行政區找諮商資源。
              </p>
              <div className="crisis">
                <h3>需要時可以聯絡支持</h3>
                <p>
                  1925
                  安心專線提供全天候支持。如果你正處於危險中，請立即向當地緊急服務求助。
                </p>
                <a href="tel:1925">1925</a>
              </div>
            </>
          )}
          {modal === "compare" && (
            <>
              <Bookmark className="modalIcon" />
              <h2 id="dialog-title">我的收藏與比較</h2>
              {saveError ? (
                <p role="alert">
                  {saveError}{" "}
                  <button onClick={() => setRetry(retry + 1)}>重試</button>
                  <button onClick={() => persist([])}>清除收藏</button>
                </p>
              ) : compareLoading ? (
                <p>載入中…</p>
              ) : savedRows.length ? (
                <div className="compare">
                  {savedRows.map((r) => (
                    <section key={r.id}>
                      <span className="cityTag">{sourceLabel(r)}</span>
                      <h3>{r.name}</h3>
                      <Facts r={r} />
                      <button className="textBtn" onClick={() => toggle(r.id)}>
                        移除收藏
                      </button>
                    </section>
                  ))}
                </div>
              ) : (
                <p>點選資源卡片上的書籤，即可在這裡比較地區、專長與方案。</p>
              )}
            </>
          )}
          {modal === "detail" && selected && (
            <>
              <span className="cityTag">
                <MapPin />
                {selected.city} · {selected.district}
              </span>
              <h2 id="dialog-title">{selected.name}</h2>
              <p>
                {sourceLabel(selected)} · 快照日期 {selected.snapshot}
              </p>
              <Facts r={selected} />
              {selected.sources.map((s) => (
                <p key={s}>
                  <a href={s} target="_blank" rel="noreferrer">
                    {sourceNames[s.split("/").pop()!] || "官方來源"} ↗
                  </a>
                </p>
              ))}
              <div className="actions">
                <button className="primary" onClick={() => toggle(selected.id)}>
                  <Bookmark />
                  {saved.includes(selected.id) ? "取消收藏" : "加入收藏"}
                </button>
                <button className="outline" onClick={() => setReport(!report)}>
                  <Flag />
                  資訊勘誤
                </button>
              </div>
              {report &&
                (receipt ? (
                  <p role="status" className="notice">
                    <Check />
                    已收件。收件編號 {receipt}
                  </p>
                ) : (
                  <form onSubmit={send}>
                    <h3>回報資料錯誤</h3>
                    <label>
                      錯誤欄位
                      <select
                        aria-label="錯誤欄位"
                        value={field}
                        onChange={(e) => setField(e.target.value)}
                      >
                        {["電話", "專長", "補助", "其他"].map((f) => (
                          <option key={f}>{f}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      說明（請勿填寫個人或病歷資料）
                      <textarea
                        aria-label="說明（請勿填寫個人或病歷資料）"
                        required
                        minLength={2}
                        maxLength={600}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                      />
                    </label>
                    <button
                      className="primary"
                      disabled={submitting || message.trim().length < 2}
                    >
                      送出勘誤
                    </button>
                    <p role="alert">{formError}</p>
                  </form>
                ))}
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
function Facts({ r }: { r: Entry }) {
  const entries = [
    ["聯絡電話", r.phone],
    ["心理師", r.practitioner],
    ["議題與專長", r.topics.join("、")],
    [
      "治療方式",
      r.methods
        .map((method) => method + " · " + (methodDescriptions[method] || ""))
        .join("、"),
    ],
    [
      "學派與取向",
      r.schools.map((s) => s + " · " + (schools[s] || "")).join("、"),
    ],
    ["服務內容", r.service],
    [
      "補助方案",
      r.program ? r.program.level + " · " + r.program.name : "待確認",
    ],
    ["名額狀態", r.quota],
    ...(r.program
      ? [
          ["適用對象", r.program.eligibility],
          ["方案效期", r.program.start + " 至 " + r.program.end],
        ]
      : []),
  ];
  return (
    <dl>
      {entries.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v || "待確認"}</dd>
        </div>
      ))}
    </dl>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
