import { Link } from "react-router-dom";
import { Notice } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="page">
      <Notice title="Wrong turn" action={<Link className="btn btn-primary" to="/">Back to the entrance</Link>}>
        There's no page at this address.
      </Notice>
    </main>
  );
}
