import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "@/components/Header";
import { LotMap } from "@/components/LotMap";
import type { Slot } from "@/lib/parking";
import { useSession } from "@/lib/session";

const FREE = [3, 6, 9, 12, 14];
const SLOTS: Slot[] = Array.from({ length: 16 }, (_, i) => ({
  id: String(i + 1),
  number: i + 1,
  status: FREE.includes(i + 1) ? "empty" : "occupied",
}));

export default function Landing() {
  const { startDemo } = useSession();
  const navigate = useNavigate();
  const [bay, setBay] = useState<Slot | null>(null);

  const demo = () => {
    startDemo();
    navigate("/dashboard");
  };

  return (
    <div className="landing">
      <div className="landing-bar">
        <Logo />
        <Link to="/login">Sign in</Link>
      </div>
      <section className="hero">
        <div className="hero-text">
          <h1>Know your bay before you reach the gate.</h1>
          <p>SmartPark shows every free bay on a live map. Pick one, book it, and drive straight in.</p>
          <div className="actions">
            <Link className="btn btn-primary" to="/register">Create account</Link>
            <button className="btn" onClick={demo}>Try the demo</button>
          </div>
        </div>
        <div className="hero-lot">
          <LotMap slots={SLOTS} selected={bay?.id} onPick={setBay} />
          <p aria-live="polite">
            {bay ? `Bay ${bay.number} is yours. Booking for real works the same way.` : "Five bays are free. Tap one to park."}
          </p>
        </div>
      </section>
      <section className="facts">
        <div>
          <h2>A photo fills the map</h2>
          <p>Upload a picture of the parking lot. The app finds every painted bay and marks it free or taken.</p>
        </div>
        <div>
          <h2>One bay, one driver</h2>
          <p>Bays lock the moment someone books, so two people never arrive for the same one.</p>
        </div>
        <div>
          <h2>No surprise fines</h2>
          <p>You see the time left and any overtime as it adds up. Need longer? Extend from your phone.</p>
        </div>
      </section>
    </div>
  );
}
