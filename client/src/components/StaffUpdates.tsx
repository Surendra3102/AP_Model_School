import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bell, Send } from "lucide-react";
import { apiRequest } from "../services/api";
import "./StaffUpdates.css";

const categoryLabels = {
  exam: "Exam notice",
  subject: "Subject instruction",
  personal: "Personal message",
  general: "General update",
} as const;

interface Update {
  id: number;
  category: keyof typeof categoryLabels;
  title: string;
  message: string;
  createdAt: string;
  isDirect?: boolean | number;
  recipientId?: number | null;
  recipientName?: string | null;
  employeeNumber?: string | null;
}

interface Recipient {
  id: number;
  fullName: string;
  employeeNumber: string;
}

interface UpdateResponse {
  updates: Update[];
  recipients?: Recipient[];
}

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});

export default function StaffUpdates({ principal = false }: { principal?: boolean }) {
  const endpoint = principal ? "/principal/staff-updates" : "/staff/updates";
  const [updates, setUpdates] = useState<Update[]>([]);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [category, setCategory] = useState<Update["category"]>("general");
  const [recipient, setRecipient] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [postError, setPostError] = useState("");
  const [status, setStatus] = useState("");
  const posting = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;

    async function load() {
      if (inFlight) return;
      inFlight = true;
      try {
        const data = await apiRequest<UpdateResponse>(endpoint, { signal: controller.signal });
        if (!controller.signal.aborted) {
          setUpdates(data.updates);
          setRecipients(data.recipients ?? []);
          setLoadError("");
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoadError(error instanceof Error ? error.message : "Unable to load updates.");
        }
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void load();
    const timer = principal ? undefined : window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [endpoint, principal, refresh]);

  async function postUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (posting.current || !recipient || !title.trim() || !message.trim()) return;
    posting.current = true;
    setSaving(true);
    setPostError("");
    setStatus("");
    try {
      const recipientLabel = recipient === "all"
        ? "all staff"
        : recipients.find(staff => String(staff.id) === recipient)?.fullName ?? "the selected staff member";
      await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({
          category, title: title.trim(), message: message.trim(),
          recipientId: recipient === "all" ? null : Number(recipient),
        }),
      });
      setStatus(`Update posted for ${recipientLabel}.`);
      setTitle("");
      setMessage("");
      setRecipient("");
      setRefresh(value => value + 1);
    } catch (error) {
      setPostError(error instanceof Error ? error.message : "Unable to post the update.");
    } finally {
      posting.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="staff-updates" aria-labelledby="staff-updates-heading">
      <header className="staff-updates-header">
        <h2 id="staff-updates-heading"><Bell size={20} aria-hidden="true" /> Staff updates</h2>
        {!principal && <button type="button" onClick={() => setRefresh(value => value + 1)}>Refresh updates</button>}
      </header>
      {principal && (
        <form className="staff-updates-form" onSubmit={postUpdate}>
          <div className="staff-updates-fields">
            <label>Update type
              <select value={category} disabled={saving} onChange={event => {
                const next = event.target.value as Update["category"];
                setCategory(next);
                if (next === "personal" && recipient === "all") setRecipient("");
              }}>
                {Object.entries(categoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label>Send to
              <select value={recipient} required disabled={loading || saving || Boolean(loadError)} onChange={event => setRecipient(event.target.value)}>
                <option value="">Choose a recipient</option>
                {category !== "personal" && <option value="all">All staff</option>}
                {recipients.map(staff => <option key={staff.id} value={staff.id}>{staff.fullName} ({staff.employeeNumber})</option>)}
              </select>
            </label>
          </div>
          <label>Title<input required maxLength={200} value={title} disabled={saving} onChange={event => setTitle(event.target.value)} /></label>
          <label>Message<textarea required maxLength={4000} rows={5} value={message} disabled={saving} onChange={event => setMessage(event.target.value)} /></label>
          {postError && <p role="alert">{postError}</p>}
          {status && <p role="status">{status}</p>}
          <button className="staff-updates-post" type="submit" disabled={saving || !recipient || Boolean(loadError)}>
            <Send size={17} aria-hidden="true" /> {saving ? "Posting?" : "Post update"}
          </button>
        </form>
      )}
      {principal && <h3>Recently sent</h3>}
      {loading && <p role="status">Loading updates?</p>}
      {loadError && <div className="staff-updates-error" role="alert">
        <p>{loadError}</p>
        <button type="button" onClick={() => setRefresh(value => value + 1)}>Try again</button>
      </div>}
      {!loading && !loadError && updates.length === 0 && <p>{principal ? "No updates posted yet." : "No updates from the principal yet."}</p>}
      <ul className="staff-updates-list">
        {updates.map(update => (
          <li key={update.id}>
            <p className="staff-updates-meta">
              <span>{categoryLabels[update.category]}</span>
              {principal && <span>{update.recipientId === null ? "All staff" :
                [update.recipientName, update.employeeNumber].filter(Boolean).join(" ? ") || "Staff member"}</span>}
              {!principal && Boolean(update.isDirect) && <span>Sent to you</span>}
              <time dateTime={update.createdAt}>{dateFormat.format(new Date(update.createdAt))}</time>
            </p>
            <h4>{update.title}</h4>
            <p className="staff-update-message">{update.message}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
