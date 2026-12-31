import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { LotKey, LotMap } from "@/components/LotMap";
import { Loading, Notice } from "@/components/ui";
import { messageOf, useLoad, useNow } from "@/lib/hooks";
import { cleanPlate, clock, duration, FINE_PER_HOUR, showPlate, validPlate } from "@/lib/parking";
import { useSession } from "@/lib/session";

const STAYS = [30, 60, 120, 240, 480];
const PLATE_KEY = "smartpark-plate";

export default function LocationPage() {
  const { id } = useParams();
  const { api } = useSession();
  const navigate = useNavigate();
  const now = useNow();
  const [params, setParams] = useSearchParams();
  const [picked, setPicked] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [plate, setPlate] = useState(() => localStorage.getItem(PLATE_KEY) ?? "");
  const [busy, setBusy] = useState(false);

  const places = useLoad(() => api.locations(), [api]);
  const location = places.data?.find((l) => l.id === id);
  const area = location?.areas.find((a) => a.id === params.get("area")) ?? location?.areas[0];
  const areaId = area?.id;

  const level = useLoad(async () => {
    if (!areaId) return null;
    const [slots, bookings] = await Promise.all([api.slots(areaId), api.bookings()]);
    return { slots, mine: new Set(bookings.filter((b) => b.status === "active").map((b) => b.slotId)) };
  }, [api, areaId]);

  const reloadPlaces = places.reload;
  const reloadLevel = level.reload;
  useEffect(
    () => api.watch(() => { void reloadPlaces(); void reloadLevel(); }),
    [api, reloadPlaces, reloadLevel],
  );

  if (!places.data) return places.error ? <Notice title="This place didn't load">{places.error}</Notice> : <Loading />;
  if (!location) {
    return <Notice title="We can't find that place" action={<Link className="btn" to="/dashboard">See all locations</Link>} />;
  }
  if (!area) return <Notice title={location.name}>No parking areas have been added here yet.</Notice>;

  // Drops the choice by itself if someone else takes the bay first.
  const bay = level.data?.slots.find((s) => s.id === picked && s.status === "empty");

  const book = async (e: FormEvent) => {
    e.preventDefault();
    if (!bay) return;
    if (!validPlate(plate)) {
      toast.error("Enter your vehicle number, like TN 01 AB 1234.");
      return;
    }
    setBusy(true);
    try {
      const bookingId = await api.book(bay.id, minutes, plate);
      localStorage.setItem(PLATE_KEY, plate);
      navigate(`/ticket/${bookingId}`, { state: { fresh: true } });
    } catch (err) {
      toast.error(messageOf(err));
      setBusy(false);
      void level.reload();
    }
  };

  return (
    <>
      <Link className="back" to="/dashboard">All locations</Link>
      <div className="page-head">
        <div>
          <h1>{location.name}</h1>
          <p>{[location.address, location.city].filter(Boolean).join(", ")}</p>
        </div>
      </div>

      <div className="levels" role="group" aria-label="Parking areas">
        {location.areas.map((a) => (
          <button
            key={a.id}
            aria-pressed={a.id === area.id}
            onClick={() => { setPicked(null); setParams({ area: a.id }, { replace: true }); }}
          >
            {a.name}
            <span>{a.free ? `${a.free} free` : "Full"}</span>
          </button>
        ))}
      </div>

      <div className="booking">
        <div>
          {level.data ? (
            level.data.slots.length ? (
              <LotMap slots={level.data.slots} selected={bay?.id} mine={level.data.mine} onPick={(s) => setPicked(s.id)} />
            ) : (
              <Notice title="No bays mapped yet">Scan a photo of this area to add them.</Notice>
            )
          ) : level.error ? (
            <Notice title="The map didn't load">{level.error}</Notice>
          ) : (
            <div className="lot lot-empty"><Loading /></div>
          )}
          <div className="lot-foot">
            <LotKey mine={Boolean(level.data?.slots.some((s) => level.data!.mine.has(s.id)))} />
            <Link to={`/scan/${location.id}/${area.id}`}>Update from a photo</Link>
          </div>
        </div>

        <form className="panel" onSubmit={book}>
          <div className="panel-bay">
            <span>{area.name}</span>
            <b>{bay ? `Bay ${bay.number}` : area.free ? "Pick a free bay" : "This area is full"}</b>
          </div>
          <label>
            Vehicle number
            <span className="plate plate-input">
              <i>IND</i>
              <input
                value={showPlate(plate)}
                onChange={(e) => setPlate(cleanPlate(e.target.value))}
                placeholder="TN 01 AB 1234"
                autoComplete="off"
                spellCheck={false}
              />
            </span>
          </label>
          <fieldset>
            <legend>How long?</legend>
            <div className="stays">
              {STAYS.map((m) => (
                <label key={m}>
                  <input type="radio" name="stay" checked={minutes === m} onChange={() => setMinutes(m)} />
                  <span>{duration(m)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="panel-note">
            Leave by <b>{clock(now + minutes * 60_000)}</b>. After that it's ₹{FINE_PER_HOUR} for each hour you start.
          </p>
          <button className="btn btn-primary" disabled={!bay || busy}>
            {busy ? "Booking…" : bay ? `Book bay ${bay.number}` : "Book bay"}
          </button>
        </form>
      </div>
    </>
  );
}
