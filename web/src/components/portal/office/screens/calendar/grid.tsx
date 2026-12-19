"use client";

import { useState } from "react";

import {
  CELL_CAP,
  canDrag,
  cappedEvents,
  dateKey,
  dayHeading,
  eventHour,
  eventsOnDay,
  hourLabel,
  hoursOfDay,
  moreLabel,
  sameMonth,
  type CalendarEvent,
  type CalendarView,
} from "@/lib/calendar-p11";

const frameStyle = { minWidth: 0, overflow: "hidden" } as const;
const ellipsis = { display: "block", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;
const tap = { minHeight: "var(--tap)" } as const;

export function CalendarGrid({
  view,
  anchor,
  days,
  events,
  narrow,
  onCreate,
  onSelect,
  onMove,
}: {
  view: CalendarView;
  anchor: Date;
  days: Date[];
  events: CalendarEvent[];
  narrow: boolean;
  onCreate: (day: Date, hour: number | null) => void;
  onSelect: (event: CalendarEvent) => void;
  onMove: (id: string, day: Date, hour: number | null) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  if (view === "month") {
    return (
      <div style={frameStyle}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", minWidth: 0 }}>
          {days.map((day) => (
            <DayCell
              key={dateKey(day)}
              day={day}
              muted={!sameMonth(day, anchor)}
              events={eventsOnDay(events, day)}
              expanded={expanded === dateKey(day)}
              narrow={narrow}
              onToggle={() => setExpanded((current) => (current === dateKey(day) ? null : dateKey(day)))}
              onCreate={() => onCreate(day, null)}
              onSelect={onSelect}
              onMove={(id) => onMove(id, day, null)}
            />
          ))}
        </div>
      </div>
    );
  }

  const shownDays = view === "day" ? days.slice(0, 1) : days;
  const columns = view === "day" ? "3.2rem minmax(0, 1fr)" : "3.2rem repeat(7, minmax(0, 1fr))";
  return (
    <div style={frameStyle}>
      <div style={{ display: "grid", gridTemplateColumns: columns, minWidth: 0 }}>
        <div />
        {shownDays.map((day) => (
          <strong key={dateKey(day)} style={{ ...ellipsis, color: "var(--ux-navy)", padding: 4 }}>{dayHeading(day)}</strong>
        ))}
        <span className="glass-muted" style={{ ...ellipsis, padding: 4 }}>Tüm gün</span>
        {shownDays.map((day) => (
          <DayCell
            key={`all-${dateKey(day)}`}
            day={day}
            muted={false}
            events={eventsOnDay(events, day).filter((item) => item.allDay)}
            expanded={expanded === `all-${dateKey(day)}`}
            narrow={narrow}
            hideHeading
            onToggle={() => setExpanded((current) => (current === `all-${dateKey(day)}` ? null : `all-${dateKey(day)}`))}
            onCreate={() => onCreate(day, null)}
            onSelect={onSelect}
            onMove={(id) => onMove(id, day, null)}
          />
        ))}
        {hoursOfDay().map((hour) => (
          <HourRow
            key={hour}
            hour={hour}
            days={shownDays}
            events={events}
            expanded={expanded}
            narrow={narrow}
            onToggle={setExpanded}
            onCreate={onCreate}
            onSelect={onSelect}
            onMove={onMove}
          />
        ))}
      </div>
    </div>
  );
}

function HourRow({
  hour,
  days,
  events,
  expanded,
  narrow,
  onToggle,
  onCreate,
  onSelect,
  onMove,
}: {
  hour: number;
  days: Date[];
  events: CalendarEvent[];
  expanded: string | null;
  narrow: boolean;
  onToggle: (key: string | null) => void;
  onCreate: (day: Date, hour: number | null) => void;
  onSelect: (event: CalendarEvent) => void;
  onMove: (id: string, day: Date, hour: number | null) => void;
}) {
  return (
    <>
      <span className="glass-muted" style={{ ...ellipsis, padding: 4 }}>{hourLabel(hour)}</span>
      {days.map((day) => {
        const key = `${dateKey(day)}-${hour}`;
        const items = eventsOnDay(events, day).filter((item) => !item.allDay && eventHour(item.startsAt, false) === hour);
        return (
          <DayCell
            key={key}
            day={day}
            muted={false}
            events={items}
            expanded={expanded === key}
            narrow={narrow}
            hideHeading
            onToggle={() => onToggle(expanded === key ? null : key)}
            onCreate={() => onCreate(day, hour)}
            onSelect={onSelect}
            onMove={(id) => onMove(id, day, hour)}
          />
        );
      })}
    </>
  );
}

function DayCell({
  day,
  muted,
  events,
  expanded,
  narrow,
  hideHeading = false,
  onToggle,
  onCreate,
  onSelect,
  onMove,
}: {
  day: Date;
  muted: boolean;
  events: CalendarEvent[];
  expanded: boolean;
  narrow: boolean;
  hideHeading?: boolean;
  onToggle: () => void;
  onCreate: () => void;
  onSelect: (event: CalendarEvent) => void;
  onMove: (id: string) => void;
}) {
  const { shown, more } = cappedEvents(events, CELL_CAP, expanded);
  return (
    <div
      style={{ minWidth: 0, overflow: "hidden", padding: 4, minHeight: "var(--tap)", opacity: muted ? 0.55 : 1 }}
      onClick={(native) => {
        if ((native.target as HTMLElement).closest("button")) return;
        onCreate();
      }}
      onDragOver={(native) => {
        if (!narrow) native.preventDefault();
      }}
      onDrop={(native) => {
        native.preventDefault();
        const id = native.dataTransfer.getData("text/plain");
        if (id) onMove(id);
      }}
    >
      {hideHeading ? null : <span style={{ ...ellipsis, color: "var(--ux-navy)" }}>{dayHeading(day)}</span>}
      {shown.map((item) => (
        <button
          key={item.id}
          type="button"
          draggable={canDrag(item, narrow)}
          style={{ ...tap, ...ellipsis, maxWidth: "100%", textAlign: "left" }}
          onDragStart={(native) => {
            native.dataTransfer.setData("text/plain", item.id);
            native.dataTransfer.effectAllowed = "move";
          }}
          onClick={() => onSelect(item)}
        >
          {item.title}
        </button>
      ))}
      {more > 0 ? (
        <button type="button" style={tap} onClick={onToggle}>{moreLabel(more)}</button>
      ) : null}
      {expanded && events.length > CELL_CAP ? (
        <button type="button" style={tap} onClick={onToggle}>Daha az</button>
      ) : null}
    </div>
  );
}
