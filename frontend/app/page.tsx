"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

type Meetup = {
  id: string;
  title: string;
  category: string;
  day: string;
  time: string;
  place: string;
  description: string;
  supplies: string[];
};

const meetups: Meetup[] = [
  {
    id: "weekend-running",
    title: "주말 러닝 모임",
    category: "운동",
    day: "토요일",
    time: "09:00",
    place: "시민공원 정문",
    description: "함께 30분 동안 가볍게 달리는 모임",
    supplies: ["운동화", "물"],
  },
  {
    id: "web-dev-study",
    title: "웹 개발 스터디",
    category: "스터디",
    day: "일요일",
    time: "14:00",
    place: "학습실 201호",
    description: "공부한 내용을 공유하고 함께 실습하는 모임",
    supplies: ["노트북", "충전기"],
  },
  {
    id: "evening-reading",
    title: "책 읽는 저녁",
    category: "취미",
    day: "금요일",
    time: "19:00",
    place: "작은도서관",
    description: "읽고 있는 책을 소개하고 이야기하는 모임",
    supplies: ["읽고 있는 책"],
  },
];

const ALL = "전체";
const categories = [ALL, "운동", "스터디", "취미"];

const FAVORITES_KEY = "meetup-favorites";
const NO_FAVORITES: string[] = [];
const favoriteListeners = new Set<() => void>();
// 아직 읽지 않았으면 null. 저장소를 쓸 수 없을 때는 이 값만으로 동작합니다.
let favoritesCache: string[] | null = null;

function readFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem(FAVORITES_KEY) ?? "[]",
    );
    return Array.isArray(saved)
      ? saved.filter((id): id is string => typeof id === "string")
      : NO_FAVORITES;
  } catch {
    return NO_FAVORITES;
  }
}

function getFavorites() {
  favoritesCache ??= readFavorites();
  return favoritesCache;
}

// 서버에는 저장된 관심 목록이 없으므로 항상 빈 목록으로 그립니다.
function getServerFavorites() {
  return NO_FAVORITES;
}

function saveFavorites(next: string[]) {
  favoritesCache = next;
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    // 저장할 수 없으면 화면이 열려 있는 동안만 유지합니다.
  }
  favoriteListeners.forEach((listener) => listener());
}

function subscribeFavorites(listener: () => void) {
  // 다른 탭에서 바꾼 관심 목록도 반영합니다. key가 null이면 전체 삭제입니다.
  function handleStorage(event: StorageEvent) {
    if (event.key === FAVORITES_KEY || event.key === null) {
      favoritesCache = null;
      listener();
    }
  }
  favoriteListeners.add(listener);
  window.addEventListener("storage", handleStorage);
  return () => {
    favoriteListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

type Filter = {
  category: string;
  query: string;
  favoritesOnly: boolean;
  favoriteIds: string[];
};

// 분류, 제목 검색어, 관심 조건을 모두 만족하는 모임만 새 배열로 돌려줍니다.
function findMeetups({ category, query, favoritesOnly, favoriteIds }: Filter) {
  const keyword = query.trim();
  return meetups.filter(
    (meetup) =>
      (category === ALL || meetup.category === category) &&
      (!favoritesOnly || favoriteIds.includes(meetup.id)) &&
      meetup.title.includes(keyword),
  );
}

// 비어 있지 않은 목록에서 하나를 무작위로 고릅니다.
function pickRandom(candidates: Meetup[]) {
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export default function Home() {
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const favoriteIds = useSyncExternalStore(
    subscribeFavorites,
    getFavorites,
    getServerFavorites,
  );
  // 선택한 모임의 ID. null이면 아무것도 선택하지 않은 상태입니다.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const detailTitleRef = useRef<HTMLHeadingElement>(null);
  const favoritesFilterRef = useRef<HTMLButtonElement>(null);

  const filter: Filter = { category, query, favoritesOnly, favoriteIds };
  const visibleMeetups = findMeetups(filter);
  // 목록에 보이는 모임만 상세에 표시합니다.
  const selected = visibleMeetups.find((meetup) => meetup.id === selectedId);

  // 열려 있던 모임이 새 결과에 없으면 선택을 해제합니다.
  function clearHiddenSelection(changed: Partial<Filter>) {
    const next = findMeetups({ ...filter, ...changed });
    if (!next.some((meetup) => meetup.id === selectedId)) {
      setSelectedId(null);
    }
  }

  function selectCategory(next: string) {
    setCategory(next);
    clearHiddenSelection({ category: next });
  }

  function changeQuery(next: string, isComposing: boolean) {
    setQuery(next);
    // "러닝"을 치는 중의 "런"처럼 조합 중인 글자로는 선택을 해제하지 않습니다.
    if (!isComposing) {
      clearHiddenSelection({ query: next });
    }
  }

  function toggleFavoritesOnly() {
    const next = !favoritesOnly;
    setFavoritesOnly(next);
    clearHiddenSelection({ favoritesOnly: next });
  }

  function toggleFavorite(id: string) {
    const next = favoriteIds.includes(id)
      ? favoriteIds.filter((favoriteId) => favoriteId !== id)
      : [...favoriteIds, id];
    saveFavorites(next);
    clearHiddenSelection({ favoriteIds: next });
    // 관심만 보는 중에 해제하면 카드가 사라지므로 필터 버튼으로 이동합니다.
    if (favoritesOnly) {
      favoritesFilterRef.current?.focus();
    }
  }

  function openDetail(id: string) {
    // 상세 영역을 먼저 그린 뒤, 모바일에서도 바로 보이도록 이동합니다.
    flushSync(() => setSelectedId(id));
    detailTitleRef.current?.focus({ preventScroll: true });
    detailRef.current?.scrollIntoView({ block: "nearest" });
  }

  // 보이는 모임 중 상세가 열린 모임을 빼고 하나를 무작위로 엽니다.
  function drawRandom() {
    const candidates = visibleMeetups.filter(
      (meetup) => meetup.id !== selected?.id,
    );
    // 하나뿐인 모임이 이미 열려 있으면 그대로 둡니다.
    if (candidates.length === 0) return;
    openDetail(pickRandom(candidates).id);
  }

  function closeDetail(id: string) {
    flushSync(() => setSelectedId(null));
    // 상세 보기를 눌렀던 카드로 돌아갑니다.
    document.getElementById(`open-${id}`)?.focus();
  }

  return (
    <div className="site">
      <header className="site-header">
        <h1 className="site-name">모임한칸</h1>
        <p className="site-intro">일주일 중 한 칸, 함께 보낼 모임을 골라 보세요.</p>
      </header>

      <main className="site-main">
        <div className="list-controls">
          <h2 id="list-title" className="section-title">
            모임 목록
          </h2>
          <label htmlFor="title-search" className="search-label">
            모임 제목 검색
          </label>
          <div className="search-row">
            <input
              id="title-search"
              type="search"
              className="search-input"
              autoComplete="off"
              value={query}
              onChange={(event) =>
                changeQuery(
                  event.target.value,
                  (event.nativeEvent as InputEvent).isComposing,
                )
              }
              onCompositionEnd={(event) =>
                changeQuery(event.currentTarget.value, false)
              }
            />
            <button
              type="button"
              className="button button-primary"
              disabled={visibleMeetups.length === 0}
              onClick={drawRandom}
            >
              랜덤 뽑기
            </button>
          </div>
          <div className="category-list" role="group" aria-label="모임 분류">
            {categories.map((name) => (
              <button
                key={name}
                type="button"
                className={
                  name === category
                    ? "button button-primary"
                    : "button button-category"
                }
                aria-pressed={name === category}
                onClick={() => selectCategory(name)}
              >
                {name}
              </button>
            ))}
            <button
              ref={favoritesFilterRef}
              type="button"
              className={
                favoritesOnly
                  ? "button button-primary"
                  : "button button-category"
              }
              aria-label="관심 모임만 보기"
              aria-pressed={favoritesOnly}
              onClick={toggleFavoritesOnly}
            >
              관심
            </button>
          </div>
        </div>

        <section aria-labelledby="list-title">
          <ul className="meetup-list">
            {visibleMeetups.map((meetup) => (
              <li
                key={meetup.id}
                className={
                  meetup.id === selectedId
                    ? "meetup-card meetup-card-selected"
                    : "meetup-card"
                }
              >
                <span className="day-cell" aria-hidden="true">
                  {meetup.day[0]}
                </span>
                <div className="meetup-body">
                  <h3 className="meetup-title">{meetup.title}</h3>
                  <p className="meetup-meta">{meetup.category}</p>
                  <p className="meetup-meta">
                    {meetup.day} {meetup.time}, {meetup.place}
                  </p>
                </div>
                <div className="meetup-actions">
                  <button
                    id={`open-${meetup.id}`}
                    type="button"
                    className="button button-primary"
                    aria-label={`${meetup.title} 상세 보기`}
                    onClick={() => openDetail(meetup.id)}
                  >
                    상세 보기
                  </button>
                  <button
                    type="button"
                    className="button button-favorite"
                    aria-label={`${meetup.title} 관심`}
                    aria-pressed={favoriteIds.includes(meetup.id)}
                    onClick={() => toggleFavorite(meetup.id)}
                  >
                    <span aria-hidden="true">
                      {favoriteIds.includes(meetup.id) ? "♥" : "♡"}
                    </span>{" "}
                    관심
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div role="status">
            {visibleMeetups.length === 0 && (
              <p className="list-empty">
                {favoritesOnly && favoriteIds.length === 0
                  ? "아직 관심 등록한 모임이 없습니다."
                  : "조건에 맞는 모임이 없습니다."}
              </p>
            )}
            <p className="list-count">
              {favoritesOnly && "관심 · "}
              {category} · {visibleMeetups.length}개
            </p>
          </div>
        </section>

        {selected ? (
          <section
            ref={detailRef}
            className="detail"
            aria-labelledby="detail-title"
          >
            <h2
              id="detail-title"
              ref={detailTitleRef}
              tabIndex={-1}
              className="detail-title"
            >
              {selected.title}
            </h2>
            <dl className="detail-list">
              <div>
                <dt>일시</dt>
                <dd>
                  {selected.day} {selected.time}
                </dd>
              </div>
              <div>
                <dt>장소</dt>
                <dd>{selected.place}</dd>
              </div>
              <div>
                <dt>소개</dt>
                <dd>{selected.description}</dd>
              </div>
              <div>
                <dt>준비물</dt>
                <dd>{selected.supplies.join(", ")}</dd>
              </div>
            </dl>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => closeDetail(selected.id)}
            >
              상세 닫기
            </button>
          </section>
        ) : (
          <p className="detail-empty">
            상세 보기를 누르면 모임 정보가 여기에 나타납니다.
          </p>
        )}
      </main>
    </div>
  );
}
