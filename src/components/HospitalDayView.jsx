import React, { useEffect, useMemo, useState } from 'react'
import { api } from '../api'
import DayNav from './DayNav'
import HospitalMap from './HospitalMap'

/**
 * HospitalDayView — the standalone Hospital experience.
 *
 * One install day at a time:
 *   - ◄ / ► buttons step through the days
 *   - the floor map lights up that day's rooms
 *   - tap any room to flag it and pick a material-matched replacement
 *
 * Everything reads from and writes to the shared Railway backend, so a
 * flag made here is immediately visible in the main app.
 */
export default function HospitalDayView({ projectStartDate }) {
  const [data, setData]       = useState(null)   // { days: [...] }
  const [marks, setMarks]     = useState([])     // pending unavailability marks
  const [dayIdx, setDayIdx]   = useState(0)      // index into data.days
  const [error, setError]     = useState(null)
  const [busyChip, setBusyChip] = useState(null) // "room|day" while a toggle is in flight
  const [picker, setPicker]   = useState(null)   // { roomCode, dayNum }

  const reload = async () => {
    try {
      const [d, m] = await Promise.all([
        api.hospitalSchedule(),
        api.marks('pending'),
      ])
      setData(d)
      setMarks(m)
    } catch (e) {
      setError(e.message)
    }
  }
  useEffect(() => { reload() }, [])

  // room_code -> { day -> mark } lookup, so we can find a mark's id to cancel it.
  const marksByRoomDay = useMemo(() => {
    const m = {}
    for (const x of marks) {
      m[x.room_code] = m[x.room_code] || {}
      m[x.room_code][x.day] = x
    }
    return m
  }, [marks])

  // Tapping a room:
  //  - already flagged (pending) -> cancel the flag
  //  - already rescheduled (applied) -> locked, do nothing
  //  - free -> open the replacement picker
  async function tapRoom(roomCode, dayNum, markStatus) {
    const existing = marksByRoomDay[roomCode]?.[dayNum]
    if (existing && existing.status === 'pending') {
      setBusyChip(`${roomCode}|${dayNum}`)
      try { await api.cancelMark(existing.id); await reload() }
      catch (e) { setError(e.message) }
      finally { setBusyChip(null) }
      return
    }
    if (markStatus === 'applied') return
    setPicker({ roomCode, dayNum })
  }

  if (error && !data) {
    return (
      <div className="border-2 border-warn bg-warn/10 p-3 font-mono text-sm text-warn">
        {error}
      </div>
    )
  }
  if (!data) {
    return (
      <div className="border-2 border-rule p-6 text-center font-mono text-sm text-ink/50">
        loading schedule…
      </div>
    )
  }

  const days = data.days || []
  if (days.length === 0) {
    return (
      <div className="border-2 border-dashed border-ink/40 p-6 text-center">
        <div className="font-display text-2xl text-ink/70">No install days yet</div>
      </div>
    )
  }

  const idx = Math.min(dayIdx, days.length - 1)
  const day = days[idx]
  const flaggedToday = day.rooms.filter(r => r.mark_status).length
  const flaggedTotal = days.reduce(
    (s, d) => s + d.rooms.filter(r => r.mark_status).length, 0
  )

  return (
    <div className="space-y-4 pb-12">
      <div className="titleblock">
        <div className="flex items-baseline gap-2 flex-wrap">
          <div className="font-display text-2xl tracking-wider">HOSPITAL ACCESS</div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-ink/60 ml-auto">
            mark by end of prior day
          </div>
        </div>
      </div>

      {error && (
        <div className="border-2 border-warn bg-warn/10 p-3 font-mono text-sm text-warn flex items-baseline gap-2">
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="underline">dismiss</button>
        </div>
      )}

      <DayNav
        dayNumber={day.day}
        position={idx + 1}
        total={days.length}
        onPrev={() => setDayIdx(Math.max(0, idx - 1))}
        onNext={() => setDayIdx(Math.min(days.length - 1, idx + 1))}
        projectStartDate={projectStartDate}
      />

      <HospitalMap
        highlights={[{
          rooms: day.rooms.map(r => r.room_code),
          color: 'ink',
          pulse: true,
          label: `Day ${day.day} rooms`,
        }]}
      />

      <div className="font-mono text-[10px] uppercase tracking-wider text-ink/60 px-1">
        {day.room_count} room{day.room_count === 1 ? '' : 's'} · {day.total_windows}w
        {flaggedToday > 0 && ` · ${flaggedToday} flagged today`}
        {flaggedTotal > 0 && ` · ${flaggedTotal} flagged across project`}
        {' · tap a room to flag it & pick a replacement'}
      </div>

      {/* Room chips for the current day */}
      <div className="flex flex-wrap gap-1.5">
        {day.rooms.map(room => {
          const isBusy  = busyChip === `${room.room_code}|${day.day}`
          const applied = room.mark_status === 'applied'
          const pending = room.mark_status === 'pending'
          return (
            <button
              key={room.room_code}
              onClick={() => !applied && tapRoom(room.room_code, day.day, room.mark_status)}
              disabled={applied || isBusy}
              title={
                applied
                  ? 'already rescheduled — locked'
                  : (room.description || room.room_code)
              }
              className={
                'font-mono text-xs px-2 py-1 border-2 rounded-sm transition-colors ' +
                (isBusy ? 'opacity-40 ' : '') +
                (pending
                  ? 'border-flag bg-flag/30 text-ink'
                  : applied
                    ? 'border-warn bg-warn/10 text-warn line-through cursor-not-allowed'
                    : 'border-ink/40 bg-paper text-ink hover:border-ink hover:bg-ink/5')
              }
            >
              {room.room_code}
              {pending && ' ⚑'}
            </button>
          )
        })}
      </div>

      {picker && (
        <ReplacementPicker
          roomCode={picker.roomCode}
          dayNum={picker.dayNum}
          onClose={() => setPicker(null)}
          onDone={async () => { setPicker(null); await reload() }}
        />
      )}
    </div>
  )
}

/**
 * ReplacementPicker — shown when a hospital user taps a room to flag it.
 *
 * Fetches material-matched replacement bays and lets the user pick one.
 * Picking does an immediate two-way swap + optimizer recalculation.
 * Exact panel-mix matches are listed first (a like-for-like swap that
 * keeps every day's window count — and the caps — unchanged).
 */
function ReplacementPicker({ roomCode, dayNum, onClose, onDone }) {
  const [data, setData]     = useState(null)
  const [error, setError]   = useState(null)
  const [busy, setBusy]     = useState(false)
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(null)  // option highlighted on the map

  useEffect(() => {
    api.suggestReplacements(roomCode, dayNum)
      .then(setData)
      .catch(e => setError(e.message))
  }, [roomCode, dayNum])

  async function pick(option) {
    setBusy(true); setError(null)
    try {
      const r = await api.executeReplacement({
        room_code: roomCode,
        flagged_day: dayNum,
        locked_work_item_id: data.locked.work_item_id,
        replacement_work_item_id: option.work_item_id,
      })
      setResult(r)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-ink/40 flex items-end sm:items-center justify-center z-50 p-2">
      <div className="bg-paper border-2 border-ink w-full max-w-md max-h-[88vh] overflow-y-auto">
        <div className="bg-ink text-paper px-3 py-3 flex items-baseline gap-2 sticky top-0">
          <span className="font-display text-xl tracking-wider">FLAG {roomCode}</span>
          <span className="font-mono text-[10px] uppercase tracking-wider ml-auto">
            Day {dayNum}
          </span>
        </div>

        <div className="p-3 space-y-3">
          {error && (
            <div className="border-2 border-warn bg-warn/10 p-2 font-mono text-xs text-warn">
              {error}
            </div>
          )}

          {/* RESULT STATE */}
          {result && (
            <div className="space-y-3">
              <div className="border-2 border-ok bg-ok/10 p-3">
                <div className="font-display text-lg tracking-wider text-ok">
                  REPLACEMENT APPLIED
                </div>
                <div className="font-mono text-xs text-ink/80 mt-1">
                  Work swapped into Day {dayNum}. {roomCode}'s work moved to
                  Day {result.swap.locked_moved_to_day}.
                </div>
              </div>
              {result.recalculated && (
                <div className="font-mono text-[11px] text-ink/70">
                  Schedule recalculated — {result.recalc.moves_count} item(s)
                  shifted to keep caps. The installer has the updated plan.
                </div>
              )}
              {result.warning && (
                <div className="border-2 border-warn bg-warn/10 p-2 font-mono text-[11px] text-warn">
                  {result.warning}
                </div>
              )}
              <button
                onClick={onDone}
                className="w-full border-2 border-ink bg-ink text-paper py-2 font-display text-lg tracking-wider"
              >
                DONE
              </button>
            </div>
          )}

          {/* LOADING STATE */}
          {!result && !data && !error && (
            <div className="font-mono text-sm text-ink/50 text-center py-6">
              finding replacements…
            </div>
          )}

          {/* NOTHING-TO-FLAG STATE */}
          {!result && data && !data.locked && (
            <div className="space-y-3">
              <div className="font-mono text-xs text-ink/70">
                {data.note || 'No work scheduled for this room that day.'}
              </div>
              <button onClick={onClose}
                className="w-full border-2 border-ink py-2 font-mono text-xs uppercase tracking-wider">
                close
              </button>
            </div>
          )}

          {/* PICKER STATE */}
          {!result && data && data.locked && (
            <div className="space-y-2">
              <HospitalMap
                highlights={[
                  { rooms: [roomCode], color: 'flag', label: `flagged: ${roomCode}` },
                  ...(selected
                    ? [{
                        rooms: selected.rooms_text.match(/RM-\d+|COR-\d+/g) || [],
                        color: 'ok',
                        label: `replacement: ${selected.rooms_text.replace(/\s*\(.*?\)/g, '').trim()}`,
                      }]
                    : []),
                ]}
              />
              <div className="font-mono text-[11px] text-ink/70 leading-relaxed">
                {data.timing === 'imminent'
                  ? 'Panels are staged on the floor. Only exact-material swaps are offered — the installer moves rooms without fetching anything.'
                  : 'Tap a replacement to see it on the map. Tap again to confirm. Exact-material matches keep every day’s window count and the caps unchanged.'}
              </div>

              {data.options.length === 0 && (
                <div className="border-2 border-warn bg-warn/10 p-3 font-mono text-xs text-warn">
                  No material-matched replacement is available
                  {data.timing === 'imminent'
                    ? ' for an imminent swap. Flag it with INOVUES for a full reschedule instead.'
                    : '.'}
                </div>
              )}

              {data.options.map(o => {
                const isSel = selected?.work_item_id === o.work_item_id
                return (
                  <button
                    key={o.work_item_id}
                    disabled={busy}
                    onClick={() => isSel ? pick(o) : setSelected(o)}
                    className={
                      'w-full border-2 p-2.5 text-left transition-colors disabled:opacity-50 ' +
                      (isSel
                        ? 'border-ink bg-ink text-paper'
                        : o.exact_match
                          ? 'border-ok bg-ok/5 hover:bg-ok/15'
                          : 'border-ink/40 bg-paper hover:bg-ink/5')
                    }
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-sm font-semibold">
                        {o.rooms_text.replace(/\s*\(.*?\)/g, '').trim()}
                      </span>
                      <span className={
                        'font-mono text-[9px] uppercase tracking-wider px-1.5 py-0.5 ' +
                        (o.exact_match ? 'bg-ok text-paper' : 'bg-flag text-ink')
                      }>
                        {o.exact_match ? 'exact match' : `close (±${o.panel_mix_diff})`}
                      </span>
                      <span className={'ml-auto font-mono text-[10px] ' +
                        (isSel ? 'text-paper/70' : 'text-ink/60')}>
                        Day {o.scheduled_day} · {o.qty}w
                      </span>
                    </div>
                    {isSel && (
                      <div className="font-mono text-[10px] uppercase tracking-wider mt-1">
                        tap again to confirm this swap →
                      </div>
                    )}
                  </button>
                )
              })}

              <button onClick={onClose} disabled={busy}
                className="w-full border-2 border-ink py-2 font-mono text-xs uppercase tracking-wider hover:bg-ink hover:text-paper transition-colors disabled:opacity-50">
                cancel — don’t flag
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
