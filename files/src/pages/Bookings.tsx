import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Car } from "@/components/LotMap";
import { Dialog, Loading, Notice, Plate } from "@/components/ui";
import { messageOf, useLoad, useNow } from "@/lib/hooks";
import {
  canCancel, clock, day, duration, expiresAt, MAX_STAY_MINUTES, overtimeFine, timeLeft, type Booking,
} from "@/lib/parking";
import { useSession } from "@/lib/session";

type Ask = { kind: "extend" | "end" | "cancel"; booking: Booking };

export default function Bookings() {
  const { api } = useSession();
  const now = useNow();
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, error, reload } = useLoad(() => api.bookings(), [api]);

  if (!data) return error ? <Notice title="Your bookings didn't load">{error}</Notice> : <Loading />;
  if (!data.length) {
    return (
      <Notice title="No bookings yet" action={<Link className="btn btn-primary" to="/dashboard">Find a bay</Link>}>
        When you book a bay, its ticket and time left show up here.
      </Notice>
    );
  }

  const act = async (work: () => Promise<string>) => {
    setBusy(true);
    try {
      toast.success(await work());
      setAsk(null);
    } catch (e) {
      toast.error(messageOf(e));
    }
    setBusy(false);
    void reload();
  };

  const active = data.filter((b) => b.status === "active");
  const past = data.filter((b) => b.status !== "active");
  const fine = ask ? overtimeFine(ask.booking, now) : 0;

  return (
    <>
      <div className="page-head"><h1>My bookings</h1></div>

      {active.map((b) => {
        const left = timeLeft(b, now);
        const used = Math.min(100, Math.max(0, ((now - new Date(b.bookedAt).getTime()) / (b.minutes * 60_000)) * 100));
        return (
          <article key={b.id} className={`stay ${left.late ? "is-late" : ""}`}>
            <div className="stay-bay"><span>Bay</span><b>{b.slotNumber}</b></div>
            <div className="stay-body">
              <h2>{b.locationName}</h2>
              <p className="stay-place">{b.areaName}, {b.city}{b.vehicle && <Plate value={b.vehicle} />}</p>
              <div className="road" aria-hidden="true" style={{ "--used": used / 100 } as React.CSSProperties}><Car color="#1f5bd8" /></div>
              <p className="stay-time">
                {left.late ? (
                  <><b>{left.text} over</b> Fine so far: ₹{overtimeFine(b, now)}</>
                ) : (
                  <><b>{left.text} left</b> Leave by {clock(expiresAt(b))}</>
                )}
              </p>
              <div className="actions">
                <button className="btn btn-primary" onClick={() => setAsk({ kind: "end", booking: b })}>End stay</button>
                {!left.late && b.minutes + 60 <= MAX_STAY_MINUTES && (
                  <button className="btn" onClick={() => setAsk({ kind: "extend", booking: b })}>Extend</button>
                )}
                <Link className="btn" to={`/ticket/${b.id}`}>Ticket</Link>
                {canCancel(b, now) && (
                  <button className="link" onClick={() => setAsk({ kind: "cancel", booking: b })}>Cancel booking</button>
                )}
              </div>
            </div>
          </article>
        );
      })}

      {past.length > 0 && (
        <>
          <h2 className="past-title">Past stays</h2>
          <ul className="past">
            {past.map((b) => (
              <li key={b.id}>
                <Link to={`/ticket/${b.id}`}>
                  <b>{b.slotNumber}</b>
                  <span>{b.locationName}<small>{b.areaName}</small></span>
                  <span>{day(b.bookedAt)}<small>{clock(b.bookedAt)}, {duration(b.minutes)}</small></span>
                  <span className={b.fine ? "past-fine" : ""}>
                    {b.status === "cancelled" ? "Cancelled" : b.fine ? `₹${b.fine} fine` : "Completed"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {ask?.kind === "extend" && (
        <Dialog title="How much longer?" onClose={() => setAsk(null)}>
          <p>You're booked until {clock(expiresAt(ask.booking))}.</p>
          <div className="actions">
            {[60, 120, 180].filter((m) => ask.booking.minutes + m <= MAX_STAY_MINUTES).map((m) => (
              <button
                key={m}
                className="btn"
                disabled={busy}
                onClick={() => act(async () => {
                  await api.extend(ask.booking.id, m);
                  return `Extended to ${clock(expiresAt(ask.booking) + m * 60_000)}`;
                })}
              >
                {duration(m)}
              </button>
            ))}
          </div>
          <button className="link" onClick={() => setAsk(null)}>Keep my current time</button>
        </Dialog>
      )}

      {ask?.kind === "end" && (
        <Dialog title={`End your stay in bay ${ask.booking.slotNumber}?`} onClose={() => setAsk(null)}>
          <p>{fine ? `You're past your time, so a ₹${fine} fine applies.` : "You're within your time, so there's no fine."} The bay opens up for others.</p>
          <div className="actions">
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={() => act(async () => {
                const charged = await api.end(ask.booking.id);
                return charged ? `Stay ended with a ₹${charged} fine` : "Stay ended. Drive safe.";
              })}
            >
              End stay
            </button>
            <button className="btn" onClick={() => setAsk(null)}>Keep parking</button>
          </div>
        </Dialog>
      )}

      {ask?.kind === "cancel" && (
        <Dialog title={`Cancel bay ${ask.booking.slotNumber}?`} onClose={() => setAsk(null)}>
          <p>The bay goes back to being free and someone else can book it.</p>
          <div className="actions">
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={() => act(async () => {
                await api.cancel(ask.booking.id);
                return "Booking cancelled";
              })}
            >
              Cancel booking
            </button>
            <button className="btn" onClick={() => setAsk(null)}>Keep it</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
