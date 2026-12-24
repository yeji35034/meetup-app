"use client";

import { useRef, useState } from "react";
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

// 분류와 제목 검색어를 모두 만족하는 모임만 새 배열로 돌려줍니다.
function findMeetups(category: string, query: string) {
  const keyword = query.trim();
  return meetups.filter(
    (meetup) =>
      (category === ALL || meetup.category === category) &&
      meetup.title.includes(keyword),
  );
}

export default function Home() {
  const [category, setCategory] = useState(ALL);
  const [query, setQuery] = useState("");
  // 선택한 모임의 ID. null이면 아무것도 선택하지 않은 상태입니다.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement>(null);
  const detailTitleRef = useRef<HTMLHeadingElement>(null);

  const visibleMeetups = findMeetups(category, query);
  // 목록에 보이는 모임만 상세에 표시합니다.
  const selected = visibleMeetups.find((meetup) => meetup.id === selectedId);

  // 열려 있던 모임이 새 결과에 없으면 선택을 해제합니다.
  function clearHiddenSelection(nextCategory: string, nextQuery: string) {
    const next = findMeetups(nextCategory, nextQuery);
    if (!next.some((meetup) => meetup.id === selectedId)) {
      setSelectedId(null);
    }
  }

  function selectCategory(next: string) {
    setCategory(next);
    clearHiddenSelection(next, query);
  }

  function changeQuery(next: string, isComposing: boolean) {
    setQuery(next);
    // "러닝"을 치는 중의 "런"처럼 조합 중인 글자로는 선택을 해제하지 않습니다.
    if (!isComposing) {
      clearHiddenSelection(category, next);
    }
  }

  function openDetail(id: string) {
    // 상세 영역을 먼저 그린 뒤, 모바일에서도 바로 보이도록 이동합니다.
    flushSync(() => setSelectedId(id));
    detailTitleRef.current?.focus({ preventScroll: true });
    detailRef.current?.scrollIntoView({ block: "nearest" });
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
                <button
                  id={`open-${meetup.id}`}
                  type="button"
                  className="button button-primary"
                  aria-label={`${meetup.title} 상세 보기`}
                  onClick={() => openDetail(meetup.id)}
                >
                  상세 보기
                </button>
              </li>
            ))}
          </ul>
          <div role="status">
            {visibleMeetups.length === 0 && (
              <p className="list-empty">조건에 맞는 모임이 없습니다.</p>
            )}
            <p className="list-count">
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
