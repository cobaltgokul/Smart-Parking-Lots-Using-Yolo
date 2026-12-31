import { Link, useLocation, useParams } from "react-router-dom";
import { Barcode, Loading, Notice, Plate } from "@/components/ui";
import { useLoad } from "@/lib/hooks";
import { clock, day, duration, expiresAt, ticketCode } from "@/lib/parking";
import { useSession } from "@/lib/session";

const STATUS = { active: "Active", completed: "Completed", cancelled: "Cancelled" };

export default function Ticket() {
  const { id } = useParams();
  const { api } = useSession();
  const fresh = Boolean(useLocation().state?.fresh);
  const { data, error } = useLoad(() => api.bookings(), [api]);
  const b = data?.find((x) => x.id === id);

  if (!data) return error ? <Notice title="Your ticket didn't load">{error}</Notice> : <Loading />;
  if (!b) return <Notice title="We can't find that ticket" action={<Link className="btn" to="/bookings">My bookings</Link>} />;

  const code = ticketCode(b.id);
  return (
    <div className="ticket-page">
      <h1>{fresh ? `Bay ${b.slotNumber} is yours` : "Your ticket"}</h1>
      <article className={`ticket ${fresh ? "is-fresh" : ""}`}>
        <header>
          <span>{b.areaName}</span>
          <b>{b.slotNumber}</b>
          <span>{b.locationName}, {b.city}</span>
        </header>
        <dl>
          <div><dt>From</dt><dd>{clock(b.bookedAt)}<small>{day(b.bookedAt)}</small></dd></div>
          <div><dt>Leave by</dt><dd>{clock(expiresAt(b))}<small>{day(expiresAt(b))}</small></dd></div>
          <div><dt>Stay</dt><dd>{duration(b.minutes)}</dd></div>
          <div><dt>Status</dt><dd>{STATUS[b.status]}</dd></div>
          {b.vehicle && <div className="wide"><dt>Vehicle</dt><dd><Plate value={b.vehicle} /></dd></div>}
          {b.fine > 0 && <div className="wide"><dt>Overtime fine</dt><dd>₹{b.fine}</dd></div>}
        </dl>
        <footer>
          <Barcode code={code} />
          <span>{code.slice(0, 4)} {code.slice(4)}</span>
        </footer>
      </article>
      <div className="actions no-print">
        <Link className="btn btn-primary" to="/bookings">My bookings</Link>
        <button className="btn" onClick={() => window.print()}>Print ticket</button>
      </div>
    </div>
  );
}
