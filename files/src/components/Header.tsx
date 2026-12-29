import { Link, NavLink, useNavigate } from "react-router-dom";
import { useSession } from "@/lib/session";

export function Logo({ to = "/" }: { to?: string }) {
  return (
    <Link to={to} className="logo">
      <span className="logo-p" aria-hidden="true">P</span>
      SmartPark
    </Link>
  );
}

export function Header() {
  const { person, signOut } = useSession();
  const navigate = useNavigate();

  const leave = async () => {
    await signOut();
    navigate("/");
  };

  return (
    <header className="header">
      <Logo to="/dashboard" />
      <nav>
        <NavLink to="/dashboard">Locations</NavLink>
        <NavLink to="/bookings">My bookings</NavLink>
      </nav>
      <div className="header-user">
        <span>{person?.demo ? "Demo mode" : person?.name}</span>
        <button className="link" onClick={leave}>{person?.demo ? "Leave demo" : "Sign out"}</button>
      </div>
    </header>
  );
}
