import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loading, Notice } from "@/components/ui";
import { SETUP_HINT } from "@/lib/api";
import { useLoad, useNow } from "@/lib/hooks";
import { clock, expiresAt, overtimeFine, timeLeft } from "@/lib/parking";
import { useSession } from "@/lib/session";

export default function Dashboard() {
  const { api } = useSession();
  const now = useNow();
  const [search, setSearch] = useState("");
  const { data, error, reload } = useLoad(async () => {
    const [locations, bookings] = await Promise.all([api.locations(), api.bookings()]);
    return { locations, active: bookings.filter((b) => b.status === "active") };
  }, [api]);

  useEffect(() => api.watch(reload), [api, reload]);

  if (!data) return error ? <Notice title="Locations didn't load">{error}</Notice> : <Loading />;
  if (!data.locations.length) return <Notice title="No locations yet">{SETUP_HINT}</Notice>;

  const q = search.trim().toLowerCase();
  const shown = data.locations.filter((l) => `${l.name} ${l.city}`.toLowerCase().includes(q));

  return (
    <>
      {data.active.map((b) => {
        const left = timeLeft(b, now);
        return (
          <Link key={b.id} to="/bookings" className={`strip ${left.late ? "is-late" : ""}`}>
            <b>Bay {b.slotNumber}</b>
            <span>{b.locationName}, {b.areaName}</span>
            <span className="strip-time">
              {left.late ? `${left.text} over, ₹${overtimeFine(b, now)} fine` : `${left.text} left, until ${clock(expiresAt(b))}`}
            </span>
          </Link>
        );
      })}

      <div className="page-head">
        <h1>Where are you parking?</h1>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by place or city"
          aria-label="Search by place or city"
        />
      </div>

      {shown.length ? (
        <div className="boards">
          {shown.map((l) => (
            <section key={l.id} className="board">
              <header>
                <h2><Link to={`/location/${l.id}`}>{l.name}</Link></h2>
                <p>{[l.address, l.city].filter(Boolean).join(", ")}</p>
              </header>
              <ul>
                {l.areas.map((a) => (
                  <li key={a.id}>
                    <Link to={`/location/${l.id}?area=${a.id}`}>
                      <span>{a.name}</span>
                      <span className={`count ${a.free ? "" : "is-full"}`}>
                        {a.free ? <>{a.free}<small> free</small></> : "Full"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <Notice title={`Nothing matches "${search.trim()}"`}>Try the city name, or a shorter word.</Notice>
      )}
    </>
  );
}
