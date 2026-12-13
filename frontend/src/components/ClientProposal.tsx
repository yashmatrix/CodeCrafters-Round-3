import { useEffect, useState } from 'react';
import { acceptanceMessage, decodeShare, whatsappUrl, type SharePayload } from '../lib/share';
import { mdToHtml } from '../lib/markdown';
import './proposal.css';

/** Read-only page a client opens from a shared link. Nothing here is stored: acceptance is sent back as a message. */
export default function ClientProposal({ code }: { code: string }) {
  const [data, setData] = useState<SharePayload | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => { void decodeShare(code).then(setData); }, [code]);

  if (data === undefined) return <main className="proposal client-proposal"><p role="status">Loading the proposal…</p></main>;
  if (!data) return <main className="proposal client-proposal"><p role="alert">This link is damaged or incomplete. Ask the sender for a new one.</p></main>;
  const expired = new Date(data.validUntil).getTime() < Date.now();
  const ready = agree && name.trim().length > 1 && !expired;
  const text = () => acceptanceMessage(data, name);
  const email = data.contact.includes('@') ? data.contact.trim() : '';

  return (
    <main className="proposal client-proposal">
      <div className="p-card">
        <h1 className="p-title">Proposal from {data.business}</h1>
        {expired && <p className="p-warn" role="alert">This quote has expired. Please ask {data.business} to confirm the price.</p>}
        <div className="p-preview" dangerouslySetInnerHTML={{ __html: mdToHtml(data.doc) }} />
        <button type="button" onClick={() => window.print()}>Save as PDF</button>
      </div>
      <div className="p-card">
        <h3>Accept this proposal</h3>
        <label>Your full name<input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
        <label className="p-inline"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I have read the scope, price and terms above and accept them.</label>
        <p>Accepting sends {data.business} a message with the reference <strong>{data.ref}</strong>. Nothing is stored on this page.</p>
        <a className="p-button" aria-disabled={!ready} href={ready ? whatsappUrl(email ? '' : data.contact, text()) : undefined} target="_blank" rel="noreferrer">Accept on WhatsApp</a>
        {email && <a className="p-button" aria-disabled={!ready} href={ready ? `mailto:${email}?subject=${encodeURIComponent(`Accepted: proposal ${data.ref}`)}&body=${encodeURIComponent(text())}` : undefined}>Accept by email</a>}
        <button type="button" disabled={!ready} onClick={() => navigator.clipboard.writeText(text()).then(() => setMessage('Copied. Paste it to the sender.'), () => setMessage('Copy failed.'))}>Copy acceptance message</button>
        <p role="status">{message}</p>
      </div>
    </main>
  );
}
